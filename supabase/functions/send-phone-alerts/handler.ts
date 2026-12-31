/**
 * Sends the day's alerts to the phones and computers that asked for them. The
 * daily job in the database calls it. It has no dependencies, so the unit tests
 * can run it as it is.
 */
import { authorization, encrypt, makeKeys, type Device, type KeyPair } from "./web-push.ts";

const MAX_PEOPLE = 1000;
const AT_ONCE = 10;
/** A phone that is switched off still gets the alert within two days. */
const KEEP_FOR_SECONDS = 2 * 24 * 60 * 60;
const SHOWN = 3;

type Item = {
  id: string;
  kind: "maintenance" | "warranty";
  title: string;
  link: string;
  details: { asset_name: string; date: string; warranty_type?: string };
};
export type Waiting = { user_id: string; devices: Device[]; items: Item[] };

export type Settings = {
  supabaseUrl: string;
  secretKey: string;
  /** Lets a push service reach whoever runs the site. */
  contact: string;
};

const text = {
  maintenance: (title: string, date: string) => `${title} is due on ${date}`,
  warranty: (date: string) => `Warranty ends on ${date}`,
  extended: (date: string) => `Extended warranty ends on ${date}`,
  many: (count: number) => `${count} reminders for your home`,
  more: (count: number) => `and ${count} more`,
};

const formatDate = (date: string) => date.split("-").reverse().join("/");
/** A push message has room for about 4,000 bytes, and a phone shows far less. */
const short = (value: string) => (value.length > 120 ? `${value.slice(0, 119)}…` : value);

const describe = ({ kind, title, details }: Item) => {
  const date = formatDate(details.date);
  if (kind === "maintenance") return text.maintenance(short(title), date);
  return details.warranty_type === "extended" ? text.extended(date) : text.warranty(date);
};

/** What public/alerts.js shows. One notification for the day, however many things are due. */
export function composeAlert(items: Item[]) {
  if (items.length === 1) return { title: describe(items[0]), body: short(items[0].details.asset_name), url: items[0].link };
  const lines = items.slice(0, SHOWN).map((item) => `${short(item.details.asset_name)}: ${describe(item)}`);
  if (items.length > SHOWN) lines.push(text.more(items.length - SHOWN));
  return { title: text.many(items.length), body: lines.join("\n"), url: "/notifications" };
}

export async function handle(request: Request, settings: Settings, send: typeof fetch = fetch): Promise<Response> {
  if (request.method !== "POST") return Response.json({ error: "method" }, { status: 405 });
  const secret = request.headers.get("x-job-secret");
  if (!secret) return Response.json({ error: "secret" }, { status: 401 });

  const database = async (name: string, body: Record<string, unknown>) => {
    const response = await send(`${settings.supabaseUrl}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { apikey: settings.secretKey, "Content-Type": "application/json" },
      body: JSON.stringify({ p_secret: secret, ...body }),
    });
    if (!response.ok) throw new Error(`${name} answered ${response.status}`);
    const answer = await response.text();
    return answer ? JSON.parse(answer) : null;
  };

  /** The site's keys. The first run makes them, so nobody has to. */
  const findKeys = async (): Promise<KeyPair> => {
    let [saved] = await database("push_keys", {});
    if (!saved?.private_key) {
      const made = await makeKeys();
      [saved] = await database("push_keys", { p_public: made.publicKey, p_private: made.privateKey });
    }
    return { publicKey: saved.public_key, privateKey: saved.private_key };
  };

  try {
    // The database checks the secret, so nobody else can set this off.
    const keys = await findKeys();
    const waiting = (await database("claim_push_alerts", { p_limit: MAX_PEOPLE })) as Waiting[];
    const reached = new Set<string>();
    const gone: string[] = [];
    let sent = 0;

    const deliver = async (person: Waiting, device: Device) => {
      try {
        const response = await send(device.endpoint, {
          method: "POST",
          headers: {
            Authorization: await authorization(device.endpoint, keys, settings.contact),
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            TTL: String(KEEP_FOR_SECONDS),
            Urgency: "high",
          },
          body: await encrypt(JSON.stringify(composeAlert(person.items)), device),
          redirect: "error",
          signal: AbortSignal.timeout(10_000),
        });
        await response.body?.cancel();
        // The person removed the app, or took the permission back.
        if (response.status === 404 || response.status === 410) return void gone.push(device.endpoint);
        if (!response.ok) throw new Error(`The push service answered ${response.status}`);
        sent += 1;
        reached.add(person.user_id);
      } catch (error) {
        // Never log the address or what the alert says.
        console.error("Phone alert not sent", error instanceof Error ? error.name : "", error instanceof Error && error.message.startsWith("The push") ? error.message : "");
      }
    };
    const jobs = waiting.flatMap((person) => person.devices.map((device) => () => deliver(person, device)));
    for (let start = 0; start < jobs.length; start += AT_ONCE) {
      await Promise.all(jobs.slice(start, start + AT_ONCE).map((job) => job()));
    }

    const failed = waiting.filter((person) => !reached.has(person.user_id)).flatMap((person) => person.items.map((item) => item.id));
    // Devices that are gone are normal. Trouble is when others were there and none could be reached.
    const status = sent === 0 && jobs.length > gone.length ? "failing" : "ready";
    await database("finish_push_alerts", { p_status: status, p_sent: sent, p_failed: failed, p_gone: gone });
    return Response.json({ status, sent, failed: jobs.length - sent });
  } catch (error) {
    console.error("Phone alerts stopped", error instanceof Error ? error.message : "");
    return Response.json({ status: "error" }, { status: 500 });
  }
}
