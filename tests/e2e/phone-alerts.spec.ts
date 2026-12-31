import { expect, test } from "@playwright/test";
import { makeKeys } from "../../supabase/functions/send-phone-alerts/web-push";
import { admin, createAccount, expectToFit, login, sql } from "./helpers";

// The small browser that the other tests use refuses every notification. This is the whole one.
test.use({ channel: "chromium" });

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
