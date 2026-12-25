import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { composeEmail, handle, type Digest, type Settings } from "../../supabase/functions/send-reminder-emails/handler";

const digest = (name: string, count = 1): Digest => ({
  user_id: name, email: `${name}@example.com`, full_name: name,
  items: Array.from({ length: count }, (_, index) => ({
    id: `${name}-${index}`, kind: "maintenance" as const, title: "AC service", link: "/assets/1?tab=maintenance",
    details: { asset_name: "Bedroom AC", date: "2027-01-01" },
  })),
});
const settings: Settings = { supabaseUrl: "http://db", secretKey: "key", brevoKey: "brevo", from: "hello@example.com", siteUrl: "https://home.example/" };
const request = () => new Request("http://fn", { method: "POST", headers: { "x-job-secret": "s" } });

/** Stands in for both the database and Brevo. */
function world(waiting: Digest[], brevo: (to: string) => Response = () => Response.json({}, { status: 201 })) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  const send = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    calls.push({ url: String(url), body });
    if (String(url).includes("claim_reminder_emails")) return Response.json(waiting);
    if (String(url).includes("brevo")) return brevo(body.to[0].email);
    return new Response(null, { status: 204 });
  });
  return { send: send as typeof fetch, calls, finished: () => calls.findLast((call) => call.url.includes("finish_reminder_emails"))?.body };
}

beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => undefined); });
afterEach(() => { vi.restoreAllMocks(); });

describe("reminder email", () => {
  it("can't be broken by what people type", () => {
    const risky = digest("Asha");
    risky.items[0].title = '<img src=x onerror="alert(1)">\r\nBcc: someone';
    const email = composeEmail(risky, "https://home.example/");
    expect(email.htmlContent).not.toContain("<img");
    expect(email.subject).not.toMatch(/[\r\n]/);
    expect(email.htmlContent).toContain("https://home.example/assets/1?tab=maintenance");
    expect(email.textContent).toContain("Due 01/01/2027");
  });
  it("names one reminder in the subject and counts several", () => {
    expect(composeEmail(digest("Asha"), "https://x").subject).toBe("AC service: Bedroom AC");
    expect(composeEmail(digest("Asha", 3), "https://x").subject).toBe("3 reminders for your home");
  });
});

describe("the email job", () => {
  it.each(["brevoKey", "from", "siteUrl"] as const)("says so and takes nothing from the queue without %s", async (missing) => {
    const { send, calls, finished } = world([digest("Asha")]);
    const response = await handle(request(), { ...settings, [missing]: undefined }, send);
    expect(await response.json()).toEqual({ status: "not_configured" });
    expect(calls).toHaveLength(1);
    expect(finished()).toMatchObject({ p_status: "not_configured", p_sent: 0 });
  });
  it("sends one email to each person", async () => {
    const { send, calls, finished } = world([digest("Asha", 2), digest("Ravi")]);
    await handle(request(), settings, send);
    expect(calls.filter((call) => call.url.includes("brevo")).map((call) => call.body.to)).toEqual([[{ email: "Asha@example.com" }], [{ email: "Ravi@example.com" }]]);
    expect(finished()).toMatchObject({ p_status: "ready", p_sent: 2, p_failed: [] });
  });
  it("puts back only what didn't go out", async () => {
    const { send, finished } = world([digest("Asha", 2), digest("Ravi")], (to) => (to.startsWith("Asha") ? Response.json({ code: "invalid" }, { status: 400 }) : Response.json({}, { status: 201 })));
    await handle(request(), settings, send);
    expect(finished()).toMatchObject({ p_status: "ready", p_sent: 1, p_failed: ["Asha-0", "Asha-1"] });
  });
  it("reports trouble when nothing at all goes out", async () => {
    const { send, finished } = world([digest("Asha")], () => { throw new Error("offline"); });
    await handle(request(), settings, send);
    expect(finished()).toMatchObject({ p_status: "failing", p_sent: 0, p_failed: ["Asha-0"] });
  });
  it("needs the job's secret", async () => {
    const { send, calls } = world([]);
    expect((await handle(new Request("http://fn", { method: "POST" }), settings, send)).status).toBe(401);
    expect(calls).toHaveLength(0);
  });
});
