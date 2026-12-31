import { expect, test } from "@playwright/test";
import { addDays, todayInIndia } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { addInterval } from "@/lib/reminders/schedule";
import { makeKeys } from "../../supabase/functions/send-phone-alerts/web-push";
import { admin, createAccount, expectToFit, login, sql } from "./helpers";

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

test("alerts are turned on for a device, shown while the app is closed, and turned off", async ({ page, context, baseURL }) => {
  const keys = await makeKeys();
  sql(`update private.job_settings set push_function_url = coalesce(push_function_url, 'http://localhost/none'), push_public_key = coalesce(push_public_key, '${keys.publicKey}'), push_private_key = coalesce(push_private_key, '${keys.privateKey}')`);
  await context.grantPermissions(["notifications"], { origin: baseURL });
  // Test browsers have no push service behind them, so this stands in for it.
  await page.addInitScript(() => {
    const key = "fake-subscription";
    const make = (endpoint: string) => ({
      endpoint, toJSON: () => ({ endpoint, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } }),
      unsubscribe: async () => { localStorage.removeItem(key); return true; },
    });
    PushManager.prototype.getSubscription = async () => { const saved = localStorage.getItem(key); return (saved ? make(saved) : null) as PushSubscription | null; };
    PushManager.prototype.subscribe = async () => {
      const endpoint = `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}`;
      localStorage.setItem(key, endpoint);
      return make(endpoint) as unknown as PushSubscription;
    };
  });
  const account = await createAccount();
  await login(page, account.email);
  await page.goto("/notifications");
  const toggle = page.getByRole("switch", { name: "Alerts on this device" });
  await expect(toggle).toBeEnabled();
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(page.getByText("Alerts are on for this device")).toBeVisible();
  await expect(toggle).toBeChecked();
  await expectToFit(page);
  const count = async () => (await admin.from("push_devices").select("id", { count: "exact", head: true }).eq("user_id", account.id)).count;
  expect(await count()).toBe(1);

  const shown = () => page.evaluate(async () =>
    (await (await navigator.serviceWorker.ready).getNotifications()).map(({ title, body, data }) => ({ title, body, url: data.url })));
  expect(await shown()).toMatchObject([{ title: "Alerts are on" }]);

  // What the browser does when a message comes in.
  const devtools = await context.newCDPSession(page);
  const registration = new Promise<string>((resolve) => devtools.on("ServiceWorker.workerRegistrationUpdated", ({ registrations }) => { if (registrations[0]) resolve(registrations[0].registrationId); }));
  await devtools.send("ServiceWorker.enable");
  const alert = { title: "Regular service is due on 07/01/2027", body: "Bedroom AC", url: "/reminders" };
  await devtools.send("ServiceWorker.deliverPushMessage", { origin: baseURL!, registrationId: await registration, data: JSON.stringify(alert) });
  await expect.poll(shown).toContainEqual(alert);

  await page.goto("/settings");
  const sameToggle = page.getByRole("switch", { name: "Alerts on this device" });
  await expect(sameToggle).toBeChecked();
  await sameToggle.click();
  await expect(page.getByText("Alerts are off for this device")).toBeVisible();
  await expect.poll(count).toBe(0);
});
