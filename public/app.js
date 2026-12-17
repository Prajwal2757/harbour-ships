(() => {
"use strict";

/* ---------- data ---------- */
const HARBOURS = [
  ["India", [
    ["mangaluru","New Mangalore",12.93,74.81],["mumbai","Mumbai and JNPT",18.95,72.9],["kochi","Kochi",9.97,76.25],
    ["chennai","Chennai",13.1,80.3],["visakhapatnam","Visakhapatnam",17.68,83.3],["tuticorin","Tuticorin",8.75,78.2],
    ["mundra","Mundra",22.74,69.7],["kandla","Kandla",23.0,70.2],["mormugao","Mormugao, Goa",15.41,73.79],["paradip","Paradip",20.26,86.7]]],
  ["World", [
    ["colombo","Colombo",6.95,79.84],["dubai","Jebel Ali, Dubai",25.01,55.06],["singapore","Singapore",1.25,103.85],
    ["rotterdam","Rotterdam",51.95,4.1],["antwerp","Antwerp",51.3,4.3],["hamburg","Hamburg",53.54,9.95],
    ["oslo","Oslo",59.9,10.72],["bergen","Bergen",60.4,5.3],["helsinki","Helsinki",60.15,24.95],
    ["newyork","New York",40.67,-74.04],["losangeles","Los Angeles",33.72,-118.27],["sydney","Sydney",-33.85,151.25]]]
].map(([g, l]) => [g, l.map(([id, name, lat, lon]) => ({ id, name, lat, lon }))]);
const ALL = HARBOURS.flatMap(g => g[1]);
const TZ = { mangaluru: "Asia/Kolkata", mumbai: "Asia/Kolkata", kochi: "Asia/Kolkata", chennai: "Asia/Kolkata", visakhapatnam: "Asia/Kolkata", tuticorin: "Asia/Kolkata", mundra: "Asia/Kolkata",
  kandla: "Asia/Kolkata", mormugao: "Asia/Kolkata", paradip: "Asia/Kolkata", colombo: "Asia/Colombo", dubai: "Asia/Dubai", singapore: "Asia/Singapore", rotterdam: "Europe/Amsterdam",
  antwerp: "Europe/Brussels", hamburg: "Europe/Berlin", oslo: "Europe/Oslo", bergen: "Europe/Oslo", helsinki: "Europe/Helsinki", newyork: "America/New_York",
  losangeles: "America/Los_Angeles", sydney: "Australia/Sydney" };
ALL.forEach(h => h.tz = TZ[h.id]);

const CAT = {
  tanker:   { label: "Tankers",   color: "#ff8f3d", kind: "Tanker" },
  cargo:    { label: "Cargo",     color: "#38bdf8", kind: "Cargo ship" },
  passenger:{ label: "Passenger", color: "#c084fc", kind: "Passenger ship" },
  fishing:  { label: "Fishing",   color: "#4ade80", kind: "Fishing vessel" },
  tug:      { label: "Tugs and service", color: "#facc15", kind: "Tug or service vessel" },
  pleasure: { label: "Pleasure",  color: "#f472b6", kind: "Pleasure craft" },
  other:    { label: "Other",     color: "#94a3b8", kind: "Vessel" }
};
const catOf = t => {
  if (!t) return "other";
  if (t >= 80 && t < 90) return "tanker";
  if (t >= 70 && t < 80) return "cargo";
  if (t >= 60 && t < 70) return "passenger";
  if (t === 30) return "fishing";
  if ([31, 32, 33, 50, 51, 52, 53, 54, 55].includes(t)) return "tug";
  if (t === 36 || t === 37) return "pleasure";
  return "other";
};
const NAV = ["Under way", "At anchor", "Not under command", "Restricted manoeuvring", "Constrained by draught", "Moored", "Aground", "Fishing", "Sailing"];

const MID = {};
("IN:419,SG:563 564 565 566,NO:257 258 259,FI:230,NL:244 245 246,US:303 338 366 367 368 369,GB:232 233 234 235,PA:351 352 353 354 355 356 357 370 371 372 373 374," +
 "LR:636 637,MH:538,HK:477,CN:412 413 414,GR:237 239 240 241,MT:215 229 248 249 256,BS:308 309 311,CY:209 210 212,DK:219 220,DE:211 218,JP:431 432," +
 "KR:440 441,LK:417,PK:463,AE:470 471,SA:403,IT:247,ES:224 225,FR:226 227 228,BE:205,SE:265 266,AU:503,TH:567,MY:533,ID:525,VN:574,BD:405,OM:461,QA:466,TR:271")
  .split(",").forEach(p => { const [c, m] = p.split(":"); m.split(" ").forEach(x => MID[x] = c); });
const flagOf = mmsi => {
  if (mmsi < 200000000 || mmsi >= 800000000) return null;
  const c = MID[String(mmsi).slice(0, 3)];
  return c ? { code: c, emoji: String.fromCodePoint(...[...c].map(ch => 127397 + ch.charCodeAt(0))) } : null;
};

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = s => (typeof s === "string" ? s.replace(/@+/g, "").replace(/\s+/g, " ").trim() : "");
const rad = d => d * Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function dist(a, b) { // km
  const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
function move(p, bearing, meters) {
  const b = rad(bearing);
  return [p[0] + meters * Math.cos(b) / 111320, p[1] + meters * Math.sin(b) / (111320 * Math.cos(rad(p[0])))];
}
function bearing(a, b) { // degrees clockwise from north, a to b
  const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0])), x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
const favs = new Set((() => { try { return JSON.parse(store.get("hs-favs") || "[]"); } catch (e) { return []; } })());
let toastT = null;
function toast(msg, ms = 2600) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms); }
const ago = s => s < 60 ? Math.max(0, Math.round(s)) + " s ago" : s < 3600 ? Math.round(s / 60) + " min ago" : Math.round(s / 3600) + " h ago";
const params = new URLSearchParams(location.search);
const clockOff = params.get("time") ? (Date.parse(params.get("time")) - Date.now()) || 0 : 0; // ?time=2026-12-16T20:00:00Z shows another moment
const nowT = () => Date.now() + clockOff;
function sunPos(lat, lon, ms) { // where the sun is for a place and moment: altitude above the horizon and compass bearing, in degrees
  const R = Math.PI / 180, d = ms / 86400000 - 10957.5;
  const g = (357.529 + 0.98560028 * d) % 360, q = (280.459 + 0.98564736 * d) % 360;
  const L = q + 1.915 * Math.sin(g * R) + 0.02 * Math.sin(2 * g * R), e = 23.439 - 0.00000036 * d;
  const ra = Math.atan2(Math.cos(e * R) * Math.sin(L * R), Math.cos(L * R)), dec = Math.asin(Math.sin(e * R) * Math.sin(L * R));
  const H = (((280.46061837 + 360.98564736629 * d) % 360) + lon) * R - ra, phi = lat * R;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
  return { alt: alt / R, az: (az / R + 360) % 360 };
}
function localClock(h, ms) {
  try { if (h.tz) return new Intl.DateTimeFormat("en-GB", { timeZone: h.tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(ms); } catch (e) { /* fall through */ }
  const t = new Date(ms + Math.round(h.lon / 15) * 3600000);
  return String(t.getUTCHours()).padStart(2, "0") + ":" + String(t.getUTCMinutes()).padStart(2, "0");
}
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ---------- ship drawings (bow points up) ---------- */
const HULL = "M12 1C17 9 19 18 19 28V55Q19 62 12 62Q5 62 5 55V28C5 18 7 9 12 1Z";
const BOX = ["#f87171", "#fbbf24", "#60a5fa", "#34d399", "#e2e8f0", "#fb923c"];
function shipSVG(cat, color, seed = 1) {
  const wake = '<path class="wake" d="M8 62L12 92L16 62Z" fill="rgba(255,255,255,.22)"/><path class="wake" d="M10 62L12 78L14 62Z" fill="rgba(255,255,255,.35)"/>';
  const bow = '<path class="bow" d="M6.5 15Q12 5 17.5 15" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.4" stroke-linecap="round"/>';
  const bridge = '<rect x="7" y="50" width="10" height="9" rx="2" fill="#e2e8f0"/><rect x="8.5" y="52" width="7" height="2" fill="#0f172a"/>';
  let body;
  switch (cat) {
    case "tanker":
      body = `<path d="${HULL}" fill="${color}"/><rect x="7.5" y="12" width="9" height="34" rx="2.5" fill="rgba(0,0,0,.28)"/>
        <line x1="12" y1="12" x2="12" y2="46" stroke="rgba(255,255,255,.6)" stroke-width="1.2"/>
        ${[17, 25, 33, 41].map(y => `<line x1="8.5" y1="${y}" x2="15.5" y2="${y}" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`).join("")}${bridge}`;
      break;
    case "cargo": {
      let boxes = "";
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++)
        boxes += `<rect x="${7.6 + c * 3.1}" y="${12 + r * 7.2}" width="2.8" height="6.4" rx=".6" fill="${BOX[(seed * 7 + r * 3 + c * 5) % BOX.length]}"/>`;
      body = `<path d="${HULL}" fill="${color}"/>${boxes}${bridge}`;
      break;
    }
    case "passenger":
      body = `<path d="${HULL}" fill="#f1f5f9" stroke="${color}" stroke-width="1.6"/>
        <rect x="7.5" y="13" width="9" height="40" rx="3" fill="${color}" opacity=".35"/>
        <rect x="8.5" y="16" width="7" height="14" rx="2" fill="#fff"/><rect x="8.5" y="33" width="7" height="12" rx="2" fill="#fff"/>
        ${[19, 23, 27, 36, 40].map(y => `<rect x="9.5" y="${y}" width="5" height="1.4" fill="${color}"/>`).join("")}
        <rect x="10" y="47" width="4" height="7" rx="1.5" fill="${color}"/>`;
      break;
    case "fishing":
      body = `<path d="${HULL}" fill="${color}"/><rect x="8" y="38" width="8" height="12" rx="2" fill="#e2e8f0"/><rect x="9" y="41" width="6" height="2" fill="#0f172a"/>
        <line x1="12" y1="16" x2="12" y2="38" stroke="#e2e8f0" stroke-width="1.2"/><line x1="12" y1="22" x2="4" y2="34" stroke="rgba(255,255,255,.55)" stroke-width="1"/><line x1="12" y1="22" x2="20" y2="34" stroke="rgba(255,255,255,.55)" stroke-width="1"/>`;
      break;
    case "tug":
      body = `<path d="M12 12C19 16 20 23 20 32V50Q20 59 12 59Q4 59 4 50V32C4 23 5 16 12 12Z" fill="${color}"/>
        <path d="M12 12C19 16 20 23 20 32V50Q20 59 12 59Q4 59 4 50V32C4 23 5 16 12 12Z" fill="none" stroke="#1e293b" stroke-width="1.4"/>
        <rect x="7" y="30" width="10" height="14" rx="3" fill="#e2e8f0"/><rect x="8.5" y="33" width="7" height="3" fill="#0f172a"/><rect x="10.5" y="45" width="3" height="5" fill="#475569"/>`;
      break;
    case "pleasure":
      body = `<path d="M12 4C15 14 16 24 16 34V54Q16 60 12 60Q8 60 8 54V34C8 24 9 14 12 4Z" fill="#f8fafc" stroke="${color}" stroke-width="1.2"/>
        <path d="M12 12L20 38H12Z" fill="${color}" opacity=".9"/><path d="M11 16L5 38H11Z" fill="#fff" opacity=".9"/>`;
      break;
    default:
      body = `<path d="${HULL}" fill="${color}"/><rect x="8" y="26" width="8" height="22" rx="2" fill="rgba(0,0,0,.25)"/>${bridge}`;
  }
  return `<svg viewBox="0 0 24 64" aria-hidden="true">${wake}${body}${bow}</svg>`;
}
const sizeOf = s => {
  const base = { tanker: 46, cargo: 44, passenger: 42, fishing: 28, tug: 24, pleasure: 24, other: 30 }[s.cat];
  const h = s.len ? clamp(14 + s.len / 5.5, 24, 64) : base;
  return [Math.round(h * 0.375), Math.round(h)];
};

/* ---------- map ---------- */
const map = L.map("map", { zoomControl: false, zoomSnap: .5, attributionControl: false, preferCanvas: false });
L.control.zoom({ position: "bottomleft" }).addTo(map);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, className: "base-tiles" }).addTo(map);
L.tileLayer("https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png", { maxZoom: 18, opacity: .85 }).addTo(map);
let curK = 1, theme = "night";
const trailLayer = L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map);
let R = null; // route drawing for the selected ship

