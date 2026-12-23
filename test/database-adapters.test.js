const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

let economy;
let db;
let tmpDir;

test.before(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "discord-economia-adapters-"));
  process.env.ECONOMY_DB_DIR = tmpDir;
  economy = require("../src/index.js");
  db = require("../src/db");
});

test.after(async () => {
  await db.close();
  delete process.env.ECONOMY_DB_DIR;
  if (tmpDir) {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("createRedisCacheAdapter caches reads and invalidates a database root on writes", async () => {
  const createRedisCacheAdapter = require("../src/routes/createRedisCacheAdapter");
  const values = new Map([["guild.users.user-1.balance", 10]]);
  const cache = new Map();
  let reads = 0;
  const adapter = {
    async has(key) {
      return values.has(key);
    },
    async get(key) {
      reads += 1;
      return values.get(key);
    },
    async set(key, value) {
      values.set(key, value);
    },
  };
  const redisClient = {
    async get(key) {
      return cache.get(key) ?? null;
    },
    async set(key, value, options) {
      assert.equal(options.EX, 30);
      cache.set(key, value);
    },
    async incr(key) {
      const next = Number(cache.get(key) ?? 0) + 1;
      cache.set(key, String(next));
      return next;
    },
  };
  const cachedAdapter = createRedisCacheAdapter(adapter, redisClient, { ttlSeconds: 30 });
  const balancePath = "guild.users.user-1.balance";

  assert.equal(await cachedAdapter.get(balancePath), 10);
  assert.equal(await cachedAdapter.get(balancePath), 10);
  assert.equal(reads, 1);
  await cachedAdapter.set(balancePath, 25);
  assert.equal(await cachedAdapter.get(balancePath), 25);
  assert.equal(reads, 2);
  assert.equal(await cachedAdapter.has(balancePath), true);
});

test("createRedisCacheAdapter validates Redis clients and TTLs", async () => {
  const createRedisCacheAdapter = require("../src/routes/createRedisCacheAdapter");
  const adapter = { has() {}, get() {}, set() {} };
  const redisClient = { get() { return null; }, set() {}, incr() {} };

  assert.throws(
    () => createRedisCacheAdapter(adapter, { get() {}, set() {} }),
    /Redis client must implement get, set, and incr/
  );
  assert.throws(
    () => createRedisCacheAdapter(adapter, redisClient, { ttlSeconds: 0 }),
    /ttlSeconds must be a positive integer/
  );
  await assert.rejects(
    () => createRedisCacheAdapter(
      { has() { return 1; }, get() {}, set() {} },
      redisClient
    ).has("guild.user"),
    /must return a boolean/
  );
});

test("createRedisCacheAdapter invalidates reads made during a write", async () => {
  const createRedisCacheAdapter = require("../src/routes/createRedisCacheAdapter");
  const values = new Map([["guild.balance", 10]]);
  const cache = new Map();
  let releaseWrite;
  let signalWriteStarted;
  const writeGate = new Promise((resolve) => {
    releaseWrite = resolve;
  });
  const writeStarted = new Promise((resolve) => {
    signalWriteStarted = resolve;
  });
  const adapter = {
    async has(key) {
      return values.has(key);
    },
    async get(key) {
      return values.get(key);
    },
    async set(key, value) {
      signalWriteStarted();
      await writeGate;
      values.set(key, value);
    },
  };
  const redisClient = {
    async get(key) {
      return cache.get(key) ?? null;
    },
    async set(key, value) {
      cache.set(key, value);
    },
    async incr(key) {
      const next = Number(cache.get(key) ?? 0) + 1;
      cache.set(key, String(next));
      return next;
    },
  };
  const cachedAdapter = createRedisCacheAdapter(adapter, redisClient);
  const write = cachedAdapter.set("guild.balance", 20);
  await writeStarted;

  assert.equal(await cachedAdapter.get("guild.balance"), 10);
  releaseWrite();
  await write;
  assert.equal(await cachedAdapter.get("guild.balance"), 20);
});

test("createMemoryCacheAdapter caches reads and invalidates its cache after writes", async () => {
  const createMemoryCacheAdapter = require("../src/routes/createMemoryCacheAdapter");
  const values = new Map([["guild.users.user-1.balance", 10]]);
  let reads = 0;
  const adapter = {
    async has(key) {
      return values.has(key);
    },
    async get(key) {
      reads += 1;
      return values.get(key);
    },
    async set(key, value) {
      values.set(key, value);
    },
  };
  const cachedAdapter = createMemoryCacheAdapter(adapter, { ttlMs: 1_000, maxEntries: 2 });
  const balancePath = "guild.users.user-1.balance";

  assert.equal(await cachedAdapter.get(balancePath), 10);
  assert.equal(await cachedAdapter.get(balancePath), 10);
  assert.equal(reads, 1);
  await cachedAdapter.set(balancePath, 20);
  assert.equal(await cachedAdapter.get(balancePath), 20);
  assert.equal(reads, 2);
});

test("createMemoryCacheAdapter invalidates reads made during a write", async () => {
  const createMemoryCacheAdapter = require("../src/routes/createMemoryCacheAdapter");
  const values = new Map([["guild.balance", 10]]);
  let releaseWrite;
  let signalWriteStarted;
  const writeGate = new Promise((resolve) => {
    releaseWrite = resolve;
  });
  const writeStarted = new Promise((resolve) => {
    signalWriteStarted = resolve;
  });
  const adapter = {
    async has(key) {
      return values.has(key);
    },
    async get(key) {
      return values.get(key);
    },
    async set(key, value) {
      signalWriteStarted();
      await writeGate;
      values.set(key, value);
    },
  };
  const cachedAdapter = createMemoryCacheAdapter(adapter);
  const write = cachedAdapter.set("guild.balance", 20);
  await writeStarted;

  assert.equal(await cachedAdapter.get("guild.balance"), 10);
  releaseWrite();
  await write;
  assert.equal(await cachedAdapter.get("guild.balance"), 20);
});

test("createMongoAdapter maps nested economy paths to a MongoDB collection", async () => {
  const documents = new Map();
  const collection = {
    async findOne({ _id }) {
      return documents.get(_id);
    },
    async updateOne({ _id }, update) {
      const document = documents.get(_id) || { _id, data: {} };
      for (const [path, value] of Object.entries(update.$set)) {
        const segments = path.split(".");
        let current = document;
        for (const segment of segments.slice(0, -1)) {
          current[segment] ??= {};
          current = current[segment];
        }
        current[segments[segments.length - 1]] = value;
      }
      documents.set(_id, document);
      return { acknowledged: true };
    },
  };
  const adapter = economy.createMongoAdapter(collection);

  await adapter.set("mongo-guild", { users: {} });
  await adapter.set("mongo-guild.users.user-1", { balance: 5 });
  await adapter.set("mongo-guild.users.user-1.balance", 15);

  assert.equal(await adapter.get("mongo-guild.users.user-1.balance"), 15);
  assert.equal(await adapter.has("mongo-guild.users.user-1"), true);
  assert.deepEqual(await adapter.get("mongo-guild"), {
    users: { "user-1": { balance: 15 } },
  });
});

test("createSupabaseAdapter uses the configured table and atomic path RPC", async () => {
  const guilds = new Map();
  const calls = [];
  const client = {
    from(tableName) {
      return {
        select(column) {
          assert.equal(tableName, "discord_economy_guilds");
          assert.equal(column, "data");
          return this;
        },
        eq(column, guildID) {
          assert.equal(column, "guild_id");
          this.guildID = guildID;
          return this;
        },
        async maybeSingle() {
          const data = guilds.get(this.guildID);
          return { data: data === undefined ? null : { data }, error: null };
        },
      };
    },
    async rpc(functionName, params) {
      calls.push({ functionName, params });
      if (params.p_path.length === 0) {
        guilds.set(params.p_guild_id, params.p_value);
      } else {
        let value = guilds.get(params.p_guild_id);
        for (const segment of params.p_path.slice(0, -1)) {
          value[segment] ??= {};
          value = value[segment];
        }
        value[params.p_path[params.p_path.length - 1]] = params.p_value;
      }
      return { data: null, error: null };
    },
  };
  const adapter = economy.createSupabaseAdapter(client);

  await adapter.set("supabase-guild", { users: {} });
  await adapter.set("supabase-guild.users.user-1", { balance: 5 });
  await adapter.set("supabase-guild.users.user-1.balance", 25);

  assert.equal(await adapter.get("supabase-guild.users.user-1.balance"), 25);
  assert.equal(await adapter.has("supabase-guild.users.user-1"), true);
  assert.deepEqual(calls.map((call) => call.functionName), [
    "discord_economy_set_path",
    "discord_economy_set_path",
    "discord_economy_set_path",
  ]);
});

test("database adapter configuration validates the contract and routes economy operations", async () => {
  await assert.rejects(
    () => economy.configureDatabase({ get() {}, set() {} }),
    /must implement has\(path\)/
  );

  const values = new Map();
  let closeCalls = 0;
  const adapter = {
    async has(key) {
      return values.has(key);
    },
    async get(key) {
      return values.get(key);
    },
    async set(key, value) {
      values.set(key, value);
    },
    async close() {
      closeCalls += 1;
    },
  };

  await economy.configureDatabase(adapter);
  const guild = await economy.createGuild("custom-adapter-guild");
  assert.deepEqual(await economy.getEconomySummaryGuild("custom-adapter-guild"), {
    guildID: "custom-adapter-guild",
    userCount: 0,
    totalBalance: 0,
    totalBank: 0,
    totalWealth: 0,
  });
  assert.deepEqual(values.get("custom-adapter-guild"), guild);

  await assert.rejects(
    () => economy.configureDatabase(adapter),
    /can only be configured once/
  );

  await economy.closeDatabase();
  assert.equal(closeCalls, 1);
  await db.close();
  assert.equal(closeCalls, 1);
  await assert.rejects(
    () => economy.getEconomySummaryGuild("custom-adapter-guild"),
    /Database is closed/
  );
});
