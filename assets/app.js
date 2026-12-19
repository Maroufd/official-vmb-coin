import { CONFIG } from "../config.js";
import {
  drawForAddress,
  pickSegment,
  isValidSolanaAddress,
  normalizeAddress,
  budapestDate,
  isValidDay,
  oddsTable,
  totalWeight,
} from "./draw.js";
import { tierStyles } from "./theme.js";
import { qrMatrix, qrSvgPath } from "./qr.js";

const $ = (id) => document.getElementById(id);
const fmt = new Intl.NumberFormat("hu-HU");
const TAU = Math.PI * 2;
const POINTER = -Math.PI / 2; // a mutató a kerék tetején áll
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const segments = CONFIG.segments;
const styleFor = tierStyles(segments);
const ticker = CONFIG.ticker;
const vmb = (n) => `${fmt.format(n)} ${ticker}`;
const mod = (a, n) => ((a % n) + n) % n;

/* ---------- Szöveg a configból ---------- */

for (const el of document.querySelectorAll("[data-cfg]")) {
  const value = CONFIG[el.dataset.cfg];
  if (value) el.textContent = value;
}
$("giftTitle").textContent = CONFIG.giftTitle;
$("giftMessage").textContent = CONFIG.giftMessage;
$("giftFrom").textContent = CONFIG.giftFrom ? `${CONFIG.giftFrom}` : "";

function renderContract() {
  const box = $("caBox");
  box.replaceChildren();
  if (!CONFIG.mint) {
    const soon = document.createElement("span");
    soon.className = "soon";
    soon.textContent = "A coin hamarosan indul a pump.fun-on.";
    box.append(soon);
    return;
  }
  const label = document.createElement("span");
  label.textContent = "CA:";
  const code = document.createElement("code");
  code.textContent = `${CONFIG.mint.slice(0, 6)}...${CONFIG.mint.slice(-6)}`;
  code.title = CONFIG.mint;
  const copy = document.createElement("button");
  copy.type = "button";
  copy.className = "ghost-btn";
  copy.textContent = "CA másolása";
  copy.addEventListener("click", () => copyText(CONFIG.mint, copy, "Másolva"));
  code.classList.add("copyable");
  code.addEventListener("click", () => copyText(CONFIG.mint, copy, "Másolva"));
  const pump = link(`https://pump.fun/coin/${CONFIG.mint}`, "pump.fun");
  const scan = link(`https://solscan.io/token/${CONFIG.mint}`, "Solscan");
  box.append(label, code, copy, pump, scan);
}

function link(href, text) {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = text;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

async function loadPool() {
  if (!CONFIG.rpcUrl || !CONFIG.mint || !CONFIG.prizeWallet) return;
  try {
    const res = await fetch(CONFIG.rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTokenAccountsByOwner",
        params: [CONFIG.prizeWallet, { mint: CONFIG.mint }, { encoding: "jsonParsed" }],
      }),
    });
    const json = await res.json();
    const accounts = json?.result?.value;
    if (!Array.isArray(accounts)) return;
    const sum = accounts.reduce((s, a) => s + (a.account.data.parsed.info.tokenAmount.uiAmount || 0), 0);
    $("poolAmount").textContent = vmb(Math.floor(sum));
    $("poolBox").hidden = false;
    $("vaultAmount").textContent = vmb(Math.floor(sum));
    const { expected } = oddsTable(segments);
    if (expected > 0) {
      $("vaultSpins").textContent = `(nagyjából ${fmt.format(Math.floor(sum / expected))} pörgetésre elég)`;
    }
    $("vaultPool").hidden = false;
  } catch {
    // Az élő egyenleg csak extra: ha nem elérhető, egyszerűen nem jelenik meg.
  }
}

/* ---------- Élő árfolyam (DexScreener) ---------- */

const usd = (n, digits) =>
  `${Number(n).toLocaleString("hu-HU", digits)} USD`;