/* ---------- animated water: waves drawn only where the map tile is sea ---------- */
const waterTiles = new Set();
const WaterLayer = L.GridLayer.extend({
  createTile(c, done) {
    const tile = document.createElement("canvas"); tile.width = tile.height = 256;
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const m = document.createElement("canvas"); m.width = m.height = 256;
        const x = m.getContext("2d", { willReadFrequently: true });
        x.drawImage(img, 0, 0, 256, 256);
        const d = x.getImageData(0, 0, 256, 256), p = d.data;
        for (let i = 0; i < p.length; i += 4) { const water = p[i + 2] - p[i] > 25 && p[i + 2] > 150; p[i] = p[i + 1] = p[i + 2] = 255; p[i + 3] = water ? 255 : 0; }
        x.putImageData(d, 0, 0); tile._mask = m; tile._ctx = tile.getContext("2d");
        // shallow water: blur the sea mask, so the sea close to land is easy to find, and tint it turquoise
        const q1 = document.createElement("canvas"); q1.width = q1.height = 64; q1.getContext("2d").drawImage(m, 0, 0, 64, 64);
        const q2 = document.createElement("canvas"); q2.width = q2.height = 32; q2.getContext("2d").drawImage(q1, 0, 0, 32, 32);
        const sh = document.createElement("canvas"); sh.width = sh.height = 256; const sc = sh.getContext("2d");
        sc.fillStyle = "rgba(110,225,205,.5)"; sc.fillRect(0, 0, 256, 256);
        sc.globalCompositeOperation = "destination-out"; sc.drawImage(q2, 0, 0, 256, 256);
        sc.globalCompositeOperation = "destination-in"; sc.drawImage(m, 0, 0);
        tile._shore = sh; waterTiles.add(tile);
      } catch (e) { /* tile not readable: no waves here */ }
      done(null, tile);
    };
    img.onerror = () => done(null, tile);
    img.src = `https://tile.openstreetmap.org/${c.z}/${c.x}/${c.y}.png`;
    return tile;
  }
});
map.createPane("waves"); map.getPane("waves").style.zIndex = 250; map.getPane("waves").style.pointerEvents = "none";
new WaterLayer({ pane: "waves", tileSize: 256, maxZoom: 18, keepBuffer: 1 }).on("tileunload", e => waterTiles.delete(e.tile)).addTo(map);
/* Water is lit like a real surface: a height field of directional waves gives a slope at every pixel; the slope is shaded by the sun
   (or moon) for light and dark sides, glints where the surface mirrors the light, and whitecaps on the highest crests. */
const WAVE_PALETTE = {
  day:   { lt: [225, 243, 255], dk: [8, 48, 92],  sp: [255, 250, 232], shade: .5,  spec: .95, foam: .5 },
  dusk:  { lt: [255, 190, 150], dk: [34, 18, 66], sp: [255, 168, 104], shade: .4,  spec: .5,  foam: .22 },
  night: { lt: [120, 168, 230], dk: [2, 8, 26],   sp: [205, 222, 255], shade: .38, spec: .6,  foam: .1 }
};
const cloneP = p => ({ lt: p.lt.slice(), dk: p.dk.slice(), sp: p.sp.slice(), shade: p.shade, spec: p.spec, foam: p.foam });
const WAVE = cloneP(WAVE_PALETTE.night);
let WAVE_GOAL = WAVE_PALETTE.night;
const SEA = { vx: 3, vy: 1, k: 1, sp: 5 }; // direction the waves travel (screen px), strength from wave height, speed from wind
const sunVec = (alt, az) => ({ x: Math.sin(rad(az)) * Math.cos(rad(alt)), y: -Math.cos(rad(az)) * Math.cos(rad(alt)), z: Math.sin(rad(alt)) });
let SUNL = sunVec(38, 300), SUNGOAL = SUNL;
function setSunLight(alt, az) { SUNGOAL = sunVec(Math.max(alt, 12), az); }
const WN = innerWidth <= 820 ? 128 : 176, wpat = document.createElement("canvas"); wpat.width = wpat.height = WN;
const wctx = wpat.getContext("2d"), wimg = wctx.createImageData(WN, WN);
const NZ = (() => { // soft tileable noise that breaks up the whitecaps
  const g = 18, r = Array.from({ length: g * g }, () => Math.random()), n = new Float32Array(WN * WN);
  for (let y = 0; y < WN; y++) for (let x = 0; x < WN; x++) {
    const fx = x / WN * g, fy = y / WN * g, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const v = (i, j) => r[((j % g) * g) + (i % g)];
    n[y * WN + x] = (v(x0, y0) * (1 - sx) + v(x0 + 1, y0) * sx) * (1 - sy) + (v(x0, y0 + 1) * (1 - sx) + v(x0 + 1, y0 + 1) * sx) * sy;
  }
  return n;
})();
let WVS = [], nox = 0, noy = 0;
function buildWaves() { // wave crests line up across the wind; wave numbers are whole cycles per tile so the pattern tiles without seams
  const p0 = Math.atan2(SEA.vy, SEA.vx), M = [3, 4, 6, 9, 13, 19], O = [0, -26, 24, -48, 44, 8];
  WVS = M.map((m, i) => {
    const a = p0 + rad(O[i]); let kx = Math.round(m * Math.cos(a)), ky = Math.round(m * Math.sin(a)); if (!kx && !ky) kx = 1;
    const km = Math.hypot(kx, ky);
    return { kx, ky, A: Math.pow(km, -1.6), km, xs: new Float32Array(WN), xc: new Float32Array(WN), ys: new Float32Array(WN), yc: new Float32Array(WN) };
  });
  const tot = WVS.reduce((q, w) => q + w.A, 0); WVS.forEach(w => { w.A /= tot; });
}
buildWaves();
const sm = t => t * t * (3 - 2 * t);
function drawWaves(t, dt) {
  const kk = still ? 1 : .04; // ease towards the current theme's colours so day and night fade into each other
  for (const key of ["lt", "dk", "sp"]) for (let i = 0; i < 3; i++) WAVE[key][i] += (WAVE_GOAL[key][i] - WAVE[key][i]) * kk;
  for (const key of ["shade", "spec", "foam"]) WAVE[key] += (WAVE_GOAL[key] - WAVE[key]) * kk;
  SUNL = { x: SUNL.x + (SUNGOAL.x - SUNL.x) * kk, y: SUNL.y + (SUNGOAL.y - SUNL.y) * kk, z: SUNL.z + (SUNGOAL.z - SUNL.z) * kk };
  const ln = Math.hypot(SUNL.x, SUNL.y, SUNL.z) || 1, Lx = SUNL.x / ln, Ly = SUNL.y / ln, Lz = SUNL.z / ln;
  let hx_ = Lx, hy_ = Ly, hz_ = Lz + 1; const hn = Math.hypot(hx_, hy_, hz_) || 1; hx_ /= hn; hy_ /= hn; hz_ /= hn; // half vector between light and the viewer above
  const TW = 2 * Math.PI / WN, speed = .3 + .05 * SEA.sp;
  nox = (nox + SEA.vx * dt * .6 + WN) % WN; noy = (noy + SEA.vy * dt * .6 + WN) % WN;
  const ox = Math.floor(nox), oy = Math.floor(noy);
  for (const w of WVS) { const ph = speed * Math.sqrt(w.km) * t; for (let i = 0; i < WN; i++) {
    const ax = w.kx * TW * i - ph, ay = w.ky * TW * i;
    w.xs[i] = Math.sin(ax); w.xc[i] = Math.cos(ax); w.ys[i] = Math.sin(ay); w.yc[i] = Math.cos(ay);
  } }
  const G = 4.2 * Math.pow(SEA.k, .8) * TW, D = wimg.data, { lt, dk, sp, shade, spec, foam } = WAVE, foamK = foam * (.45 + .55 * clamp(SEA.k - .6, 0, 1));
  const n = WVS.length;
  for (let y = 0; y < WN; y++) for (let x = 0; x < WN; x++) {
    let h = 0, gx = 0, gy = 0;
    for (let k = 0; k < n; k++) { const w = WVS[k], s = w.xs[x] * w.yc[y] + w.xc[x] * w.ys[y], c = w.xc[x] * w.yc[y] - w.xs[x] * w.ys[y]; h += w.A * s; gx += w.A * w.kx * c; gy += w.A * w.ky * c; }
    const nx = -gx * G, ny = -gy * G, inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
    const b = (nx * Lx + ny * Ly + Lz) * inv - Lz;                 // lighter on the side facing the light, darker on the far side
    let sH = Math.max(0, (nx * hx_ + ny * hy_ + hz_) * inv); const s2 = sH * sH, s4 = s2 * s2, s8 = s4 * s4, s16 = s8 * s8, s32 = s16 * s16, s64 = s32 * s32;
    const s128 = s64 * s64, gl = clamp((s128 * 1.1 + s16 * s4 * .05) * spec, 0, 1);    // glints where the surface mirrors the light
    const f = sm(clamp((h - .42) / .3, 0, 1)) * (.35 + .65 * NZ[((y + oy) % WN) * WN + ((x + ox) % WN)]) * foamK; // whitecaps on tall crests
    const c1 = b >= 0 ? lt : dk, a1 = clamp(Math.abs(b) * 1.5 * shade, 0, .42);
    let A = a1, R = c1[0] * a1, Gc = c1[1] * a1, B = c1[2] * a1;
    A = f + A * (1 - f); R = 255 * f + R * (1 - f); Gc = 255 * f + Gc * (1 - f); B = 255 * f + B * (1 - f);
    R = sp[0] * gl + R * (1 - gl); Gc = sp[1] * gl + Gc * (1 - gl); B = sp[2] * gl + B * (1 - gl); A = gl + A * (1 - gl);
    const o = (y * WN + x) * 4, ia = A > .001 ? 1 / A : 0;
    D[o] = R * ia; D[o + 1] = Gc * ia; D[o + 2] = B * ia; D[o + 3] = A * 255;
  }
  wctx.putImageData(wimg, 0, 0);
  const lap = .5 + .22 * Math.sin(t * .8);                          // shallow water along the coast laps in and out slowly
  for (const tile of waterTiles) {
    const c = tile._ctx; c.globalCompositeOperation = "copy"; c.drawImage(wpat, 0, 0, 256, 256);
    c.globalCompositeOperation = "destination-in"; c.drawImage(tile._mask, 0, 0);
    c.globalCompositeOperation = "source-over";
    if (tile._shore) { c.globalAlpha = lap * (WAVE_GOAL === WAVE_PALETTE.night ? .55 : 1); c.drawImage(tile._shore, 0, 0); c.globalAlpha = 1; }
  }
}
let lastWave = 0; const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- destination ports (for the line to where a ship is heading) ---------- */
const DEST = ("Mangaluru,12.93,74.81,INIXE MANGALORE MANGALURU|Mumbai,18.95,72.85,INBOM MUMBAI BOMBAY|Nhava Sheva (JNPT),18.95,72.95,INNSA NHAVASHEVA JNPT|Kochi,9.97,76.25,INCOK COCHIN KOCHI|" +
 "Chennai,13.1,80.3,INMAA CHENNAI MADRAS|Visakhapatnam,17.68,83.3,INVTZ VIZAG VISAKHAPATNAM|Tuticorin,8.75,78.2,INTUT TUTICORIN|Mundra,22.74,69.7,INMUN MUNDRA|Kandla,23.0,70.22,INIXY KANDLA|" +
 "Mormugao,15.41,73.79,INMRM MORMUGAO|Paradip,20.26,86.7,INPBD PARADIP|Colombo,6.95,79.84,LKCMB COLOMBO|Jebel Ali,25.01,55.06,AEJEA JEBELALI DUBAI|Fujairah,25.17,56.37,AEFJR FUJAIRAH|" +
 "Salalah,16.94,54.0,OMSLL SALALAH|Singapore,1.26,103.84,SGSIN SINGAPORE|Port Klang,3.0,101.38,MYPKG PORTKLANG|Jeddah,21.48,39.17,SAJED JEDDAH|Rotterdam,51.95,4.1,NLRTM ROTTERDAM|" +
 "Antwerp,51.3,4.3,BEANR ANTWERP|Hamburg,53.54,9.95,DEHAM HAMBURG|Oslo,59.9,10.72,NOOSL OSLO|Bergen,60.4,5.3,NOBGO BERGEN|Helsinki,60.15,24.95,FIHEL HELSINKI|New York,40.67,-74.04,USNYC NEWYORK|" +
 "Los Angeles,33.72,-118.27,USLAX USLGB LOSANGELES LONGBEACH|Sydney,-33.85,151.25,AUSYD SYDNEY|Shanghai,31.23,121.5,CNSHA SHANGHAI|Hong Kong,22.3,114.15,HKHKG HONGKONG|Suez,29.95,32.55,EGSUZ SUEZ")
  .split("|").map(r => { const [n, a, o, k] = r.split(","); return { name: n, lat: +a, lon: +o, keys: k.split(" ") }; });
