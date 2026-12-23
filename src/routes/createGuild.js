const db = require("../db");
const { assertRequiredString, guildPath } = require("../utils/economyHelpers");

//Make a new function called createGuild
async function createGuild(guildID, config = {}) {
  assertRequiredString(guildID, "GuildID");

  if (await db.has(guildPath(guildID))) {
    return `[Economy] Guild ${guildID} already exists`;
  }

  const newConfig = {
    language: config.language ?? "en-US",
    date: config.date ?? "dd/mm/yyyy",
    time: config.time ?? "HH:mm:ss",
    currency: config.currency ?? "$",
    country: config.country ?? "US",
    users: {},
  };

  await db.set(guildPath(guildID), newConfig);

  return newConfig;
}

module.exports = createGuild;
