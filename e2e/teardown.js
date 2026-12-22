const { createRequire } = require("module");

// Drops only the throw-away database this run created.
module.exports = async function globalTeardown() {
  const name = process.env.BIZIK_E2E_DB;
  if (!name || !name.startsWith("bizik_e2e_")) return;
  const mongoose = createRequire(__dirname + "/../BiziK-Server/")("mongoose");
  const conn = await mongoose.createConnection(process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017", { dbName: name }).asPromise();
  await conn.dropDatabase();
  await conn.close();
};
