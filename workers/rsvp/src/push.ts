type Env = {
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
};

type Subscription = {
  endpoint: string;
  p256dh: string;
  auth: string;
};

const SUBJECT = "mailto:cinderellacuya@gmail.com";

export async function pingSubscribers(
  env: Env,
  subscriptions: Array<Subscription & { block: string }>,
  message: { title: string; body: string; blocks: string },
) {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return { pinged: 0, ready: false, gone: [] as string[] };
  const payload = JSON.stringify({
    title: message.title,
    body: preview(message.body, message.blocks),
  });
  let pinged = 0;
  const gone: string[] = [];
  await Promise.all(
    subscriptions.map(async (subscription) => {
      if (!reaches(message.blocks, subscription.block || null)) return;
      const result = await sendPush(env, subscription, payload);
      if (result === "sent") pinged += 1;
      if (result === "gone") gone.push(subscription.endpoint);
    }),
  );
  return { pinged, ready: true, gone };
}

function listedBlocks(blocks: string) {
  const labeled = [...blocks.toLowerCase().matchAll(/(?:block|blk)\s*[-.]?\s*(\d+)/g)].map((match) => match[1]);
  if (labeled.length) return labeled;
  return blocks.match(/\d+/g) ?? [];
}

export function reaches(blocks: string, viewerBlock: string | null) {
  if (!viewerBlock) return true;
  const listed = listedBlocks(blocks);
  if (!listed.length) return true;
  return listed.includes(viewerBlock);
}

export function blockNumber(blockLot: string) {
  const labeled = blockLot.toLowerCase().match(/(?:block|blk|b)\s*[-.]?\s*(\d+)/);
  if (labeled) return labeled[1];
  const number = blockLot.match(/\d+/);
  return number ? number[0] : "";
}

async function sendPush(env: Env, subscription: Subscription, payload: string) {
  try {
    const local = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
    const localPublic = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
    const subscriberPublic = bytesFromB64Url(subscription.p256dh);
    const auth = bytesFromB64Url(subscription.auth);
    const imported = await crypto.subtle.importKey("raw", copy(subscriberPublic), { name: "ECDH", namedCurve: "P-256" }, false, []);
    const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: imported }, local.privateKey, 256));
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const body = await encryptPayload(payload, shared, auth, subscriberPublic, localPublic, salt);
    const origin = new URL(subscription.endpoint).origin;
    const token = await vapidToken(env, origin);
    const response = await fetch(subscription.endpoint, {
      method: "POST",
      headers: {
        TTL: "43200",
        Urgency: "high",
        "Content-Encoding": "aes128gcm",
        Authorization: `vapid t=${token}, k=${env.VAPID_PUBLIC_KEY}`,
      },
      body: copy(body),
    });
    if (response.status === 404 || response.status === 410) return "gone";
    return response.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

export async function encryptPayload(
  payload: string,
  shared: Uint8Array,
  auth: Uint8Array,
  subscriberPublic: Uint8Array,
  localPublic: Uint8Array,
  salt: Uint8Array,
) {
  const keyInfo = join(text("WebPush: info\0"), subscriberPublic, localPublic);
  const ikm = await hkdfExpand(await hkdfExtract(auth, shared), keyInfo, 32);
  const prk = await hkdfExtract(salt, ikm);
  const contentKey = await hkdfExpand(prk, text("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdfExpand(prk, text("Content-Encoding: nonce\0"), 12);
  const record = join(text(payload), new Uint8Array([2]));
  const cipherKey = await crypto.subtle.importKey("raw", copy(contentKey), { name: "AES-GCM" }, false, ["encrypt"]);
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: copy(nonce) }, cipherKey, copy(record)));
  const recordSize = new Uint8Array(4);
  new DataView(recordSize.buffer).setUint32(0, 4096);
  return join(salt, recordSize, new Uint8Array([localPublic.length]), localPublic, cipher);
}

async function vapidToken(env: Env, origin: string) {
  const jwk = JSON.parse(env.VAPID_PRIVATE_KEY || "") as JsonWebKey;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const header = b64url(text(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = b64url(text(JSON.stringify({ aud: origin, exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60, sub: SUBJECT })));
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, copy(text(`${header}.${payload}`))));
  return `${header}.${payload}.${b64url(signature)}`;
}

async function hkdfExtract(salt: Uint8Array, input: Uint8Array) {
  return hmac(salt, input);
}

async function hkdfExpand(prk: Uint8Array, info: Uint8Array, length: number) {
  const material = join(info, new Uint8Array([1]));
  return (await hmac(prk, material)).slice(0, length);
}

async function hmac(keyBytes: Uint8Array, data: Uint8Array) {
  const key = await crypto.subtle.importKey("raw", copy(keyBytes), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, copy(data)));
}

function preview(message: string, blocks: string) {
  const who = (blocks.match(/\d+/g) ?? []).join(", ");
  const lead = who ? `Blocks ${who}. ` : "";
  return `${lead}${message}`.slice(0, 180);
}

function text(value: string) {
  return new TextEncoder().encode(value);
}

function join(...parts: Uint8Array[]) {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const out = new Uint8Array(size);
  let offset = 0;
  parts.forEach((part) => {
    out.set(part, offset);
    offset += part.length;
  });
  return out;
}

function copy(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function b64url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function bytesFromB64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) out[index] = binary.charCodeAt(index);
  return out;
}