async function loadMarket() {
  if (!CONFIG.mint) return;
  try {
    const res = await fetch(`https://api.dexscreener.com/tokens/v1/solana/${CONFIG.mint}`);
    if (!res.ok) return;
    const pairs = await res.json();
    if (!Array.isArray(pairs) || pairs.length === 0) return;
    // Több pool esetén a legnagyobb likviditású számít.
    const pair = pairs.reduce((best, p) => ((p.liquidity?.usd || 0) > (best.liquidity?.usd || 0) ? p : best));
    const price = Number(pair.priceUsd);
    if (!Number.isFinite(price) || price <= 0) return;

    $("statPrice").textContent = usd(price, { maximumSignificantDigits: 4 });
    const cap = pair.marketCap ?? pair.fdv;
    $("statCap").textContent = cap != null ? usd(cap, { maximumFractionDigits: 0 }) : "nincs adat";
    const volume = pair.volume?.h24;
    $("statVolume").textContent = volume != null ? usd(volume, { maximumFractionDigits: 0 }) : "nincs adat";
    const change = pair.priceChange?.h24;
    const changeEl = $("statChange");
    changeEl.classList.remove("up", "down");
    if (change != null) {
      const sign = change > 0 ? "+" : "";
      changeEl.textContent = `${sign}${Number(change).toLocaleString("hu-HU", { maximumFractionDigits: 2 })}%`;
      if (change > 0) changeEl.classList.add("up");
      if (change < 0) changeEl.classList.add("down");
    } else {
      changeEl.textContent = "nincs adat";
    }
    if (/^https:\/\/dexscreener\.com\//.test(pair.url || "")) $("statSource").href = pair.url;
    $("statTime").textContent = new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });
    $("piac").hidden = false;
  } catch {
    // Ha az árfolyam nem elérhető, a blokk rejtve marad, vagy a legutóbbi adat látszik.
  }
}

/* ---------- Útmutató és nyereménytárca ---------- */

function renderGuide() {
  if (!CONFIG.mint) return;
  $("guidePump").href = `https://pump.fun/coin/${CONFIG.mint}`;
  $("guideCa").textContent = CONFIG.mint;
  $("guideCopy").addEventListener("click", (e) => copyText(CONFIG.mint, e.currentTarget));
  renderQr(`https://pump.fun/coin/${CONFIG.mint}`);
  $("utmutato").hidden = false;
}

function qrSvg(url) {
  const NS = "http://www.w3.org/2000/svg";
  const { d, size } = qrSvgPath(qrMatrix(url));
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `QR-kód: ${url}`);
  svg.setAttribute("shape-rendering", "crispEdges");
  const bg = document.createElementNS(NS, "rect");
  bg.setAttribute("width", size);
  bg.setAttribute("height", size);
  bg.setAttribute("fill", "#ffffff");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", "#000000");
  svg.append(bg, path);
  return svg;
}

function renderQr(url) {
  const dialog = $("qrDialog");
  $("qrSmall").replaceChildren(qrSvg(url));
  $("qrBig").replaceChildren(qrSvg(url));
  $("qrUrl").textContent = url.replace(/^https:\/\//, "");
  const open = () => dialog.showModal();
  $("qrOpen").addEventListener("click", open);
  $("qrShow").addEventListener("click", open);
  $("qrClose").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => e.target === dialog && dialog.close());
  if (new URLSearchParams(location.search).has("qr")) open();
}

function renderVault() {
  if (!CONFIG.prizeWallet) return;
  $("vaultAddr").textContent = CONFIG.prizeWallet;
  $("vaultScan").href = `https://solscan.io/account/${CONFIG.prizeWallet}`;
  $("vaultCopy").addEventListener("click", (e) => copyText(CONFIG.prizeWallet, e.currentTarget));
  $("nyeremenytarca").hidden = false;
}

/* ---------- Esélytábla ---------- */

function renderOdds() {
  const { rows, expected } = oddsTable(segments);
  const body = $("oddsBody");
  body.replaceChildren();
  for (const r of [...rows].reverse()) {
    const tr = document.createElement("tr");
    const name = document.createElement("td");
    const sw = document.createElement("span");
    sw.className = "swatch";
    sw.style.background = styleFor(r.amount).fill;
    const label = r.amount === 0 ? "Bukta (0)" : vmb(r.amount);
    name.append(sw, document.createTextNode(styleFor(r.amount).kind === "jackpot" ? `JACKPOT, ${label}` : label));
    const p = document.createElement("td");
    p.textContent = `${(r.probability * 100).toLocaleString("hu-HU", { maximumFractionDigits: 2 })}%`;
    const n = document.createElement("td");
    n.textContent = String(r.slices);
    tr.append(name, p, n);
    body.append(tr);
  }
  $("evAmount").textContent = vmb(Math.round(expected));
}

/* ---------- A kerék ---------- */

const canvas = $("wheel");
const ctx = canvas.getContext("2d");
const total = totalWeight(segments);
const slices = [];
{
  let acc = 0;
  for (const seg of segments) {
    const w = (seg.weight / total) * TAU;
    slices.push({ start: acc, end: acc + w, seg });
    acc += w;
  }
}

