import { createECDH, createDecipheriv, createPublicKey, hkdfSync, verify } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { composeAlert, handle, type Settings, type Waiting } from "../../supabase/functions/send-phone-alerts/handler";
import { authorization, encrypt, fromBase64Url, makeKeys, toBase64Url } from "../../supabase/functions/send-phone-alerts/web-push";

/** Plays the browser: opens a message with a different implementation than the one that locked it. */
function phone(endpoint: string) {
  const own = createECDH("prime256v1");
  own.generateKeys();
  const auth = Buffer.from("0123456789abcdef");
  return {
    device: { endpoint, p256dh: own.getPublicKey("base64url"), auth: auth.toString("base64url") },
    open(message: Uint8Array) {
      const bytes = Buffer.from(message);
      const [salt, sender, locked] = [bytes.subarray(0, 16), bytes.subarray(21, 86), bytes.subarray(86)];
      const info = Buffer.concat([Buffer.from("WebPush: info\0"), own.getPublicKey(), sender]);
      const secret = Buffer.from(hkdfSync("sha256", own.computeSecret(sender), auth, info, 32));
      const part = (name: string, size: number) => Buffer.from(hkdfSync("sha256", secret, salt, `Content-Encoding: ${name}\0`, size));
      const decipher = createDecipheriv("aes-128-gcm", part("aes128gcm", 16), part("nonce", 12));
      decipher.setAuthTag(locked.subarray(-16));
      const text = Buffer.concat([decipher.update(locked.subarray(0, -16)), decipher.final()]);
      return JSON.parse(text.subarray(0, -1).toString());
    },
  };
}

const item = (name: string, extra = {}) => ({
  id: name, kind: "maintenance" as const, title: "Regular service", link: "/assets/1?tab=maintenance",
  details: { asset_name: name, date: "2027-01-07" }, ...extra,
});

describe("web push", () => {
  it("encrypts exactly as the example in RFC 8291", async () => {
    const message = await encrypt("When I grow up, I want to be a watermelon",
      { endpoint: "", p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" },
      { publicKey: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8", privateKey: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw" },
      fromBase64Url("DGv6ra1nlYgDCS1FRnbzlw"));
    expect(toBase64Url(message)).toBe("DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
  });
  it("signs for the push service it goes to", async () => {
    const keys = await makeKeys();
    const header = await authorization("https://fcm.googleapis.com/fcm/send/abc", keys, "https://home.example", 1_000_000);
    const [, head, body, signature] = header.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=/)!;
    expect(JSON.parse(Buffer.from(body, "base64url").toString())).toEqual({ aud: "https://fcm.googleapis.com", exp: 1000 + 43200, sub: "https://home.example" });
    const point = Buffer.from(keys.publicKey, "base64url");
    const key = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: point.subarray(1, 33).toString("base64url"), y: point.subarray(33).toString("base64url") } });
    expect(verify("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"))).toBe(true);
  });
});

describe("what the phone shows", () => {
  it("names one thing and opens it", () => {
    expect(composeAlert([item("Bedroom AC")])).toEqual({ title: "Regular service is due on 07/01/2027", body: "Bedroom AC", url: "/assets/1?tab=maintenance" });
    expect(composeAlert([item("Fridge", { kind: "warranty", details: { asset_name: "Fridge", date: "2027-01-07", warranty_type: "extended" } })]).title).toBe("Extended warranty ends on 07/01/2027");
  });
  it("sums up several in one alert", () => {
    const alert = composeAlert(["A", "B", "C", "D"].map((name) => item(name)));
    expect(alert).toMatchObject({ title: "4 reminders for your home", url: "/notifications" });
    expect(alert.body.split("\n")).toEqual(["A: Regular service is due on 07/01/2027", "B: Regular service is due on 07/01/2027", "C: Regular service is due on 07/01/2027", "and 1 more"]);
  });
});

describe("the phone alert job", () => {
  const settings: Settings = { supabaseUrl: "http://db", secretKey: "key", contact: "https://home.example" };
  const request = () => new Request("http://fn", { method: "POST", headers: { "x-job-secret": "s" } });
  beforeEach(() => { vi.spyOn(console, "error").mockImplementation(() => undefined); });
  afterEach(() => { vi.restoreAllMocks(); });

  /** Stands in for both the database and the push services. */
  function world(waiting: Waiting[], service: (url: string) => number = () => 201) {
    let keys = { public_key: null as string | null, private_key: null as string | null };
    const pushed: { url: string; body: Uint8Array }[] = [];
    let finished: Record<string, unknown> | undefined;
    const send = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const address = String(url);
      if (!address.startsWith("http://db")) {
        pushed.push({ url: address, body: init?.body as Uint8Array });
        return new Response(null, { status: service(address) });
      }
      const body = JSON.parse(String(init?.body));
      if (address.endsWith("push_keys")) {
        if (body.p_public) keys = { public_key: body.p_public, private_key: body.p_private };
        return Response.json([keys]);
      }
      if (address.endsWith("claim_push_alerts")) return Response.json(waiting);
      finished = body;
      return new Response(null, { status: 204 });
    });
    return { send: send as typeof fetch, pushed, finished: () => finished, keys: () => keys };
  }

  it("makes the site's keys on the first run, even with nobody to tell", async () => {
    const { send, finished, keys } = world([]);
    await handle(request(), settings, send);
    expect(keys().public_key).toMatch(/^[\w-]{87}$/);
    expect(finished()).toMatchObject({ p_status: "ready", p_sent: 0 });
    const made = keys().public_key;
    await handle(request(), settings, send);
    expect(keys().public_key).toBe(made);
  });
  it("reaches every device, and only that device can read it", async () => {
    const [one, two] = [phone("https://push.example/1"), phone("https://push.example/2")];
    const { send, pushed, finished } = world([{ user_id: "a", devices: [one.device, two.device], items: [item("Bedroom AC")] }]);
    await handle(request(), settings, send);
    expect(one.open(pushed.find(({ url }) => url.endsWith("1"))!.body)).toMatchObject({ body: "Bedroom AC" });
    expect(() => one.open(pushed.find(({ url }) => url.endsWith("2"))!.body)).toThrow();
    expect(finished()).toMatchObject({ p_status: "ready", p_sent: 2, p_failed: [], p_gone: [] });
  });
  it("forgets devices that are gone and puts back what reached nobody", async () => {
    const people = [
      { user_id: "a", devices: [phone("https://push.example/gone").device, phone("https://push.example/ok").device], items: [item("AC")] },
      { user_id: "b", devices: [phone("https://push.example/busy").device], items: [item("Fridge")] },
    ];
    const { send, finished } = world(people, (url) => (url.endsWith("gone") ? 410 : url.endsWith("busy") ? 503 : 201));
    await handle(request(), settings, send);
    expect(finished()).toMatchObject({ p_status: "ready", p_sent: 1, p_failed: ["Fridge"], p_gone: ["https://push.example/gone"] });
  });
  it("reports trouble when nothing at all gets through", async () => {
    const { send, finished } = world([{ user_id: "a", devices: [phone("https://push.example/1").device], items: [item("AC")] }], () => 403);
    await handle(request(), settings, send);
    expect(finished()).toMatchObject({ p_status: "failing", p_sent: 0, p_failed: ["AC"] });
  });
  it("needs the job's secret", async () => {
    const { send } = world([]);
    expect((await handle(new Request("http://fn", { method: "POST" }), settings, send)).status).toBe(401);
    expect(send).not.toHaveBeenCalled();
  });
});
