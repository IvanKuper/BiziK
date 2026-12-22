const { test, expect } = require("@playwright/test");

// Works against the built client whatever tool built it (Create React App or Vite): the tests only
// use what a visitor sees (labels, placeholders, buttons), never build-specific details.
const stamp = Date.now();
const biz = { name: "Biz Owner", email: `biz-${stamp}@example.com`, password: "Test1234pass" };
const plain = { name: "Plain Visitor", email: `plain-${stamp}@example.com`, password: "Test1234pass" };
const card = {
  name: `Cafe Test ${stamp}`,
  desc: "Best coffee in the test suite",
  address: "1 Test Street, Haifa",
  phone: "050-123 4567",
  image: "http://127.0.0.1:5801/favicon.ico",
};

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Only the local client and API are needed: fonts and anything else outside are blocked.
  await page.route((url) => !["127.0.0.1", "localhost"].includes(url.hostname), (route) => route.abort());
});

const toast = (page, text) => expect(page.locator(".Toastify")).toContainText(text);

async function signUp(page, user, { isBiz }) {
  await page.goto("/signup");
  await page.getByPlaceholder("Name...").fill(user.name);
  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByPlaceholder("Password").fill(user.password);
  if (isBiz) await page.getByLabel("I'm a business and want to create cards").check();
  await page.getByRole("button", { name: "Register" }).click();
}

async function signIn(page, user, password = user.password) {
  await page.goto("/signin");
  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Login" }).click();
  if (password === user.password) await expect(page).toHaveURL(/\/all-cards$/);
}

test.describe.configure({ mode: "serial" });

test("home page loads with its menu and no script errors", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Create free account" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await page.getByRole("link", { name: "Browse cards" }).click();
  await expect(page).toHaveURL(/\/all-cards$/);
  await page.goBack();
  await page.getByRole("link", { name: /About BiziK/i }).first().click();
  await expect(page).toHaveURL(/\/about$/);
  expect(errors).toEqual([]);
});

test("sign-up: the Register button stays off until the form is valid, a weak password is explained", async ({ page }) => {
  await page.goto("/signup");
  const register = page.getByRole("button", { name: "Register" });
  await expect(register).toBeDisabled();
  await page.getByPlaceholder("Name...").fill("A");
  await page.getByPlaceholder("Email").fill("not-an-email");
  await page.getByPlaceholder("Password").fill("onlyletters");
  await page.getByPlaceholder("Password").blur();
  await expect(page.getByText("Password must include a letter and a number")).toBeVisible();
  await expect(register).toBeDisabled();
});

test("a business signs up and lands on the new card page", async ({ page }) => {
  await signUp(page, biz, { isBiz: true });
  await toast(page, "You Registered Successfully!");
  await expect(page).toHaveURL(/\/new-card$/);
  await expect(page.getByRole("button", { name: "Say Bye" }).first()).toBeVisible();
});

test("signing up with the same email again is refused", async ({ page }) => {
  await signUp(page, biz, { isBiz: true });
  await expect(page.locator(".Toastify__toast--error")).toBeVisible();
  await expect(page).toHaveURL(/\/signup$/);
});

test("a visitor who is not a business cannot open the new card page", async ({ page }) => {
  await signUp(page, plain, { isBiz: false });
  await toast(page, "You Registered Successfully!");
  await expect(page).toHaveURL(/\/all-cards$/);
  await page.goto("/new-card");
  await expect(page).not.toHaveURL(/\/new-card$/);
});

test("signed out, my cards sends the visitor away; unknown addresses go home", async ({ page }) => {
  await page.goto("/my-cards");
  await expect(page).not.toHaveURL(/\/my-cards$/);
  await page.goto("/no/such/page");
  await expect(page).toHaveURL(/127\.0\.0\.1:5801\/$/);
});

