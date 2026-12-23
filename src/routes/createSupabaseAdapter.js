const assertDatabaseAdapter = require("../utils/databaseAdapter");
const { getNestedValue, splitDatabasePath } = require("../utils/databasePath");

function assertSupabaseResult(result, operation) {
  if (!result) {
    throw new Error(`[Economy] Supabase ${operation} returned no result`);
  }

  if (result.error) {
    const error = new Error(
      `[Economy] Supabase ${operation} failed: ${result.error.message || result.error}`
    );
    error.cause = result.error;
    throw error;
  }
}

function createSupabaseAdapter(client, options = {}) {
  if (!client || typeof client.from !== "function" || typeof client.rpc !== "function") {
    throw new Error("[Economy] Supabase adapter requires a Supabase client");
  }

  if (!options || typeof options !== "object" || Array.isArray(options)) {
    throw new Error("[Economy] Supabase adapter options must be an object");
  }

  const tableName = options.tableName ?? "discord_economy_guilds";
  const functionName = options.functionName ?? "discord_economy_set_path";

  for (const [label, value] of [["tableName", tableName], ["functionName", functionName]]) {
    if (typeof value !== "string" || !/^[a-z][a-z0-9_]*$/i.test(value)) {
      throw new Error(`[Economy] Supabase ${label} must be a simple SQL identifier`);
    }
  }

  async function getGuild(guildID) {
    const result = await client
      .from(tableName)
      .select("data")
      .eq("guild_id", guildID)
      .maybeSingle();
    assertSupabaseResult(result, "read");
    return result.data?.data;
  }

  const adapter = {
    async get(path) {
      const [guildID, ...segments] = splitDatabasePath(path);
      return getNestedValue(await getGuild(guildID), segments);
    },
    async has(path) {
      return (await adapter.get(path)) !== undefined;
    },
    async set(path, value) {
      const [guildID, ...segments] = splitDatabasePath(path);
      const result = await client.rpc(functionName, {
        p_guild_id: guildID,
        p_path: segments,
        p_value: value,
      });
      assertSupabaseResult(result, "write");
      return result.data;
    },
  };

  return assertDatabaseAdapter(adapter);
}

module.exports = createSupabaseAdapter;