let size = 0; // CSS pixel
let dpr = 1;
let face = null; // előre kirajzolt keréklap
let rotation = POINTER - (slices[0].start + slices[0].end) / 2; // induláskor a jackpot a mutató alatt
let spinning = false;
let lastIndex = -1;

function sliceIndexAtPointer() {
  const phi = mod(POINTER - rotation, TAU);
  for (let i = 0; i < slices.length; i++) {
    if (phi >= slices[i].start && phi < slices[i].end) return i;
  }
  return slices.length - 1;
}

function resize() {
  const rect = canvas.getBoundingClientRect();
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  size = rect.width;
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  buildFace();
  draw(performance.now());
}

function radius() {
  return (size / 2) * 0.86;
}

function buildFace() {
  const R = radius();
  const px = Math.ceil(R * 2 * dpr);
  face = document.createElement("canvas");
  face.width = px;
  face.height = px;
  const f = face.getContext("2d");
  f.scale(dpr, dpr);
  f.translate(R, R);

  for (const s of slices) {
    const st = styleFor(s.seg.amount);
    f.beginPath();
    f.moveTo(0, 0);
    f.arc(0, 0, R, s.start, s.end);
    f.closePath();
    if (st.kind === "jackpot") {
      const g = f.createRadialGradient(0, 0, R * 0.2, 0, 0, R);
      g.addColorStop(0, "#fff3b0");
      g.addColorStop(0.6, "#f2c94c");
      g.addColorStop(1, "#c88f22");
      f.fillStyle = g;
    } else {
      f.fillStyle = st.fill;
    }
    f.fill();
    // enyhe árnyalás, hogy ne legyen lapos
    const shade = f.createRadialGradient(0, 0, R * 0.25, 0, 0, R);
    shade.addColorStop(0, "rgba(255,255,255,0.10)");
    shade.addColorStop(1, "rgba(0,0,0,0.22)");
    f.fillStyle = shade;
    f.fill();
    f.strokeStyle = "rgba(10, 35, 26, 0.9)";
    f.lineWidth = Math.max(1, R * 0.006);
    f.stroke();
  }

  // feliratok a szeletek közepén, sugárirányban
  for (const s of slices) {
    const st = styleFor(s.seg.amount);
    const mid = (s.start + s.end) / 2;
    const width = s.end - s.start;
    const fontSize = Math.max(8, Math.min(R * 0.085, R * 0.8 * width * 0.72));
    f.save();
    f.rotate(mid);
    f.fillStyle = st.ink;
    f.font = `${fontSize}px Bungee, "Arial Black", sans-serif`;
    f.textAlign = "right";
    f.textBaseline = "middle";
    f.shadowColor = st.kind === "jackpot" ? "transparent" : "rgba(0,0,0,0.45)";
    f.shadowBlur = 3;
    f.fillText(s.seg.label, R * 0.93, 0);
    f.restore();
  }
}

