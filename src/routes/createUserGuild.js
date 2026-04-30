const db = require("../db");
const {
  assertRequiredString,
  ensureGuildExists,
  getUserDefaults,
  userPath,
} = require("../utils/economyHelpers");

//Make a new function called createUserGuild
async function createUserGuild(userID, guildID, config = {}) {
  assertRequiredString(userID, "UserID");
  assertRequiredString(guildID, "GuildID");

  await ensureGuildExists(db, guildID);

  if (await db.has(userPath(guildID, userID))) {
    return `[Economy] User ${userID} already exists`;
  }

  const newConfig = getUserDefaults(config);
  await db.set(userPath(guildID, userID), newConfig);

  return newConfig;
}

module.exports = createUserGuild;
