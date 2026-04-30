const db = require("../db");
const {
  assertCooldownMs,
  assertCooldownType,
  assertRequiredString,
  ensureGuildExists,
  ensureUserExists,
  userPath,
} = require("../utils/economyHelpers");

async function setCooldownUserGuild(userID, guildID, cooldownType, cooldownMs) {
  assertRequiredString(userID, "UserID");
  assertRequiredString(guildID, "GuildID");
  assertCooldownType(cooldownType);
  assertCooldownMs(cooldownMs);

  await ensureGuildExists(db, guildID);
  await ensureUserExists(db, guildID, userID);

  const userBasePath = userPath(guildID, userID);
  await db.set(`${userBasePath}.${cooldownType}.cooldown`, cooldownMs);

  return {
    type: cooldownType,
    cooldown: cooldownMs,
  };
}

module.exports = setCooldownUserGuild;
