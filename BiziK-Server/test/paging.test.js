const test = require("node:test");
const assert = require("node:assert");

process.env.secretKey = "test-secret";
const { Card } = require("../models/Card");

// Records what the route asks the database for.
let asked;
Card.find = (filter = {}) => {
  asked = { filter };
  const query = Promise.resolve([{ business_name: "Cafe" }]);
  for (const step of ["select", "sort", "skip", "limit"])
    query[step] = (value) => ((asked[step] = value), query);
  return query;
};
Card.countDocuments = async (filter) => ((asked.counted = filter), 30);
const app = require("../server");
let server, base;

test.before(async () => {
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}/api/cards`;
});
test.after(() => server.close());

test("?page returns one page of 12 in a stable order, with the total in a header the client may read", async () => {
  const res = await fetch(`${base}?page=2`, { headers: { origin: "http://client.test" } });
  assert.equal(res.status, 200);
  assert.deepEqual([asked.sort, asked.skip, asked.limit], [{ _id: 1 }, 12, 12]);
  assert.equal(res.headers.get("x-total-count"), "30");
  assert.match(res.headers.get("access-control-expose-headers"), /x-total-count/i);
  assert.match(asked.select, /-user_id/);
});

test("a bad page number means the first page", async () => {
  await fetch(`${base}?page=-3`);
  assert.equal(asked.skip, 0);
});

test("?q searches name, description and address as plain text, ignoring case", async () => {
  await fetch(`${base}?page=1&q=${encodeURIComponent("a.b(")}`);
  const fields = asked.filter.$or.map((clause) => Object.keys(clause)[0]);
  assert.deepEqual(fields, ["business_name", "business_desc", "business_adress"]);
  const match = asked.filter.$or[0].business_name;
  assert.ok(match.test("xA.B(y"));
  assert.ok(!match.test("axb("));
  assert.deepEqual(asked.counted, asked.filter);
});

test("a q that is not a string is ignored", async () => {
  const res = await fetch(`${base}?page=1&q[$ne]=1`);
  assert.equal(res.status, 200);
  assert.deepEqual(asked.filter, {});
});

test("without ?page every card is returned, as older clients expect", async () => {
  const res = await fetch(base);
  assert.equal(res.status, 200);
  assert.equal(asked.limit, undefined);
});
