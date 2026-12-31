import { expect, test } from "@playwright/test";
import { addDays, todayInIndia } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { addInterval } from "@/lib/reminders/schedule";
import { admin, createAccount, expectToFit, login } from "./helpers";

const today = todayInIndia();

test("a service interval gives the next date, and recording a service restarts it", async ({ page }) => {
  const account = await createAccount();
  await login(page, account.email);
  await page.goto("/assets/new");
  await page.getByText("Air conditioners").click();
  await page.getByLabel("Name", { exact: true }).fill("Bedroom AC");
  await page.getByLabel("Brand").fill("LG");
  await page.getByLabel("Last serviced on").fill(addDays(today, -30));
  await page.getByRole("button", { name: "Add asset" }).click();
  await expect(page.getByText("Enter how often it needs a service.")).toBeVisible();
  await page.getByRole("button", { name: "Every 6 months" }).click();
  const due = addInterval(addDays(today, -30), 6, "month");
  await expect(page.getByText(`The next service is due on ${formatDate(due)}.`)).toBeVisible();
  await expectToFit(page);
  await page.getByRole("button", { name: "Add asset" }).click();

  await expect(page).toHaveURL(/\/assets\/[0-9a-f-]{36}$/);
  await expect(page.getByText(`Every 6 months, next due ${formatDate(due)}`)).toBeVisible();
  const saved = async () => (await admin.from("maintenance_reminders")
    .select("title, due_date, last_done_on, repeat_every, repeat_unit, notify_days_before").eq("household_id", account.household)).data;
  expect(await saved()).toEqual([{ title: "Regular service", due_date: due, last_done_on: addDays(today, -30), repeat_every: 6, repeat_unit: "month", notify_days_before: [7, 0] }]);
  const asset = page.url();

  // A normal service is matched with the interval. A repair isn't.
  await page.goto(`/service-history/new?asset=${asset.split("/").at(-1)}`);
  const finishes = page.getByLabel("Does this finish a reminder?");
  await expect(finishes.locator("option:checked")).toHaveText(`Regular service, due ${formatDate(due)}`);
  await page.getByLabel("Type of service").selectOption({ label: "Repair" });
  await expect(finishes).toHaveValue("");
  await page.getByLabel("Type of service").selectOption({ label: "Routine maintenance" });
  await page.getByRole("button", { name: "Save record" }).click();
  await expect(page.getByText("Service record saved")).toBeVisible();
  const next = addInterval(today, 6, "month");
  expect(await saved()).toMatchObject([{ due_date: next, last_done_on: today }]);

  await page.goto(`${asset}/edit`);
  await expect(page.getByLabel("Service every")).toHaveValue("6");
  await expect(page.getByLabel("Last serviced on")).toHaveValue(today);
  await page.getByLabel("Service every").fill("2");
  await page.getByLabel("Unit").selectOption("week");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText(`Every 2 weeks, next due ${formatDate(addDays(today, 14))}`)).toBeVisible();
  expect(await saved()).toMatchObject([{ notify_days_before: [1, 0] }]);

  await page.getByRole("tab", { name: "Maintenance" }).click();
  await expect(page.getByRole("tabpanel").getByText("Regular service")).toBeVisible();
  await expectToFit(page);
  await page.goto(`${asset}/edit`);
  await page.getByLabel("Service every").fill("");
  await page.getByLabel("Last serviced on").fill("");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved")).toBeVisible();
  expect(await saved()).toEqual([]);
  await page.getByRole("tab", { name: "Maintenance" }).click();
  await page.getByRole("link", { name: "Set a service interval" }).click();
  await expect(page).toHaveURL(/\/edit#service_every$/);
});
