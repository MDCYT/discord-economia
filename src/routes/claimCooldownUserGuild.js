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

async function claimCooldownUserGuild(userID, guildID, cooldownType, now = Date.now()) {
  assertRequiredString(userID, "UserID");
  assertRequiredString(guildID, "GuildID");
  assertCooldownType(cooldownType);
  assertTimestamp(now);

  await ensureGuildExists(db, guildID);
  await ensureUserExists(db, guildID, userID);

  const userBasePath = userPath(guildID, userID);
  const userData = await db.get(userBasePath);
  const state = computeCooldownState(userData, cooldownType, now);

  if (!state.isReady) {
    return {
      claimed: false,
      ...state,
    };
  }

  await db.set(`${userBasePath}.${cooldownType}.last`, now);

  return {
    claimed: true,
    type: cooldownType,
    last: now,
    cooldown: state.cooldown,
    nextAvailableAt: now + state.cooldown,
    remainingMs: state.cooldown === 0 ? 0 : state.cooldown,
    isReady: state.cooldown === 0,
  };
}

module.exports = claimCooldownUserGuild;
