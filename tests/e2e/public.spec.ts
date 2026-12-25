import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

const pages = ["/", "/features", "/how-it-works", "/pricing", "/about", "/contact", "/privacy", "/terms", "/login", "/register", "/forgot-password"];

for (const path of pages) {
  test(`${path} loads cleanly and fits the screen`, async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
    page.on("pageerror", (error) => problems.push(error.message));
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(problems).toEqual([]);
  });
}

test("every link on the site leads somewhere", async ({ page, request }) => {
  const links = new Set<string>();
  for (const path of pages) {
    await page.goto(path);
    for (const href of await page.locator("a[href^='/']").evaluateAll((all) => all.map((a) => a.getAttribute("href")!))) links.add(href);
  }
  for (const href of links) expect((await request.get(href)).status(), href).toBe(200);
});

test("the example ledger switches between appliances", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("₹40,988").last()).toBeVisible();
  await page.getByRole("tab", { name: /Fridge/ }).click();
  await expect(page.getByText("Door gasket replaced")).toBeVisible();
});

test("the phone menu opens and closes", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The menu button appears only on small screens");
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Pricing" }).click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("the contact form checks and sends a message", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Enter your name, up to 120 characters.")).toBeVisible();
  await page.getByLabel("Your name").fill("Meera");
  await page.getByLabel("Email address").fill(`${randomUUID()}@example.com`);
  await page.getByRole("textbox", { name: "Message" }).fill("Does it work for an old geyser?");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Message sent.")).toBeVisible();
});

test("the site vouches for the Android app, so it opens without an address bar", async ({ request }) => {
  const response = await request.get("/.well-known/assetlinks.json");
  expect(response.headers()["content-type"]).toContain("application/json");
  const [link] = await response.json();
  expect(link.target.package_name).toBe("com.fixfolio.app");
});
