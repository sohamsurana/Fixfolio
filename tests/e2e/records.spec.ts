import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { addDays, todayInIndia } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { addInterval } from "@/lib/reminders/schedule";
import { admin, createAccount, expectToFit, login } from "./helpers";

const today = todayInIndia();
const pdf = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });

type Account = Awaited<ReturnType<typeof createAccount>>;

async function addAsset(account: Account, name: string) {
  const { data: category } = await admin.from("asset_categories").select("id").eq("slug", "air-conditioners").single();
  const { data, error } = await admin.from("assets")
    .insert({ household_id: account.household, created_by: account.id, category_id: category!.id, name, brand: "Sample" })
    .select("id").single();
  if (error) throw error;
  return data.id;
}

async function addReminder(account: Account, assetId: string, values: { title: string; due_date: string; repeat_every?: number; repeat_unit?: string }) {
  const { data, error } = await admin.from("maintenance_reminders")
    .insert({ household_id: account.household, created_by: account.id, asset_id: assetId, ...values }).select("id").single();
  if (error) throw error;
  return data.id;
}

/** Opens one record in a list of service records. */
const openRecord = (page: Page, text: string) => page.locator("summary", { hasText: text }).click();

test("a service record keeps its parts and receipt, and settles its reminder", async ({ page, context }) => {
  const account = await createAccount();
  const asset = await addAsset(account, "Bedroom AC");
  const reminder = await addReminder(account, asset, { title: "AC service", due_date: addDays(today, -3), repeat_every: 6, repeat_unit: "month" });
  await login(page, account.email);

  await page.goto(`/service-history/new?asset=${asset}`);
  await expect(page.getByLabel("Asset", { exact: true })).toHaveValue(asset);
  await page.getByLabel("Date of service").fill(addDays(today, 1));
  await page.getByLabel("Type of service").selectOption({ label: "Repair" });
  await page.getByLabel("Work done").fill("Gas refilled");
  await page.getByLabel("Technician or company").fill("Sharma Cooling");
  await page.getByLabel("Contact number").fill("98765 43210");
  await page.getByRole("button", { name: "Add a part" }).click();
  await page.getByLabel("Price each (₹)").fill("400.50");
  await page.getByLabel("Quantity").fill("2");
  await expect(page.getByLabel("Parts (₹)")).toHaveValue("801");
  await page.getByLabel("Labour (₹)").fill("1,200");
  await expect(page.locator("output")).toHaveText("₹2,001");
  await page.getByLabel("Does this finish a reminder?").selectOption(reminder);
  await page.locator("#receipt").setInputFiles(pdf("Gas receipt.pdf"));
  await page.getByRole("button", { name: "Save record" }).click();

  // Nothing is saved until the problems are fixed.
  await expect(page.getByText("This date is in the future.")).toBeVisible();
  await expect(page.getByText("This is needed.")).toBeVisible();
  await expectToFit(page);
  await page.getByLabel("Date of service").fill(addDays(today, -1));
  await page.getByLabel("Part", { exact: true }).fill("Copper pipe");
  await page.getByRole("button", { name: "Save record" }).click();

  await expect(page).toHaveURL(new RegExp(`/assets/${asset}\\?tab=service$`));
  await expect(page.getByText("Service record saved")).toBeVisible();
  await openRecord(page, "Gas refilled");
  await expect(page.getByText("Copper pipe × 2, ₹801")).toBeVisible();
  const link = await page.getByRole("link", { name: "Gas receipt.pdf" }).getAttribute("href");
  expect((await context.request.get(link!)).headers()["content-type"]).toContain("application/pdf");
  await expectToFit(page);

  // It repeats from the day the work was done, not from the date it was due.
  const settled = await admin.from("maintenance_reminders").select("due_date, last_done_on, completed_at").eq("id", reminder).single();
  expect(settled.data).toEqual({ due_date: addInterval(addDays(today, -1), 6, "month"), last_done_on: addDays(today, -1), completed_at: null });

  await page.getByRole("link", { name: "Edit" }).last().click();
  await expect(page.getByLabel("Part", { exact: true })).toHaveValue("Copper pipe");
  await page.getByRole("button", { name: "Remove part 1" }).click();
  await page.getByLabel("Parts (₹)").fill("");
  await page.getByLabel("Next service recommended on").fill(addDays(today, 90));
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByText("₹1,200 spent on service so far")).toBeVisible();
  const { count } = await admin.from("service_parts").select("id", { count: "exact", head: true }).eq("household_id", account.household);
  expect(count).toBe(0);

  await openRecord(page, "Gas refilled");
  await page.getByRole("tabpanel").getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete record" }).click();
  await expect(page.getByText("Service record deleted")).toBeVisible();
  await expect(page.getByRole("heading", { name: "No service recorded" })).toBeVisible();
  // The receipt is a paper of its own, so it stays.
  await page.goto("/documents");
  await expect(page.getByRole("link", { name: "Open Gas receipt.pdf" })).toBeVisible();
});

