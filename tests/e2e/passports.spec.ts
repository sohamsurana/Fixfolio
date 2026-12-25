import { expect, test } from "@playwright/test";
import { addDays, todayInIndia } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { admin, createAccount, expectToFit, login } from "./helpers";

const today = todayInIndia();

test("an owner shares a passport, a buyer reads it, and the owner stops it", async ({ page, browser }) => {
  test.slow();
  const owner = await createAccount({ name: "Meera Joshi" });
  const { data: category } = await admin.from("asset_categories").select("id").eq("slug", "air-conditioners").single();
  const { data: asset } = await admin.from("assets").insert({
    household_id: owner.household, created_by: owner.id, category_id: category!.id, name: "Bedroom AC", brand: "Sample", model_number: "SB-15T",
    serial_number: "AC15T-0042", purchase_price: 38490, purchase_date: addDays(today, -700), seller_name: "Secret shop", condition: "good",
  }).select("id").single();
  const record = { household_id: owner.household, asset_id: asset!.id, created_by: owner.id, service_type: "repair", provider_name: "Secret person" };
  const added = await admin.from("service_records").insert([
    { ...record, service_date: addDays(today, -200), description: "Capacitor replaced", labour_charges: 4321, source: "technician", approval_status: "approved" },
    { ...record, service_date: addDays(today, -400), description: "Filters cleaned", labour_charges: 599, source: "customer", approval_status: "not_required" },
  ]);
  expect(added.error).toBeNull();
  await login(page, owner.email);

  await page.goto(`/assets/${asset!.id}?tab=resale`);
  await page.getByRole("link", { name: "Create a resale passport" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Resale passport for Bedroom AC" })).toBeVisible();
  const preview = page.locator("article");
  await expect(preview.getByText("Confirmed by technician", { exact: true })).toBeVisible();
  await expect(preview.getByText("Added by the owner, not verified")).toBeVisible();
  await expect(preview.getByText(/38,490|4,321|AC15T-0042|Secret/)).toHaveCount(0);
  await expectToFit(page);

  // Nothing is shared without agreeing, and changing what is shared asks again.
  await page.getByRole("button", { name: "Create link" }).click();
  await expect(page.getByText("Tick this box to create the link.")).toBeVisible();
  const consent = page.getByLabel("I've checked this");
  await consent.check();
  await page.getByLabel("Serial number").check();
  await expect(preview.getByText("AC15T-0042")).toBeVisible();
  await expect(consent).not.toBeChecked();
  await page.getByText("7 days", { exact: true }).click();
  await consent.check();

  // The asset changes in another window after the owner looked at the preview.
  await admin.from("assets").update({ condition: "fair" }).eq("id", asset!.id);
  await page.getByRole("button", { name: "Create link" }).click();
  await expect(page.getByText("Something about this asset changed")).toBeVisible();
  await expect(preview.getByText("Fair")).toBeVisible();
  await expect(consent).not.toBeChecked();
  await consent.check();
  await page.getByRole("button", { name: "Create link" }).click();
  await expect(page.getByRole("heading", { name: "Your passport is ready to send" })).toBeFocused();
  const link = await page.getByLabel("Passport link").inputValue();
  expect(link).toMatch(/\/passport\/[0-9a-f]{64}$/);
  expect(decodeURIComponent((await page.getByRole("link", { name: "Send on WhatsApp" }).getAttribute("href"))!)).toContain(link);
  await expectToFit(page);

  // The buyer has no account.
  const { viewport, isMobile, userAgent, deviceScaleFactor } = test.info().project.use;
  const buyer = await (await browser.newContext({ viewport, isMobile, userAgent, deviceScaleFactor })).newPage();
  await buyer.goto(link);
  await expect(buyer.getByRole("heading", { level: 1, name: "Bedroom AC" })).toBeVisible();
  await expect(buyer.getByText("2 records, 1 confirmed by a technician")).toBeVisible();
  await expect(buyer.getByText("AC15T-0042")).toBeVisible();
  await expect(buyer.getByText(`This link works until ${formatDate(addDays(today, 7))}.`)).toBeVisible();
  await expect(buyer.locator("meta[name=robots]")).toHaveAttribute("content", /noindex/);
  await expect(buyer.locator("meta[name=referrer]")).toHaveAttribute("content", "no-referrer");
  // Not on the page, and not hidden in what was sent to the browser either.
  expect(await buyer.content()).not.toMatch(/Meera|Joshi|Secret|₹|purchase_price|total/);
  expect(await buyer.content()).not.toContain(owner.household);
  await expectToFit(buyer);

  await page.getByRole("link", { name: "Done" }).click();
  await expect(page.getByText(`Works until ${formatDate(addDays(today, 7))}`)).toBeVisible();
  await expect(page.getByText("Also shows: serial number")).toBeVisible();
  await expectToFit(page);
  await page.getByRole("button", { name: "Stop sharing" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stop sharing" }).click();
  await expect(page.getByText("The link no longer works")).toBeVisible();
  await expect(page.getByText("Links that work now")).toHaveCount(0);
  await buyer.reload();
  await expect(buyer.getByRole("heading", { name: "This passport isn't available" })).toBeVisible();
  await buyer.goto("/passport/nonsense");
  await expect(buyer.getByRole("heading", { name: "This passport isn't available" })).toBeVisible();
  await buyer.context().close();
});

test("the plan page shows real use and locks nothing", async ({ page }) => {
  const person = await createAccount();
  const { data: category } = await admin.from("asset_categories").select("id").eq("slug", "other").single();
  // More than the free plan's planned limit.
  await admin.from("assets").insert(Array.from({ length: 11 }, (_, index) => ({ household_id: person.household, created_by: person.id, category_id: category!.id, name: `Thing ${index}`, brand: "Sample" })));
  await login(page, person.email);
  await page.goto("/profile");
  await page.getByRole("link", { name: "See your plan" }).click();
  await expect(page.getByRole("heading", { name: "You are on Free" })).toBeVisible();
  await expect(page.getByText("11 of 10")).toBeVisible();
  await expect(page.getByText("₹99 a year")).toBeVisible();
  await expectToFit(page);
  await admin.from("subscriptions").insert({ user_id: person.id, plan: "premium", status: "active", provider: "manual", current_period_end: "2030-01-01T00:00:00Z" });
  await page.reload();
  await expect(page.getByText("Your plan runs until 01/01/2030.")).toBeVisible();
});
