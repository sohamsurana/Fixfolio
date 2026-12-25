import { expect, test, type Page } from "@playwright/test";
import { createAccount, login } from "./helpers";

const root = (page: Page) => page.locator("html");
const background = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const dark = "rgb(11, 17, 32)";
const light = "rgb(248, 250, 252)";

test("the theme follows the device until someone chooses, and the choice is kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const picker = page.getByRole("contentinfo").getByRole("radiogroup", { name: "Theme" });
  await expect(picker.getByRole("radio", { name: "Same as device" })).toBeChecked();
  expect(await background(page)).toBe(dark);
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root(page)).toHaveAttribute("data-theme", "light");
  expect(await background(page)).toBe(light);

  await picker.getByTitle("Dark").click();
  expect(await background(page)).toBe(dark);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0b1120");
  await page.goto("/login");
  expect(await background(page)).toBe(dark);
  await page.goto("/pricing");
  await expect(picker.getByRole("radio", { name: "Dark" })).toBeChecked();
  await page.emulateMedia({ media: "print" });
  expect(await background(page)).toBe(light);
});

test("a dark page is dark before its code has loaded", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.route(/\/_next\/static\/.*\.js/, (route) => route.abort());
  await page.goto("/");
  expect(await background(page)).toBe(dark);
});

test("the theme can be changed from inside the app, and other tabs follow", async ({ page, context, isMobile }) => {
  await login(page, (await createAccount()).email);
  await page.goto("/dashboard");
  const other = await context.newPage();
  await other.goto("/assets");
  if (isMobile) await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("radiogroup", { name: "Theme" }).getByTitle("Dark").click();
  expect(await background(page)).toBe(dark);
  await expect(root(other)).toHaveAttribute("data-theme", "dark");
});