function matchDest(str) {
  const last = String(str).split("→").pop().toUpperCase().replace(/[^A-Z]/g, "");
  return last.length < 4 ? null : DEST.find(p => p.keys.some(k => last.includes(k))) || null;
}
const setScale = () => { curK = clamp(.45 + (map.getZoom() - 7) * .13, .45, 1.5); $("map").style.setProperty("--k", curK); };
map.on("zoom zoomend", setScale);

/* ---------- state ---------- */
let harbour = ALL[0], area = null, portMark = null;
let ships = new Map(), selected = null, demo = false, filter = new Set(), query = "";
const fx = window.FX || { init() { return false; }, resize() {}, frame() {}, ripple() {}, horn() {}, reset() {}, clear() {}, cfg: {}, setCfg() {} };
const WX_OVERRIDE = { rain: { kind: "rain", power: .8, code: 63 }, storm: { kind: "storm", power: 1, code: 95 }, fog: { kind: "fog", power: 1, code: 45 }, snow: { kind: "snow", power: .7, code: 73 }, clear: { kind: "clear", power: 0, code: 0 } };
function wxFromCode(code) { // Open-Meteo weather codes: what to draw over the map
  if (code === 45 || code === 48) return { kind: "fog", power: 1 };
  if (code >= 95) return { kind: "storm", power: 1 };
  if (code >= 71 && code <= 77 || code === 85 || code === 86) return { kind: "snow", power: code === 75 || code === 86 ? .8 : code === 73 || code === 85 ? .5 : .3 };
  if (code >= 51 && code <= 57) return { kind: "rain", power: .35 };
  if (code >= 61 && code <= 67 || code >= 80 && code <= 82) return { kind: "rain", power: code === 65 || code === 82 ? 1 : code === 63 || code === 81 ? .7 : code === 66 || code === 67 ? .8 : .5 };
  return { kind: "clear", power: 0 };
}
let WXS = { kind: "clear", power: 0, code: 0, cloud: +(params.get("cloud") || 35) };
if (WX_OVERRIDE[params.get("wx")]) Object.assign(WXS, WX_OVERRIDE[params.get("wx")]);
let themeMode = "auto", mode3d = false, following = null, started = false, pendingShip = null;
let onlyMoving = false, onlyFav = false, alertKm = 10, tour = null, tourI = 0, tourFollow = null;
const alerts = new Map(), countHist = [];
const REC_MS = params.get("hist") ? 1000 : 15000, REC_MAX = 720; // replay keeps up to three hours at 15 s steps
let rec = [], lastRec = 0, replay = null, lastFrame = 0;
let ws = null, gen = 0, retry = 1000, live = false, everHeard = false, noticeTimer = null, noticeDismissed = false;

/* ---------- harbour handling ---------- */
function fillSelect() {
  $("harbour").innerHTML = HARBOURS.map(([g, l]) => `<optgroup label="${g}">${l.map(h => `<option value="${h.id}">${esc(h.name)}</option>`).join("")}</optgroup>`).join("") +
    '<option value="custom" hidden>Custom area</option>';
}
function setHarbour(h, fly) {
  harbour = h;
  const p = [h.lat, h.lon];
  area = [[p[0] - .75, p[1] - .75, p[0] + .75, p[1] + .75]]; // 1.5 degrees square, under the 100 sq. degree anonymous limit
  clearShips();
  $("harbour").value = h.id;
  $("sub").textContent = (demo ? "Demo ships near " : "Live vessels near ") + h.name;
  if (portMark) portMark.remove();
  portMark = L.marker(p, { icon: L.divIcon({ className: "port-dot", html: "<span></span>", iconSize: [14, 14] }), interactive: false, keyboard: false })
    .bindTooltip(h.name, { permanent: true, direction: "bottom", offset: [0, 8], className: "stip" }).addTo(map);
  if (fly) map.flyTo(p, 10.5, { duration: 1.4 }); else map.setView(p, 10.5);
  $("portName").textContent = h.name; stopTour();
  resetNotice();
  following = null; applyTheme(true); loadWeather(); writeState();
  if (demo) startDemo(); else connect();
  render(true);
}

/* ---------- shareable state in the URL hash ---------- */
function writeState() {
  if (!started) return;
  const p = [harbour.custom ? "c=" + harbour.lat + "," + harbour.lon : harbour.id];
  if (selected) p.push("ship=" + selected);
  if (themeMode !== "auto") p.push("theme=" + themeMode);
  if (!mode3d && window.Ships3D && Ships3D.ready) p.push("view=2d");
  if (filter.size) p.push("type=" + [...filter].join(","));
  try { history.replaceState(null, "", "#" + p.join("&")); } catch (e) { /* file:// or sandbox */ }
}
function parseHash() {
  const o = {};
  location.hash.slice(1).split("&").forEach((p, i) => { if (!p) return; const k = p.indexOf("="); if (k < 0) { if (i === 0) o.port = p; } else o[p.slice(0, k)] = decodeURIComponent(p.slice(k + 1)); });
  return o;
}
async function shareLink() {
  writeState(); const url = location.href;
  try { await navigator.clipboard.writeText(url); toast("🔗 Link copied. It opens this port" + (selected ? " and ship" : "") + "."); }
  catch (e) { if (navigator.share) { try { await navigator.share({ title: "Harbour Ships", url }); } catch (x) { /* cancelled */ } } else window.prompt("Copy this link", url); }
}

