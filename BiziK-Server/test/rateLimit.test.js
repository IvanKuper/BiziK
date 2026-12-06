const test = require("node:test");
const assert = require("node:assert");

process.env.secretKey = "test-secret";
const app = require("../server");
let server, base;

test.before(async () => {
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}/api/login`;
});
test.after(() => server.close());

// An empty body fails validation (400) after the limiter has counted the attempt.
const attempt = (url, ip) =>
  fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: "{}",
  }).then((r) => r.status);

test("a query string does not reset the login attempt counter", async () => {
  const statuses = [];
  for (let i = 0; i < 11; i++) statuses.push(await attempt(`${base}?try=${i}`, "203.0.113.1"));
  assert.equal(statuses.at(-1), 429, statuses.join(","));
});

test("behind the host's proxy each visitor has their own counter", async () => {
  for (let i = 0; i < 11; i++) await attempt(base, "203.0.113.2");
  assert.equal(await attempt(base, "203.0.113.2"), 429);
  assert.equal(await attempt(base, "198.51.100.7"), 400);
});
