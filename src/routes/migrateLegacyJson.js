const { readFile } = require("node:fs/promises");
const path = require("node:path");
const db = require("../db");

async function migrateLegacyJson(filePath) {
  const legacyPath = filePath
    ? path.resolve(filePath)
    : path.resolve(process.cwd(), "test", "mega_databases", "economy.json");

  const raw = await readFile(legacyPath, "utf8");
  const payload = JSON.parse(raw);

  if (!payload || typeof payload !== "object") {
    throw new Error("[Economy] Legacy payload must be a JSON object");
  }

  let migratedGuilds = 0;

  for (const [guildID, guildData] of Object.entries(payload)) {
    await db.set(guildID, guildData);
    migratedGuilds += 1;
  }

  return {
    migratedGuilds,
    source: legacyPath,
  };
}

module.exports = migrateLegacyJson;