/* ---------- ship records ---------- */
function apply(e) {
  if (!e || !e.mmsi) return;
  let s = ships.get(e.mmsi);
  let isNew = false;
  if (!s) { s = { mmsi: e.mmsi, cat: "other", trail: [], rot: 0 }; ships.set(e.mmsi, s); isNew = true; }
  const m = e.message || {}, A = m.ReportA || {}, B = m.ReportB || {};
  const name = clean(m.Name || A.Name); if (name) s.name = name;
  const type = m.Type || B.ShipType; if (type) { s.type = type; s.cat = catOf(type); }
  const dest = clean(m.Destination); if (dest) s.dest = dest.replace(/\s*>\s*/g, " → "); s.destPort = matchDest(s.dest);
  const dim = m.Dimension || B.Dimension; if (dim && dim.A + dim.B > 0) { s.len = dim.A + dim.B; s.beam = (dim.C || 0) + (dim.D || 0); }
  if (m.MaximumStaticDraught) s.draught = m.MaximumStaticDraught;
  if (m.Eta && m.Eta.Month) s.eta = m.Eta;
  if (m.ImoNumber) s.imo = m.ImoNumber;
  if (e.source) s.source = e.source;
  if (/Position/.test(e.msg_type || "")) {
    const lat = e.lat ?? m.Latitude, lon = e.lon ?? m.Longitude;
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      const now = Date.now(), seen = Date.parse(e.time) || now;
      s.pos = [lat, lon]; s.seen = Math.min(seen, now); s.base = clamp(seen, now - 600000, now);
      s.sog = m.Sog < 102.3 ? m.Sog : s.sog;
      s.cog = m.Cog < 360 ? m.Cog : null;
      const h = m.TrueHeading < 360 ? m.TrueHeading : (s.cog != null ? s.cog : s.head);
      if (h != null) s.head = h;
      if (m.NavigationalStatus != null) s.nav = m.NavigationalStatus;
      const last = s.trail[s.trail.length - 1];
      if (!last || dist(last, s.pos) > .025) { s.trail.push(s.pos); if (s.trail.length > 120) s.trail.shift(); }
      everHeard = true;
    }
  }
  if (s.pos) upsert(s);
  if (isNew && s.pos) fx.ripple(s.mmsi, "new", Math.random() * 1.6);
  if (pendingShip && pendingShip === s.mmsi && s.pos) { pendingShip = null; select(s.mmsi, true); }
  dirty = true;
}
function upsert(s) {
  const [w, h] = sizeOf(s), color = CAT[s.cat].color, sig = s.cat + w + h;
  if (!s.marker) {
    s.disp = s.pos.slice();
    s.marker = L.marker(s.disp, { riseOnHover: true, keyboard: true, title: "" }).addTo(map);
    s.marker.on("click", () => select(s.mmsi));
    s.marker.bindTooltip("", { direction: "top", className: "stip", offset: [0, -h / 2 - 4] });
    s.trailLine = L.polyline([], { color, weight: 2, opacity: .45, lineCap: "round" }).addTo(trailLayer);
  }
  if (s.sig !== sig) {
    s.sig = sig;
    s.marker.setIcon(L.divIcon({ className: "ship-wrap", iconSize: [w, h], iconAnchor: [w / 2, h / 2],
      html: `<div class="ship">${shipSVG(s.cat, color, s.mmsi % 97)}</div><span class="ring"></span>` }));
    s.marker.setTooltipContent(esc(s.name || "Vessel " + s.mmsi)); s.tipName = s.name;
    s.trailLine.setStyle({ color });
    s.el = null;
  }
  if (s.tipName !== s.name) { s.marker.setTooltipContent(esc(s.name || "Vessel " + s.mmsi) + (s.dest ? ` <span style="color:#8ba3b3">→ ${esc(s.dest)}</span>` : "")); s.tipName = s.name; }
  const el = s.marker.getElement();
  if (el) {
    s.el = el.querySelector(".ship");
    if (s.head != null) { const d = ((s.head - s.rot) % 360 + 540) % 360 - 180; s.rot += d; s.el.style.setProperty("--r", s.rot + "deg"); }
    s.el.classList.toggle("moving", s.sog > 0.5);
    el.classList.toggle("sel", selected === s.mmsi);
  }
  s.trailLine.setLatLngs(s.trail);
}
function clearShips() {
  rec = []; if (replay) exitReplay(); alerts.clear(); countHist.length = 0;
  for (const s of ships.values()) { s.marker && s.marker.remove(); s.trailLine && s.trailLine.remove(); }
  routeLayer.clearLayers(); R = null; ships.clear(); selected = null; everHeard = false; dirty = true;
  for (const el of cards.values()) el.remove(); cards.clear();
  $("detail").innerHTML = "";
}

/* ---------- animation loop: dead reckoning between reports ---------- */
function frame() {
  const now = Date.now(), dt = lastFrame ? Math.min((now - lastFrame) / 1000, .25) : 0; lastFrame = now;
  if (replay) stepReplay(now, dt); else record(now);
  for (const s of ships.values()) {
    if (!s.marker || replay) continue;
    let t = s.pos;
    if (s.sog > 0.5 && s.cog != null) t = move(s.pos, s.cog, s.sog * 0.514444 * Math.min((now - s.base) / 1000, 600));
    s.disp[0] += (t[0] - s.disp[0]) * .12; s.disp[1] += (t[1] - s.disp[1]) * .12;
    s.marker.setLatLng(s.disp);
  }
  if (following) {
    const f = ships.get(following);
    if (f && f.disp) { const d = map.latLngToContainerPoint(f.disp).subtract(map.getSize().divideBy(2)); if (Math.abs(d.x) + Math.abs(d.y) > 1.5) map.panBy(d, { animate: false }); }
    else following = null;
  }
  if (now - lastWave > 50 && (!still || !lastWave)) { drawWaves(now / 1000, lastWave ? Math.min((now - lastWave) / 1000, .2) : 0); lastWave = now; }
  runFrameFx(now, dt);
  requestAnimationFrame(frame);
}

/* ---------- replay of the last few hours ---------- */
function record(now) {
  if (now - lastRec < REC_MS) return; lastRec = now;
  const p = {}; let n = 0;
  for (const s of ships.values()) if (s.marker && s.disp) { p[s.mmsi] = [s.disp[0], s.disp[1]]; n++; }
  if (n) { rec.push({ t: now, p }); if (rec.length > REC_MAX) rec.shift(); }
}
const fmtSpan = ms => { const m = Math.round(ms / 60000); return m < 1 ? Math.max(1, Math.round(ms / 1000)) + " s" : m < 60 ? m + " min" : Math.floor(m / 60) + " h " + String(m % 60).padStart(2, "0") + " m"; };
function stepReplay(now, dt) {
  const r = replay; if (!r) return;
  if (r.playing) r.t += dt * 1000 * r.speed;
  if (r.t >= now - 800) { exitReplay(); toast("Back to live"); return; }
  r.t = Math.max(r.t, rec[0].t);
  let i = 0; while (i < rec.length - 2 && rec[i + 1].t <= r.t) i++;
  const A = rec[i], B = rec[i + 1] || A, f = B.t > A.t ? clamp((r.t - A.t) / (B.t - A.t), 0, 1) : 0;
  for (const s of ships.values()) {
    if (!s.marker) continue;
    const a = A.p[s.mmsi], b = B.p[s.mmsi] || a, el = s.marker.getElement();
    s.gone = !a; if (el) el.classList.toggle("gone", s.gone);
    if (a) { s.disp[0] = a[0] + (b[0] - a[0]) * f; s.disp[1] = a[1] + (b[1] - a[1]) * f; s.marker.setLatLng(s.disp); }
  }
  $("rpSlide").value = Math.round((r.t - rec[0].t) / Math.max(1, now - rec[0].t) * 1000);
  $("rpLabel").textContent = "−" + fmtSpan(now - r.t);
  $("rpPlay").textContent = r.playing ? "⏸" : "▶";
}
function enterReplay() {
  if (rec.length < 2) { toast("Not enough history yet. Keep the page open for a minute."); return; }
  stopTour(); following = null;
  replay = { t: rec[0].t, playing: true, speed: +$("rpSpeed").value };
  $("replay").hidden = false; $("replayBtn").setAttribute("aria-pressed", true); trailLayer.remove();
  toast("Replaying the last " + fmtSpan(Date.now() - rec[0].t));
}
function exitReplay() {
  if (!replay) return; replay = null;
  $("replay").hidden = true; $("replayBtn").setAttribute("aria-pressed", false); trailLayer.addTo(map);
  for (const s of ships.values()) { s.gone = false; const el = s.marker && s.marker.getElement(); if (el) el.classList.remove("gone"); }
}

/* ---------- auto tour ---------- */
function tourStep() {
  const list = [...ships.values()].filter(s => s.marker && s.pos && !s.gone);
  if (!list.length) { stopTour(); toast("No ships to tour yet"); return; }
  const moving = list.filter(s => (s.sog || 0) > .5), pool = moving.length ? moving : list, s = pool[tourI++ % pool.length];
  if (selected !== s.mmsi) select(s.mmsi, true);
  following = null; clearTimeout(tourFollow);
  tourFollow = setTimeout(() => { if (tour && selected === s.mmsi) { following = s.mmsi; dirty = true; } }, 1300);
}
function startTour() {
  if (tour) return; if (replay) exitReplay();
  tour = setInterval(tourStep, 9000); $("tourBtn").setAttribute("aria-pressed", true);
  toast("🎬 Tour on · tap the map or press G to stop"); tourStep();
}
function stopTour() { if (!tour) return; clearInterval(tour); tour = null; clearTimeout(tourFollow); $("tourBtn").setAttribute("aria-pressed", false); }

