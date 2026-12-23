const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

let economy;
let tmpDir;

test.before(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "discord-economia-memory-cache-"));
  process.env.ECONOMY_DB_DIR = tmpDir;
  economy = require("../src/index.js");
});

test.after(async () => {
  await economy.closeDatabase();
  delete process.env.ECONOMY_DB_DIR;
  if (tmpDir) {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test("configureDatabaseCache wraps the default MegaDB adapter with RAM cache", async () => {
  await economy.configureDatabaseCache((adapter) => (
    economy.createMemoryCacheAdapter(adapter, { ttlMs: 1_000, maxEntries: 100 })
  ));

  const guild = await economy.createGuild("memory-cache-guild");
  assert.equal(guild.currency, "$");
  assert.deepEqual(await economy.getEconomySummaryGuild("memory-cache-guild"), {
    guildID: "memory-cache-guild",
    userCount: 0,
    totalBalance: 0,
    totalBank: 0,
    totalWealth: 0,
  });
});
