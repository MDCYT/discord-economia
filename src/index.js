const fs = require("node:fs");
const path = require("node:path");

const routesDir = path.join(__dirname, "routes");
const routeFiles = fs.readdirSync(routesDir).filter((file) => file.endsWith(".js"));
const route = {};

for (const file of routeFiles) {
    const name = path.basename(file, ".js");
    route[name] = require(path.join(routesDir, file));
}

module.exports = route;