/* ---------- UI rendering ---------- */
let dirty = true, cards = new Map();
function visible() {
  const q = query.toLowerCase();
  return [...ships.values()].filter(s => s.pos && (!filter.size || filter.has(s.cat)) && (!onlyMoving || (s.sog || 0) > .5) && (!onlyFav || favs.has(s.mmsi)) &&
    (!q || (s.name || "").toLowerCase().includes(q) || (s.dest || "").toLowerCase().includes(q) || String(s.mmsi).includes(q)))
    .sort((a, b) => (favs.has(b.mmsi) - favs.has(a.mmsi)) || dist(a.disp || a.pos, [harbour.lat, harbour.lon]) - dist(b.disp || b.pos, [harbour.lat, harbour.lon]));
}
function render(force) {
  if (!dirty && !force) return;
  dirty = false;
  const all = [...ships.values()].filter(s => s.pos), list = visible();
  // stats chips
  const counts = {}; all.forEach(s => counts[s.cat] = (counts[s.cat] || 0) + 1);
  const statsHtml = `<span class="chip"><b>${all.length}</b> ships</span>` + Object.keys(CAT).filter(k => counts[k])
    .map(k => `<button class="chip ${filter.size && !filter.has(k) ? "off" : ""}" data-cat="${k}" style="--c:${CAT[k].color}"><i></i><b>${counts[k]}</b> ${CAT[k].label}</button>`).join("") +
    `<button class="chip ${onlyMoving ? "act" : ""}" data-flt="moving" title="Only ships under way">⚡ Moving</button>` +
    (favs.size ? `<button class="chip ${onlyFav ? "act" : ""}" data-flt="fav" title="Only saved ships">★ Saved</button>` : "");
  if ($("stats")._h !== statsHtml) { $("stats").innerHTML = statsHtml; $("stats")._h = statsHtml; }
  // keyed cards
  const keep = new Set();
  list.forEach((s, i) => {
    keep.add(s.mmsi);
    let el = cards.get(s.mmsi);
    if (!el) { el = document.createElement("button"); el.className = "card"; el.dataset.id = s.mmsi; cards.set(s.mmsi, el); }
    const c = CAT[s.cat], f = flagOf(s.mmsi), km = dist(s.disp || s.pos, [harbour.lat, harbour.lon]);
    const html = `<span class="ic">${shipSVG(s.cat, c.color, s.mmsi % 97).replace('class="wake"', 'class="x"')}</span>
      <span class="t"><span class="n">${f ? f.emoji + " " : ""}${esc(s.name || "Vessel " + s.mmsi)}</span><span class="s">${c.kind}${s.dest ? " · to " + esc(s.dest) : ""}</span></span>
      <span class="v"><b>${s.sog != null ? s.sog.toFixed(1) + " kn" : "-"}</b>${km.toFixed(1)} km</span>
      <span class="fav ${favs.has(s.mmsi) ? "on" : ""}" data-fav="${s.mmsi}" role="button" aria-label="Save this ship" aria-pressed="${favs.has(s.mmsi)}">${favs.has(s.mmsi) ? "★" : "☆"}</span>`;
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
    el.style.setProperty("--c", c.color);
    el.classList.toggle("sel", selected === s.mmsi); el.classList.toggle("isfav", favs.has(s.mmsi));
    if ($("list").children[i] !== el) $("list").insertBefore(el, $("list").children[i] || null);
  });
  for (const [id, el] of cards) if (!keep.has(id)) { el.remove(); cards.delete(id); }
  const emp = $("empty");
  $("skel").hidden = !(!all.length && !demo && $("notice").hidden);
  if (!list.length) {
    emp.hidden = false;
    emp.innerHTML = all.length ? '<span class="big">🔎</span>No ships match your search or filter.' : demo ? '<span class="big">⚓</span>Starting demo…'
      : live ? `<span class="big">🌊</span>Listening for ships near ${esc(harbour.name)}…<br><small>Coverage depends on volunteer receivers. Try Oslo or Demo.</small>` : '<span class="big">📡</span>Connecting to the ship feed…';
  } else emp.hidden = true;
  renderActivity(all);
  $("panel").classList.toggle("has-sel", !!selected);
  if (selected) { detail(); drawRoute(ships.get(selected)); }
  // header pill
  const p = $("pill");
  p.className = "pill " + (demo ? "demo" : live ? "live" : ws ? "connecting" : "off");
  p.lastChild.textContent = demo ? "Demo, not real" : live ? "Live" : "Connecting";
}
function flow(s) {
  if ((s.sog || 0) < .7) return "idle";
  const c = s.cog != null ? s.cog : s.head; if (c == null) return "idle";
  const d = Math.abs(((c - bearing(s.disp || s.pos, [harbour.lat, harbour.lon])) % 360 + 540) % 360 - 180);
  return d < 70 ? "in" : d > 110 ? "out" : "pass";
}
function renderActivity(all) {
  const el = $("activity"); if (!all.length) { el.innerHTML = ""; el._h = ""; return; }
  const c = { in: 0, out: 0, pass: 0, idle: 0 }; all.forEach(s => c[flow(s)]++);
  const col = { in: "var(--accent)", out: "#fb923c", pass: "#a78bfa", idle: "#64748b" };
  const bar = Object.keys(c).filter(k => c[k]).map(k => `<i style="flex:${c[k]};background:${col[k]}"></i>`).join("");
  let spark = "";
  if (countHist.length >= 2) {
    const mx = Math.max(...countHist.map(p => p.n), 1), pts = countHist.map((p, i) => `${(i / (countHist.length - 1) * 200).toFixed(1)},${(27 - p.n / mx * 23).toFixed(1)}`).join(" ");
    spark = `<svg viewBox="0 0 200 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>
      <div class="row"><span>Ships in range, last ${fmtSpan(Date.now() - countHist[0].t)}</span><span>now ${all.length}</span></div>`;
  }
  const html = `<div class="row"><span>Port traffic</span><span>↘ ${c.in} in · ↗ ${c.out} out · ↔ ${c.pass} passing · ⚓ ${c.idle} idle</span></div><div class="bar">${bar}</div>${spark}`;
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
function detail() {
  const s = ships.get(selected), box = $("detail");
  if (!s) { box.innerHTML = ""; return; }
  const c = CAT[s.cat], f = flagOf(s.mmsi), now = Date.now();
  const eta = s.eta ? `${s.eta.Day} ${MON[(s.eta.Month || 1) - 1]} ${String(s.eta.Hour).padStart(2, "0")}:${String(s.eta.Minute).padStart(2, "0")} UTC` : null;
  const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  let destRow = "";
  if (s.destPort) {
    const km = dist(s.disp || s.pos, [s.destPort.lat, s.destPort.lon]), h = s.sog > 0.5 ? km / (s.sog * 1.852) : null;
    destRow = row("To " + esc(s.destPort.name), Math.round(km) + " km" + (h != null ? " · " + (h < 1 ? Math.round(h * 60) + " min" : h < 48 ? h.toFixed(1) + " h" : Math.round(h / 24) + " days") : ""));
  }
  const head = `<div class="big">${shipSVG(s.cat, c.color, s.mmsi % 97)}</div>
    <div><div class="kind">${c.kind}</div><h2>${esc(s.name || "Vessel " + s.mmsi)}${demo ? '<span class="tag">demo</span>' : ""}</h2>
    <div class="dest">${s.dest ? "Heading to <b>" + esc(s.dest) + "</b>" : "Destination not broadcast"}</div></div>`;
  const facts = `${row("Speed", s.sog != null ? s.sog.toFixed(1) + " knots" : "unknown")}${row("Heading", s.head != null ? Math.round(s.head) + "°" : "unknown")}
    ${row("Status", s.nav != null ? NAV[s.nav] || "Other" : "unknown")}${row("Flag", f ? f.emoji + " " + f.code : "unknown")}
    ${row("Size", s.len ? Math.round(s.len) + " × " + Math.round(s.beam) + " m" : "unknown")}${row("From port", dist(s.disp || s.pos, [harbour.lat, harbour.lon]).toFixed(1) + " km")}
    ${eta ? row("ETA", eta) : ""}${destRow}${s.draught ? row("Draught", s.draught + " m") : ""}${row("MMSI", s.mmsi)}${s.imo ? row("IMO", s.imo) : ""}
    ${row("Last heard", ago((now - s.seen) / 1000))}`;
  if (!box.firstChild) {
    box.innerHTML = '<div class="detail"><div class="hd"></div><dl></dl><div class="gauges"></div><div class="tools"></div><button class="follow" data-follow aria-pressed="false">◎ Follow this ship</button><p class="note"><b style="color:var(--c)">Solid line</b>: where it has been (GPS positions). <b>Dotted white</b>: one hour ahead on its current course. <b style="color:#5eead4">Teal dashes</b>: straight line to its destination port, not the shipping lane.</p><button class="x" data-close aria-label="Close">×</button></div>';
    box._hh = box._ff = box._gg = box._tt = null;
  }
  const d = box.firstChild; d.style.setProperty("--c", c.color);
  if (box._hh !== head) { d.querySelector(".hd").innerHTML = head; box._hh = head; }
  if (box._ff !== facts) { d.querySelector("dl").innerHTML = facts; box._ff = facts; }
  const hd = s.head != null ? s.head : s.cog != null ? s.cog : 0, sp = s.sog != null ? s.sog : 0;
  let arr = "";
  if (s.destPort && sp > .5) { const hrs = dist(s.disp || s.pos, [s.destPort.lat, s.destPort.lon]) / (sp * 1.852); arr = `<div>Arrives at ${esc(s.destPort.name)} in about <b>${hrs < 1 ? Math.round(hrs * 60) + " min" : hrs < 48 ? hrs.toFixed(1) + " h" : Math.round(hrs / 24) + " days"}</b></div><small style="color:var(--dim)">straight-line estimate</small>`; }
  const gg = `<svg viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Heading ${Math.round(hd)} degrees"><circle cx="32" cy="32" r="29" fill="none" stroke="var(--line)" stroke-width="2"/><text x="32" y="11" text-anchor="middle" font-size="9" fill="var(--dim)">N</text>
      <g transform="rotate(${hd.toFixed(0)} 32 32)"><path d="M32 14 L39 40 L32 35 L25 40Z" fill="var(--c)"/></g></svg>
    <div class="arr"><div><b>${sp.toFixed(1)}</b> knots</div><div style="height:6px;border-radius:9px;background:var(--fill2);margin:5px 0 7px;overflow:hidden"><i style="display:block;height:100%;width:${clamp(sp / 25 * 100, 2, 100)}%;background:var(--c)"></i></div>${arr}</div>`;
  if (box._gg !== gg) { d.querySelector(".gauges").innerHTML = gg; box._gg = gg; }
  const fv = favs.has(s.mmsi), al = alerts.get(s.mmsi), tk = fv + "|" + !!al + "|" + (al ? al.km : alertKm);
  if (box._tt !== tk) {
    d.querySelector(".tools").innerHTML = `<button class="alert favb ${fv ? "on" : ""}" data-fav="${s.mmsi}" aria-pressed="${fv}">${fv ? "★ Saved" : "☆ Save"}</button>
      <button class="alert" data-alert aria-pressed="${!!al}">🔔 Alert within</button>
      <select data-alertkm aria-label="Alert distance">${[5, 10, 25, 50].map(k => `<option value="${k}" ${k === (al ? al.km : alertKm) ? "selected" : ""}>${k} km</option>`).join("")}</select>
      <button class="alert" data-shipshare>🔗 Link</button>`;
    box._tt = tk;
  }
  const fb = d.querySelector("[data-follow]"), fo = following === s.mmsi;
  fb.setAttribute("aria-pressed", fo); fb.textContent = fo ? "◎ Following · tap to stop" : "◎ Follow this ship";
}
function drawRoute(s) {
  if (!s || !s.disp) { routeLayer.clearLayers(); R = null; return; }
  const col = CAT[s.cat].color, o = { interactive: false, lineCap: "round" };
  if (!R || R.id !== s.mmsi) {
    routeLayer.clearLayers();
    R = { id: s.mmsi, port: null, glow: L.polyline([], { ...o, color: col, weight: 9, opacity: .14 }), line: L.polyline([], { ...o, color: col, weight: 3.5, opacity: .95 }),
      ahead: L.polyline([], { ...o, color: "#fff", weight: 2, opacity: .8, dashArray: "2 8" }), dest: L.polyline([], { ...o, color: "#5eead4", weight: 2, opacity: .9, dashArray: "8 8", className: "route-flow" }) };
    [R.glow, R.line, R.ahead, R.dest].forEach(l => l.addTo(routeLayer));
  }
  const pts = [...(s.track || []), ...s.trail, s.disp];
  R.glow.setLatLngs(pts); R.line.setLatLngs(pts);
  R.ahead.setLatLngs(s.sog > 0.5 && s.cog != null ? [s.disp, move(s.disp, s.cog, Math.min(s.sog * 0.514444 * 3600, 60000))] : []);
  const dp = s.destPort;
  if (R.port && (!dp || R.portName !== dp.name)) { R.port.remove(); R.port = null; }
  if (dp && dist(s.disp, [dp.lat, dp.lon]) > 1) {
    R.dest.setLatLngs([s.disp, [dp.lat, dp.lon]]);
    if (!R.port) { R.portName = dp.name; R.port = L.circleMarker([dp.lat, dp.lon], { radius: 6, color: "#5eead4", fillColor: "#5eead4", fillOpacity: .5, weight: 2 }).bindTooltip(dp.name, { permanent: true, direction: "top", className: "stip" }).addTo(routeLayer); }
  } else R.dest.setLatLngs([]);
}
async function fetchTrack(s) { // earlier GPS positions from the feed's history, if it offers them
  if (demo || s.trackTried) return; s.trackTried = true;
  try {
    const r = await fetch("https://ais.openwaters.io/v1/vessels/" + s.mmsi + "/track"); if (!r.ok) return;
    const j = await r.json(), pts = [];
    (function walk(a) { if (!Array.isArray(a)) return; if (a.length >= 2 && typeof a[0] === "number" && typeof a[1] === "number") { pts.push([a[1], a[0]]); return; } a.forEach(walk); })(
      j.features ? j.features.map(f => f.geometry && f.geometry.coordinates) : j.geometry ? j.geometry.coordinates : j.coordinates);
    let ok = pts.filter(p => Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180);
    if (ok.length < 2) return;
    if (dist(ok[0], s.pos) < dist(ok[ok.length - 1], s.pos)) ok.reverse();
    if (dist(ok[ok.length - 1], s.pos) > 100) return;
    const step = Math.ceil(ok.length / 400); s.track = ok.filter((_, i) => i % step === 0);
  } catch (e) { /* no history available */ }
}
function select(id, quiet) {
  selected = id === selected ? null : id;
  if (following !== selected) following = null;
  for (const s of ships.values()) s.marker && s.marker.getElement() && s.marker.getElement().classList.toggle("sel", s.mmsi === selected);
  $("detail").innerHTML = ""; dirty = true;
  const s = ships.get(selected);
  if (!s) { routeLayer.clearLayers(); R = null; } else { fetchTrack(s); drawRoute(s); }
  if (s) { fx.ripple(s.mmsi, "select"); if (!quiet) fx.horn(); map.flyTo(s.disp || s.pos, Math.max(map.getZoom(), 12), { duration: .9 }); if (innerWidth <= 820 && $("panel").dataset.snap === "min") setSnap("mid"); }
  writeState(); render(true);
}

/* ---------- notices ---------- */
function notice(html, actions) {
  const n = $("notice");
  n.innerHTML = `<span>${html}</span>` + actions.map((a, i) => `<button data-act="${i}">${a[0]}</button>`).join("");
  n._a = actions; n.hidden = false;
}
function resetNotice() {
  clearTimeout(noticeTimer); $("notice").hidden = true;
  if (demo) return;
  noticeTimer = setTimeout(() => {
    if (!demo && !ships.size && !noticeDismissed) {
      notice(live ? `No ships heard near <b>${esc(harbour.name)}</b> yet. This feed relies on volunteer receivers, so some ports have no coverage.`
                  : "Can't reach the ship feed right now.",
        [["Try Oslo", () => pick("oslo")], ["Show demo", () => setDemo(true)], ["Dismiss", () => { noticeDismissed = true; $("notice").hidden = true; }]]);
    }
  }, 25000);
}
function pick(id) { const h = ALL.find(x => x.id === id); if (h) setHarbour(h, true); }

/* ---------- live feed ---------- */
function connect() {
  const my = ++gen;
  if (ws) { try { ws.close(); } catch (e) {} }
  live = false;
  let sock;
  try { sock = new WebSocket("wss://ais.openwaters.io/v1/stream"); } catch (e) { return; }
  ws = sock;
  sock.onopen = () => { if (my !== gen) return; retry = 1000; sock.send(JSON.stringify({ type: "subscribe", bbox: area, snapshot: true })); };
  sock.onmessage = ev => {
    if (my !== gen || demo) return;
    let e; try { e = JSON.parse(ev.data); } catch (x) { return; }
    if (e.type === "event") apply(e);
    else if (e.type === "ack" || e.type === "welcome") { live = true; dirty = true; }
  };
  sock.onclose = () => {
    if (my !== gen) return;
    live = false; dirty = true;
    setTimeout(() => { if (my === gen && !demo) connect(); }, retry); retry = Math.min(retry * 2, 60000);
  };
  sock.onerror = () => {};
}

/* ---------- demo ---------- */
let demoTimer = null, sim = [];
function startDemo() {
  clearInterval(demoTimer); gen++; if (ws) { try { ws.close(); } catch (e) {} } live = false;
  const P = [harbour.lat, harbour.lon];
  const spec = [
    ["SAMPLE STAR", 80, "SINGAPORE", [-.02, -.22], 80, 11.5, 245, 40, 419000101],
    ["SAMPLE DAWN", 71, "COLOMBO", [.14, -.15], 120, 14.2, 280, 36, 563000202],
    ["SAMPLE PEARL", 60, "KOCHI", [-.12, -.1], 70, 17.8, 220, 32, 636000303],
    ["SAMPLE WAVE", 30, "LOCAL", [.06, -.07], 200, 4.5, 80, 14, 419000404],
    ["SAMPLE TUG 1", 52, "PORT", [.015, -.03], 60, 6.2, 40, 10, 419000505],
    ["SAMPLE ORCA", 72, "DUBAI", [-.2, .05], 330, 12.4, 255, 38, 538000606],
    ["SAMPLE ANCHOR", 81, "AT ANCHOR", [.2, -.2], 0, 0, 230, 44, 351000707],
    ["SAMPLE BREEZE", 36, "MORMUGAO", [-.1, -.28], 40, 6.8, 40, 12, 477000808]
  ];
  sim = spec.map(([name, type, dest, off, cog, sog, len, w, mmsi]) => ({ name, type, dest, pos: [P[0] + off[0], P[1] + off[1]], cog, sog, len, w, mmsi }));
  const tick = first => {
    sim.forEach(v => {
      if (v.sog > 0) {
        v.pos = move(v.pos, v.cog, v.sog * 0.514444 * 2);
        v.cog = (v.cog + (Math.random() - .5) * 3 + 360) % 360;
        if (dist(v.pos, P) > 45) v.cog = (Math.atan2((P[1] - v.pos[1]) * Math.cos(rad(P[0])), P[0] - v.pos[0]) * 180 / Math.PI + 360) % 360;
      }
      if (first) apply({ mmsi: v.mmsi, msg_type: "ShipStaticData", source: "demo", message: { Name: v.name, Type: v.type, Destination: v.dest, Dimension: { A: v.len * .6, B: v.len * .4, C: v.w / 2, D: v.w / 2 }, Eta: { Month: 12, Day: 18, Hour: 6, Minute: 30 } } });
      apply({ mmsi: v.mmsi, msg_type: "PositionReport", source: "demo", lat: v.pos[0], lon: v.pos[1], time: new Date().toISOString(),
        message: { Sog: v.sog, Cog: v.cog, TrueHeading: Math.round(v.cog), NavigationalStatus: v.sog ? 0 : 1 } });
    });
  };
  tick(true); demoTimer = setInterval(() => tick(false), 2000);
}
function setDemo(on) {
  demo = on; $("demoBtn").setAttribute("aria-pressed", on);
  clearInterval(demoTimer); clearShips();
  $("sub").textContent = (on ? "Demo ships near " : "Live vessels near ") + harbour.name;
  resetNotice();
  if (on) startDemo(); else connect();
  render(true);
}

/* ---------- day / night, local time, weather ---------- */
const THEME_ICON = { day: "☀️", dusk: "🌅", night: "🌙" };
function applyTheme(force) {
  const ms = nowT(), sun = sunPos(harbour.lat, harbour.lon, ms);
  const auto = sun.alt > 6 ? "day" : sun.alt > -6 ? "dusk" : "night";
  const t = themeMode === "auto" ? auto : themeMode;
  if (t !== theme && !force && started) sweepTheme(t);
  if (t !== theme || force) { theme = t; document.documentElement.dataset.theme = t; WAVE_GOAL = WAVE_PALETTE[t]; }
  const light = t === "night" ? { alt: 38, az: 300 } : { alt: Math.max(sun.alt, t === "dusk" ? 10 : 25), az: sun.az };
  if (window.Ships3D && Ships3D.ready) Ships3D.setLighting(light.alt, light.az, t);
  setSunLight(light.alt, light.az);
  $("when").innerHTML = `<span>${THEME_ICON[t]} ${t[0].toUpperCase() + t.slice(1)}${t !== auto ? " (manual)" : ""}</span><span>🕒 ${localClock(harbour, ms)} local</span>`;
  $("when").title = `The sun is ${Math.abs(sun.alt).toFixed(0)}° ${sun.alt >= 0 ? "above" : "below"} the horizon at ${harbour.name}`;
  $("infoTxt").textContent = THEME_ICON[t] + " " + localClock(harbour, ms);
  $("themeBtn").innerHTML = "<b>" + { auto: "🌓", day: "☀️", night: "🌙" }[themeMode] + "</b><small>" + { auto: "Auto", day: "Day", night: "Night" }[themeMode] + "</small>";
  drawSky(ms, sun, t);
}
let skyCache = { key: "", v: null };
function sunTimes(h, ms) {
  const key = h.lat + "," + h.lon + ":" + Math.floor(ms / 60000); if (skyCache.key === key) return skyCache.v;
  const step = 360000, rises = [], sets = []; let a0 = sunPos(h.lat, h.lon, ms - 24 * 3600000).alt;
  for (let t = ms - 24 * 3600000 + step; t <= ms + 36 * 3600000; t += step) { const a = sunPos(h.lat, h.lon, t).alt; if (a0 <= 0 && a > 0) rises.push(t); else if (a0 > 0 && a <= 0) sets.push(t); a0 = a; }
  const v = { rises, sets }; skyCache = { key, v }; return v;
}
function drawSky(ms, sun, t) {
  const el = $("sky"), { rises, sets } = sunTimes(harbour, ms);
  const pr = rises.filter(x => x <= ms).pop(), nr = rises.find(x => x > ms), ps = sets.filter(x => x <= ms).pop(), ns = sets.find(x => x > ms);
  const day = sun.alt > 0; let f = .5;
  if (day && pr && ns) f = (ms - pr) / (ns - pr); else if (!day && ps && nr) f = (ms - ps) / (nr - ps);
  f = clamp(f, 0, 1); const x = (1 - f) ** 2 * 8 + 2 * (1 - f) * f * 66 + f * f * 124, y = (1 - f) ** 2 * 34 + 2 * (1 - f) * f * -14 + f * f * 34;
  const stars = day ? "" : [[22, 12], [44, 6], [70, 10], [96, 5], [112, 14], [58, 18]].map(([a, b], i) => `<circle cx="${a}" cy="${b}" r="1" fill="#fff" opacity=".7"><animate attributeName="opacity" values=".2;.9;.2" dur="${2 + i * .4}s" repeatCount="indefinite"/></circle>`).join("");
  const body = day ? `<circle cx="${x}" cy="${y}" r="9" fill="#fbbf24" opacity=".25"/><circle cx="${x}" cy="${y}" r="5" fill="#fbbf24"/>`
    : `<mask id="mm"><rect width="140" height="44" fill="#fff"/><circle cx="${x + 2.6}" cy="${y - 1.4}" r="4.4" fill="#000"/></mask><circle cx="${x}" cy="${y}" r="5" fill="#e8eefc" mask="url(#mm)"/>`;
  const tm = v => v ? localClock(harbour, v) : "–";
  const html = `<svg width="132" height="40" viewBox="0 0 132 40" aria-hidden="true">${stars}<path d="M8 34 Q66 -14 124 34" fill="none" stroke="var(--dim)" stroke-width="1" stroke-dasharray="3 3" opacity=".6"/><line x1="2" y1="34" x2="130" y2="34" stroke="var(--line)"/>${body}</svg>
    <span title="Next sunrise and sunset at ${esc(harbour.name)}">↑ ${tm(nr)}<br>↓ ${tm(ns)}</span>`;
  if (el._h !== html) { el.innerHTML = html; el._h = html; }
}
/* ---------- port picker ---------- */
function renderPorts(q) {
  q = (q || "").toLowerCase(); const ms = nowT();
  $("plist").innerHTML = HARBOURS.map(([g, l]) => {
    const items = l.filter(h => !q || h.name.toLowerCase().includes(q) || g.toLowerCase().includes(q));
    return items.length ? `<h4>${g}</h4>` + items.map(h => { const a = sunPos(h.lat, h.lon, ms).alt;
      return `<button role="option" data-id="${h.id}" class="${h.id === harbour.id ? "cur" : ""}"><span>${a > 6 ? "☀️" : a > -6 ? "🌅" : "🌙"}</span><span class="nm">${esc(h.name)}</span><span class="tm">${localClock(h, ms)}</span></button>`; }).join("") : "";
  }).join("") || '<p class="empty">No port matches.</p>';
}
const POPS = [["ports", "portBtn"], ["infoPop", "infoBtn"], ["toolsPop", "toolsBtn"]];
function closePops(except) { POPS.forEach(([p, b]) => { if (p !== except) { $(p).hidden = true; $(b).setAttribute("aria-expanded", false); } }); }
function togglePop(p, b) { const on = $(p).hidden; closePops(on ? p : null); $(p).hidden = !on; $(b).setAttribute("aria-expanded", on); if (on && p === "infoPop") applyTheme(); }
function openPorts(on) {
  if (!on) { closePops(); return; }
  closePops("ports"); $("ports").hidden = false; $("portBtn").setAttribute("aria-expanded", true);
  $("pq").value = ""; renderPorts(""); $("pq").focus();
}
let wgen = 0;
const wxIcon = (c, day) => c === 0 ? (day ? "☀️" : "🌙") : c <= 2 ? "🌤️" : c === 3 ? "☁️" : c <= 48 ? "🌫️" : c <= 57 ? "🌦️" : c <= 67 ? "🌧️" : c <= 77 ? "🌨️" : c <= 82 ? "🌧️" : c <= 86 ? "🌨️" : "⛈️";
async function loadWeather() {
  WXS = Object.assign({ kind: "clear", power: 0, code: 0, cloud: 35 }, WX_OVERRIDE[params.get("wx")] || {}); if (params.get("cloud")) WXS.cloud = +params.get("cloud");
  const my = ++wgen, q = `latitude=${harbour.lat}&longitude=${harbour.lon}`;
  $("wx").hidden = true;
  try {
    const [w, m] = await Promise.all([
      fetch(`https://api.open-meteo.com/v1/forecast?${q}&current=temperature_2m,wind_speed_10m,wind_direction_10m,weather_code,is_day,cloud_cover&wind_speed_unit=kn`).then(r => r.ok ? r.json() : null),
      fetch(`https://marine-api.open-meteo.com/v1/marine?${q}&current=wave_height`).then(r => r.ok ? r.json() : null).catch(() => null)]);
    if (my !== wgen || !w || !w.current) return;
    const c = w.current, kn = c.wind_speed_10m, dir = c.wind_direction_10m, wave = m && m.current ? m.current.wave_height : null;
    const brg = rad((dir + 180) % 360), sp = 2 + kn * .7; // waves travel downwind
    WXS = Object.assign({ cloud: c.cloud_cover != null ? c.cloud_cover : 35, code: c.weather_code, kn }, wxFromCode(c.weather_code), WX_OVERRIDE[params.get("wx")] || {}); if (params.get("cloud")) WXS.cloud = +params.get("cloud");
    SEA.vx = Math.sin(brg) * sp; SEA.vy = -Math.cos(brg) * sp; SEA.sp = sp; buildWaves(); SEA.k = clamp(.7 + (wave != null ? wave : kn / 14) * .45, .7, 1.7);
    $("wx").innerHTML = `<span>${wxIcon(c.weather_code, c.is_day)} ${Math.round(c.temperature_2m)}°C</span><span>💨 ${Math.round(kn)} kn ${["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(dir / 45) % 8]}</span>` +
      (wave != null ? `<span>🌊 ${wave.toFixed(1)} m</span>` : "");
    $("wx").title = "Live weather at the port. The animated waves follow this wind and wave height."; $("wx").hidden = false;
  } catch (e) { /* weather is optional */ }
}

/* ---------- 3D ships ---------- */
function shipItems() { // ships in screen space, for the 3D layer and the effects layer
  const out = [], sz = map.getSize();
  for (const s of ships.values()) {
    if (!s.marker || !s.disp || s.gone) continue;
    const p = map.latLngToContainerPoint(s.disp);
    if (p.x < -90 || p.y < -90 || p.x > sz.x + 90 || p.y > sz.y + 90) continue;
    out.push({ id: s.mmsi, x: p.x, y: p.y, L: sizeOf(s)[1] * curK * (mode3d ? 1.1 : 1), yaw: s.rot, cat: s.cat, color: CAT[s.cat].color, seed: s.mmsi % 97, sog: s.sog || 0 });
  }
  return out;
}
function runFrameFx(now, dt) {
  const items = shipItems();
  if (mode3d) Ships3D.render(items, now / 1000, SEA.k);
  const sp = Math.hypot(SEA.vx, SEA.vy) || 1, z = map.getSize(), pane = L.DomUtil.getPosition(map.getPane("mapPane")) || { x: 0, y: 0 };
  fx.frame({ t: now / 1000, dt, items, theme, zoom: map.getZoom(), k: curK, pane, port: map.latLngToContainerPoint([harbour.lat, harbour.lon]),
    wind: { x: SEA.vx / sp, y: SEA.vy / sp, kn: WXS.kn != null ? WXS.kn : 8 }, light: { x: SUNGOAL.x, y: SUNGOAL.y }, wx: WXS });
}
function set3D(on) {
  const ok = !!(window.Ships3D && Ships3D.ready); mode3d = !!on && ok;
  $("map").classList.toggle("mode3d", mode3d); if (ok) Ships3D.setEnabled(mode3d);
  $("view3d").setAttribute("aria-pressed", mode3d);
}
function size3d() { const z = map.getSize(); fx.resize(z.x, z.y); if (window.Ships3D && Ships3D.ready) Ships3D.resize(z.x, z.y); }

/* ---------- events ---------- */
$("harbour").onchange = e => pick(e.target.value);
$("portBtn").onclick = () => openPorts($("ports").hidden);
$("pq").oninput = e => renderPorts(e.target.value);
$("plist").onclick = e => { const b = e.target.closest("[data-id]"); if (b) { openPorts(false); pick(b.dataset.id); } };
$("infoBtn").onclick = () => togglePop("infoPop", "infoBtn");
$("toolsBtn").onclick = () => togglePop("toolsPop", "toolsBtn");
$("toolsPop").addEventListener("click", e => { if (e.target.closest("button:not([data-keep])")) setTimeout(() => closePops(), 200); });
const fxToggles = { fxBtn: "effects", radarBtn: "radar", soundBtn: "sound" };
function syncFxButtons() { for (const [id, k] of Object.entries(fxToggles)) $(id).setAttribute("aria-pressed", !!fx.cfg[k]); }
for (const [id, k] of Object.entries(fxToggles)) $(id).onclick = () => { fx.setCfg({ [k]: !fx.cfg[k] }); if (k === "sound" && fx.cfg.sound) fx.horn(); if (k === "effects" && !fx.cfg.effects) fx.clear(); syncFxButtons(); };
syncFxButtons();
document.addEventListener("pointerdown", e => { if (POPS.some(([p]) => !$(p).hidden) && !e.target.closest(".pop,.controls")) closePops(); });
new MutationObserver(() => { $("infoBtn").dataset.state = ["live", "off", "demo"].find(k => $("pill").classList.contains(k)) || "connecting"; }).observe($("pill"), { attributes: true, attributeFilter: ["class"] });
$("shareBtn").onclick = shareLink;
$("replayBtn").onclick = () => replay ? exitReplay() : enterReplay();
$("tourBtn").onclick = () => tour ? stopTour() : startTour();
$("helpBtn").onclick = () => showHelp(true);
$("rpPlay").onclick = () => { if (replay) replay.playing = !replay.playing; };
$("rpLive").onclick = () => exitReplay();
$("rpSpeed").onchange = e => { if (replay) replay.speed = +e.target.value; };
$("rpSlide").oninput = e => { if (replay) replay.t = rec[0].t + (+e.target.value) / 1000 * (Date.now() - rec[0].t); };
function showHelp(on) { $("help").hidden = !on; if (!on) store.set("hs-seen", "1"); }
document.querySelectorAll("[data-helpclose]").forEach(b => b.onclick = () => showHelp(false));
function toggleFav(id) { favs.has(id) ? favs.delete(id) : favs.add(id); store.set("hs-favs", JSON.stringify([...favs])); if (!favs.size) onlyFav = false; dirty = true; render(true); }
function toggleAlert(id) {
  const s = ships.get(id); if (!s) return;
  if (alerts.has(id)) { alerts.delete(id); toast("Alert off"); }
  else {
    alerts.set(id, { km: alertKm, fired: dist(s.disp || s.pos, [harbour.lat, harbour.lon]) <= alertKm });
    toast(`🔔 You will be told when ${s.name || "this ship"} is within ${alertKm} km of ${harbour.name}`);
    try { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); } catch (e) { /* unsupported */ }
  }
  render(true);
}
function checkAlerts() {
  for (const [id, a] of alerts) {
    const s = ships.get(id); if (!s || !s.disp) continue;
    const d = dist(s.disp, [harbour.lat, harbour.lon]);
    if (d <= a.km && !a.fired) {
      a.fired = true; const msg = `${s.name || "Vessel " + id} is within ${a.km} km of ${harbour.name}`; toast("🔔 " + msg, 6500);
      try { if ("Notification" in window && Notification.permission === "granted") new Notification("Harbour Ships", { body: msg }); } catch (e) { /* ignore */ }
    } else if (d > a.km * 1.15) a.fired = false;
  }
}
/* mobile bottom sheet: drag to snap between small, half and full */
function setSnap(n) { $("panel").dataset.snap = n; }
(() => {
  const panel = $("panel"); let d = null;
  const down = e => { if (innerWidth > 820 || e.target.closest("button:not(#handle),input,select,[data-cat]")) return; d = { y: e.clientY, h: panel.offsetHeight, moved: false, t: Date.now() }; e.currentTarget.setPointerCapture && e.currentTarget.setPointerCapture(e.pointerId); };
  const move = e => { if (!d) return; const dy = d.y - e.clientY; if (Math.abs(dy) > 4) d.moved = true; if (!d.moved) return; panel.classList.add("drag"); panel.style.height = clamp(d.h + dy, 96, innerHeight - 150) + "px"; };
  const up = e => {
    if (!d) return; const o = d; d = null; panel.classList.remove("drag");
    const h = panel.offsetHeight, dy = o.y - e.clientY; panel.style.height = "";
    if (!o.moved) { if (e.currentTarget === $("handle")) setSnap(panel.dataset.snap === "min" ? "mid" : "min"); return; }
    const snaps = { min: 96, mid: innerHeight * .46, full: innerHeight - 150 }, flick = Math.abs(dy) / Math.max(1, Date.now() - o.t) > .6 ? dy * 1.5 : 0;
    setSnap(Object.keys(snaps).sort((a, b) => Math.abs(snaps[a] - h - flick) - Math.abs(snaps[b] - h - flick))[0]);
  };
  [$("handle"), $("stats")].forEach(el => { el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); });
})();
$("here").onclick = () => {
  const c = map.getCenter();
  setHarbour({ id: "custom", name: "Custom area", lat: +c.lat.toFixed(3), lon: +c.lng.toFixed(3), custom: true }, false);
  $("harbour").value = "custom";
};
$("demoBtn").onclick = () => setDemo(!demo);
$("view3d").onclick = () => { set3D(!mode3d); writeState(); };
$("themeBtn").onclick = cycleTheme;
function cycleTheme() { const was = theme; themeMode = themeMode === "auto" ? "day" : themeMode === "day" ? "night" : "auto"; applyTheme(true); if (theme !== was) sweepTheme(theme); writeState(); }
function sweepTheme(t) { // a wash of light sweeps across the map when the light changes
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = $("sweep"); el.style.setProperty("--sw", { day: "rgba(255,214,120,.5)", dusk: "rgba(255,120,150,.45)", night: "rgba(40,70,170,.5)" }[t]);
  el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
}
map.on("dragstart", () => { stopTour(); if (following) { following = null; dirty = true; } });
map.on("zoomstart", () => $("map").classList.add("zooming"));
map.on("zoomend", () => { $("map").classList.remove("zooming"); fx.reset(); });
$("q").oninput = e => { query = e.target.value.trim(); dirty = true; render(true); };
$("stats").onclick = e => {
  const f = e.target.closest("[data-flt]");
  if (f) { if (f.dataset.flt === "moving") onlyMoving = !onlyMoving; else onlyFav = !onlyFav; render(true); return; }
  const b = e.target.closest("[data-cat]"); if (!b) return;
  filter.has(b.dataset.cat) ? filter.delete(b.dataset.cat) : filter.add(b.dataset.cat); writeState(); render(true);
};
$("list").onclick = e => {
  const fv = e.target.closest("[data-fav]"); if (fv) { toggleFav(+fv.dataset.fav); return; }
  const b = e.target.closest(".card"); if (b) select(+b.dataset.id);
};
$("detail").onclick = e => {
  if (e.target.closest("[data-close]")) select(selected);
  else if (e.target.closest("[data-fav]")) toggleFav(selected);
  else if (e.target.closest("[data-alert]")) toggleAlert(selected);
  else if (e.target.closest("[data-shipshare]")) shareLink();
  else if (e.target.closest("[data-follow]")) { following = following === selected ? null : selected; detail(); }
};
$("detail").onchange = e => { const k = e.target.closest("[data-alertkm]"); if (k) { alertKm = +k.value; const a = alerts.get(selected); if (a) a.km = alertKm; } };
$("notice").onclick = e => { const b = e.target.closest("[data-act]"); if (b) $("notice")._a[+b.dataset.act][1](); };
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { if (!$("help").hidden) showHelp(false); else if (POPS.some(([p]) => !$(p).hidden)) closePops(); else if (tour) stopTour(); else if (replay) exitReplay(); else if (selected) select(selected); return; }
  if (e.target.closest("input,select,textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "p") { e.preventDefault(); openPorts(true); } else if (k === "/") { e.preventDefault(); if ($("panel").dataset.snap === "min") setSnap("mid"); $("q").focus(); }
  else if (k === "3" && !$("view3d").hidden) { set3D(!mode3d); writeState(); } else if (k === "t") cycleTheme();
  else if (k === "f" && selected) { following = following === selected ? null : selected; detail(); }
  else if (k === "r") $("replayBtn").click(); else if (k === "g") $("tourBtn").click(); else if (k === "s") shareLink(); else if (k === "?") showHelp(true);
});
map.on("click", () => { stopTour(); if (selected) select(selected); });

