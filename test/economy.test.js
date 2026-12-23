const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

let economy;
let tmpDir;

test.before(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "discord-economia-"));
  process.env.ECONOMY_DB_DIR = tmpDir;
  economy = require("../src/index.js");
});

test.after(async () => {
  const db = require("../src/db");
  await db.close();

  delete process.env.ECONOMY_DB_DIR;
  if (tmpDir) {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("createGuild y createUserGuild crean estructura base valida", async () => {
  const guild = await economy.createGuild("guild-1", { country: "PE", currency: "S/" });
  assert.equal(guild.country, "PE");
  assert.equal(guild.currency, "S/");

  const user = await economy.createUserGuild("user-1", "guild-1", {
    balance: 0,
    bank: 0,
    avatar: false,
    cooldowns: { daily: 60000 },
  });

  assert.equal(user.balance, 0);
  assert.equal(user.bank, 0);
  assert.equal(user.settings.avatar, false);
  assert.equal(user.daily.cooldown, 60000);
});

test("addMoneyUserGuild y removeMoneyUserGuild respetan saldo no negativo", async () => {
  await economy.createGuild("guild-2");
  await economy.createUserGuild("user-2", "guild-2", { balance: 10, bank: 0 });

  const added = await economy.addMoneyUserGuild("user-2", "guild-2", 5, "money");
  assert.equal(added.balance, 15);

  const removed = await economy.removeMoneyUserGuild("user-2", "guild-2", 10, "money");
  assert.equal(removed.balance, 5);

  await assert.rejects(
    () => economy.removeMoneyUserGuild("user-2", "guild-2", 6, "money"),
    /Balance cannot be negative/
  );
});

test("updateUser preserva valores falsy explicitos", async () => {
  await economy.createGuild("guild-3");
  await economy.createUserGuild("user-3", "guild-3", { balance: 5, bank: 5, avatar: true });

  const updated = await economy.updateUser("user-3", "guild-3", {
    balance: 0,
    bank: 0,
    avatar: false,
  });

  assert.equal(updated.balance, 0);
  assert.equal(updated.bank, 0);
  assert.equal(updated.settings.avatar, false);
});

test("cooldown handlers permiten consultar, ajustar y reclamar", async () => {
  await economy.createGuild("guild-4");
  await economy.createUserGuild("user-4", "guild-4", {
    daily: { last: 0, cooldown: 1000 },
  });

  const beforeClaim = await economy.getCooldownUserGuild("user-4", "guild-4", "daily", 100);
  assert.equal(beforeClaim.isReady, true);

  const claimed = await economy.claimCooldownUserGuild("user-4", "guild-4", "daily", 100);
  assert.equal(claimed.claimed, true);
  assert.equal(claimed.remainingMs, 1000);

  const blocked = await economy.claimCooldownUserGuild("user-4", "guild-4", "daily", 900);
  assert.equal(blocked.claimed, false);
  assert.equal(blocked.isReady, false);

  await economy.setCooldownUserGuild("user-4", "guild-4", "daily", 500);
  const readyAgain = await economy.claimCooldownUserGuild("user-4", "guild-4", "daily", 700);
  assert.equal(readyAgain.claimed, true);
});

test("migrateLegacyJson importa datos legacy", async () => {
  const fixturePath = path.join(process.cwd(), "test", "mega_databases", "economy.json");
  const migration = await economy.migrateLegacyJson(fixturePath);

  assert.ok(migration.migratedGuilds >= 1);

  const data = await economy.obtainDataUser("123456789", "1212");
  assert.equal(data.balance, 100);
});

test("transferMoneyUserGuild transfiere saldo entre usuarios", async () => {
  await economy.createGuild("guild-5");
  await economy.createUserGuild("alice", "guild-5", { balance: 100 });
  await economy.createUserGuild("bob", "guild-5", { balance: 10 });

  const transfer = await economy.transferMoneyUserGuild("alice", "bob", "guild-5", 40, "money");
  assert.equal(transfer.from.balance, 60);
  assert.equal(transfer.to.balance, 50);

  await assert.rejects(
    () => economy.transferMoneyUserGuild("alice", "bob", "guild-5", 100, "money"),
    /Balance cannot be negative/
  );
});

test("getTopUsersGuild retorna ranking por balance", async () => {
  await economy.createGuild("guild-6");
  await economy.createUserGuild("u1", "guild-6", { balance: 5 });
  await economy.createUserGuild("u2", "guild-6", { balance: 25 });
  await economy.createUserGuild("u3", "guild-6", { balance: 15 });

  const top = await economy.getTopUsersGuild("guild-6", 2, "money");

  assert.equal(top.length, 2);
  assert.equal(top[0].userID, "u2");
  assert.equal(top[0].amount, 25);
  assert.equal(top[1].userID, "u3");
  assert.equal(top[1].amount, 15);
});

test("getEconomySummaryGuild resume balances y riqueza del servidor", async () => {
  await economy.createGuild("guild-summary");
  await economy.createUserGuild("summary-user-1", "guild-summary", { balance: 12, bank: 30 });
  await economy.createUserGuild("summary-user-2", "guild-summary", { balance: 8, bank: 2 });
  const db = require("../src/db");
  await db.set("guild-summary.users.user-legacy", { balance: "5", bank: "invalid" });

  const summary = await economy.getEconomySummaryGuild("guild-summary");

  assert.deepEqual(summary, {
    guildID: "guild-summary",
    userCount: 3,
    totalBalance: 25,
    totalBank: 32,
    totalWealth: 57,
  });
});

test("getEconomySummaryGuild returns zero totals for empty guilds", async () => {
  await economy.createGuild("guild-summary-empty");

  const summary = await economy.getEconomySummaryGuild("guild-summary-empty");

  assert.deepEqual(summary, {
    guildID: "guild-summary-empty",
    userCount: 0,
    totalBalance: 0,
    totalBank: 0,
    totalWealth: 0,
  });

  await assert.rejects(
    () => economy.getEconomySummaryGuild("missing-summary-guild"),
    /Guild missing-summary-guild does not exist/
  );
});

test("getEconomySummaryGuild rejects totals outside the finite number range", async () => {
  await economy.createGuild("guild-summary-overflow");
  await economy.createUserGuild("summary-overflow-1", "guild-summary-overflow", {
    balance: Number.MAX_VALUE,
  });
  await economy.createUserGuild("summary-overflow-2", "guild-summary-overflow", {
    balance: Number.MAX_VALUE,
  });

  await assert.rejects(
    () => economy.getEconomySummaryGuild("guild-summary-overflow"),
    /exceeds the supported number range/
  );
});

test("rechaza identificadores vacios y montos no finitos", async () => {
  await assert.rejects(
    () => economy.createGuild("   "),
    /GuildID is required/
  );

  await economy.createGuild("validation-guild");
  await economy.createUserGuild("validation-user", "validation-guild", { balance: 10 });

  await assert.rejects(
    () => economy.addMoneyUserGuild("validation-user", "validation-guild", Infinity),
    /Amount must be a number/
  );

  await assert.rejects(
    () => economy.removeMoneyUserGuild("validation-user", "validation-guild", NaN),
    /Amount must be a number/
  );
});

test("updateUser rechaza valores negativos y no numericos", async () => {
  await economy.createGuild("validation-guild-2");
  await economy.createUserGuild("validation-user-2", "validation-guild-2", { balance: 10, bank: 5 });

  await assert.rejects(
    () => economy.updateUser("validation-user-2", "validation-guild-2", { balance: -1 }),
    /Balance cannot be negative/
  );

  await assert.rejects(
    () => economy.updateUser("validation-user-2", "validation-guild-2", { bank: "many" }),
    /Bank must be a number/
  );
});

test("cooldown con duracion cero siempre esta disponible", async () => {
  await economy.createGuild("guild-zero-cooldown");
  await economy.createUserGuild("user-zero-cooldown", "guild-zero-cooldown");

  const claimed = await economy.claimCooldownUserGuild(
    "user-zero-cooldown",
    "guild-zero-cooldown",
    "daily",
    500
  );

  assert.equal(claimed.claimed, true);
  assert.equal(claimed.remainingMs, 0);
  assert.equal(claimed.isReady, true);
});

test("migrateLegacyJson rechaza datos legacy invalidos", async () => {
  const invalidPath = path.join(tmpDir, "invalid-economy.json");
  await fs.writeFile(invalidPath, JSON.stringify({ "": { users: {} } }), "utf8");

  await assert.rejects(
    () => economy.migrateLegacyJson(invalidPath),
    /Legacy guild ID/
  );

  await fs.writeFile(invalidPath, JSON.stringify({ guild: null }), "utf8");

  await assert.rejects(
    () => economy.migrateLegacyJson(invalidPath),
    /Legacy guild guild must be a JSON object/
  );
});

test("configureDatabase debe ocurrir antes de usar la API de economia", async () => {
  const adapter = { has() {}, get() {}, set() {} };

  await assert.rejects(
    () => economy.configureDatabase(adapter),
    /Configure the database adapter before using economy functions/
  );
});