test("service history filters, totals and the download agree", async ({ page }) => {
  const account = await createAccount();
  const [ac, fridge] = [await addAsset(account, "Bedroom AC"), await addAsset(account, "Kitchen fridge")];
  const base = { household_id: account.household, created_by: account.id, service_date: today };
  const { error } = await admin.from("service_records").insert([
    { ...base, asset_id: ac, service_type: "repair", description: "=1+1", labour_charges: 500 },
    { ...base, asset_id: ac, service_type: "inspection", description: "Looked it over", labour_charges: 250 },
    { ...base, asset_id: fridge, service_type: "repair", description: "गैसकेट बदला", labour_charges: 900 },
  ]);
  expect(error).toBeNull();
  await login(page, account.email);
  await page.goto("/service-history");
  await expect(page.getByText("3 records, ₹1,650 in total")).toBeVisible();
  await page.getByLabel("Asset", { exact: true }).selectOption(ac);
  await expect(page.getByText("2 records, ₹750 in total")).toBeVisible();
  await page.getByLabel("Type of service").selectOption({ label: "Repair" });
  await expect(page.getByText("1 record, ₹500 in total")).toBeVisible();
  await expectToFit(page);

  const download = async () => {
    const waiting = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download as CSV" }).click();
    const file = await waiting;
    expect(file.suggestedFilename()).toBe(`fixfolio-service-history-${today}.csv`);
    return readFile(await file.path(), "utf8");
  };
  const filtered = await download();
  expect(filtered.trim().split("\r\n")).toHaveLength(2);
  // A spreadsheet must show this text, not work it out.
  expect(filtered).toContain(`"'=1+1"`);
  await page.getByLabel("Asset", { exact: true }).selectOption("");
  await expect(page.getByText("2 records, ₹1,400 in total")).toBeVisible();
  expect(await download()).toContain("गैसकेट बदला");
  await page.getByLabel("Asset", { exact: true }).selectOption(fridge);
  await page.getByLabel("Type of service").selectOption({ label: "Inspection" });
  await expect(page.getByText("Nothing matches")).toBeVisible();
});

