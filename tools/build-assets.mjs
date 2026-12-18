// Logó és banner generálása: node tools/build-assets.mjs
// Kimenet: assets/logo.svg, assets/logo.png (1024), assets/logo-256.png,
// assets/favicon.png (64), assets/banner.svg, assets/banner.png (1500x500).
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CONFIG } from "../config.js";
import { tierStyles } from "../assets/theme.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = (name) => join(root, "assets", name);
const FONT = "Futura, 'Avenir Next Condensed', 'Arial Narrow', sans-serif";

const defs = `
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fff3b0"/>
    <stop offset="0.3" stop-color="#f2c94c"/>
    <stop offset="0.58" stop-color="#b8862b"/>
    <stop offset="0.82" stop-color="#f6d365"/>
    <stop offset="1" stop-color="#9c6b1c"/>
  </linearGradient>
  <linearGradient id="gold2" x1="1" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fbe08a"/>
    <stop offset="0.45" stop-color="#d9a73a"/>
    <stop offset="1" stop-color="#f7dc7a"/>
  </linearGradient>
  <linearGradient id="goldText" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff6c4"/>
    <stop offset="0.5" stop-color="#f2c94c"/>
    <stop offset="1" stop-color="#c88f22"/>
  </linearGradient>
  <radialGradient id="face" cx="0.5" cy="0.4" r="0.65">
    <stop offset="0" stop-color="#1a6b4e"/>
    <stop offset="0.6" stop-color="#0b3426"/>
    <stop offset="1" stop-color="#041510"/>
  </radialGradient>
  <radialGradient id="bg" cx="0.5" cy="0.5" r="0.75">
    <stop offset="0" stop-color="#0e4a35"/>
    <stop offset="1" stop-color="#020d09"/>
  </radialGradient>`;

function rays(cx, cy, r, count, opacity) {
  let s = "";
  for (let i = 0; i < count; i++) {
    const a1 = (i / count) * Math.PI * 2;
    const a2 = a1 + Math.PI / count;
    s += `<path d="M${cx} ${cy} L${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)} L${cx + r * Math.cos(a2)} ${cy + r * Math.sin(a2)} Z"/>`;
  }
  return `<g fill="#f2c94c" opacity="${opacity}">${s}</g>`;
}

// Az érme 1024-es koordinátákban, középpont 512,512.
function coin() {
  let spokes = "";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    spokes += `<line x1="512" y1="512" x2="${512 + 384 * Math.cos(a)}" y2="${512 + 384 * Math.sin(a)}"/>`;
  }
  let bulbs = "";
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    if (Math.sin(a) > 0.72 && Math.sin(a) < 0.85) continue; // a lenti felirat mellett nincs izzó
    bulbs += `<circle cx="${512 + 360 * Math.cos(a)}" cy="${512 + 360 * Math.sin(a)}" r="7" opacity="${i % 2 ? 0.45 : 0.95}"/>`;
  }
  return `
  <circle cx="512" cy="512" r="456" fill="#3b2606" opacity="0.55" transform="translate(0 14)"/>
  <circle cx="512" cy="512" r="452" fill="url(#gold)"/>
  <circle cx="512" cy="512" r="441" fill="none" stroke="#7a5312" stroke-width="20" stroke-dasharray="9 8" opacity="0.6"/>
  <circle cx="512" cy="512" r="424" fill="url(#gold2)"/>
  <circle cx="512" cy="512" r="394" fill="#6b470e"/>
  <circle cx="512" cy="512" r="386" fill="url(#face)"/>
  <g stroke="#f2c94c" stroke-width="5" opacity="0.08">${spokes}</g>
  <g fill="#f6d365">${bulbs}</g>
  <text x="512" y="318" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="58" letter-spacing="18" fill="#f2c94c">OFFICIAL</text>
  <text x="512" y="612" text-anchor="middle" font-family="${FONT}" font-weight="800" font-stretch="condensed" font-size="300" fill="#010805" opacity="0.55">VMB</text>
  <text x="512" y="600" text-anchor="middle" font-family="${FONT}" font-weight="800" font-stretch="condensed" font-size="300" fill="url(#goldText)" stroke="#3b2606" stroke-width="5">VMB</text>
  <polyline points="352,744 430,700 486,726 572,660 632,680 690,630" fill="none" stroke="#7dffb4" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M664 614 L716 608 L704 660 Z" fill="#7dffb4"/>
  <text x="512" y="800" text-anchor="middle" font-family="${FONT}" font-weight="700" font-size="31" letter-spacing="5" fill="#f2c94c" opacity="0.9">VERY MUCH BULLISH</text>`;
}

const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs>${defs}</defs>
<rect width="1024" height="1024" fill="url(#bg)"/>
${rays(512, 512, 760, 24, 0.06)}
<g transform="translate(512 512) scale(0.9) translate(-512 -512)">${coin()}</g>
</svg>`;

// A banner jobb szélén a valódi kerék szeletei, a config szerint.
function wheel(cx, cy, r) {
  const styleFor = tierStyles(CONFIG.segments);
  const total = CONFIG.segments.reduce((s, x) => s + x.weight, 0);
  let a = -Math.PI / 2;
  let s = "";
  for (const seg of CONFIG.segments) {
    const w = (seg.weight / total) * Math.PI * 2;
    const x1 = cx + r * Math.cos(a), y1 = cy + r * Math.sin(a);
    const x2 = cx + r * Math.cos(a + w), y2 = cy + r * Math.sin(a + w);
    s += `<path d="M${cx} ${cy} L${x1} ${y1} A${r} ${r} 0 ${w > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z" fill="${styleFor(seg.amount).fill}" stroke="#0b2a1f" stroke-width="3"/>`;
    a += w;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r + 26}" fill="url(#gold)"/>${s}
  <circle cx="${cx}" cy="${cy}" r="${r * 0.22}" fill="url(#gold2)" stroke="#6b470e" stroke-width="6"/>`;
}

const bannerSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="500" viewBox="0 0 1500 500">
<defs>${defs}
  <linearGradient id="bannerBg" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#05170f"/>
    <stop offset="0.55" stop-color="#0b3628"/>
    <stop offset="1" stop-color="#041510"/>
  </linearGradient>
</defs>
<rect width="1500" height="500" fill="url(#bannerBg)"/>
${rays(250, 250, 900, 28, 0.05)}
${wheel(1540, 250, 300)}
<g transform="translate(250 250) scale(0.42) translate(-512 -512)">${coin()}</g>
<text x="478" y="196" font-family="${FONT}" font-weight="800" font-stretch="condensed" font-size="84" fill="url(#goldText)">OFFICIAL VMB COIN</text>
<text x="482" y="258" font-family="${FONT}" font-weight="700" font-size="34" letter-spacing="5" fill="#7dffb4">$VMB   VERY MUCH BULLISH</text>
<text x="482" y="320" font-family="${FONT}" font-weight="500" font-size="30" fill="#e8f2ec" opacity="0.85">Spin the wheel once a day. Win $VMB.</text>
</svg>`;

writeFileSync(out("logo.svg"), logoSvg);
writeFileSync(out("banner.svg"), bannerSvg);

const render = (src, dst, w, h) =>
  execFileSync("rsvg-convert", ["-w", String(w), "-h", String(h), "-o", out(dst), out(src)]);
render("logo.svg", "logo.png", 1024, 1024);
render("logo.svg", "logo-256.png", 256, 256);
render("logo.svg", "favicon.png", 64, 64);
render("banner.svg", "banner.png", 1500, 500);
console.log("Kész: logo.svg, logo.png, logo-256.png, favicon.png, banner.svg, banner.png");
