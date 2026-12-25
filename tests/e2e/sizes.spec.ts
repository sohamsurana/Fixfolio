import { expect, test } from "@playwright/test";
import { createAccount, expectToFit, login } from "./helpers";

// The other tests cover a common phone and a desktop. These are the sizes in between and below.
test.skip(({ isMobile }) => isMobile, "Sets its own sizes");

test("the public pages fit a small tablet", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  for (const path of ["/", "/pricing", "/contact"]) {
    await page.goto(path);
    await expectToFit(page);
  }
});

test("the app fits the smallest phones and a tablet", async ({ page }) => {
  const account = await createAccount();
  await login(page, account.email);
  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 640 });
    for (const path of ["/dashboard", "/assets/new", "/technicians/new", "/reminders/new", "/settings", "/settings/delete-account"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectToFit(page);
    }
  }
});
