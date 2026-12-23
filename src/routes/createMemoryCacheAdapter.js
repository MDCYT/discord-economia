const assertDatabaseAdapter = require("../utils/databaseAdapter");
const { splitDatabasePath } = require("../utils/databasePath");

function createMemoryCacheAdapter(adapter, options = {}) {
  assertDatabaseAdapter(adapter);

  if (!options || typeof options !== "object" || Array.isArray(options)) {
    throw new Error("[Economy] Memory cache options must be an object");
  }

  const ttlMs = options.ttlMs ?? 10_000;
  const maxEntries = options.maxEntries ?? 10_000;

  if (typeof ttlMs !== "number" || !Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new Error("[Economy] Memory cache ttlMs must be a positive finite number");
  }

  if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
    throw new Error("[Economy] Memory cache maxEntries must be a positive integer");
  }

  const cache = new Map();
  let writeVersion = 0;

  function cacheKey(kind, path) {
    splitDatabasePath(path);
    return `${kind}\0${path}`;
  }

  function readCached(kind, path) {
    const key = cacheKey(kind, path);
    const entry = cache.get(key);
    if (!entry || entry.expiresAt <= Date.now()) {
      cache.delete(key);
      return { hit: false };
    }

    cache.delete(key);
    cache.set(key, entry);
    return { hit: true, value: entry.value };
  }

  function storeCached(kind, path, value, version) {
    if (writeVersion !== version) {
      return;
    }

    const key = cacheKey(kind, path);
    cache.delete(key);
    cache.set(key, {
      expiresAt: Date.now() + ttlMs,
      value,
    });

    while (cache.size > maxEntries) {
      cache.delete(cache.keys().next().value);
    }
  }

  return {
    async get(path) {
      const cached = readCached("value", path);
      if (cached.hit) {
        return cached.value;
      }

      const version = writeVersion;
      const value = await adapter.get(path);
      storeCached("value", path, value, version);
      return value;
    },
    async has(path) {
      const cached = readCached("exists", path);
      if (cached.hit) {
        return cached.value;
      }

      const version = writeVersion;
      const exists = await adapter.has(path);
      if (typeof exists !== "boolean") {
        throw new Error("[Economy] Database adapter has(path) must return a boolean");
      }

      storeCached("exists", path, exists, version);
      return exists;
    },
    async set(path, value) {
      cache.clear();
      writeVersion += 1;
      try {
        return await adapter.set(path, value);
      } finally {
        cache.clear();
        writeVersion += 1;
      }
    },
    flush() {
      if (typeof adapter.flush === "function") {
        return adapter.flush();
      }
    },
    close() {
      cache.clear();
      if (typeof adapter.close === "function") {
        return adapter.close();
      }
    },
  };
}

module.exports = createMemoryCacheAdapter;
