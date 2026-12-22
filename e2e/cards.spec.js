const { test, expect } = require("@playwright/test");
const { createRequire } = require("module");
const mongoose = createRequire(__dirname + "/../BiziK-Server/")("mongoose");

// Card forms, accounts and slow-server moments. The browser starts already signed in.
const API = "http://127.0.0.1:5800/api";
const stamp = Date.now();
const password = "Test1234pass";
const pixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const card = {
  business_name: "Flower Shop",
  business_desc: "Fresh flowers",
  business_adress: "2 Test Street, Haifa",
  business_phone: "0501234567",
  business_image: pixel,
};

// Another visitor address each time, so the tests do not use up the sign-up and login limits.
const from = () => ({ "X-Forwarded-For": `198.18.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` });
const join = (request, email, more) =>
  request.post(`${API}/register`, { headers: from(), data: { name: "Flora", email, password, biz: true, ...more } });
const login = (request, email) => request.post(`${API}/login`, { headers: from(), data: { email, password } });

let token;
test.beforeAll(async ({ request }) => {
  token = (await (await join(request, `flora-${stamp}@example.com`)).json()).token;
});
const add = (request, more) =>
  request.post(`${API}/cards`, { headers: { Authorization: `Bearer ${token}` }, data: { ...card, ...more } });
const enter = (page, value = token) => page.addInitScript((t) => sessionStorage.setItem("token", t), value);

test.describe("API", () => {
  test("capital letters in an email are the same account, and old mixed-case accounts still sign in", async ({ request }) => {
    expect((await join(request, ` Mixed-${stamp}@Example.com `)).status()).toBe(201);
    expect((await login(request, `mixed-${stamp}@example.com`)).status()).toBe(200);
    expect((await login(request, `MIXED-${stamp}@example.com`)).status()).toBe(200);
    // Stored before emails were lowercased
    const db = await mongoose
      .createConnection(process.env.TEST_MONGO_URI || "mongodb://127.0.0.1:27017", { dbName: process.env.BIZIK_E2E_DB })
      .asPromise();
    await db.collection("users").updateOne({ email: `mixed-${stamp}@example.com` }, { $set: { email: `Mixed-${stamp}@Example.com` } });
    await db.close();
    expect((await login(request, `Mixed-${stamp}@Example.com`)).status()).toBe(200);
    expect((await login(request, `mixed-${stamp}@example.com`)).status()).toBe(200);
    expect((await join(request, `mixed-${stamp}@example.com`)).status()).toBe(400);
  });

  test("a card is saved without spaces around its details", async ({ request }) => {
    const saved = await add(request, { business_name: "  Bakery  ", business_phone: " 0501234567 " });
    expect(saved.status()).toBe(201);
    expect(await saved.json()).toMatchObject({ business_name: "Bakery", business_phone: "0501234567" });
  });

  test("the image must be a picture or an https address, a name has a limit", async ({ request }) => {
    for (const business_image of ["abc", "javascript:alert(1)", "data:text/html,x", "http://example.com/a.png"]) {
      const res = await add(request, { business_image });
      expect(res.status(), business_image).toBe(400);
      expect(await res.text()).toBe("The image must be a picture file or an https:// address");
    }
    expect((await add(request, { business_image: "https://example.com/a.png" })).status()).toBe(201);
    expect((await join(request, `long-${stamp}@example.com`, { name: "x".repeat(5000) })).status()).toBe(400);
  });
});

test("editing a card: a new picture can be uploaded, and the owner returns to My Cards", async ({ page, request }) => {
  const { _id } = await (await add(request, { business_name: "Edit Me" })).json();
  await enter(page);
  await page.goto(`/my-cards/edit/${_id}`);
  await expect(page.getByPlaceholder("Name")).toHaveValue("Edit Me");
  // The stored picture is thousands of letters; it is shown as a picture, not as text
  for (const input of await page.locator("input:not([type=file])").all()) expect(await input.inputValue()).not.toContain("data:");
  await expect(page.getByAltText("Business preview")).toBeVisible();
  await page.getByLabel("Image", { exact: false }).first().setInputFiles({
    name: "new.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'),
  });
  await page.getByRole("button", { name: "Edit Card" }).click();
  await expect(page).toHaveURL(/\/my-cards$/);
  await expect(page.getByAltText("Edit Me")).toHaveAttribute("src", /^data:image\/svg/);
});

