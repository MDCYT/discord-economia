const assertDatabaseAdapter = require("../utils/databaseAdapter");

function assertPath(path) {
  if (typeof path !== "string" || path.trim() === "") {
    throw new Error("[Economy] Database path must be a non-empty string");
  }
}

function createRedisCacheAdapter(adapter, redisClient, options = {}) {
  assertDatabaseAdapter(adapter);

  if (!options || typeof options !== "object" || Array.isArray(options)) {
    throw new Error("[Economy] Redis cache options must be an object");
  }

  if (
    !redisClient ||
    typeof redisClient.get !== "function" ||
    typeof redisClient.set !== "function" ||
    typeof redisClient.incr !== "function"
  ) {
    throw new Error("[Economy] Redis client must implement get, set, and incr");
  }

  const ttlSeconds = options.ttlSeconds ?? 60;
  const prefix = options.prefix ?? "discord-economia";

  if (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0) {
    throw new Error("[Economy] Redis cache ttlSeconds must be a positive integer");
  }

  if (typeof prefix !== "string" || prefix.trim() === "") {
    throw new Error("[Economy] Redis cache prefix must be a non-empty string");
  }

  function getRoot(path) {
    assertPath(path);
    return path.split(".")[0];
  }

  function getVersionKey(root) {
    return `${prefix}:version:${encodeURIComponent(root)}`;
  }

  async function getCacheKey(path, root, kind) {
    const version = (await redisClient.get(getVersionKey(root))) ?? "0";
    return `${prefix}:${kind}:${version}:${encodeURIComponent(path)}`;
  }

  return {
    async get(path) {
      const root = getRoot(path);
      const cacheKey = await getCacheKey(path, root, "value");
      const cached = await redisClient.get(cacheKey);

      if (cached !== null) {
        const entry = JSON.parse(cached);
        return entry.hasValue ? entry.value : undefined;
      }

      const value = await adapter.get(path);
      await redisClient.set(
        cacheKey,
        JSON.stringify({ hasValue: value !== undefined, value }),
        { EX: ttlSeconds }
      );
      return value;
    },
    async has(path) {
      const root = getRoot(path);
      const cacheKey = await getCacheKey(path, root, "exists");
      const cached = await redisClient.get(cacheKey);

      if (cached !== null) {
        if (cached !== "true" && cached !== "false") {
          throw new Error("[Economy] Redis cache contains an invalid existence value");
        }

        return cached === "true";
      }

      const exists = await adapter.has(path);
      if (typeof exists !== "boolean") {
        throw new Error("[Economy] Database adapter has(path) must return a boolean");
      }

      await redisClient.set(cacheKey, exists ? "true" : "false", { EX: ttlSeconds });
      return exists;
    },
    async set(path, value) {
      const root = getRoot(path);
      const versionKey = getVersionKey(root);
      await redisClient.incr(versionKey);
      try {
        return await adapter.set(path, value);
      } finally {
        await redisClient.incr(versionKey);
      }
    },
    flush() {
      if (typeof adapter.flush === "function") {
        return adapter.flush();
      }
    },
    close() {
      if (typeof adapter.close === "function") {
        return adapter.close();
      }
    },
  };
}

module.exports = createRedisCacheAdapter;
