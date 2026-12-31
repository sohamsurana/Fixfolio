import { expect, test, type Page } from "@playwright/test";
import path from "node:path";
import { addDays, todayInIndia } from "@/lib/dates";
import { admin, createAccount, expectToFit, login } from "./helpers";

const today = todayInIndia();
const fixture = (name: string) => path.join(__dirname, "../fixtures", name);
const count = async (table: "assets" | "documents", household: string) =>
  (await admin.from(table).select("id", { count: "exact", head: true }).eq("household_id", household)).count;

async function addAsset(account: { id: string; household: string }, slug: string, more: { name: string; brand?: string; serial_number?: string; purchase_date?: string; purchase_price?: number }) {
  const category = await admin.from("asset_categories").select("id").eq("slug", slug).single();
  const { data, error } = await admin.from("assets")
    .insert({ household_id: account.household, created_by: account.id, category_id: category.data!.id, brand: "LG", ...more }).select("id").single();
  if (error) throw error;
  return data.id;
}

async function scan(page: Page, file: string) {
  await page.goto("/assets/scan");
  await page.locator("input[type=file]").last().setInputFiles(fixture(file));
  await expect(page.getByRole("heading", { name: "Check these details" })).toBeVisible({ timeout: 60_000 });
}

test("a PDF bill is read on the device and saved only after confirming", async ({ page }) => {
  const account = await createAccount();
  await login(page, account.email);
  const outside: string[] = [];
  page.on("request", (request) => {
    if (/^(http|ws)/.test(request.url()) && !["localhost", "127.0.0.1"].includes(new URL(request.url()).hostname)) outside.push(request.url());
  });
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Scan invoice" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Scan a bill" })).toBeVisible();
  await expect(page.getByText("AI reading isn't set up")).toBeVisible();
  await scan(page, "ac-bill.pdf");

  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("LG 1.5 Ton 5 Star Split AC");
  await expect(page.getByLabel("Serial number")).toHaveValue("402NAXJ1P482");
  await expect(page.getByLabel("Purchase date")).toHaveValue("2025-03-14");
  await expect(page.getByLabel("Price paid (₹)")).toHaveValue("38490");
  await expect(page.getByLabel("Bill number")).toHaveValue("GE/2024-25/1042");
  await expect(page.getByLabel("Ends on")).toHaveValue("");
  await expectToFit(page);
  expect(await count("assets", account.household)).toBe(0);
  expect((await admin.storage.from("documents").list(account.household)).data).toEqual([]);

  await page.getByRole("button", { name: "Set 1 year from the purchase date" }).click();
  await expect(page.getByLabel("Ends on")).toHaveValue("2026-03-13");
  await page.getByLabel("Name", { exact: true }).fill("Bedroom AC");
  await page.getByRole("button", { name: "Confirm and add asset" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bedroom AC" })).toBeVisible();

  const saved = await admin.from("assets").select("name, serial_number, purchase_price, warranties(end_date, source), documents(kind, invoice_number, tax_amount, size_bytes)").eq("household_id", account.household).single();
  expect(saved.data).toEqual({
    name: "Bedroom AC", serial_number: "402NAXJ1P482", purchase_price: 38490,
    warranties: [{ end_date: "2026-03-13", source: expect.not.stringMatching(/^manual$/) }],
    documents: [{ kind: "invoice", invoice_number: "GE/2024-25/1042", tax_amount: 8419.69, size_bytes: 30594 }],
  });
  expect(outside).toEqual([]);
});

test("a tilted photo is read, and a bill can go to an asset that is already saved", async ({ page }) => {
  test.slow();
  const account = await createAccount();
  await addAsset(account, "geysers", { name: "Bathroom geyser", brand: "Bajaj", purchase_price: 6400 });
  await login(page, account.email);
  await scan(page, "receipt-photo.jpg");
  await expect(page.getByLabel("Purchase date")).toHaveValue("2024-11-09");
  await expect(page.getByLabel("Price paid (₹)")).toHaveValue("6500");
  await expect(page.getByText("Check this").first()).toBeVisible();

  await page.getByLabel("Add this bill to").selectOption({ label: "Bathroom geyser" });
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Bathroom geyser");
  // What was saved stays, and the bill's own figure is offered beside it.
  await expect(page.getByLabel("Price paid (₹)")).toHaveValue("6400");
  await expect(page.getByText("The bill says ₹6,500")).toBeVisible();
  await expect(page.getByLabel("Purchase date")).toHaveValue("2024-11-09");
  await expectToFit(page);
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bathroom geyser" })).toBeVisible();
  expect([await count("assets", account.household), await count("documents", account.household)]).toEqual([1, 1]);
});

