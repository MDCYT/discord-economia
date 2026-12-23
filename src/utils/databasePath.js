function splitDatabasePath(path) {
  if (typeof path !== "string" || path.trim() === "") {
    throw new Error("[Economy] Database path must be a non-empty string");
  }

  const segments = path.split(".");
  if (segments.some((segment) => segment === "")) {
    throw new Error("[Economy] Database path cannot contain empty segments");
  }

  return segments;
}

function getNestedValue(value, segments) {
  let current = value;
  for (const segment of segments) {
    if (current === null || typeof current !== "object" || !Object.hasOwn(current, segment)) {
      return undefined;
    }

    current = current[segment];
  }

  return current;
}

module.exports = {
  getNestedValue,
  splitDatabasePath,
};
