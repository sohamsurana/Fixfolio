import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import type { Database } from "@/lib/supabase/database.types";

const local = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
) as { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string };
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(local.API_URL)) throw new Error("These tests run only on a local database.");

/** Skips the access rules. For setting up and checking tests on the local database only. */
export const admin = createClient<Database>(local.API_URL, local.SECRET_KEY, { auth: { persistSession: false } });

/** Another device, with only what a browser has. */
export const visitor = () => createClient<Database>(local.API_URL, local.PUBLISHABLE_KEY, { auth: { persistSession: false } });

export const password = "test-password-1";

export async function createAccount({ onboarded = true, name = "Meera Joshi" } = {}) {
  const email = `e2e-${randomUUID()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: name } });
  if (error) throw error;
  if (onboarded) await admin.from("profiles").update({ onboarded_at: new Date().toISOString() }).eq("id", data.user.id);
  const household = await admin.from("households").select("id").eq("owner_id", data.user.id).single();
  return { id: data.user.id, email, household: household.data!.id };
}

/** For the few settings that the API can't reach. */
export const sql = (query: string) =>
  execFileSync("docker", ["exec", "-i", "supabase_db_fixfolio", "psql", "-U", "postgres", "-At", "-v", "ON_ERROR_STOP=1", "-c", query], { encoding: "utf8" }).trim();

export async function login(page: Page, email: string, secret = password) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("textbox", { name: "Password" }).fill(secret);
  await page.getByRole("button", { name: "Log in" }).click();
  // Going elsewhere before this finishes would cancel the login.
  await expect(page).not.toHaveURL(/\/login/);
}

export async function expectToFit(page: Page) {
  // Not window.innerWidth: a phone zooms out to fit a page that is too wide, and that grows with it.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}
