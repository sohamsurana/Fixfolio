import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { addDays, todayInIndia } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { admin, createAccount, expectToFit, login } from "./helpers";

const today = todayInIndia();
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const bill = { name: "AC bill.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") };

test("a new account sets up its home before anything else", async ({ page }) => {
  const account = await createAccount({ onboarded: false });
  await login(page, account.email);
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.goto("/assets");
  await expect(page).toHaveURL(/\/onboarding$/);

  await expect(page.getByLabel("Full name")).toHaveValue("Meera Joshi");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Enter a 10-digit Indian mobile number")).toBeVisible();
  await page.getByLabel("Mobile number").fill("98765 43210");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Choose your state")).toBeVisible();
  await page.getByLabel("State or union territory").selectOption("Rajasthan");
  await page.getByLabel("City or town").fill("Pilani");
  await page.getByLabel("Household name").fill("Joshi family");
  await expectToFit(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Finish and go to dashboard" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Add the first thing you own" })).toBeVisible();

  const saved = await admin.from("profiles").select("phone, city, state").eq("id", account.id).single();
  expect(saved.data).toEqual({ phone: "+919876543210", city: "Pilani", state: "Rajasthan" });
  await page.goto("/onboarding");
  await expect(page).toHaveURL(/\/dashboard$/);

  // The details can be corrected later.
  await page.goto("/profile");
  await expect(page.getByLabel("Household name")).toHaveValue("Joshi family");
  await page.getByLabel("City or town").fill("Jaipur");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Profile saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("City or town")).toHaveValue("Jaipur");
});

test("the 1 year warranty button counts from the purchase date", async ({ page }) => {
  const account = await createAccount();
  await login(page, account.email);
  await page.getByRole("link", { name: "Add your first asset" }).click();

  const oneYear = page.getByRole("button", { name: "1 year warranty" });
  await oneYear.click();
  await expect(page.getByText("Enter the purchase date first")).toBeVisible();
  await expect(page.getByLabel("Purchase date")).toBeFocused();
  await expect(page.getByLabel("Ends on")).toHaveValue("");

  await page.getByLabel("Purchase date").fill("2025-03-14");
  await expect(page.getByText("Enter the purchase date first")).toBeHidden();
  await oneYear.click();
  await expect(page.getByLabel("Starts on")).toHaveValue("2025-03-14");
  await expect(page.getByLabel("Ends on")).toHaveValue("2026-03-13");
  await expectToFit(page);

  await page.getByText("Air conditioners").click();
  await page.getByLabel("Name", { exact: true }).fill("Hall AC");
  await page.getByLabel("Brand").fill("LG");
  await page.getByRole("button", { name: "Add asset" }).click();
  await expect(page).toHaveURL(/\/assets\/[0-9a-f-]{36}$/);
  const saved = await admin.from("warranties").select("start_date, end_date").eq("household_id", account.household);
  expect(saved.data).toEqual([{ start_date: "2025-03-14", end_date: "2026-03-13" }]);
});

