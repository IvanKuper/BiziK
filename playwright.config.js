const { defineConfig } = require("@playwright/test");

// Two real servers, on their own ports: the API against a throw-away MongoDB database (dropped afterwards),
// and the built client. Build the client first with REACT_APP_API=http://127.0.0.1:5800/api/ (works for the
// Create React App build and the Vite build alike). reuseExistingServer is off on purpose: a server that is
// already running could be pointed at real data.
process.env.BIZIK_E2E_DB ||= `bizik_e2e_${Date.now()}`;
const MONGO_URI = process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017";

module.exports = defineConfig({
  testDir: "e2e",
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  globalTeardown: "./e2e/teardown.js",
  use: { baseURL: "http://127.0.0.1:5801", trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: [
    {
      command: "node BiziK-Server/server.js",
      cwd: ".",
      url: "http://127.0.0.1:5800/api/health",
      reuseExistingServer: false,
      timeout: 60000,
      env: { PORT: "5800", MONGO_URI, DB_NAME: process.env.BIZIK_E2E_DB, secretKey: "e2e-secret-not-for-production" },
    },
    { command: "node e2e/serve-client.js", url: "http://127.0.0.1:5801/", reuseExistingServer: false, timeout: 30000 },
  ],
});
