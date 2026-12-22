const test = require("node:test");
const assert = require("node:assert");
const { spawn } = require("node:child_process");
const path = require("node:path");

test("without a database at start the server stops, so the host starts it again", { timeout: 40000 }, async () => {
  const server = spawn(process.execPath, ["server.js"], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: "0", db: "mongodb://127.0.0.1:1/?serverSelectionTimeoutMS=300", secretKey: "test" },
    stdio: "ignore",
  });
  const code = await Promise.race([
    new Promise((r) => server.once("exit", r)),
    new Promise((r) => setTimeout(r, 25000, "still running")),
  ]);
  server.kill();
  assert.equal(code, 1);
});
