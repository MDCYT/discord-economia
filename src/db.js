const path = require("path");
const { MegaDBSafe } = require("megadbx");

const runtimeDir = process.env.ECONOMY_DB_DIR
  ? path.resolve(process.env.ECONOMY_DB_DIR)
  : process.cwd();

const db = new MegaDBSafe("economy", {
  dir: runtimeDir,
  flushInterval: 3_000,
});

db.close = async function close() {
  if (typeof db.flush === "function") {
    await db.flush();
  }

  if (typeof db.close === "function") {
    await MegaDBSafe.prototype.close.call(db);
  }

  if (typeof db._stopTimers === "function") {
    db._stopTimers();
  }

  const handles = typeof process._getActiveHandles === "function"
    ? process._getActiveHandles()
    : [];

  for (const handle of handles) {
    if (handle && typeof handle.unref === "function") {
      handle.unref();
    }
  }
};

module.exports = db;