function draw(now) {
  const R = radius();
  const c = size / 2;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  // külső arany perem
  const rimOuter = R * 1.13;
  const rim = ctx.createLinearGradient(0, 0, size, size);
  rim.addColorStop(0, "#fff1a8");
  rim.addColorStop(0.35, "#f2c94c");
  rim.addColorStop(0.6, "#9c6b1c");
  rim.addColorStop(1, "#f6d365");
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = R * 0.08;
  ctx.shadowOffsetY = R * 0.03;
  ctx.beginPath();
  ctx.arc(c, c, rimOuter, 0, TAU);
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(c, c, R * 1.015, 0, TAU);
  ctx.fillStyle = "#3b2606";
  ctx.fill();

  // izzók a peremen: álló helyzetben lassan villognak, pörgés közben futnak
  const bulbs = 32;
  const phase = spinning ? Math.floor(now / 70) : Math.floor(now / 650);
  for (let i = 0; i < bulbs; i++) {
    const a = (i / bulbs) * TAU;
    const lit = spinning ? (i + phase) % 4 === 0 : (i + phase) % 2 === 0;
    const x = c + Math.cos(a) * R * 1.072;
    const y = c + Math.sin(a) * R * 1.072;
    ctx.beginPath();
    ctx.arc(x, y, R * 0.022, 0, TAU);
    ctx.fillStyle = lit ? "#fffbe0" : "#8a6420";
    if (lit) {
      ctx.shadowColor = "rgba(255, 236, 150, 0.95)";
      ctx.shadowBlur = R * 0.05;
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // a forgó lap
  ctx.save();
  ctx.translate(c, c);
  ctx.rotate(rotation);
  ctx.drawImage(face, -R, -R, R * 2, R * 2);
  ctx.restore();

  // közép
  const hubR = R * 0.2;
  const hub = ctx.createRadialGradient(c - hubR * 0.3, c - hubR * 0.3, hubR * 0.1, c, c, hubR);
  hub.addColorStop(0, "#fff3b0");
  hub.addColorStop(0.55, "#f2c94c");
  hub.addColorStop(1, "#a8741e");
  ctx.beginPath();
  ctx.arc(c, c, hubR * 1.12, 0, TAU);
  ctx.fillStyle = "#3b2606";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c, c, hubR, 0, TAU);
  ctx.fillStyle = hub;
  ctx.fill();
  ctx.fillStyle = "#3b2606";
  ctx.font = `${hubR * 0.55}px Bungee, "Arial Black", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(ticker, c, c + hubR * 0.04);
}

let idlePhase = -1;
function loop(now) {
  // álló helyzetben csak akkor rajzolunk, ha az izzók váltanak
  const phase = Math.floor(now / 650);
  if (!spinning && phase !== idlePhase) {
    idlePhase = phase;
    draw(now);
  }
  requestAnimationFrame(loop);
}

const ease = (t) => 1 - Math.pow(1 - t, 4);

function spinTo(index, offset, turns) {
  return new Promise((resolve) => {
    const s = slices[index];
    const target = s.start + offset * (s.end - s.start);
    const from = rotation;
    const delta = mod(POINTER - target - from, TAU) + turns * TAU;
    const duration = reduceMotion ? 1200 : 5200 + turns * 180;
    const t0 = performance.now();
    spinning = true;
    lastIndex = sliceIndexAtPointer();
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / duration);
      rotation = from + delta * ease(t);
      const idx = sliceIndexAtPointer();
      if (idx !== lastIndex) {
        lastIndex = idx;
        tick();
      }
      draw(now);
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        rotation = mod(rotation, TAU);
        spinning = false;
        resolve();
      }
    };
    requestAnimationFrame(frame);
  });
}

/* ---------- Hang ---------- */

let audio = null;
let soundOn = localStorage.getItem("vmb:sound") !== "off";

function updateSoundButton() {
  const b = $("soundToggle");
  b.setAttribute("aria-pressed", String(soundOn));
  b.textContent = soundOn ? "Hang: be" : "Hang: ki";
}

function ensureAudio() {
  if (!soundOn) return null;
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio = new AC();
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}

function beep(freq, start, dur, type = "sine", gain = 0.12) {
  const ac = ensureAudio();
  if (!ac) return;
  const t = ac.currentTime + start;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function tick() {
  const p = $("pointer");
  p.classList.remove("tick");
  void p.offsetWidth;
  p.classList.add("tick");
  beep(1900, 0, 0.03, "square", 0.04);
}

function winSound(kind) {
  if (kind === "zero") {
    beep(392, 0, 0.18, "triangle", 0.1);
    beep(262, 0.16, 0.32, "triangle", 0.1);
    return;
  }
  const notes = kind === "jackpot" ? [523, 659, 784, 1047, 784, 1047, 1319] : [523, 659, 784, 1047];
  notes.forEach((n, i) => beep(n, i * 0.09, 0.22, "triangle", 0.1));
}

/* ---------- Konfetti ---------- */

const confettiCanvas = $("confetti");
const cctx = confettiCanvas.getContext("2d");

function confetti(amount) {
  if (reduceMotion) return;
  const w = (confettiCanvas.width = window.innerWidth * dpr);
  const h = (confettiCanvas.height = window.innerHeight * dpr);
  const colors = ["#f2c94c", "#fff1a8", "#7dffb4", "#14a06f", "#ffffff", "#c2367a"];
  const parts = Array.from({ length: amount }, () => ({
    x: w / 2 + (Math.random() - 0.5) * w * 0.3,
    y: h * 0.35,
    vx: (Math.random() - 0.5) * 18 * dpr,
    vy: (-Math.random() * 16 - 6) * dpr,
    r: (Math.random() * 5 + 3) * dpr,
    rot: Math.random() * TAU,
    vr: (Math.random() - 0.5) * 0.4,
    color: colors[(Math.random() * colors.length) | 0],
  }));
  const t0 = performance.now();
  const frame = (now) => {
    const t = now - t0;
    cctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.vy += 0.45 * dpr;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      cctx.save();
      cctx.translate(p.x, p.y);
      cctx.rotate(p.rot);
      cctx.globalAlpha = Math.max(0, 1 - t / 3200);
      cctx.fillStyle = p.color;
      cctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      cctx.restore();
    }
    if (t < 3200) requestAnimationFrame(frame);
    else cctx.clearRect(0, 0, w, h);
  };
  requestAnimationFrame(frame);
}

/* ---------- Pörgetés ---------- */

// Mobilon a gomb a kerék alatt van: pörgetéskor a kereket, utána az eredményt görgetjük elő.
function reveal(el, block) {
  const r = el.getBoundingClientRect();
  if (r.top < 60 || r.bottom > window.innerHeight) {
    el.scrollIntoView({ block, behavior: reduceMotion ? "auto" : "smooth" });
  }
}

function setBusy(busy) {
  $("spinDaily").disabled = busy;
  $("spinPractice").disabled = busy;
}

function showResult({ kicker, amount, note, kind, claim }) {
  const box = $("result");
  box.hidden = false;
  box.classList.toggle("zero", kind === "zero");
  box.classList.toggle("jackpot", kind === "jackpot");
  $("resultKicker").textContent = kicker;
  $("resultAmount").textContent = amount;
  $("resultNote").textContent = note;
  $("claimBox").hidden = !claim;
  if (claim) $("claimText").value = claim;
  $("copyClaim").textContent = "Kérés másolása";
  setTimeout(() => reveal(box, "nearest"), 350);
}

function pageUrl() {
  return `${location.origin}${location.pathname}`;
}

function claimText(r) {
  const verify = `${pageUrl()}?ellenoriz=${encodeURIComponent(r.address)}&nap=${r.day}#ellenorzes`;
  return [
    `${ticker} nyeremény kérés`,
    `Nap: ${r.day}`,
    `Cím: ${r.address}`,
    `Nyeremény: ${vmb(r.segment.amount)}`,
    `Ellenőrző kód: ${r.code}`,
    `Ellenőrzés: ${verify}`,
  ].join("\n");
}

function addrError(message) {
  const input = $("addr");
  const hint = $("addrHint");
  input.classList.toggle("invalid", Boolean(message));
  if (message) {
    hint.textContent = message;
    hint.classList.add("error");
    input.focus();
  } else {
    hint.textContent = hint.dataset.default;
    hint.classList.remove("error");
  }
}

async function spinDaily() {
  if (spinning) return;
  const address = normalizeAddress($("addr").value);
  if (!isValidSolanaAddress(address)) {
    $("result").hidden = true;
    addrError(
      /^0x/i.test(address)
        ? "Ez Ethereum cím. A Solana címed kell: a tárcádban Receive, Solana, és azt másold be."
        : "Ez nem Solana cím. A tárcádban (Solflare, Phantom): Receive, a Solana cím másolása, és illeszd be ide."
    );
    return;
  }
  addrError("");
  ensureAudio();
  setBusy(true);
  $("result").hidden = true;
  reveal($("wheelWrap"), "center");
  const day = budapestDate();
  const r = await drawForAddress(segments, address, day);
  const key = `vmb:spun:${day}:${address}`;
  const already = localStorage.getItem(key) !== null;
  localStorage.setItem(key, r.code);
  localStorage.setItem("vmb:lastAddr", address);

  await spinTo(r.index, r.offset, reduceMotion ? 2 : 7);
  setBusy(false);

  const kind = styleFor(r.segment.amount).kind;
  const again = already ? " Ezzel a címmel ma már pörgettél, és ugyanaz jött ki: így működik a kerék." : "";
  winSound(kind);
  if (kind === "zero") {
    showResult({
      kicker: "Bukta",
      amount: vmb(0),
      note: `Ma nem jött be. Holnap új nap, új pörgetés.${again}`,
      kind,
    });
    return;
  }
  confetti(kind === "jackpot" ? 260 : 120);
  showResult({
    kicker: kind === "jackpot" ? "JACKPOT!" : "Nyertél!",
    amount: vmb(r.segment.amount),
    note: `Másold ki a kérést, és küldd el Bencének. Ő fizeti ki a saját készletéből.${again}`,
    kind,
    claim: claimText(r),
  });
}

async function spinPractice() {
  if (spinning) return;
  ensureAudio();
  setBusy(true);
  $("result").hidden = true;
  reveal($("wheelWrap"), "center");
  const rnd = crypto.getRandomValues(new Uint32Array(2));
  const index = pickSegment(segments, rnd[0] / 2 ** 32);
  const offset = 0.15 + 0.7 * (rnd[1] / 2 ** 32);
  await spinTo(index, offset, reduceMotion ? 2 : 5);
  setBusy(false);
  const seg = segments[index];
  const kind = styleFor(seg.amount).kind;
  winSound(kind);
  if (kind !== "zero") confetti(60);
  showResult({
    kicker: "Gyakorló kör",
    amount: kind === "zero" ? "Bukta" : `${vmb(seg.amount)} lett volna`,
    note: "Ez nem számít bele semmibe. Az igazi napi pörgetéshez a Solana címed kell.",
    kind,
  });
}

/* ---------- Bence pult ---------- */

async function verify() {
  const out = $("verifyOut");
  const address = normalizeAddress($("vAddr").value);
  const day = $("vDay").value;
  out.hidden = false;
  out.className = "verify-out";
  out.replaceChildren();
  const line = (text, cls) => {
    const p = document.createElement("p");
    if (cls) p.className = cls;
    p.textContent = text;
    out.append(p);
  };
  if (!isValidSolanaAddress(address)) {
    out.classList.add("error");
    line("Ez nem érvényes Solana cím.");
    return;
  }
  if (!isValidDay(day)) {
    out.classList.add("error");
    line("Adj meg egy napot.");
    return;
  }
  const r = await drawForAddress(segments, address, day);
  const kind = styleFor(r.segment.amount).kind;
  if (day > budapestDate()) {
    out.classList.add("error");
    line("Ez a nap még nem jött el. Jövőbeli napra szóló kérést ne fizess ki.");
  }
  if (kind === "zero") {
    out.classList.add("zero");
    line("Nem jár nyeremény (bukta).", "big");
  } else {
    line(`Jár: ${vmb(r.segment.amount)}`, "big");
  }
  line(`Ellenőrző kód: ${r.code}`);
  line(`Nap: ${r.day}, szelet: ${r.index + 1}. (${r.segment.label})`);
}

/* ---------- Másolás ---------- */

async function copyText(text, button, done = "Másolva") {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.append(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
  const original = button.textContent;
  button.textContent = done;
  setTimeout(() => (button.textContent = original), 1600);
}

/* ---------- Indítás ---------- */

function selectTab(daily) {
  $("tabDaily").setAttribute("aria-selected", String(daily));
  $("tabPractice").setAttribute("aria-selected", String(!daily));
  $("dailyPane").hidden = !daily;
  $("practicePane").hidden = daily;
}

function init() {
  renderContract();
  renderOdds();
  renderGuide();
  renderVault();
  loadPool();
  loadMarket();
  setInterval(() => !document.hidden && loadMarket(), 60000);
  updateSoundButton();

  const hint = $("addrHint");
  hint.dataset.default = hint.textContent;
  const last = localStorage.getItem("vmb:lastAddr");
  if (last) $("addr").value = last;

  $("tabDaily").addEventListener("click", () => selectTab(true));
  $("tabPractice").addEventListener("click", () => selectTab(false));
  $("spinDaily").addEventListener("click", spinDaily);
  $("spinPractice").addEventListener("click", spinPractice);
  $("addr").addEventListener("keydown", (e) => e.key === "Enter" && spinDaily());
  $("addr").addEventListener("input", () => addrError(""));
  $("copyClaim").addEventListener("click", (e) => copyText($("claimText").value, e.currentTarget));
  $("verifyBtn").addEventListener("click", verify);
  $("soundToggle").addEventListener("click", () => {
    soundOn = !soundOn;
    localStorage.setItem("vmb:sound", soundOn ? "on" : "off");
    updateSoundButton();
  });

  $("vDay").value = budapestDate();
  const params = new URLSearchParams(location.search);
  if (params.get("ellenoriz")) {
    $("vAddr").value = params.get("ellenoriz");
    if (params.get("nap")) $("vDay").value = params.get("nap");
    verify();
  }

  resize();
  new ResizeObserver(() => resize()).observe(canvas);
  requestAnimationFrame(loop);
  // a Bungee betűtípus később érkezhet: ha megjött, újrarajzoljuk a feliratokat
  document.fonts?.load("20px Bungee").then(() => {
    buildFace();
    draw(performance.now());
  });
}

init();
