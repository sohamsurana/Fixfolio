/**
 * Sends the day's reminder emails through Brevo. The daily job in the database
 * calls it. It has no dependencies, so the unit tests can run it as it is.
 */

/** Brevo's free plan allows 300 a day. The rest is left for login and password emails. */
const MAX_EMAILS = 200;
const AT_ONCE = 5;

type Item = {
  id: string;
  kind: "maintenance" | "warranty";
  title: string;
  link: string;
  details: { asset_name: string; date: string; warranty_type?: string };
};
export type Digest = { user_id: string; email: string; full_name: string | null; items: Item[] };

export type Settings = {
  supabaseUrl: string;
  secretKey: string;
  brevoKey?: string;
  /** An address that Brevo has confirmed belongs to you. */
  from?: string;
  siteUrl?: string;
};

const text = {
  one: (title: string, asset: string) => `${title}: ${asset}`,
  many: (count: number) => `${count} reminders for your home`,
  hello: (name: string | null) => (name ? `Hello ${name},` : "Hello,"),
  intro: "Here is what needs your attention.",
  maintenance: (date: string) => `Due ${date}`,
  warranty: (date: string) => `Ends ${date}`,
  warrantyTypes: { manufacturer: "Warranty", seller: "Seller warranty", extended: "Extended warranty" } as Record<string, string>,
  open: "Open in Fixfolio",
  why: "You get this email because reminder emails are on for your Fixfolio account.",
  stop: "Turn them off",
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

const formatDate = (date: string) => date.split("-").reverse().join("/");

export function composeEmail(digest: Digest, siteUrl: string) {
  const base = siteUrl.replace(/\/+$/, "");
  const lines = digest.items.map((item) => ({
    title: item.kind === "warranty" ? (text.warrantyTypes[item.details.warranty_type ?? ""] ?? item.title) : item.title,
    asset: item.details.asset_name,
    when: text[item.kind](formatDate(item.details.date)),
    link: base + item.link,
  }));
  const stopLink = `${base}/notifications`;
  const hello = text.hello(digest.full_name);
  const rows = lines.map((line) => `
        <tr><td style="padding:16px 0;border-top:1px solid #e2e8f0">
          <div style="font-weight:600">${escapeHtml(line.title)}</div>
          <div style="color:#475569">${escapeHtml(line.asset)}. ${line.when}.</div>
          <a href="${escapeHtml(line.link)}" style="color:#2563eb">${text.open}</a>
        </td></tr>`).join("");

  return {
    // Line breaks in a name must not reach the subject line.
    subject: (lines.length === 1 ? text.one(lines[0].title, lines[0].asset) : text.many(lines.length)).replace(/\s+/g, " "),
    htmlContent: `<!doctype html>
<html lang="en"><body style="margin:0;background:#f8fafc;color:#0f172a;font:16px/1.5 Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;text-align:left"><tr><td style="padding:24px">
      <div style="font-weight:700;color:#172554;margin-bottom:16px">Fixfolio</div>
      <p style="margin:0 0 4px">${escapeHtml(hello)}</p>
      <p style="margin:0 0 16px">${text.intro}</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}
      </table>
      <p style="margin:16px 0 0;padding-top:16px;border-top:1px solid #e2e8f0;font-size:13px;color:#5b6b82">${text.why} <a href="${escapeHtml(stopLink)}" style="color:#5b6b82">${text.stop}</a></p>
    </td></tr></table>
  </td></tr></table>
</body></html>`,
    textContent: [
      hello, "", text.intro, "",
      ...lines.flatMap((line) => [`${line.title}, ${line.asset}. ${line.when}.`, line.link, ""]),
      text.why, `${text.stop}: ${stopLink}`,
    ].join("\n"),
  };
}

export async function handle(request: Request, settings: Settings, send: typeof fetch = fetch): Promise<Response> {
  if (request.method !== "POST") return Response.json({ error: "method" }, { status: 405 });
  const secret = request.headers.get("x-job-secret");
  if (!secret) return Response.json({ error: "secret" }, { status: 401 });

  const database = async (name: string, body: unknown) => {
    const response = await send(`${settings.supabaseUrl}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { apikey: settings.secretKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${name} answered ${response.status}`);
    const answer = await response.text();
    return answer ? JSON.parse(answer) : null;
  };
  const finish = (status: string, sent = 0, failed: string[] = []) =>
    database("finish_reminder_emails", { p_secret: secret, p_status: status, p_sent: sent, p_failed: failed });

  const { brevoKey, from, siteUrl } = settings;
  try {
    // The database checks the secret, so nobody else can set this off.
    if (!brevoKey || !from || !siteUrl) {
      await finish("not_configured");
      return Response.json({ status: "not_configured" });
    }

    const waiting = (await database("claim_reminder_emails", { p_secret: secret, p_limit: MAX_EMAILS })) as Digest[];
    const failed: string[] = [];
    let sent = 0;

    const deliver = async (digest: Digest) => {
      try {
        const response = await send("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": brevoKey, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            sender: { name: "Fixfolio", email: from },
            to: [{ email: digest.email }],
            ...composeEmail(digest, siteUrl),
          }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) {
          const problem = await response.json().catch(() => null);
          throw new Error(`Brevo answered ${response.status} ${problem?.code ?? ""}`);
        }
        sent += 1;
      } catch (error) {
        // Never log the address or what the email says.
        console.error("Reminder email not sent", error instanceof Error ? error.message : "");
        failed.push(...digest.items.map((item) => item.id));
      }
    };
    for (let start = 0; start < waiting.length; start += AT_ONCE) {
      await Promise.all(waiting.slice(start, start + AT_ONCE).map(deliver));
    }

    // One bad address doesn't mean that email is broken for everyone.
    const status = waiting.length > 0 && sent === 0 ? "failing" : "ready";
    await finish(status, sent, failed);
    return Response.json({ status, sent, failed: waiting.length - sent });
  } catch (error) {
    console.error("Reminder emails stopped", error instanceof Error ? error.message : "");
    return Response.json({ status: "error" }, { status: 500 });
  }
}
