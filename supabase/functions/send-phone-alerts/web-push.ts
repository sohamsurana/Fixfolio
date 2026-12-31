/**
 * Web Push with the tools every browser and Deno already have: the message is
 * encrypted for one device (RFC 8291) and signed with this site's key (RFC 8292).
 * The push service in between can't read it.
 */
export type Device = { endpoint: string; p256dh: string; auth: string };
export type KeyPair = { publicKey: string; privateKey: string };

type Bytes = Uint8Array<ArrayBuffer>;

const utf8 = (text: string): Bytes => new TextEncoder().encode(text);
export const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const fromBase64Url = (text: string): Bytes =>
  Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (character) => character.charCodeAt(0));

function join(...parts: Uint8Array[]): Bytes {
  const whole = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return whole;
}

const curve = { name: "ECDH", namedCurve: "P-256" };
const signing = { name: "ECDSA", namedCurve: "P-256" };

/** Both keys as base64url: the public one is a raw point, the private one a raw number. */
export async function makeKeys(): Promise<KeyPair> {
  const pair = await crypto.subtle.generateKey(signing, true, ["sign", "verify"]);
  return {
    publicKey: toBase64Url(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey))),
    privateKey: (await crypto.subtle.exportKey("jwk", pair.privateKey)).d!,
  };
}

export function importPrivate({ publicKey, privateKey }: KeyPair, use: typeof curve, usages: KeyUsage[]) {
  const point = fromBase64Url(publicKey);
  const jwk = { kty: "EC", crv: "P-256", d: privateKey, x: toBase64Url(point.slice(1, 33)), y: toBase64Url(point.slice(33)) };
  return crypto.subtle.importKey("jwk", jwk, use, false, usages);
}

async function derive(secret: Bytes, salt: Bytes, info: Bytes, bytes: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

/** `sender` and `salt` are fresh for every message. Only a test passes its own. */
export async function encrypt(message: string, device: Device, sender?: KeyPair, salt: Bytes = crypto.getRandomValues(new Uint8Array(16))) {
  const own = sender ?? await makeKeys();
  const ownPublic = fromBase64Url(own.publicKey);
  const theirPublic = fromBase64Url(device.p256dh);
  const shared = new Uint8Array(await crypto.subtle.deriveBits(
    { name: "ECDH", public: await crypto.subtle.importKey("raw", theirPublic, curve, false, []) },
    await importPrivate(own, curve, ["deriveBits"]), 256));

  const secret = await derive(shared, fromBase64Url(device.auth), join(utf8("WebPush: info\0"), theirPublic, ownPublic), 32);
  const key = await derive(secret, salt, utf8("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await derive(secret, salt, utf8("Content-Encoding: nonce\0"), 12);
  const locked = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]),
    // The 2 marks the last and only record.
    join(utf8(message), new Uint8Array([2])));

  const recordSize = new Uint8Array([0, 0, 16, 0]);
  return join(salt, recordSize, new Uint8Array([ownPublic.length]), ownPublic, new Uint8Array(locked));
}

/** Proves to the push service that the message comes from the site the person agreed to. */
export async function authorization(endpoint: string, keys: KeyPair, contact: string, now = Date.now()) {
  const part = (value: unknown) => toBase64Url(utf8(JSON.stringify(value)));
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 60 * 60, sub: contact };
  const unsigned = `${part({ typ: "JWT", alg: "ES256" })}.${part(claims)}`;
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" }, await importPrivate(keys, signing, ["sign"]), utf8(unsigned));
  return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${keys.publicKey}`;
}
