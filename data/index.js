const { createJsonStore } = require("./json-store");
const { createMongoStore } = require("./mongo-store");
const { createMySqlStore } = require("./mysql-store");

function createDataStore({ rootDir }) {
  const provider = String(process.env.DB_PROVIDER || "json").trim().toLowerCase();

  if (provider === "mongodb") {
    const store = createMongoStore();
    return { ...store, providerName: "mongodb" };
  }

  if (provider === "mysql") {
    const store = createMySqlStore();
    return { ...store, providerName: "mysql" };
  }

  const store = createJsonStore({ rootDir });
  return { ...store, providerName: "json" };
}

module.exports = { createDataStore };
