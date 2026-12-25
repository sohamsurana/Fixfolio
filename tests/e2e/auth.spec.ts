import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

const MAILPIT = "http://127.0.0.1:54324";
const password = "first-password-1";

/** Reads the newest email to an address from the local test inbox and returns its link. */
async function linkFromEmail(page: Page, email: string, subject: string) {
  let id = "";
  await expect(async () => {
    const response = await page.request.get(`${MAILPIT}/api/v1/search`, { params: { query: `to:${email} subject:"${subject}"` } });
    id = (await response.json()).messages[0]?.ID ?? "";
    expect(id).not.toBe("");
  }).toPass({ timeout: 15_000 });
  const message = await (await page.request.get(`${MAILPIT}/api/v1/message/${id}`)).json();
  const href = /href="([^"]*\/auth\/confirm[^"]*)"/.exec(message.HTML)?.[1];
  expect(href).toBeTruthy();
  return href!.replaceAll("&amp;", "&");
}

async function login(page: Page, email: string, secret: string) {
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(secret);
  await page.getByRole("button", { name: "Log in" }).click();
}

test("sign up, confirm email, log out, log in and reset the password", async ({ page, browser }) => {
  const email = `e2e-${randomUUID()}@example.com`;

  await page.goto("/register");
  await page.getByLabel("Full name").fill("Meera Joshi");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  // Nobody gets in before confirming.
  await page.goto("/login");
  await login(page, email, password);
  await expect(page.getByText("Confirm your email first")).toBeVisible();

  // The link works on another device, because people often read email on their phone.
  const confirmLink = await linkFromEmail(page, email, "Confirm your email");
  const otherDevice = await browser.newContext();
  const phone = await otherDevice.newPage();
  await phone.goto(confirmLink);
  await expect(phone).toHaveURL(/\/onboarding$/);
  await phone.getByLabel("Mobile number").fill("9876543210");
  await phone.getByRole("button", { name: "Continue" }).click();
  await phone.getByLabel("State or union territory").selectOption("Kerala");
  await phone.getByLabel("City or town").fill("Kochi");
  await phone.getByRole("button", { name: "Continue" }).click();
  await phone.getByRole("button", { name: "Finish and go to dashboard" }).click();
  await expect(phone.getByRole("heading", { name: "Hello, Meera Joshi" })).toBeVisible();

  // It works once only.
  await page.goto(confirmLink);
  await expect(page).toHaveURL(/\/login\?notice=link-expired/);

  await login(page, email, "wrong-password-9");
  await expect(page.getByText("That email and password don't match")).toBeVisible();
  await login(page, email, password);
  await expect(page).toHaveURL(/\/dashboard$/);

  // Signed-in people skip the login page.
  await page.goto("/login");
  await expect(page).toHaveURL(/\/dashboard$/);

  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByText("You are logged out.")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);

  await page.getByRole("link", { name: "Forgot password?" }).click();
  // The login page has an "Email address" field too, so wait for the new page.
  await expect(page).toHaveURL(/\/forgot-password$/);
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("a reset link is on its way")).toBeVisible();
  await page.goto(await linkFromEmail(page, email, "Reset your Fixfolio password"));
  await expect(page).toHaveURL(/\/reset-password$/);
  await page.getByRole("textbox", { name: "New password" }).fill("second-password-2");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your new password is saved.")).toBeVisible();

  await page.getByRole("button", { name: "Log out" }).click();
  await login(page, email, password);
  await expect(page.getByText("That email and password don't match")).toBeVisible();
  await login(page, email, "second-password-2");
  await expect(page).toHaveURL(/\/dashboard$/);
  await otherDevice.close();
});

test("the sign-up form explains what is missing", async ({ page }) => {
  await page.goto("/register");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter your full name.")).toBeVisible();
  await expect(page.getByText("Enter your email address.")).toBeVisible();
  await expect(page.getByText("Agree to the terms and the privacy policy")).toBeVisible();
  await page.getByRole("textbox", { name: "Password" }).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
});

test("a broken email service is not blamed on the visitor's connection", async ({ page }) => {
  await page.route("**/auth/v1/signup*", (route) => route.fulfill({
    status: 500, contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" },
    body: JSON.stringify({ code: 500, error_code: "unexpected_failure", msg: "Error sending confirmation email" }),
  }));
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Meera Joshi");
  await page.getByLabel("Email address").fill("meera@example.com");
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("We couldn't send the email because of a problem on our side.")).toBeVisible();
});

for (const path of ["/dashboard", "/assets", "/assets/new", "/profile", "/onboarding", "/settings", "/subscription"]) {
  test(`${path} sends visitors to log in`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}$`));
  });
}

test("a login link cannot send people to another site", async ({ page }) => {
  await page.goto("/login?next=//evil.example");
  await login(page, "demo@fixfolio.test", "fixfolio-demo-1");
  await expect(page).toHaveURL("http://localhost:3000/dashboard");
});

test("a dead reset link offers a new one", async ({ page }) => {
  await page.goto("/auth/confirm?token_hash=nope&type=recovery");
  await expect(page.getByText("This reset link no longer works")).toBeVisible();
  await page.goto("/reset-password");
  await expect(page.getByRole("link", { name: "Get a new link" })).toBeVisible();
});