test("set, finish, undo, change and delete a reminder", async ({ page }) => {
  const account = await createAccount();
  const asset = await addAsset(account, "Bedroom AC");
  await login(page, account.email);
  await page.goto("/reminders");
  await page.getByRole("link", { name: "Set a reminder" }).first().click();
  await page.getByRole("button", { name: "Save reminder" }).click();
  await expect(page.getByText("This is needed.").first()).toBeVisible();
  await page.getByLabel("Asset", { exact: true }).selectOption(asset);
  await page.getByLabel("What needs doing").fill("Clean the filters");
  await page.getByLabel("Due date").fill(addDays(today, -2));
  await page.getByLabel("Repeat").selectOption("week");
  await page.getByLabel("Every how many weeks").fill("2");
  await page.getByLabel("The day before").check();
  await expectToFit(page);
  await page.getByRole("button", { name: "Save reminder" }).click();

  await expect(page).toHaveURL(/\/reminders$/);
  await expect(page.getByText("2 days overdue")).toBeVisible();
  const saved = async () => (await admin.from("maintenance_reminders")
    .select("due_date, last_done_on, repeat_every, repeat_unit, notify_days_before").eq("asset_id", asset).single()).data;
  expect(await saved()).toEqual({ due_date: addDays(today, -2), last_done_on: null, repeat_every: 2, repeat_unit: "week", notify_days_before: [30, 7, 1, 0] });

  await page.getByRole("button", { name: "Mark Clean the filters as done" }).click();
  await expect(page.getByText(`Done. Next due ${formatDate(addDays(today, 14))}.`)).toBeVisible();
  expect((await saved())!.due_date).toBe(addDays(today, 14));
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Put back")).toBeVisible();
  expect(await saved()).toMatchObject({ due_date: addDays(today, -2), last_done_on: null });

  await page.getByRole("link", { name: "Edit Clean the filters" }).click();
  await page.getByLabel("Repeat").selectOption("");
  await page.getByLabel("Due date").fill(today);
  await page.getByRole("button", { name: "Save reminder" }).click();
  await expect(page).toHaveURL(/\/reminders$/);
  await page.getByRole("button", { name: "Mark Clean the filters as done" }).click();
  await expect(page.getByText("Marked as done")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark Clean the filters as done" })).toBeHidden();
  await expectToFit(page);

  await page.goto(`/assets/${asset}?tab=maintenance`);
  await page.getByRole("button", { name: "Delete Clean the filters" }).click();
  await page.getByRole("button", { name: "Delete reminder" }).click();
  await expect(page.getByText("Reminder deleted")).toBeVisible();
  expect(await saved()).toBeNull();
});

test("a warranty keeps its cover, alerts and card", async ({ page }) => {
  const account = await createAccount();
  const asset = await addAsset(account, "Bedroom AC");
  await login(page, account.email);
  await page.goto(`/assets/${asset}?tab=warranty`);
  await page.getByRole("link", { name: "Add a warranty" }).click();
  await page.getByLabel("Type").selectOption({ label: "Extended warranty or AMC" });
  await page.getByLabel("Given by").fill("Sample Care");
  await page.getByLabel("Starts on").fill(today);
  await page.getByLabel("Ends on").fill(addDays(today, -1));
  await page.getByRole("button", { name: "Save warranty" }).click();
  await expect(page.getByText("The warranty can't end before it starts.")).toBeVisible();
  await page.getByLabel("Ends on").fill(addDays(today, 200));
  await page.getByLabel("What it covers").fill("10 years on the compressor");
  await page.getByLabel("7 days before").uncheck();
  await expectToFit(page);
  await page.getByRole("button", { name: "Save warranty" }).click();

  await expect(page).toHaveURL(/\?tab=warranty$/);
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByText("200 days left")).toBeVisible();
  await expect(panel.getByText("30 days before, on the day")).toBeVisible();
  await expect(panel.getByText("10 years on the compressor")).toBeVisible();

  await panel.getByRole("link", { name: "Add warranty card" }).click();
  await page.locator("input[type=file]").setInputFiles(pdf("Card.pdf"));
  await expect(page.getByLabel("Type")).toHaveValue("warranty_card");
  await page.getByRole("button", { name: "Save document" }).click();
  await expect(panel.getByRole("link", { name: "Card.pdf" })).toBeVisible();

  await panel.getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Ends on").fill(addDays(today, 5));
  await page.getByRole("button", { name: "Save warranty" }).click();
  await expect(panel.getByText("5 days left")).toBeVisible();
  await panel.getByRole("link", { name: "Edit" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete warranty" }).click();
  await expect(page.getByText("Warranty deleted")).toBeVisible();
  await page.goto(`/assets/${asset}?tab=documents`);
  await expect(page.getByRole("link", { name: "Open Card.pdf" })).toBeVisible();
});

test("add, rename, filter and delete a document", async ({ page }) => {
  const account = await createAccount();
  const asset = await addAsset(account, "Bedroom AC");
  await login(page, account.email);
  await page.goto("/documents");
  await page.getByRole("link", { name: "Add a document" }).click();
  await page.getByRole("button", { name: "Save document" }).click();
  await expect(page.getByText("Choose a file.", { exact: true })).toBeVisible();
  await page.locator("input[type=file]").setInputFiles(pdf("scan0001.pdf"));
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("scan0001.pdf");
  await page.getByLabel("Type").selectOption({ label: "Manual" });
  await page.getByRole("button", { name: "Save document" }).click();
  await expect(page).toHaveURL(/\/documents$/);
  await expect(page.getByText("Whole home")).toBeVisible();

  await page.getByRole("link", { name: "Edit scan0001.pdf" }).click();
  await page.getByLabel("Name", { exact: true }).fill(`${"AC-manual-".repeat(15)}.pdf`);
  await page.getByLabel("Asset", { exact: true }).selectOption(asset);
  await page.getByRole("button", { name: "Save document" }).click();
  await expect(page.getByRole("link", { name: /^Open AC-manual/ })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Bedroom AC" })).toBeVisible();
  await expectToFit(page);

  await page.getByLabel("Type").selectOption({ label: "Warranty card" });
  await expect(page.getByText("Nothing matches")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await page.getByRole("button", { name: /^Delete AC-manual/ }).click();
  await page.getByRole("button", { name: "Delete file" }).click();
  await expect(page.getByText("No documents yet")).toBeVisible();
  expect((await admin.storage.from("documents").list(account.household)).data).toHaveLength(0);
});

test("notifications are read one at a time or all at once", async ({ page }) => {
  const account = await createAccount();
  const asset = await addAsset(account, "Bedroom AC");
  const reminder = await addReminder(account, asset, { title: "AC service", due_date: today });
  const alert = (title: string, key: string) => ({
    user_id: account.id, reminder_id: reminder, kind: "maintenance", title, link: `/assets/${asset}?tab=maintenance`,
    details: { asset_id: asset, asset_name: "Bedroom AC", date: today }, dedupe_key: key,
  });
  expect((await admin.from("notifications").insert([alert("AC service", "a"), alert("Filter wash", "b"), alert("Gas check", "c")])).error).toBeNull();
  const unread = async () => (await admin.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", account.id).is("read_at", null)).count;

  await login(page, account.email);
  await page.getByRole("link", { name: "3 unread notifications" }).filter({ visible: true }).click();
  await page.getByRole("link", { name: `Filter wash is due on ${formatDate(today)}` }).click();
  await expect(page).toHaveURL(new RegExp(`/assets/${asset}\\?tab=maintenance$`));
  await expect.poll(unread).toBe(2);
  await page.goto("/notifications");
  await expectToFit(page);
  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByText("All marked as read")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark all as read" })).toBeHidden();
  expect(await unread()).toBe(0);

  // There is no Brevo key here, and the page says so.
  await expect(page.getByText("Fixfolio can't send reminder emails yet")).toBeVisible();
  await page.getByRole("switch", { name: "Email me too" }).click();
  await expect(page.getByText("Reminder emails are off")).toBeVisible();
  const profile = await admin.from("profiles").select("email_notifications").eq("id", account.id).single();
  expect(profile.data).toEqual({ email_notifications: false });
});

test("one household cannot open another's records", async ({ page, isMobile }) => {
  const [owner, stranger] = await Promise.all([createAccount(), createAccount()]);
  const asset = await addAsset(owner, "Private AC");
  const reminder = await addReminder(owner, asset, { title: "Private work", due_date: today });
  const base = { household_id: owner.household, asset_id: asset };
  const [record, warranty, document] = await Promise.all([
    admin.from("service_records").insert({ ...base, service_date: today, service_type: "repair", description: "Private work" }).select("id").single(),
    admin.from("warranties").insert({ ...base, end_date: today }).select("id").single(),
    admin.from("documents").insert({ ...base, kind: "manual", file_name: "Private.pdf", storage_path: `${owner.household}/${randomUUID()}.pdf`, mime_type: "application/pdf", size_bytes: 1 }).select("id").single(),
  ]);
  await login(page, stranger.email);
  for (const address of [
    `/service-history/${record.data!.id}/edit`, `/reminders/${reminder}/edit`, `/documents/${document.data!.id}/edit`,
    `/assets/${asset}/warranty/${warranty.data!.id}`, `/assets/${asset}/warranty/new`,
  ]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "We can't find that" })).toBeVisible();
  }
  expect(await (await page.request.get("/service-history/export")).text()).not.toContain("Private");

  // Every section can be reached from the menu, on a phone too.
  await page.goto("/dashboard");
  for (const name of ["Service history", "Documents"]) {
    if (isMobile) await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("link", { name, exact: true }).filter({ visible: true }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(page.getByText("Private")).toHaveCount(0);
  }
});
