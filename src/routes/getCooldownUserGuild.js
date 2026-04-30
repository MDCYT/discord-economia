const db = require("../db");
const {
  assertCooldownType,
  assertRequiredString,
  assertTimestamp,
  computeCooldownState,
  ensureGuildExists,
  ensureUserExists,
  userPath,
} = require("../utils/economyHelpers");

async function getCooldownUserGuild(userID, guildID, cooldownType, now = Date.now()) {
  assertRequiredString(userID, "UserID");
  assertRequiredString(guildID, "GuildID");
  assertCooldownType(cooldownType);
  assertTimestamp(now);

  await ensureGuildExists(db, guildID);
  await ensureUserExists(db, guildID, userID);

  const userData = await db.get(userPath(guildID, userID));
  return computeCooldownState(userData, cooldownType, now);
}

module.exports = getCooldownUserGuild;