/* ---------- start ---------- */
fillSelect(); setScale();
const gl = !!(window.Ships3D && Ships3D.init($("map")));
fx.init($("map"));
if (!gl) $("view3d").hidden = true;
map.on("resize", size3d); size3d(); set3D(gl && !params.has("2d"));
const st = parseHash();
if (innerWidth <= 820) setSnap("min");
if (st.theme === "day" || st.theme === "night") themeMode = st.theme;
if (st.type) st.type.split(",").forEach(t => CAT[t] && filter.add(t));
if (st.ship && +st.ship) pendingShip = +st.ship;
if (st.view === "2d") set3D(false);
{
  let h = ALL.find(x => x.id === st.port);
  const c = (st.c || "").split(",").map(Number);
  if (!h && c.length === 2 && c.every(Number.isFinite) && Math.abs(c[0]) <= 90 && Math.abs(c[1]) <= 180) h = { id: "custom", name: "Custom area", lat: c[0], lon: c[1], custom: true };
  setHarbour(h || ALL[0], false);
}
started = true; writeState();
if (!store.get("hs-seen") && !params.has("nohelp")) setTimeout(() => showHelp(true), 1400);
if (new URLSearchParams(location.search).has("demo")) setDemo(true);
let tick = 0;
setInterval(() => {
  const now = Date.now();
  if (!(++tick % 5)) applyTheme();
  if (!(tick % 30) || tick === 3) { const n = [...ships.values()].filter(s => s.pos).length; if (n) { countHist.push({ t: now, n }); if (countHist.length > 360) countHist.shift(); } }
  checkAlerts();
  if (!(tick % 900)) loadWeather();
  for (const [id, s] of ships) if (!demo && s.seen && now - s.seen > 30 * 60000) { s.marker && s.marker.remove(); s.trailLine && s.trailLine.remove(); ships.delete(id); dirty = true; }
  dirty = true; render();
}, 1000);
requestAnimationFrame(frame);
})();
