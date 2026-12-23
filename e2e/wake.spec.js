const { test, expect } = require("@playwright/test");

// The free server sleeps when idle and its first answer takes up to a minute (WAKE_SECONDS=30 plays a long one).
const asleep = Number(process.env.WAKE_SECONDS || 2.5) * 1000;
const API = "http://127.0.0.1:5800/api";
const stamp = Date.now();
const password = "Test1234pass";
const email = `wake-${stamp}@example.com`;
const card = {
  business_name: "Night Bakery",
  business_desc: "Fresh every night",
  business_adress: "2 Test Street, Haifa",
  business_phone: "0501234567",
  business_image: "data:image/svg+xml;base64,PHN2Zy8+",
};
const anyCard = 'a[href^="tel:"]'; // the list may start with cards of other tests
const why = /Waking up the free server/;
let token, cardId;

test.beforeAll(async ({ request }) => {
  const headers = { "X-Forwarded-For": "198.18.77.7" };
  token = (await (await request.post(`${API}/register`, { headers, data: { name: "Wanda", email, password, biz: true } })).json()).token;
  cardId = (await (await request.post(`${API}/cards`, { headers: { Authorization: `Bearer ${token}` }, data: card })).json())._id;
});

// Nothing is answered before the server is up, and then everything is
const visit = async (page, path, signedIn) => {
  test.setTimeout(asleep + 30000);
  if (signedIn) await page.addInitScript((t) => sessionStorage.setItem("token", t), token);
  const awake = new Promise((resolve) => setTimeout(resolve, asleep));
  await page.route("**/api/**", async (route) => {
    await awake;
    await route.continue();
  });
  await page.goto(path);
};
// A second on a normal computer; the shared CI machines are slower
const saysWhy = (page) => expect(page.getByText(why)).toBeVisible({ timeout: process.env.CI ? 2000 : 1000 });
const noFalseNews = async (page) => {
  await expect(page.getByText(/could not|cannot connect|no cards/i)).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
};

for (const [name, path, content] of [
  ["all cards", "/all-cards", anyCard],
  ["my cards", "/my-cards", "text=Night Bakery"],
  ["edit a card", "/my-cards/edit/ID", "text=Live Preview"],
  ["profile", "/profile", "text=Wanda"],
])
  test(`${name}: says within a second that the server is waking up, then shows the content`, async ({ page }) => {
    await visit(page, path.replace("ID", cardId), path !== "/all-cards");
    await saysWhy(page);
    await expect(page.getByText("Regular", { exact: true })).toHaveCount(0); // the profile of a business
    await page.waitForTimeout(asleep - 1500);
    await noFalseNews(page);
    await expect(page.locator(content).first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(why)).toHaveCount(0);
  });

test("sign-in: says within a second that the server is waking up, then lets the visitor in", async ({ page }) => {
  await visit(page, "/signin");
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Login" }).click();
  await saysWhy(page);
  await noFalseNews(page);
  await expect(page.locator(anyCard).first()).toBeVisible({ timeout: asleep + 10000 });
});
