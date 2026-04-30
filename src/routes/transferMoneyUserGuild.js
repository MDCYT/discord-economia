const db = require("../db");
const {
  assertAmount,
  assertRequiredString,
  ensureGuildExists,
  ensureUserExists,
  userPath,
} = require("../utils/economyHelpers");

async function transferMoneyUserGuild(fromUserID, toUserID, guildID, amount, type = "money") {
  assertRequiredString(fromUserID, "FromUserID");
  assertRequiredString(toUserID, "ToUserID");
  assertRequiredString(guildID, "GuildID");
  assertAmount(amount);

  if (type !== "money" && type !== "bank") {
    throw new Error('[Economy] Type must be "money" or "bank"');
  }

  if (fromUserID === toUserID) {
    throw new Error("[Economy] FromUserID and ToUserID must be different");
  }

  await ensureGuildExists(db, guildID);
  await ensureUserExists(db, guildID, fromUserID);
  await ensureUserExists(db, guildID, toUserID);

  const fromPath = userPath(guildID, fromUserID);
  const toPath = userPath(guildID, toUserID);

  const fromUser = await db.get(fromPath);
  const toUser = await db.get(toPath);

  const fromBalance = Number(type === "money" ? fromUser.balance : fromUser.bank) || 0;
  const toBalance = Number(type === "money" ? toUser.balance : toUser.bank) || 0;

  if (fromBalance - amount < 0) {
    throw new Error("[Economy] Balance cannot be negative");
  }

  if (type === "money") {
    await db.set(`${fromPath}.balance`, fromBalance - amount);
    await db.set(`${toPath}.balance`, toBalance + amount);
  } else {
    await db.set(`${fromPath}.bank`, fromBalance - amount);
    await db.set(`${toPath}.bank`, toBalance + amount);
  }

  return {
    fromUserID,
    toUserID,
    guildID,
    type,
    amount,
    from: await db.get(fromPath),
    to: await db.get(toPath),
  };
}

module.exports = transferMoneyUserGuild;
