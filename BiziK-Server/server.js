const express = require("express");
const mongoose = require("mongoose");
require("dotenv").config();
const logger = require("./middlewares/logger");
const app = express();
// On Render (seen in the request log): visitor -> Cloudflare -> Render load balancer -> local
// proxy -> app, so the visitor is three hops back. With 1 every visitor looked like the load
// balancer (one shared counter); with 2 like Cloudflare (a new counter almost every request).
app.set("trust proxy", 3);
const PORT = process.env.PORT || 8000;
const cors = require("cors");
const helmet = require("helmet");

// Importing Routes
const register = require("./routes/register");
const login = require("./routes/login");
const profile = require("./routes/profile");
const card = require("./routes/card");

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));
app.use(logger);
// The API only serves JSON, so cross-origin reads are allowed (CORS below decides who may call it).
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN
      ? process.env.CLIENT_ORIGIN.split(",").map((value) => value.trim())
      : true,
    // The card list's total; browsers hide custom headers from other origins unless listed
    exposedHeaders: ["X-Total-Count"],
  })
);

// EndPoints
app.use("/api/register", register);
app.use("/api/login", login);
app.use("/api/profile", profile);
app.use("/api/cards", card);
// Lets the client and uptime checks see whether the database is reachable
app.get("/api/health", (req, res) =>
  res.json({ ok: true, db: mongoose.connection.readyState === 1 })
);

// Connect to MongoDB
if (require.main === module) {
  mongoose
    .connect(process.env.db || process.env.MONGO_URI, {
      // Own database name, so several apps can share one free cluster
      dbName: process.env.DB_NAME || "bizik",
    })
    .then(() => console.log("Connected To MongoDB"))
    .catch((err) => {
      // The driver does not try again after a failed start; stopping lets the host start the server again
      console.log("Cannot connect to MongoDB:", err.message);
      process.exit(1);
    });
}

module.exports = app;

if (require.main === module) {
  app.listen(PORT, () => console.log("Server Connected to port" + PORT));
}
