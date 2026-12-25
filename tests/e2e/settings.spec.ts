import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { admin, createAccount, expectToFit, login, password, visitor } from "./helpers";

async function addFridge(account: { id: string; household: string }) {
  const { data: category } = await admin.from("asset_categories").select("id").eq("slug", "refrigerators").single();
  const { data, error } = await admin.from("assets")
    .insert({ household_id: account.household, created_by: account.id, category_id: category!.id, name: "Kitchen fridge", brand: "Sample" })
    .select("id").single();
  if (error) throw error;
  return data.id;
}

test("settings lead to everything, and the download holds this household's data only", async ({ page, isMobile }) => {
  const [account, other] = await Promise.all([createAccount(), createAccount({ name: "Someone Else" })]);
  const [asset] = await Promise.all([addFridge(account), addFridge(other)]);
  await admin.from("service_records").insert({
    household_id: account.household, asset_id: asset, created_by: account.id, service_date: "2026-01-05", service_type: "repair", labour_charges: 450,
  });
  await login(page, account.email);
  if (isMobile) await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(page.getByRole("main").getByText(account.email).first()).toBeVisible();
  await expectToFit(page);

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download my data" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^fixfolio-data-\d{4}-\d{2}-\d{2}\.json$/);
  const text = await readFile(await file.path(), "utf8");
  const data = JSON.parse(text);
  expect(data.account.email).toBe(account.email);
  expect(data.assets).toMatchObject([{ name: "Kitchen fridge", category: { name: "Refrigerators" } }]);
  expect(data.service_records).toMatchObject([{ labour_charges: 450, parts: [] }]);
  expect(text).not.toContain(other.household);
  expect(text).not.toContain("token_hash");
});

test("the data download needs a login", async ({ page }) => {
  await page.goto("/settings/export");
  await expect(page).toHaveURL(/\/login\?next=/);
});

test("changing the password needs the current one and logs out other devices", async ({ page }) => {
  const account = await createAccount();
  const elsewhere = visitor();
  expect((await elsewhere.auth.signInWithPassword({ email: account.email, password })).error).toBeNull();
  await login(page, account.email);

  // The page for reset links would skip that question, so a normal login is sent on.
  await page.goto("/reset-password");
  await expect(page).toHaveURL(/\/settings\/password$/);
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Enter your current password.")).toBeVisible();
  await page.getByRole("textbox", { name: "Current password" }).fill("not-my-password-1");
  await page.getByRole("textbox", { name: "New password" }).fill("second-password-2");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("That isn't your current password.")).toBeVisible();
  await expectToFit(page);

  await page.getByRole("textbox", { name: "Current password" }).fill(password);
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your new password is saved.")).toBeVisible();
  await expect(page).toHaveURL(/\/settings$/);

  expect((await elsewhere.auth.refreshSession()).error).not.toBeNull();
  await page.context().clearCookies();
  await login(page, account.email, "second-password-2");
});

test("deleting the account removes its files and records, and only with the password", async ({ page }) => {
  const account = await createAccount();
  await addFridge(account);
  // One more than a single request can list.
  const paths = Array.from({ length: 101 }, () => `${account.household}/${randomUUID()}.pdf`);
  const pdf = new Blob(["%PDF-1.4"], { type: "application/pdf" });
  await Promise.all(paths.map((path) => admin.storage.from("documents").upload(path, pdf)));
  await login(page, account.email);
  await page.goto("/settings");
  await page.getByRole("link", { name: "Delete my account" }).click();
  await expect(page.getByText("1 asset, with its warranties and reminders")).toBeVisible();
  await expectToFit(page);

  const submit = page.getByRole("button", { name: "Delete my account for good" });
  await page.getByRole("textbox", { name: "Type your password" }).fill("not-my-password-1");
  await submit.click();
  await expect(page.getByText("nothing was deleted")).toBeVisible();
  expect((await admin.from("assets").select("id").eq("household_id", account.household)).data).toHaveLength(1);

  await page.getByRole("textbox", { name: "Type your password" }).fill(password);
  await submit.click();
  await expect(page.getByText("Your account and everything in it have been deleted.")).toBeVisible();
  expect((await admin.from("households").select("id").eq("id", account.household)).data).toEqual([]);
  expect((await admin.storage.from("documents").list(account.household)).data).toEqual([]);

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
