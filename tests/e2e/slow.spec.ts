import { expect, test, type Page } from "@playwright/test";
import { addDays, todayInIndia } from "@/lib/dates";
import { admin, createAccount, login } from "./helpers";

/** Holds back the page's code, as a slow connection does. Returns a function that lets it through. */
async function holdScripts(page: Page) {
  let release = () => {};
  const released = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

test("nothing can be typed into a form before it can be kept", async ({ page }) => {
  const account = await createAccount();
  const { data: category } = await admin.from("asset_categories").select("id").eq("slug", "air-conditioners").single();
  const { data: asset } = await admin.from("assets")
    .insert({ household_id: account.household, created_by: account.id, category_id: category!.id, name: "Bedroom AC", brand: "Sample" }).select("id").single();
  await login(page, account.email);

  const release = await holdScripts(page);
  await page.goto(`/service-history/new?asset=${asset!.id}`, { waitUntil: "commit" });
  const date = page.getByLabel("Date of service");
  await expect(date).toBeDisabled();
  await expect(page.getByRole("button", { name: "Save record" })).toBeDisabled();
  release();

  const yesterday = addDays(todayInIndia(), -1);
  await date.fill(yesterday);
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByText("Service record saved")).toBeVisible();
  const saved = await admin.from("service_records").select("service_date").eq("asset_id", asset!.id);
  expect(saved.data).toEqual([{ service_date: yesterday }]);
});

test("a login typed early is kept, and never sent by the browser itself", async ({ page }) => {
  const account = await createAccount();
  const release = await holdScripts(page);
  await page.goto("/login", { waitUntil: "commit" });
  await page.getByLabel("Email address").fill(account.email);
  await page.getByRole("textbox", { name: "Password" }).fill("test-password-1");
  await page.getByRole("textbox", { name: "Password" }).press("Enter");
  await expect(page.getByRole("button", { name: "Log in" })).toBeDisabled();
  await expect(page).toHaveURL(/\/login$/);
  release();

  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).not.toHaveURL(/\/login/);
});
