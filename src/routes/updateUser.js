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

  const path = userPath(guildID, userID);
  const userData = await db.get(path);
  const newConfig = mergeUserData(userData, config);
  await db.set(path, newConfig);

  return newConfig;
}

module.exports = updateUser;
