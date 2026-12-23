const { test, expect } = require("@playwright/test");

// Slow answers that arrive after the visitor has moved on must not show, save or keep the wrong card.
const API = "http://127.0.0.1:5800/api";
const stamp = Date.now();
const pixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const card = {
  business_desc: "Fresh every day",
  business_adress: "2 Test Street, Haifa",
  business_phone: "0501234567",
  business_image: pixel,
};
let token, first, second;

test.beforeEach(async ({ page, request }, info) => {
  const joined = await request.post(`${API}/register`, {
    headers: { "X-Forwarded-For": `198.19.${info.workerIndex % 250}.${Math.floor(Math.random() * 250)}` },
    data: { name: "Flora", email: `late-${stamp}-${info.testId}-${info.retry}@example.com`, password: "Test1234pass", biz: true },
  });
  token = (await joined.json()).token;
  const add = async (business_name, business_adress) =>
    (await request.post(`${API}/cards`, { headers: { Authorization: `Bearer ${token}` }, data: { ...card, business_name, business_adress } })).json();
  first = await add("Bakery", "1 Bread Street");
  second = await add("Flowers", "2 Rose Street");
  await page.addInitScript((t) => sessionStorage.setItem("token", t), token);
  // Each test is its own visitor: the server allows ten sign-ins in a quarter of an hour
  await page.setExtraHTTPHeaders({ "X-Forwarded-For": `198.19.${info.workerIndex % 250}.${Math.floor(Math.random() * 250)}` });
});

// Keeps the first matching answer back until the returned function is called
const hold = async (page, method, path) => {
  let release, taken;
  const gate = new Promise((resolve) => (release = resolve));
  await page.route(`**/api${path}`, async (route) => {
    if (taken || route.request().method() !== method) return route.fallback();
    taken = true;
    const response = await route.fetch();
    await gate;
    await route.fulfill({ response });
  });
  return async () => {
    const answer = page.waitForResponse((r) => r.request().method() === method && r.url().includes(`/api${path}`));
    release();
    await (await answer).finished();
    await page.waitForTimeout(300);
  };
};
const edit = (page, { _id }) => page.locator(`a[href$="edit/${_id}"]`).click();
const myCards = (page) => page.locator('a[href="/my-cards"]:visible').last().click();
const name = (page) => page.getByPlaceholder("Business name");
const tokenIn = (page) => page.evaluate(() => sessionStorage.getItem("token"));
const fillThird = async (page) => {
  await name(page).fill("Third");
  await page.getByPlaceholder("Description").fill("Third card");
  await page.getByPlaceholder("Address").fill("3 Test Street");
  await page.getByPlaceholder("Phone").fill("0501234567");
  await page.getByPlaceholder("Or paste an image URL").fill("https://example.com/a.png");
};

test("going back from one edit form to another shows and saves the right card", async ({ page, request }) => {
  await page.goto("/my-cards");
  await edit(page, first);
  await expect(name(page)).toHaveValue("Bakery");
  await myCards(page);
  await edit(page, second);
  await expect(name(page)).toHaveValue("Flowers");
  await page.evaluate(() => window.history.go(-2));
  await expect(page).toHaveURL(new RegExp(first._id));
  await expect(name(page)).toHaveValue("Bakery");
  await page.getByPlaceholder("Description").fill("New text");
  await page.getByRole("button", { name: "Edit Card" }).click();
  await expect(page).toHaveURL(/\/my-cards$/);
  const saved = await (await request.get(`${API}/cards/${first._id}`, { headers: { Authorization: token } })).json();
  expect(saved).toMatchObject({ business_name: "Bakery", business_adress: "1 Bread Street", business_desc: "New text" });
});

test("a slow save does not close the form of the next card", async ({ page }) => {
  await page.goto("/my-cards");
  await edit(page, first);
  await expect(name(page)).toHaveValue("Bakery");
  await page.getByPlaceholder("Description").fill("New text");
  const release = await hold(page, "PUT", `/cards/${first._id}`);
  await page.getByRole("button", { name: "Edit Card" }).click();
  await myCards(page);
  await edit(page, second);
  await expect(name(page)).toHaveValue("Flowers");
  await name(page).fill("Half typed");
  await release();
  await expect(page).toHaveURL(new RegExp(second._id));
  await expect(name(page)).toHaveValue("Half typed");
});

