// A napi pörgetés sorsolása. Böngészőben és Node-ban is fut.
//
// Szabály: seed = SHA-256("OFFICIAL-VMB|v1|" + cím + "|" + nap), ahol a nap
// Europe/Budapest szerinti YYYY-MM-DD. Ugyanaz a cím ugyanazon a napon mindig
// ugyanazt az eredményt kapja, így bárki újra tudja számolni.

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const SALT = "OFFICIAL-VMB|v1|";

export function base58Decode(str) {
  if (typeof str !== "string" || str.length === 0 || str.length > 64) return null;
  const bytes = [];
  for (const ch of str) {
    const val = ALPHABET.indexOf(ch);
    if (val < 0) return null;
    let carry = val;
    for (let j = 0; j < bytes.length; j++) {
      carry += bytes[j] * 58;
      bytes[j] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (const ch of str) {
    if (ch !== "1") break;
    bytes.push(0);
  }
  return new Uint8Array(bytes.reverse());
}

export function base58Encode(bytes) {
  const digits = [];
  for (const byte of bytes) {
    let carry = byte;
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  let out = "";
  for (const byte of bytes) {
    if (byte !== 0) break;
    out += "1";
  }
  for (let i = digits.length - 1; i >= 0; i--) out += ALPHABET[digits[i]];
  return out;
}

export function normalizeAddress(input) {
  return String(input || "").replace(/\s+/g, "");
}

export function isValidSolanaAddress(input) {
  const bytes = base58Decode(normalizeAddress(input));
  return bytes !== null && bytes.length === 32;
}

// A mai nap Budapesten, YYYY-MM-DD alakban.
export function budapestDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Budapest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function isValidDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const d = new Date(`${day}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === day;
}

export async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return new Uint8Array(digest);
}

export function totalWeight(segments) {
  return segments.reduce((sum, s) => sum + s.weight, 0);
}

// u: egyenletes szám a [0, 1) tartományban. Visszaadja a szelet indexét.
export function pickSegment(segments, u) {
  let target = u * totalWeight(segments);
  for (let i = 0; i < segments.length; i++) {
    target -= segments[i].weight;
    if (target < 0) return i;
  }
  return segments.length - 1;
}

function toHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function drawForAddress(segments, address, day) {
  const addr = normalizeAddress(address);
  if (!isValidSolanaAddress(addr)) throw new Error("Érvénytelen Solana cím.");
  if (!isValidDay(day)) throw new Error("Érvénytelen dátum.");
  const seed = await sha256(SALT + addr + "|" + day);
  let n = 0;
  for (let i = 0; i < 6; i++) n = n * 256 + seed[i];
  const u = n / 2 ** 48;
  const index = pickSegment(segments, u);
  // A mutató helye a szeleten belül (0.15 és 0.85 között, hogy ne a határon álljon meg).
  const offset = 0.15 + 0.7 * ((seed[6] * 256 + seed[7]) / 65536);
  const seedHex = toHex(seed);
  return {
    address: addr,
    day,
    index,
    segment: segments[index],
    offset,
    code: seedHex.slice(0, 8).toUpperCase(),
    seedHex,
  };
}

// Összesítés nyereményszintenként: esély és várható érték pörgetésenként.
export function oddsTable(segments) {
  const total = totalWeight(segments);
  const byAmount = new Map();
  for (const s of segments) {
    const row = byAmount.get(s.amount) || { amount: s.amount, weight: 0, slices: 0 };
    row.weight += s.weight;
    row.slices += 1;
    byAmount.set(s.amount, row);
  }
  const rows = [...byAmount.values()]
    .sort((a, b) => a.amount - b.amount)
    .map((r) => ({ ...r, probability: r.weight / total }));
  const expected = rows.reduce((sum, r) => sum + r.amount * r.probability, 0);
  return { rows, expected, total };
}