test("login: wrong password is refused, right one welcomes the user, Say Bye signs out", async ({ page }) => {
  await signIn(page, biz, "Wrong1234pass");
  await expect(page.locator(".Toastify__toast--error")).toBeVisible();
  await expect(page).toHaveURL(/\/signin$/);

  await page.getByPlaceholder("Password").fill(biz.password);
  await page.getByRole("button", { name: "Login" }).click();
  await toast(page, "Hi, nice to meet you!");
  await expect(page).toHaveURL(/\/all-cards$/);

  await page.getByRole("button", { name: "Say Bye" }).first().click();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();
  await page.goto("/my-cards");
  await expect(page).not.toHaveURL(/\/my-cards$/);
});

test("a business adds a card; it shows in the list with a working call link", async ({ page }) => {
  await signIn(page, biz);
  await page.goto("/new-card");
  const create = page.getByRole("button", { name: "Create Card" });
  await expect(create).toBeDisabled();
  await page.getByPlaceholder("Business name").fill(card.name);
  await page.getByPlaceholder("Description").fill(card.desc);
  await page.getByPlaceholder("Address").fill(card.address);
  await page.getByPlaceholder("Phone").fill("123");
  await page.getByPlaceholder("Or paste an image URL").fill(card.image);
  await page.getByPlaceholder("Phone").blur();
  await expect(page.getByText("Enter a valid Israeli phone number")).toBeVisible();
  await page.getByPlaceholder("Phone").fill(card.phone.replace(/[ -]/g, ""));
  await expect(create).toBeEnabled();
  await expect(page.getByRole("heading", { name: card.name })).toBeVisible(); // live preview
  await create.click();
  await toast(page, "Card Added Successfully!");
  await expect(page).toHaveURL(/\/my-cards$/);
  await expect(page.getByRole("heading", { name: card.name })).toBeVisible();

  await page.goto("/all-cards");

  const item = page.locator("div", { has: page.getByRole("heading", { name: card.name }) }).last();
  await expect(page.getByRole("heading", { name: card.name })).toBeVisible();
  await expect(page.getByText(card.desc)).toBeVisible();
  await expect(page.getByText(card.address)).toBeVisible();
  await expect(item.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:0501234567");
});

test("the card list can be searched, and the QR button opens a QR code with a Close button", async ({ page }) => {
  await page.goto("/all-cards");
  await expect(page.getByRole("heading", { name: card.name })).toBeVisible();
  const search = page.getByLabel("Search cards");
  await search.fill("nothing-like-this-xyz");
  await expect(page.getByRole("heading", { name: card.name })).toHaveCount(0);
  await search.fill("coffee");
  await expect(page.getByRole("heading", { name: card.name })).toBeVisible();

  await page.getByRole("button", { name: "Share via QR code" }).first().click();
  await expect(page.getByRole("heading", { level: 3, name: card.name })).toBeVisible();
  await expect(page.getByText("tel:0501234567")).toBeVisible(); // the QR code dials the same number as the Call button
  await page.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "Close" })).toHaveCount(0);
});

test("my cards: the owner edits a card, then deletes it", async ({ page }) => {
  await signIn(page, biz);
  await page.goto("/my-cards");
  await expect(page.getByRole("heading", { name: card.name })).toBeVisible();
  await page.getByRole("link", { name: "Edit card" }).first().click();
  await expect(page.getByRole("heading", { name: /Edit BizCard/ })).toBeVisible();
  await page.getByPlaceholder("Description").fill("Updated by the test");
  await page.getByRole("button", { name: "Edit Card" }).click();
  await toast(page, "Done!");
  await expect(page.getByText("Updated by the test")).toBeVisible();

  await page.goto("/my-cards");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete card" }).first().click();
  await toast(page, "Deleted!");
  await expect(page.getByRole("heading", { name: card.name })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe("phone width", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("home and sign-in fit the screen", async ({ page }) => {
    for (const path of ["/", "/signin", "/all-cards"]) {
      await page.goto(path);
      await expect(page.locator("body")).toBeVisible();
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(wide, `${path} is wider than the phone`).toBeLessThanOrEqual(1);
    }
  });
});
