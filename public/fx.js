/* Effects layer: wakes, bow waves, funnel smoke, ripples, radar sweep, moon/sun glitter path, seabirds,
   cloud shadows, and weather (rain, snow, fog, lightning). Everything is drawn on transparent 2D canvases laid over the map.
   app.js feeds it the ships (screen positions) and the conditions each frame; nothing here touches the network. */
(() => {
  "use strict";
  const TAU = Math.PI * 2, rad = d => d * Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cfg = { effects: !reduce, radar: true, sound: false };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem("hs-fx") || "{}")); } catch (e) { /* defaults */ }
  const TH = {
    day:   { wake: [255, 255, 255], wa: 1,   smoke: [92, 98, 108],   sa: .5,  fog: [226, 233, 241], glitter: null },
    dusk:  { wake: [255, 226, 205], wa: .8,  smoke: [86, 74, 96],    sa: .4,  fog: [232, 206, 206], glitter: [255, 196, 140] },
    night: { wake: [178, 208, 246], wa: .62, smoke: [176, 190, 214], sa: .22, fog: [108, 128, 160], glitter: [226, 236, 255] }
  };
  const cv = {}, cx = {}; let host = null, W = 0, H = 0, lastT = 0;
  const mk = (n, z) => { const c = document.createElement("canvas"); c.className = "fxc"; c.style.zIndex = z; c.setAttribute("aria-hidden", "true"); host.appendChild(c); cv[n] = c; cx[n] = c.getContext("2d"); };
  function init(parent) { host = parent; mk("cloud", 410); mk("wake", 440); mk("top", 460); mk("sky", 880); return true; }
  function resize(w, h) {
    W = w; H = h; const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    for (const k in cv) { cv[k].width = Math.round(w * dpr); cv[k].height = Math.round(h * dpr); cv[k].style.width = w + "px"; cv[k].style.height = h + "px"; cx[k].setTransform(dpr, 0, 0, dpr, 0, 0); }
    reset();
  }
  function setCfg(o) { Object.assign(cfg, o); try { localStorage.setItem("hs-fx", JSON.stringify(cfg)); } catch (e) { /* ignore */ } }

  /* ---------- state ---------- */
  let puffs = [], ripples = [], birds = [], clouds = [], drops = [], fogs = [], bolt = null, nextBolt = 0, prevSweep = 0;
  const emit = new Map(), pings = new Map();
  function reset() { puffs = []; ripples = []; drops = []; }
  function ripple(id, kind, delay) { ripples.push({ id, kind: kind || "new", t0: lastT + (delay || 0) }); if (ripples.length > 120) ripples.shift(); }

  /* ---------- ship horn (optional) ---------- */
  let ac = null;
  function horn() {
    if (!cfg.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume();
      const t = ac.currentTime, g = ac.createGain(), f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 520;
      [98, 146.8, 196].forEach((fr, i) => { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = fr * (1 + .003 * i); o.connect(f); o.start(t); o.stop(t + 1.3); });
      f.connect(g); g.connect(ac.destination);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .09); g.gain.setValueAtTime(.09, t + .7); g.gain.exponentialRampToValueAtTime(.0008, t + 1.25);
    } catch (e) { /* audio blocked */ }
  }

  /* ---------- cloud shadows (under the ships) ---------- */
  function drawClouds(o) {
    const c = cx.cloud; c.clearRect(0, 0, W, H);
    const k = o.theme === "day" ? 1 : o.theme === "dusk" ? .5 : 0;
    if (!cfg.effects || !k) return;
    const w = o.wx, n = clamp(Math.round((w.kind === "storm" || w.kind === "rain" ? 90 : w.cloud) / 100 * 9), 0, 10);
    while (clouds.length < n) clouds.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(.16, .34) * Math.max(W, H), sp: rnd(.7, 1.3) });
    while (clouds.length > n) clouds.pop();
    const sp = 6 + o.wind.kn * .9, a = (w.kind === "storm" ? .3 : w.kind === "rain" ? .24 : .17) * k;
    for (const b of clouds) {
      b.x += o.wind.x * sp * b.sp * o.dt; b.y += o.wind.y * sp * b.sp * o.dt;
      if (b.x > W + b.r) b.x = -b.r; else if (b.x < -b.r) b.x = W + b.r; if (b.y > H + b.r) b.y = -b.r; else if (b.y < -b.r) b.y = H + b.r;
      c.save(); c.translate(b.x, b.y); c.scale(1, .68);
      const g = c.createRadialGradient(0, 0, 0, 0, 0, b.r); g.addColorStop(0, `rgba(4,24,44,${a})`); g.addColorStop(.6, `rgba(4,24,44,${a * .55})`); g.addColorStop(1, "rgba(4,24,44,0)");
      c.fillStyle = g; c.fillRect(-b.r, -b.r, b.r * 2, b.r * 2); c.restore();
    }
  }

  /* ---------- wakes and bow waves ---------- */
  function drawWakes(o) {
    const c = cx.wake; c.clearRect(0, 0, W, H);
    if (!cfg.effects) return;
    const th = TH[o.theme], col = th.wake.join(","), A = th.wa; let n = 0;
    c.lineCap = "round"; c.lineJoin = "round";
    for (const it of o.items) {
      if (it.sog < .8 || it.L < 7 || n > 90) continue; n++;
      const i = clamp(it.sog / 12, .18, 1), yaw = rad(it.yaw), fx = Math.sin(yaw), fy = -Math.cos(yaw), rx = Math.cos(yaw), ry = Math.sin(yaw);
      const L = it.L, Wd = L * .22, Lw = L * (1.3 + 1.7 * i), sx = it.x - fx * L * .48, sy = it.y - fy * L * .48, ph = (o.t * (.35 + i * .6)) % 1;
      for (const sd of [-1, 1]) { // the V of the wake: two arms that widen and fade
        const tx = sx - fx * Lw + rx * sd * Lw * .36, ty = sy - fy * Lw + ry * sd * Lw * .36, g = c.createLinearGradient(sx, sy, tx, ty);
        g.addColorStop(0, `rgba(${col},${.55 * i * A})`); g.addColorStop(1, `rgba(${col},0)`); c.strokeStyle = g;
        c.beginPath(); c.moveTo(sx + rx * sd * Wd * .3, sy + ry * sd * Wd * .3); c.lineTo(tx, ty);
        c.lineWidth = Math.max(1, L * .045); c.stroke(); c.globalAlpha = .28; c.lineWidth = Math.max(2.5, L * .15); c.stroke(); c.globalAlpha = 1;
      }
      for (let k = 0; k < 12; k++) { // churned foam down the middle, drifting astern
        const f = (k + ph) / 12, a = (1 - f) * (1 - f) * .34 * i * A * (.75 + .25 * Math.sin(k * 1.9 + o.t * 2));
        c.fillStyle = `rgba(${col},${a})`; c.beginPath(); c.arc(sx - fx * Lw * .95 * f, sy - fy * Lw * .95 * f, Wd * (.5 + f * 1.4), 0, TAU); c.fill();
      }
      c.lineWidth = Math.max(1, L * .03); // chevron ripples moving back inside the V
      for (let j = 0; j < 5; j++) {
        const f = (j + ph) / 5, d = Lw * f * .95, w2 = d * .34; c.strokeStyle = `rgba(${col},${(1 - f) * .3 * i * A})`;
        c.beginPath(); c.moveTo(sx - fx * d - rx * w2, sy - fy * d - ry * w2); c.lineTo(sx - fx * d * .8, sy - fy * d * .8); c.lineTo(sx - fx * d + rx * w2, sy - fy * d + ry * w2); c.stroke();
      }
      const bx = it.x + fx * L * .5, by = it.y + fy * L * .5; // bow wave
      c.strokeStyle = `rgba(${col},${.6 * i * A})`; c.lineWidth = Math.max(1, L * .04);
      for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - fx * L * .34 + rx * sd * Wd * .8, by - fy * L * .34 + ry * sd * Wd * .8); c.stroke(); }
      c.fillStyle = `rgba(${col},${.45 * i * A})`; c.beginPath(); c.ellipse(bx, by, Wd * .45, Wd * .55, Math.atan2(fy, fx), 0, TAU); c.fill();
    }
  }

  /* ---------- top layer: smoke, ripples, radar, glitter path, gulls ---------- */
  const FUNNEL = { cargo: .3, tanker: .3, passenger: .1, tug: .05, other: .25 };
  function smoke(o, c) {
    const th = TH[o.theme], col = th.smoke.join(",");
    for (const it of o.items) { // emit from the funnel
      const f = FUNNEL[it.cat]; if (f == null || it.L < 10) continue;
      let acc = (emit.get(it.id) || 0) + o.dt * (it.sog > .8 ? 5 : 1.2); const yaw = rad(it.yaw);
      while (acc >= 1 && puffs.length < 480) {
        acc -= 1; const fx = Math.sin(yaw), fy = -Math.cos(yaw);
        puffs.push({ x: it.x - fx * it.L * f - o.pane.x, y: it.y - fy * it.L * f - o.pane.y - it.L * .08, age: 0, life: rnd(2.6, 4.4), r0: Math.max(1.2, it.L * .03), r1: Math.max(4, it.L * .16), j: rnd(-3, 3) });
      }
      emit.set(it.id, acc);
    }
    const sp = 8 + o.wind.kn * 2.2;
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i]; p.age += o.dt; if (p.age >= p.life) { puffs.splice(i, 1); continue; }
      p.x += (o.wind.x * sp + p.j) * o.dt; p.y += (o.wind.y * sp - 7) * o.dt;
      const u = p.age / p.life, a = Math.min(1, p.age * 3) * Math.pow(1 - u, 1.4) * th.sa;
      const rr = p.r0 + (p.r1 - p.r0) * u, qx = p.x + o.pane.x, qy = p.y + o.pane.y; // two stacked circles give a soft edge
      c.fillStyle = `rgba(${col},${a * .45})`; c.beginPath(); c.arc(qx, qy, rr * 1.3, 0, TAU); c.fill();
      c.fillStyle = `rgba(${col},${a * .5})`; c.beginPath(); c.arc(qx, qy, rr * .7, 0, TAU); c.fill();
    }
  }
  function ripples_(o, c, byId) {
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i], age = o.t - r.t0, dur = r.kind === "select" ? 1.7 : 1.2;
      if (age > dur) { ripples.splice(i, 1); continue; } if (age < 0) continue;
      const it = byId.get(r.id); if (!it) continue;
      const u = 1 - Math.pow(1 - age / dur, 3), maxR = Math.max(r.kind === "select" ? 54 : 30, it.L * (r.kind === "select" ? 1.7 : 1.1));
      c.strokeStyle = r.kind === "select" ? `rgba(94,234,212,${Math.pow(1 - age / dur, 1.4) * .8})` : `rgba(190,225,255,${Math.pow(1 - age / dur, 1.4) * .6})`;
      c.lineWidth = 2.2 - u * 1.4; c.beginPath(); c.arc(it.x, it.y, 6 + u * maxR, 0, TAU); c.stroke();
      if (r.kind === "select" && age > .28) { c.globalAlpha = .55; c.beginPath(); c.arc(it.x, it.y, 6 + Math.max(0, u - .22) * maxR * .8, 0, TAU); c.stroke(); c.globalAlpha = 1; }
    }
  }
  let radarPrev = 0;
  function radar(o, c) {
    if (!cfg.radar || o.theme === "day") return;
    const P = o.port, R = clamp(Math.min(W, H) * .42, 120, 520), th = (o.t * .9) % TAU, k = o.theme === "dusk" ? .7 : 1;
    c.lineWidth = 1; for (let i = 1; i <= 3; i++) { c.strokeStyle = `rgba(94,234,212,${.12 * k})`; c.beginPath(); c.arc(P.x, P.y, R * i / 3, 0, TAU); c.stroke(); }
    c.strokeStyle = `rgba(94,234,212,${.07 * k})`; c.beginPath(); c.moveTo(P.x - R, P.y); c.lineTo(P.x + R, P.y); c.moveTo(P.x, P.y - R); c.lineTo(P.x, P.y + R); c.stroke();
    for (let i = 0; i < 26; i++) { // fading wedge behind the sweep line
      c.fillStyle = `rgba(94,234,212,${.17 * k * Math.pow(1 - i / 26, 1.6)})`; c.beginPath(); c.moveTo(P.x, P.y); c.arc(P.x, P.y, R, th - (i + 1) * .045, th - i * .045); c.closePath(); c.fill();
    }
    c.strokeStyle = `rgba(94,234,212,${.55 * k})`; c.lineWidth = 1.4; c.beginPath(); c.moveTo(P.x, P.y); c.lineTo(P.x + Math.cos(th) * R, P.y + Math.sin(th) * R); c.stroke();
    const span = (th - radarPrev + TAU) % TAU; // ships "ping" as the line passes them
    if (span < 1) for (const it of o.items) {
      const dx = it.x - P.x, dy = it.y - P.y; if (dx * dx + dy * dy > R * R) continue;
      if (((Math.atan2(dy, dx) - radarPrev + TAU) % TAU) <= span) pings.set(it.id, o.t);
    }
    radarPrev = th;
    for (const [id, t0] of pings) {
      const age = o.t - t0, it = o._byId.get(id); if (age > 1.7 || !it) { if (age > 1.7) pings.delete(id); continue; }
      c.strokeStyle = `rgba(94,234,212,${(1 - age / 1.7) * .7 * k})`; c.lineWidth = 1.4; c.beginPath(); c.arc(it.x, it.y, 5 + age * 13, 0, TAU); c.stroke();
      c.fillStyle = `rgba(190,255,240,${(1 - age / 1.7) * .8 * k})`; c.beginPath(); c.arc(it.x, it.y, 1.8, 0, TAU); c.fill();
    }
  }
  const SPARK = Array.from({ length: 70 }, () => ({ u: Math.random(), v: rnd(-1, 1), ph: rnd(0, TAU), sz: rnd(1.5, 4) }));
  function glitter(o, c) { // the bright path the moon (or low sun) lays across the water
    const col = TH[o.theme].glitter; if (!col || !cfg.effects) return;
    const k = o.theme === "dusk" ? .75 : 1, ln = Math.hypot(o.light.x, o.light.y) || 1, dx = o.light.x / ln, dy = o.light.y / ln, Lp = Math.min(W, H) * .6;
    c.save(); c.translate(W / 2, H / 2); c.rotate(Math.atan2(dy, dx));
    const g = c.createLinearGradient(-Lp * .15, 0, Lp, 0); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(.25, `rgba(${col},${.07 * k})`); g.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = g; c.fillRect(-Lp * .15, -38, Lp * 1.15, 76);
    for (const s of SPARK) {
      const tw = Math.sin(o.t * 2.6 + s.ph); if (tw < .15) continue;
      const x = s.u * Lp, y = s.v * 38 * (.3 + s.u * .7), a = tw * Math.pow(1 - s.u, .8) * .8 * k, z = s.sz * (.6 + tw * .6);
      c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = 1; c.beginPath(); c.moveTo(x - z, y); c.lineTo(x + z, y); c.moveTo(x, y - z); c.lineTo(x, y + z); c.stroke();
    }
    c.restore();
  }
  function gulls(o, c) {
    if (!cfg.effects || o.theme === "night" || o.items.length < 8 || o.zoom < 9) { birds.length = 0; return; }
    const want = Math.min(Math.round((W < 700 ? .6 : 1) * Math.min(9, 2 + (o.items.length / 6 | 0))), 9);
    while (birds.length < want) birds.push({ x: rnd(0, W), y: rnd(0, H), id: null, ang: rnd(0, TAU), w: rnd(.7, 1.2) * (Math.random() < .5 ? -1 : 1), r: rnd(46, 100), ph: rnd(0, TAU), nt: 0, hd: 0 });
    birds.length = want;
    for (const b of birds) {
      let tgt = b.id != null ? o._byId.get(b.id) : null;
      if (!tgt || o.t > b.nt) { tgt = o.items[(Math.random() * o.items.length) | 0]; b.id = tgt.id; b.nt = o.t + rnd(12, 22); }
      b.ang += b.w * o.dt; const r = b.r + Math.sin(o.t * .5 + b.ph) * 14, dx = tgt.x + Math.cos(b.ang) * r, dy = tgt.y + Math.sin(b.ang) * r - 18;
      const px = b.x, py = b.y, f = Math.min(1, o.dt * 2.6); b.x += (dx - b.x) * f; b.y += (dy - b.y) * f;
      if (Math.hypot(b.x - px, b.y - py) > .2) b.hd = Math.atan2(b.y - py, b.x - px);
      const s = 5.5 * clamp(o.k, .7, 1.4), flap = .55 + .45 * Math.cos(o.t * 9 + b.ph), span = s * flap;
      for (const pass of [0, 1]) {
        c.save(); c.translate(b.x + (pass ? 0 : 5), b.y + (pass ? 0 : 11)); c.rotate(b.hd); c.lineCap = "round"; c.lineJoin = "round";
        c.strokeStyle = pass ? "rgba(255,255,255,.95)" : "rgba(0,28,48,.16)"; c.lineWidth = pass ? 1.7 : 1.5;
        c.beginPath(); c.moveTo(-s * .5, -span); c.lineTo(-s * .05, -span * .3); c.lineTo(s * .35, 0); c.lineTo(-s * .05, span * .3); c.lineTo(-s * .5, span); c.stroke();
        if (pass) { c.fillStyle = "#fff"; c.beginPath(); c.ellipse(0, 0, s * .45, s * .16, 0, 0, TAU); c.fill(); }
        c.restore();
      }
    }
  }
  function drawTop(o) {
    const c = cx.top; c.clearRect(0, 0, W, H);
    if (!cfg.effects && !cfg.radar) return;
    if (cfg.effects) glitter(o, c);
    radar(o, c);
    if (cfg.effects) { smoke(o, c); ripples_(o, c, o._byId); gulls(o, c); }
  }

  /* ---------- weather (above everything but the day/night tint) ---------- */
  function bolt_(o, c) {
    if (o.wx.kind !== "storm") { bolt = null; return; }
    if (!nextBolt) nextBolt = o.t + 2;
    if (o.t >= nextBolt) {
      const pts = [], x0 = rnd(.15, .85) * W; let x = x0, y = 0; while (y < H * rnd(.45, .8)) { pts.push([x, y]); x += rnd(-26, 26); y += rnd(14, 34); }
      bolt = { t0: o.t, pts }; nextBolt = o.t + rnd(5, 13);
    }
    if (!bolt) return;
    const age = o.t - bolt.t0; if (age > .75) { bolt = null; return; }
    const a = age < .08 ? 1 : age < .14 ? .2 : age < .22 ? .85 : Math.max(0, 1 - (age - .22) / .5);
    c.fillStyle = `rgba(232,238,255,${a * .42})`; c.fillRect(0, 0, W, H);
    if (age < .3) { c.save(); c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 2.4; c.shadowColor = "rgba(190,210,255,.9)"; c.shadowBlur = 14; c.beginPath(); bolt.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.restore(); }
  }
  function drawSky(o) {
    const c = cx.sky; c.clearRect(0, 0, W, H);
    if (!cfg.effects) return;
    const w = o.wx, th = TH[o.theme], rainy = w.kind === "rain" || w.kind === "storm", snowy = w.kind === "snow";
    if (rainy || snowy) { c.fillStyle = `rgba(8,22,40,${(w.kind === "storm" ? .2 : .11) * w.power})`; c.fillRect(0, 0, W, H); }
    if (rainy || snowy) {
      const area = W * H / (1280 * 720), want = Math.min(520, Math.round(w.power * (snowy ? 150 : 380) * area));
      while (drops.length < want) drops.push({ x: rnd(0, W), y: rnd(0, H), v: snowy ? rnd(28, 60) : rnd(520, 780), l: rnd(9, 20), s: rnd(.6, 1.8) });
      drops.length = Math.min(drops.length, want);
      const sl = clamp(o.wind.x * o.wind.kn * 3.2, -160, 160), sy = clamp(o.wind.y * o.wind.kn * 1.5, -60, 60);
      if (!snowy) {
        c.strokeStyle = o.theme === "night" ? "rgba(170,195,235,.3)" : "rgba(205,222,245,.38)"; c.lineWidth = 1; c.beginPath();
        for (const d of drops) { d.x += (sl) * o.dt; d.y += (d.v + sy) * o.dt; if (d.y > H + 20) { d.y = -20; d.x = rnd(-40, W + 40); } if (d.x > W + 40) d.x = -40; else if (d.x < -40) d.x = W + 40;
          const k = d.l / d.v; c.moveTo(d.x, d.y); c.lineTo(d.x - sl * k, d.y - (d.v + sy) * k); }
        c.stroke();
      } else {
        c.fillStyle = "rgba(255,255,255,.8)";
        for (const d of drops) { d.x += (Math.sin(o.t + d.y * .02) * 14 + sl * .2) * o.dt; d.y += d.v * o.dt; if (d.y > H + 5) { d.y = -5; d.x = rnd(0, W); } c.beginPath(); c.arc(d.x, d.y, d.s + .4, 0, TAU); c.fill(); }
      }
    } else drops.length = 0;
    if (w.kind === "fog") {
      while (fogs.length < 8) fogs.push({ x: rnd(0, W), y: rnd(0, H), r: rnd(.3, .6) * Math.max(W, H), sp: rnd(.5, 1.2) });
      const col = th.fog.join(","), sp = 3 + o.wind.kn * .5;
      c.fillStyle = `rgba(${col},.1)`; c.fillRect(0, 0, W, H);
      for (const f of fogs) {
        f.x += o.wind.x * sp * f.sp * o.dt; f.y += o.wind.y * sp * f.sp * o.dt; if (f.x > W + f.r) f.x = -f.r; else if (f.x < -f.r) f.x = W + f.r; if (f.y > H + f.r) f.y = -f.r; else if (f.y < -f.r) f.y = H + f.r;
        const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); g.addColorStop(0, `rgba(${col},.2)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
      }
    } else fogs.length = 0;
    bolt_(o, c);
  }

  /* ---------- per frame ---------- */
  function frame(o) {
    if (!host || !W) return;
    lastT = o.t; o._byId = new Map(o.items.map(i => [i.id, i]));
    if (!cfg.effects) { for (const k in cx) cx[k].clearRect(0, 0, W, H); if (cfg.radar) drawTop(o); return; }
    drawClouds(o); drawWakes(o); drawTop(o); drawSky(o);
  }
  window.FX = { init, resize, frame, ripple, horn, reset, cfg, setCfg, clear() { for (const k in cx) cx[k].clearRect(0, 0, W, H); } };
})();