test("a sideways photo with a shadow is turned, cut out and read", async ({ page }) => {
  test.slow();
  const account = await createAccount();
  await login(page, account.email);
  await scan(page, "sideways-photo.jpg");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("LG 1.5 Ton 5 Star Split AC");
  await expect(page.getByLabel("Serial number")).toHaveValue("402NAXJ1P482");
  await expect(page.getByLabel("Purchase date")).toHaveValue("2025-03-14");
  await expect(page.getByLabel("Price paid (₹)")).toHaveValue("38490");
  await expect(page.getByLabel("Bill number")).toHaveValue("GE/2024-25/1042");
  await expectToFit(page);
});

test("a bill with several things asks which one, and an unreadable one can be typed in", async ({ page }) => {
  const account = await createAccount();
  await login(page, account.email);
  await scan(page, "two-products.pdf");
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(/Samsung/);
  await page.getByRole("radio", { name: /Prestige/ }).check({ force: true });
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue(/Prestige/);
  await expect(page.getByLabel("Price paid (₹)")).toHaveValue("3199");
  await expectToFit(page);

  await scan(page, "no-details.pdf");
  await expect(page.getByLabel("Price paid (₹)")).toHaveValue("");
  await page.getByRole("button", { name: "Confirm and add asset" }).click();
  await expect(page.getByText("Choose a category.")).toBeVisible();
  expect(await count("assets", account.household)).toBe(0);

  await page.goto("/assets/scan");
  await page.locator("input[type=file]").last().setInputFiles({ name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\nnope") });
  await expect(page.getByRole("heading", { name: "This bill couldn't be read" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Type the details in instead" })).toBeVisible();
});

test("spending adds up saved records and follows its filters", async ({ page }) => {
  const account = await createAccount();
  await login(page, account.email);
  await page.goto("/analytics");
  await expect(page.getByText("Nothing to add up yet")).toBeVisible();

  const ac = await addAsset(account, "air-conditioners", { name: "Bedroom AC", purchase_date: "2024-05-01", purchase_price: 30000 });
  await addAsset(account, "geysers", { name: "Geyser", purchase_date: "2025-05-01", purchase_price: 5000 });
  await admin.from("service_records").insert([
    { household_id: account.household, asset_id: ac, created_by: account.id, service_date: "2025-06-01", service_type: "repair", labour_charges: 500, parts_cost: 1000 },
  ]);
  await admin.from("maintenance_reminders").insert({ household_id: account.household, asset_id: ac, created_by: account.id, title: "AC service", due_date: addDays(today, 30), estimated_cost: 750 });
  // Someone else's costs must never be added in.
  const stranger = await createAccount();
  await addAsset(stranger, "geysers", { name: "Private geyser", purchase_price: 99999 });

  await page.reload();
  const totals = page.getByLabel("Totals");
  await expect(totals).toContainText("₹36,500");
  await expect(totals).toContainText("₹1,500");
  await expect(page.getByText("₹750").first()).toBeVisible();
  await expect(page.getByText("Private geyser")).toHaveCount(0);
  await expectToFit(page);
  await page.getByLabel("Year", { exact: true }).selectOption("2025");
  await expect(totals).toContainText("₹6,500");
  await page.getByLabel("Category").selectOption("geysers");
  await expect(totals).toContainText("₹5,000");
  await expect(page).toHaveURL(/category=geysers&year=2025/);
});

test("search finds an asset from any page, and filters narrow the list", async ({ page, isMobile }) => {
  const account = await createAccount();
  const id = await addAsset(account, "air-conditioners", { name: "Bedroom AC", serial_number: "AC-15T/0042", purchase_date: "2024-05-01" });
  await addAsset(account, "geysers", { name: "Geyser", purchase_date: "2025-05-01" });
  const stranger = await createAccount();
  await addAsset(stranger, "geysers", { name: "Private geyser" });
  await login(page, account.email);
  await page.goto("/reminders");

  if (isMobile) await page.getByRole("button", { name: "Search", exact: true }).click();
  else {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(async () => {
      await page.keyboard.press("Control+k");
      await expect(page.getByRole("dialog")).toBeVisible({ timeout: 500 });
    }).toPass();
  }
  const box = page.getByRole("combobox", { name: "Search your assets" });
  await expect(page.getByRole("option")).toHaveCount(2);
  await box.fill("private");
  await expect(page.getByText("Nothing matches “private”.")).toBeVisible();
  await box.fill("15t0042");
  await expect(page.getByRole("option")).toHaveCount(1);
  await box.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/assets/${id}$`));

  await page.goto("/assets");
  if (isMobile) await page.getByRole("button", { name: "Filters" }).click();
  await page.getByLabel("Bought in", { exact: true }).selectOption("2025");
  await expect(page.getByText("Showing 1 of 2")).toBeVisible();
  await expect(page).toHaveURL(/\?year=2025$/);
  await page.reload();
  await expect(page.getByText("Showing 1 of 2")).toBeVisible();
  await expectToFit(page);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("Showing 2 of 2")).toBeVisible();
});

test("signed-out visitors can't reach the new pages", async ({ page }) => {
  for (const address of ["/analytics", "/assets/scan", "/assets/search"]) {
    await page.goto(address);
    await expect(page).toHaveURL(/\/login\?next=/);
  }
});
