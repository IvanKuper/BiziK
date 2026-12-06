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

test("a query string, case or trailing slash does not reset the login attempt counter", async () => {
  const urls = [base, base + "/", base.replace("/login", "/LOGIN")];
  const statuses = [];
  for (let i = 0; i < 11; i++) statuses.push(await attempt(`${urls[i % 3]}?try=${i}`, "203.0.113.1"));
  // Limit is 10 per 15 minutes; an empty body fails validation (400) after being counted.
  assert.deepEqual(statuses, [...Array(10).fill(400), 429]);
});

test("behind the host's proxy each visitor has their own counter", async () => {
  for (let i = 0; i < 11; i++) await attempt(base, "203.0.113.2");
  assert.equal(await attempt(base, "203.0.113.2"), 429);
  assert.equal(await attempt(base, "198.51.100.7"), 400);
});

// On Render the chain is visitor -> Cloudflare -> Render proxy -> app, and Cloudflare's
// address changes from request to request. The visitor is the second hop from the end.
test("a visitor seen through changing Cloudflare addresses keeps one counter", async () => {
  const statuses = [];
  for (let i = 0; i < 11; i++)
    statuses.push(await attempt(base, `10.0.0.${i}, 203.0.113.50, 104.16.0.${i}`));
  assert.equal(statuses.at(-1), 429, statuses.join(","));
});