test("a slow new card does not close the form opened after it", async ({ page }) => {
  await page.goto("/new-card");
  await fillThird(page);
  const release = await hold(page, "POST", "/cards");
  await page.getByRole("button", { name: "Create Card" }).click();
  await myCards(page);
  await edit(page, second);
  await expect(name(page)).toHaveValue("Flowers");
  await name(page).fill("Half typed");
  await release();
  await expect(name(page)).toHaveValue("Half typed");
});

test("two cards deleted one after the other are both gone", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto("/my-cards");
  const remove = ({ _id }) => page.locator(`a[href$="edit/${_id}"] + button`).click();
  const title = (text) => page.getByRole("heading", { name: text });
  const releaseFirst = await hold(page, "DELETE", `/cards/${first._id}`);
  // The server gets to the second one only after the list was read again
  let deleteSecond;
  await page.route(`**/api/cards/${second._id}`, async (route) => {
    if (route.request().method() === "DELETE") await new Promise((resolve) => (deleteSecond = resolve));
    await route.fallback();
  });
  await remove(first);
  await remove(second);
  await releaseFirst();
  const done = page.waitForResponse((r) => r.request().method() === "DELETE" && r.url().endsWith(second._id));
  deleteSecond();
  await done;
  await expect(title("Bakery")).toHaveCount(0);
  await expect(title("Flowers")).toHaveCount(0);
  await expect(page.getByText("No cards have been added yet.")).toBeVisible();
});

test("while a picture is being read no other can be chosen", async ({ page }) => {
  await page.goto("/new-card");
  await page.evaluate(() => {
    const read = window.createImageBitmap;
    window.createImageBitmap = async (file) => {
      await new Promise((resolve) => (window.pictureRead = resolve));
      return read(file);
    };
  });
  const input = page.locator("input[type=file]");
  await input.setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from(pixel.split(",")[1], "base64") });
  await expect(input).toBeDisabled();
  await page.waitForFunction(() => window.pictureRead);
  await page.evaluate(() => window.pictureRead());
  await expect(page.getByAltText("Business preview")).toBeVisible();
  await expect(input).toBeEnabled();
});

test("a saved form closes also when its address ends with a slash", async ({ page }) => {
  await page.goto("/new-card/");
  await fillThird(page);
  await page.getByRole("button", { name: "Create Card" }).click();
  await expect(page).toHaveURL(/\/my-cards$/);
  await expect(page.getByRole("heading", { name: "Third" })).toHaveCount(1);
  await page.goto(`/my-cards/edit/${first._id}/`);
  await expect(name(page)).toHaveValue("Bakery");
  await page.getByPlaceholder("Description").fill("New text");
  await page.getByRole("button", { name: "Edit Card" }).click();
  await expect(page).toHaveURL(/\/my-cards$/);
});

test("a slow new card does not close a second new-card form", async ({ page }) => {
  await page.goto("/new-card");
  await fillThird(page);
  const release = await hold(page, "POST", "/cards");
  await page.getByRole("button", { name: "Create Card" }).click();
  await myCards(page);
  // The first form has to be gone: a slower browser still shows it for a moment
  await expect(page.getByRole("heading", { level: 1, name: "My BiziK Cards" })).toBeVisible();
  await page.locator('a[href="/new-card"]:visible').first().click();
  await name(page).fill("Half typed");
  await release();
  await expect(page).toHaveURL(/\/new-card$/);
  await expect(name(page)).toHaveValue("Half typed");
});

test("a slow save does not close the same card opened again", async ({ page }) => {
  await page.goto("/my-cards");
  await edit(page, first);
  await expect(name(page)).toHaveValue("Bakery");
  await page.getByPlaceholder("Description").fill("New text");
  const release = await hold(page, "PUT", `/cards/${first._id}`);
  await page.getByRole("button", { name: "Edit Card" }).click();
  await myCards(page);
  await edit(page, first);
  await expect(page.getByPlaceholder("Description")).toHaveValue("New text");
  await name(page).fill("Half typed");
  await release();
  await expect(page).toHaveURL(new RegExp(first._id));
  await expect(name(page)).toHaveValue("Half typed");
});

