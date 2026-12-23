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
