const path = require("path");
const { MegaDBSafe } = require("megadbx");
const assertDatabaseAdapter = require("./utils/databaseAdapter");

const runtimeDir = process.env.ECONOMY_DB_DIR
  ? path.resolve(process.env.ECONOMY_DB_DIR)
  : process.cwd();

const defaultDatabase = new MegaDBSafe("economy", {
  dir: runtimeDir,
  flushInterval: 3_000,
});

defaultDatabase.close = async function closeDefaultDatabase() {
  if (typeof defaultDatabase.flush === "function") {
    await defaultDatabase.flush();
  }

  if (typeof defaultDatabase.close === "function") {
    await MegaDBSafe.prototype.close.call(defaultDatabase);
  }

  if (typeof defaultDatabase._stopTimers === "function") {
    defaultDatabase._stopTimers();
  }
};

let activeDatabase = defaultDatabase;
let hasStartedOperations = false;
let hasBeenConfigured = false;
let databaseClosed = false;

async function configureDatabase(adapter, options = {}) {
  if (databaseClosed) {
    throw new Error("[Economy] Cannot configure a database after it has been closed");
  }

  if (hasBeenConfigured) {
    throw new Error("[Economy] Database adapter can only be configured once");
  }

  if (hasStartedOperations) {
    throw new Error("[Economy] Configure the database adapter before using economy functions");
  }

  if (!options || typeof options !== "object" || Array.isArray(options)) {
    throw new Error("[Economy] Database options must be an object");
  }

  const useCurrentDatabase = adapter === undefined;
  if (useCurrentDatabase && typeof options.cacheFactory !== "function") {
    throw new Error("[Economy] Provide a database adapter or a cacheFactory");
  }

  let nextDatabase = useCurrentDatabase ? activeDatabase : adapter;
  if (!useCurrentDatabase) {
    assertDatabaseAdapter(nextDatabase);
  }

  if (options.cacheFactory !== undefined) {
    if (typeof options.cacheFactory !== "function") {
      throw new Error("[Economy] Database cacheFactory must be a function");
    }

    nextDatabase = options.cacheFactory(nextDatabase);
  }

  assertDatabaseAdapter(nextDatabase);

  if (!useCurrentDatabase) {
    await defaultDatabase.close();
  }

  activeDatabase = nextDatabase;
  hasBeenConfigured = true;
}

function configureDatabaseCache(cacheFactory) {
  return configureDatabase(undefined, { cacheFactory });
}

function callDatabase(method, ...args) {
  if (databaseClosed) {
    throw new Error("[Economy] Database is closed");
  }

  hasStartedOperations = true;
  return activeDatabase[method](...args);
}

const db = {
  async has(path) {
    const exists = await callDatabase("has", path);
    if (typeof exists !== "boolean") {
      throw new Error("[Economy] Database adapter has(path) must return a boolean");
    }

    return exists;
  },
  get(path) {
    return callDatabase("get", path);
  },
  set(path, value) {
    return callDatabase("set", path, value);
  },
  flush() {
    if (databaseClosed) {
      throw new Error("[Economy] Database is closed");
    }

    if (typeof activeDatabase.flush === "function") {
      return activeDatabase.flush();
    }
  },
  async close() {
    if (databaseClosed) {
      return;
    }

    if (typeof activeDatabase.close === "function") {
      await activeDatabase.close();
    } else if (typeof activeDatabase.flush === "function") {
      await activeDatabase.flush();
    }

    databaseClosed = true;
  },
  configureDatabase,
  configureDatabaseCache,
};

module.exports = db;
