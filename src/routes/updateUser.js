const db = require("../db");
const {
  assertRequiredString,
  ensureGuildExists,
  ensureUserExists,
  mergeUserData,
  userPath,
} = require("../utils/economyHelpers");

//Make a new function called updateUser
async function updateUser(userID, guildID, config = {}) {
  assertRequiredString(userID, "UserID");
  assertRequiredString(guildID, "GuildID");

  await ensureGuildExists(db, guildID);
  await ensureUserExists(db, guildID, userID);

  for (const field of ["balance", "bank"]) {
    if (config[field] !== undefined) {
      if (typeof config[field] !== "number" || !Number.isFinite(config[field])) {
        throw new Error(`[Economy] ${field[0].toUpperCase()}${field.slice(1)} must be a number`);
      }

      if (config[field] < 0) {
        throw new Error("[Economy] Balance cannot be negative");
      }
    }
  }

  const path = userPath(guildID, userID);
  const userData = await db.get(path);
  const newConfig = mergeUserData(userData, config);
  await db.set(path, newConfig);

  return newConfig;
}

module.exports = updateUser;
