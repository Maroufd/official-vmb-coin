// A sorsolás ellenőrzése: node tools/check.mjs
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { CONFIG } from "../config.js";
import {
  base58Decode,
  base58Encode,
  isValidSolanaAddress,
  budapestDate,
  isValidDay,
  drawForAddress,
  pickSegment,
  oddsTable,
} from "../assets/draw.js";

import { qrMatrix } from "../assets/qr.js";

const segments = CONFIG.segments;
let failures = 0;
const test = async (name, fn) => {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (err) {
    failures++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
};

await test("ismert címek érvényesek (32 bájt)", () => {
  for (const a of [
    "11111111111111111111111111111111",
    "So11111111111111111111111111111111111111112",
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    "TokenzQdBNbLqP5VEhdkAS6EPFLC1PEnBqCXEpPxuEb",
  ]) {
    assert.equal(base58Decode(a).length, 32, a);
    assert.ok(isValidSolanaAddress(a), a);
  }
});

await test("hibás címek elutasítva", () => {
  for (const a of ["", "0OIl", "abc", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGG", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1vX", "x".repeat(70)]) {
    assert.ok(!isValidSolanaAddress(a), JSON.stringify(a));
  }
});

await test("base58 oda-vissza", () => {
  for (let i = 0; i < 2000; i++) {
    const bytes = randomBytes(32);
    if (i % 10 === 0) bytes[0] = 0;
    assert.deepEqual(base58Decode(base58Encode(bytes)), new Uint8Array(bytes));
  }
});

await test("budapesti dátum", () => {
  assert.equal(budapestDate(new Date("2026-12-18T22:59:00Z")), "2026-12-18");
  assert.equal(budapestDate(new Date("2026-12-18T23:01:00Z")), "2026-12-19");
  assert.equal(budapestDate(new Date("2026-07-01T21:59:00Z")), "2026-07-01");
  assert.equal(budapestDate(new Date("2026-07-01T22:01:00Z")), "2026-07-02");
  assert.ok(isValidDay("2026-12-18"));
  assert.ok(!isValidDay("2026-02-30"));
  assert.ok(!isValidDay("2026-12-1"));
});

await test("determinisztikus: ugyanaz a cím és nap ugyanazt adja", async () => {
  const addr = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
  const a = await drawForAddress(segments, addr, "2026-12-18");
  const b = await drawForAddress(segments, "  " + addr + "\n", "2026-12-18");
  assert.equal(a.index, b.index);
  assert.equal(a.code, b.code);
  assert.ok(a.offset >= 0.15 && a.offset <= 0.85);
  const c = await drawForAddress(segments, addr, "2026-12-19");
  assert.notEqual(a.seedHex, c.seedHex);
});

await test("pickSegment határok", () => {
  assert.equal(pickSegment(segments, 0), 0);
  assert.equal(pickSegment(segments, 0.999999999), segments.length - 1);
});

await test("QR-kód: méret, keresőminták és stabil kimenet", () => {
  const url = `https://pump.fun/coin/${CONFIG.mint || "x".repeat(44)}`;
  const m = qrMatrix(url);
  assert.equal(m.length, 37);
  assert.ok(m.every((row) => row.length === m.length));
  for (const [x, y] of [[0, 0], [30, 0], [0, 30]]) {
    for (let i = 0; i < 7; i++) {
      assert.ok(m[y][x + i] && m[y + 6][x + i] && m[y + i][x] && m[y + i][x + 6]);
    }
    assert.ok(m[y + 3][x + 3] && !m[y + 1][x + 1]);
  }
  assert.deepEqual(qrMatrix(url), m);
  assert.equal(qrMatrix("a").length, 21);
  assert.throws(() => qrMatrix("x".repeat(400)));
});

const N = 100000;
await test(`eloszlás ${N} véletlen címen a súlyok szerint (< 0,5 százalékpont)`, async () => {
  const { rows, total } = oddsTable(segments);
  const hits = new Map(rows.map((r) => [r.amount, 0]));
  for (let i = 0; i < N; i++) {
    const addr = base58Encode(randomBytes(32));
    const r = await drawForAddress(segments, addr, "2026-12-18");
    hits.set(r.segment.amount, hits.get(r.segment.amount) + 1);
  }
  for (const r of rows) {
    const observed = hits.get(r.amount) / N;
    const diff = Math.abs(observed - r.weight / total) * 100;
    assert.ok(diff < 0.5, `${r.amount}: várt ${(r.probability * 100).toFixed(2)}%, kapott ${(observed * 100).toFixed(2)}%`);
  }
});

const { rows, expected } = oddsTable(segments);
console.log("\nNyereménytábla:");
for (const r of rows) {
  console.log(`  ${String(r.amount).padStart(7)} VMB  ${(r.probability * 100).toFixed(1).padStart(5)}%  (${r.slices} szelet)`);
}
console.log(`  Várható kifizetés pörgetésenként: ${Math.round(expected)} VMB`);
console.log(`  Szeletek: ${segments.length}`);

if (failures) {
  console.log(`\n${failures} hiba.`);
  process.exit(1);
}
console.log("\nMinden ellenőrzés rendben.");
