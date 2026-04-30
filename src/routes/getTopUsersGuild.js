const db = require("../db");
const {
  assertRequiredString,
  ensureGuildExists,
} = require("../utils/economyHelpers");

async function getTopUsersGuild(guildID, limit = 10, type = "money") {
  assertRequiredString(guildID, "GuildID");

  if (type !== "money" && type !== "bank") {
    throw new Error('[Economy] Type must be "money" or "bank"');
  }

  if (!Number.isInteger(limit) || limit <= 0) {
    throw new Error("[Economy] Limit must be a positive integer");
  }

  await ensureGuildExists(db, guildID);

  const guild = (await db.get(guildID)) || {};
  const users = guild.users || {};

  return Object.entries(users)
    .map(([key, value]) => {
      const userID = key.replace("user-", "");
      const amount = Number(type === "money" ? value.balance : value.bank) || 0;
      return {
        userID,
        amount,
        balance: Number(value.balance) || 0,
        bank: Number(value.bank) || 0,
      };
    })
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

module.exports = getTopUsersGuild;
