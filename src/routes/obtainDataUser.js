const db = require("../db");
const {
  assertRequiredString,
  ensureGuildExists,
  ensureUserExists,
  userPath,
} = require("../utils/economyHelpers");

//Make a new function called obtainDataUser
async function obtainDataUser(userID, guildID) {
  assertRequiredString(userID, "UserID");
  assertRequiredString(guildID, "GuildID");

  await ensureGuildExists(db, guildID);
  await ensureUserExists(db, guildID, userID);

  return await db.get(userPath(guildID, userID));
}

module.exports = obtainDataUser;
