const db = require("../db");
const {
  assertAmount,
  assertRequiredString,
  ensureGuildExists,
  ensureUserExists,
  userPath,
} = require("../utils/economyHelpers");

//Make a new function called removeMoneyUserGuild
async function removeMoneyUserGuild(userID, guildID, amount, type = "money") {
  assertRequiredString(userID, "UserID");
  assertRequiredString(guildID, "GuildID");
  assertAmount(amount);

  if (type !== "money" && type !== "bank") {
    throw new Error('[Economy] Type must be "money" or "bank"');
  }

  await ensureGuildExists(db, guildID);
  await ensureUserExists(db, guildID, userID);

  const path = userPath(guildID, userID);
  const userData = await db.get(path);

  if (type === "money") {
    if ((userData.balance ?? 0) - amount < 0) {
      throw new Error("[Economy] Balance cannot be negative");
    }

    await db.set(`${path}.balance`, (userData.balance ?? 0) - amount);
  } else if (type === "bank") {
    if ((userData.bank ?? 0) - amount < 0) {
      throw new Error("[Economy] Balance cannot be negative");
    }

    await db.set(`${path}.bank`, (userData.bank ?? 0) - amount);
  }

  return await db.get(path);
}

module.exports = removeMoneyUserGuild;