test("add, view, edit and delete an asset with its photo and bill", async ({ page, context }) => {
  const account = await createAccount();
  await login(page, account.email);
  await page.getByRole("link", { name: "Add your first asset" }).click();

  await page.getByRole("button", { name: "Add asset" }).click();
  await expect(page.getByText("Choose a category.")).toBeVisible();
  await expect(page.getByText("This is needed.")).toHaveCount(2);

  await page.getByText("Air conditioners").click();
  await page.getByLabel("Name", { exact: true }).fill("Bedroom AC");
  await page.getByLabel("Brand").fill("LG");
  await page.getByLabel("Serial number").fill("SN-0042");
  await page.getByLabel("Purchase date").fill(addDays(today, -300));
  await page.getByLabel("Price paid (₹)").fill("38,490");
  await page.getByLabel("Starts on").fill(addDays(today, -300));
  await page.getByLabel("Ends on").fill(addDays(today, -301));
  await page.locator("#photo").setInputFiles({ name: "ac.png", mimeType: "image/png", buffer: png });
  await page.locator("#bill").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x") });
  await expect(page.getByText("That file isn't a PDF, JPG or PNG.")).toBeVisible();
  await page.locator("#bill").setInputFiles(bill);
  await page.getByRole("button", { name: "Add asset" }).click();
  await expect(page.getByText("The warranty can't end before it starts.")).toBeVisible();
  await page.getByLabel("Ends on").fill(addDays(today, 20));
  await expectToFit(page);
  await page.getByRole("button", { name: "Add asset" }).click();

  await expect(page).toHaveURL(/\/assets\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Bedroom AC" })).toBeVisible();
  await expect(page.getByText("Bedroom AC added")).toBeVisible();
  await expect(page.getByText("20 days left")).toBeVisible();
  await expect(page.getByText("₹38,490").first()).toBeVisible();
  const photo = page.locator("main img");
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  const id = page.url().split("/").at(-1)!;

  // The bill opens for its owner, and for nobody else.
  await page.getByRole("tab", { name: "Documents" }).click();
  await expect(page).toHaveURL(/\?tab=documents$/);
  const link = await page.getByRole("link", { name: "Open AC bill.pdf" }).getAttribute("href");
  const opened = await context.request.get(link!);
  expect(opened.headers()["content-type"]).toContain("application/pdf");
  for (const tab of ["Service history", "Warranty", "Maintenance", "Resale"]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByRole("tabpanel")).toBeVisible();
    await expectToFit(page);
  }

  await page.getByRole("link", { name: "Edit" }).first().click();
  await expect(page.getByLabel("Price paid (₹)")).toHaveValue("38490");
  await page.getByLabel("Name", { exact: true }).fill("Guest room AC");
  await page.getByLabel("Ends on").fill("");
  await page.getByLabel("Current condition").selectOption("Good");
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Guest room AC" })).toBeVisible();
  await expect(page.getByText("No warranty date").first()).toBeVisible();
  const stored = async (bucket: string) => (await admin.storage.from(bucket).list(account.household)).data?.length;
  expect(await stored("asset-images")).toBe(0);
  expect(await stored("documents")).toBe(1);

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("alertdialog")).toBeHidden();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete asset" }).click();
  await expect(page).toHaveURL(/\/assets$/);
  await expect(page.getByText("Nothing added yet")).toBeVisible();
  expect(await stored("documents")).toBe(0);
  await page.goto(`/assets/${id}`);
  await expect(page.getByRole("heading", { name: "We can't find that" })).toBeVisible();
});

