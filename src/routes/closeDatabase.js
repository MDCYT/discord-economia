module.exports = function closeDatabase() {
  return require("../db").close();
};
