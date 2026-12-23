const db = require("../db");
const {
  assertRequiredString,
  ensureGuildExists,
} = require("../utils/economyHelpers");

function getFiniteAmount(value) {
  if (
    typeof value !== "number" &&
    (typeof value !== "string" || value.trim() === "")
  ) {
    return 0;
  }

  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function sumAmounts(users, field) {
  return users.reduce((total, user) => {
    const sum = total + getFiniteAmount(user[field]);
    if (!Number.isFinite(sum)) {
      throw new Error(`[Economy] Summary total for ${field} exceeds the supported number range`);
    }

    return sum;
  }, 0);
}

async function getEconomySummaryGuild(guildID) {
  assertRequiredString(guildID, "GuildID");
  await ensureGuildExists(db, guildID);

  const guild = (await db.get(guildID)) || {};
  const users = guild.users && typeof guild.users === "object" && !Array.isArray(guild.users)
    ? guild.users
    : {};
  const userAccounts = Object.values(users).map((user) => (
    user && typeof user === "object" ? user : {}
  ));
  const totalBalance = sumAmounts(userAccounts, "balance");
  const totalBank = sumAmounts(userAccounts, "bank");
  const totalWealth = totalBalance + totalBank;

  if (!Number.isFinite(totalWealth)) {
    throw new Error("[Economy] Summary total for totalWealth exceeds the supported number range");
  }

  return {
    guildID,
    userCount: userAccounts.length,
    totalBalance,
    totalBank,
    totalWealth,
  };
}

module.exports = getEconomySummaryGuild;