test("a failed upload saves nothing and keeps what was typed", async ({ page }) => {
  const account = await createAccount();
  await login(page, account.email);
  await page.goto("/assets/new");
  await page.getByText("Geysers").click();
  await page.getByLabel("Name", { exact: true }).fill("Geyser");
  await page.getByLabel("Brand").fill("Bajaj");
  await page.locator("#bill").setInputFiles(bill);
  await page.route("**/storage/v1/object/documents/**", (route) => route.abort());
  await page.getByRole("button", { name: "Add asset" }).click();
  await expect(page.getByText("AC bill.pdf didn't upload")).toBeVisible();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Geyser");
  await page.unroute("**/storage/v1/object/documents/**");
  await page.getByRole("button", { name: "Add asset" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Geyser" })).toBeVisible();
  const { count } = await admin.from("assets").select("id", { count: "exact", head: true }).eq("household_id", account.household);
  expect(count).toBe(1);
});

test("search, filters and the dashboard use what is saved", async ({ page, isMobile }) => {
  const account = await createAccount({ name: "Venkatanarasimharajuvaripeta Subramaniam Ramachandran" });
  const { data: categories } = await admin.from("asset_categories").select("id, slug");
  const category = (slug: string) => categories!.find((item) => item.slug === slug)!.id;
  const add = async (name: string, slug: string, ends: number | null, more = {}) => {
    const row = { household_id: account.household, created_by: account.id, name, brand: "Sample", category_id: category(slug), ...more };
    const { data, error } = await admin.from("assets").insert(row).select("id").single();
    if (error) throw error;
    if (ends !== null) await admin.from("warranties").insert({ household_id: account.household, asset_id: data.id, end_date: addDays(today, ends) });
    return data.id;
  };
  const ac = await add("Bedroom AC", "air-conditioners", 10, { model_number: "SB-15T" });
  await add("Kitchen fridge", "refrigerators", -10);
  // Long words with nowhere to break must not push the page sideways.
  await add(`Side-by-side-${"refrigerator".repeat(8)}`, "refrigerators", 400, { model_number: "M".repeat(120), purchase_price: 9999999999 });
  const service = { household_id: account.household, asset_id: ac, created_by: account.id, service_date: today, labour_charges: 500 };
  const repair = await admin.from("service_records").insert({ ...service, service_type: "repair", parts_cost: 750 });
  // Not approved yet, so it must not count.
  const pending = await admin.from("service_records")
    .insert({ ...service, service_type: "inspection", source: "technician", approval_status: "pending" });
  expect([repair.error, pending.error]).toEqual([null, null]);

  await login(page, account.email);
  await expect(page.getByText("Service spending by month")).toBeVisible();
  const stat = (label: string) => page.getByLabel("Summary").locator("div", { has: page.getByText(label, { exact: true }) }).locator("dd").first();
  await expect(stat("Assets")).toHaveText("3");
  await expect(stat("In warranty")).toHaveText("2");
  await expect(stat("Warranty ended")).toHaveText("1");
  await expect(stat("Spent on service")).toHaveText("₹1,250");
  await expect(page.getByText(`Warranty ends, ${formatDate(addDays(today, 10))}`)).toBeVisible();
  await expect(page.getByText("In 10 days")).toBeVisible();
  await expectToFit(page);

  await page.getByRole("link", { name: "Warranty ended", exact: true }).click();
  await expect(page.getByText("Showing 1 of 3")).toBeVisible();
  if (isMobile) await page.getByRole("button", { name: "Filters, 1 on" }).click();
  await page.getByLabel("Warranty").selectOption("");
  await page.getByLabel("Search assets").fill("sb-15 bedroom");
  await expect(page.getByText("Showing 1 of 3")).toBeVisible();
  await expect(page).toHaveURL(/\?q=sb-15\+bedroom$/);
  await page.reload();
  await expect(page.getByLabel("Search assets")).toHaveValue("sb-15 bedroom");
  await page.getByLabel("Search assets").fill("nothing like this");
  await expect(page.getByText("Nothing matches")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("Showing 3 of 3")).toBeVisible();
  await expectToFit(page);
  await page.getByRole("link", { name: /Side-by-side/ }).click();
  await expect(page.getByRole("tab", { name: "Overview" })).toBeVisible();
  await expectToFit(page);

  if (isMobile) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  }
});

test("one household cannot open another's asset or bill", async ({ page }) => {
  const [owner, stranger] = await Promise.all([createAccount(), createAccount()]);
  const { data: category } = await admin.from("asset_categories").select("id").eq("slug", "other").single();
  const asset = await admin.from("assets").insert({ household_id: owner.household, category_id: category!.id, name: "Private thing", brand: "X" }).select("id").single();
  const path = `${owner.household}/${randomUUID()}.pdf`;
  await admin.storage.from("documents").upload(path, bill.buffer, { contentType: "application/pdf" });
  const document = await admin.from("documents")
    .insert({ household_id: owner.household, asset_id: asset.data!.id, kind: "invoice", file_name: "b.pdf", storage_path: path, mime_type: "application/pdf", size_bytes: 14 })
    .select("id").single();

  await login(page, stranger.email);
  await expect(page).toHaveURL(/\/dashboard$/);
  for (const address of [`/assets/${asset.data!.id}`, `/assets/${asset.data!.id}/edit`, "/assets/not-an-id"]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "We can't find that" })).toBeVisible();
  }
  await page.goto(`/documents/${document.data!.id}/open`);
  await expect(page).toHaveURL(/\/documents$/);
});

test("an asset opens on a slow connection straight after a filter changes", async ({ page }) => {
  const account = await createAccount();
  const category = await admin.from("asset_categories").select("id").eq("slug", "geysers").single();
  await admin.from("assets").insert({ household_id: account.household, created_by: account.id, name: "Geyser", brand: "Bajaj", category_id: category.data!.id });
  await login(page, account.email);
  await page.route(/\/assets\/[0-9a-f-]{36}/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    await route.continue();
  });
  await page.goto("/assets?q=geyser");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("link", { name: /Geyser/ }).click();
  await expect(page.getByRole("tab", { name: "Overview" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/assets$/);
});