test("new card: a big phone photo is accepted, a phone number may have dashes, an http address is explained", async ({ page }) => {
  await enter(page);
  await page.goto("/new-card");
  const photo = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 2400, height: 1800 });
    const context = canvas.getContext("2d");
    const image = context.createImageData(2400, 1800);
    for (let i = 0; i < image.data.length; i++) image.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
    context.putImageData(image, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.95).split(",")[1];
  });
  const buffer = Buffer.from(photo, "base64");
  expect(buffer.length).toBeGreaterThan(3_000_000);
  await page.getByPlaceholder("Business name").fill("Photo Card");
  await page.getByPlaceholder("Description").fill("Big photo");
  await page.getByPlaceholder("Address").fill("3 Test Street");
  await page.getByPlaceholder("Phone").fill("050-123 4567");

  await page.getByPlaceholder("Or paste an image URL").fill("http://example.com/a.png");
  await page.getByPlaceholder("Or paste an image URL").blur();
  await expect(page.getByText("Use an address that starts with https://")).toBeVisible();

  await page.locator("input[type=file]").setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer });
  await expect(page.getByAltText("Business preview")).toHaveAttribute("src", /^data:image\/webp/);
  await page.getByRole("button", { name: "Create Card" }).click();
  await expect(page).toHaveURL(/\/my-cards$/);
  await expect(page.getByRole("heading", { name: "Photo Card" })).toBeVisible();
  await expect(page.getByText("0501234567").first()).toBeVisible();
});

test("a sleeping server: sign-in says so and sends one request, my cards says so too", async ({ page }) => {
  let sent = 0;
  await page.route("**/api/login", async (route) => {
    sent++;
    await new Promise((r) => setTimeout(r, 4500));
    await route.fulfill({ json: { token } });
  });
  await page.route("**/api/cards/my-cards", async (route) => {
    await new Promise((r) => setTimeout(r, 4000));
    await route.fulfill({ json: [] });
  });
  await page.goto("/signin");
  await page.getByPlaceholder("Email").fill(`flora-${stamp}@example.com`);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page.locator("button[type=submit]")).toBeDisabled();
  await expect(page.getByText(/Waking up the free server/)).toBeVisible();
  await expect(page).toHaveURL(/\/all-cards$/);
  expect(sent).toBe(1);
  await page.goto("/my-cards");
  await expect(page.getByText(/Waking up the free server/)).toBeVisible();
});

test("the server is woken as soon as the home page opens", async ({ page }) => {
  const woken = page.waitForRequest(/\/api\/health$/, { timeout: 4000 });
  await page.goto("/");
  await woken;
});

test("an expired sign-in leads to the sign-in page instead of errors", async ({ page }) => {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  await enter(page, `${part({ alg: "HS256" })}.${part({ _id: "1", biz: true, exp: 1700000000 })}.x`);
  await page.goto("/my-cards");
  await expect(page).toHaveURL(/\/signin$/);
  await page.goto("/all-cards");
  await expect(page.getByRole("link", { name: "Login" }).first()).toBeVisible();
});

test("a sign-in the server refuses leads to the sign-in page with a reason", async ({ page }) => {
  // Still valid by its date, but the signature is wrong (the same answer as for one that has just expired)
  await page.goto("/about");
  await page.evaluate((t) => sessionStorage.setItem("token", t), token.replace(/.{8}$/, "AAAAAAAA"));
  await page.goto("/my-cards");
  await expect(page).toHaveURL(/\/signin$/);
  await expect(page.getByText("Please sign in to continue")).toBeVisible();
});

test("editing an older card whose picture the site cannot show says what is wrong", async ({ page }) => {
  await enter(page);
  await page.route("**/api/cards/old", (route) => route.fulfill({ json: { ...card, _id: "old", business_image: "http://example.com/a.png" } }));
  await page.goto("/my-cards/edit/old");
  await page.getByPlaceholder("Business name").fill("New name");
  await expect(page.getByText("Use an address that starts with https://")).toBeVisible();
});

test("a page file that keeps failing slowly does not reload forever", async ({ page }) => {
  await page.clock.install();
  let asked = 0;
  await page.route(/assets\/Allcards.*js/, async (route) => {
    if (++asked < 6) await page.clock.fastForward(20000); // longer than any short time limit
    await route.abort();
  });
  await page.goto("/all-cards").catch(() => {}); // interrupted by the reload
  await page.waitForTimeout(3000);
  expect(asked).toBeLessThan(4);
});

test("a tab left open during a release loads the new version instead of a blank page", async ({ page }) => {
  await page.goto("/");
  let gone = true;
  await page.route(/assets\/Allcards.*js/, (route) => (gone ? ((gone = false), route.fulfill({ contentType: "text/html", body: "<p>" })) : route.continue()));
  await page.getByRole("link", { name: "Browse cards" }).click();
  await expect(page.getByRole("heading", { name: "All BiziK Cards" })).toBeVisible();
});

test("the QR window is a dialog: it takes the focus and Escape closes it", async ({ page, request }) => {
  await add(request);
  await page.goto("/all-cards");
  await page.getByRole("button", { name: "Share via QR code" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test.describe("phone width", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("the closed menu cannot be reached with the keyboard, and the button says if it is open", async ({ page }) => {
    await page.goto("/all-cards");
    const button = page.getByRole("button", { name: "Toggle menu" });
    const link = page.getByRole("link", { name: "Register" });
    await expect(button).toHaveAttribute("aria-expanded", "false");
    await expect(link).toHaveCount(0);
    await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(link).toBeVisible();
  });
});
