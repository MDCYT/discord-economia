const assertDatabaseAdapter = require("../utils/databaseAdapter");
const { getNestedValue, splitDatabasePath } = require("../utils/databasePath");

function createMongoAdapter(collection) {
  if (
    !collection ||
    typeof collection.findOne !== "function" ||
    typeof collection.updateOne !== "function"
  ) {
    throw new Error("[Economy] Mongo adapter requires a MongoDB collection");
  }

  const adapter = {
    async get(path) {
      const [guildID, ...segments] = splitDatabasePath(path);
      const document = await collection.findOne({ _id: guildID });

      if (!document) {
        return undefined;
      }

      return getNestedValue(document.data, segments);
    },
    async has(path) {
      return (await adapter.get(path)) !== undefined;
    },
    async set(path, value) {
      const [guildID, ...segments] = splitDatabasePath(path);

      if (segments.some((segment) => segment.startsWith("$"))) {
        throw new Error("[Economy] Mongo database paths cannot contain segments starting with $");
      }

      const update = segments.length === 0
        ? { $set: { data: value } }
        : { $set: { [`data.${segments.join(".")}`]: value } };

      return collection.updateOne(
        { _id: guildID },
        update,
        { upsert: true }
      );
    },
  };

  return assertDatabaseAdapter(adapter);
}

module.exports = createMongoAdapter;