test("a slow sign-in or sign-up does not close the form opened after it", async ({ page }, info) => {
  const email = page.getByPlaceholder("Email", { exact: true });
  const mine = `late-${stamp}-${info.testId}-${info.retry}@example.com`;
  const next = `next-${Date.now()}@example.com`; // the part before the @ may be 64 letters long
  const type = async (address) => {
    await email.fill(address);
    await page.getByPlaceholder("Password").fill("Test1234pass");
  };
  await page.goto("/signin");
  await type(mine);
  const signedIn = await hold(page, "POST", "/login");
  await page.getByRole("button", { name: "Login" }).click();
  await page.getByRole("link", { name: "Click here to Register" }).click();
  await expect(page.getByRole("button", { name: "Register" })).toBeVisible();
  await type(next);
  await signedIn();
  await expect(page).toHaveURL(/\/signup$/);
  await expect(email).toHaveValue(next);
  await expect(page.getByText("nice to meet you")).toHaveCount(0);
  await page.getByPlaceholder("Name...").fill("Flora");
  const signedUp = await hold(page, "POST", "/register");
  await page.getByRole("button", { name: "Register" }).click();
  await page.getByRole("link", { name: "Click to Login" }).click();
  await expect(page.getByRole("button", { name: "Login" })).toBeVisible();
  await email.fill("half@typed");
  await page.evaluate(() => sessionStorage.removeItem("token"));
  await signedUp();
  await expect(page).toHaveURL(/\/signin$/);
  await expect(email).toHaveValue("half@typed");
  await expect(page.getByText("Your account was created. You can sign in now.")).toBeVisible();
  expect(await tokenIn(page)).toBeNull();
});

test("a sign-in answered after the visitor left does not sign in halfway", async ({ page }, info) => {
  await page.goto("/signin");
  await page.evaluate(() => sessionStorage.removeItem("token"));
  await page.getByPlaceholder("Email").fill(`late-${stamp}-${info.testId}-${info.retry}@example.com`);
  await page.getByPlaceholder("Password").fill("Test1234pass");
  const answer = await hold(page, "POST", "/login");
  await page.getByRole("button", { name: "Login" }).click();
  await page.getByRole("link", { name: "BiziK home" }).click();
  await page.getByRole("link", { name: "About BiziK" }).first().click();
  await expect(page).toHaveURL(/\/about$/);
  await answer();
  await expect(page.getByText("nice to meet you")).toHaveCount(0);
  expect(await tokenIn(page)).toBeNull();
  await expect(page.locator('a[href="/signin"]:visible').first()).toBeVisible();
});

test("a slow sign-in to one account does not replace the next one", async ({ page, request }, info) => {
  const mine = `late-${stamp}-${info.testId}-${info.retry}@example.com`;
  const other = `other-${Date.now()}@example.com`;
  await request.post(`${API}/register`, {
    headers: { "X-Forwarded-For": `198.19.${info.workerIndex % 250}.${Math.floor(Math.random() * 250)}` },
    data: { name: "Second", email: other, password: "Test1234pass", biz: false },
  });
  const signIn = async (address) => {
    await page.getByPlaceholder("Email").fill(address);
    await page.getByPlaceholder("Password").fill("Test1234pass");
    await page.getByRole("button", { name: "Login" }).click();
  };
  await page.goto("/signin");
  await page.evaluate(() => sessionStorage.removeItem("token"));
  const answer = await hold(page, "POST", "/login");
  await signIn(mine);
  await page.getByRole("link", { name: "Click here to Register" }).click();
  await page.getByRole("link", { name: "Click to Login" }).click();
  await expect(page.getByRole("button", { name: "Login" })).toBeVisible();
  await signIn(other);
  await expect(page).toHaveURL(/\/all-cards$/);
  const second = await tokenIn(page);
  await answer();
  expect(await tokenIn(page)).toBe(second);
});

test("messages about a saved or failed card carry its name", async ({ page }) => {
  await page.goto(`/my-cards/edit/${first._id}`);
  await expect(name(page)).toHaveValue("Bakery");
  await page.getByPlaceholder("Description").fill("New text");
  await page.route(`**/api/cards/${first._id}`, (route) => (route.request().method() === "PUT" ? route.abort() : route.fallback()));
  await page.getByRole("button", { name: "Edit Card" }).click();
  await expect(page.getByText("Bakery: Cannot connect to the server. Please try again.")).toBeVisible();
  await page.unroute(`**/api/cards/${first._id}`);
  await page.getByRole("button", { name: "Edit Card" }).click();
  await expect(page.getByText("Bakery was saved")).toBeVisible();
});
