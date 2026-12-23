function assertDatabaseAdapter(adapter) {
  if (!adapter || typeof adapter !== "object") {
    throw new Error("[Economy] Database adapter must be an object");
  }

  for (const method of ["has", "get", "set"]) {
    if (typeof adapter[method] !== "function") {
      throw new Error(`[Economy] Database adapter must implement ${method}(path${method === "set" ? ", value" : ""})`);
    }
  }

  return adapter;
}

module.exports = assertDatabaseAdapter;
