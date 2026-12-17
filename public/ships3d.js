/* 3D ships: a three.js overlay drawn on top of the Leaflet map.
   Each ship is a small low-poly model seen from an oblique angle, lit by the real sun (or the moon at night). */
(() => {
"use strict";
const T = window.THREE;
if (!T) { window.Ships3D = { ready: false, init() { return false; } }; return; }

const TILT = 40 * Math.PI / 180, COS = Math.cos(TILT), SIN = Math.sin(TILT);
const rad = d => d * Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let renderer, scene, camera, sun, hemi, W = 1, H = 1, ready = false, enabled = true;
let lightsLevel = 0, shadowOpacity = .5, shadowDX = 0, shadowDZ = 0, frameNo = 0;
const models = new Map(), matCache = new Map();
const BOXG = new T.BoxGeometry(1, 1, 1), CYLG = new T.CylinderGeometry(1, 1, 1, 12);
const BOXC = [0xf87171, 0xfbbf24, 0x60a5fa, 0x34d399, 0xe2e8f0, 0xfb923c];
const WIN = 0x0b1b2b;
const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.25, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
function navLight(g, color, x, y, z, size) { // a small glowing lamp: a bright core plus a soft additive halo
  const core = new T.Mesh(new T.SphereGeometry(size * .35, 6, 6), new T.MeshBasicMaterial({ color }));
  core.position.set(x, y, z); g.add(core);
  const halo = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
  halo.scale.set(size * 3.2, size * 3.2, 1); halo.position.set(x, y, z); g.add(halo);
  g.userData.lamps.push(core, halo);
}

function mat(color, o) {
  const k = color + (o ? JSON.stringify(o) : "");
  let m = matCache.get(k);
  if (!m) { m = new T.MeshPhongMaterial(Object.assign({ color, flatShading: true, shininess: 22 }, o || {})); matCache.set(k, m); }
  return m;
}
function canvasTex(draw) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  draw(c.getContext("2d")); return new T.CanvasTexture(c);
}
const shadowTex = canvasTex(g => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(0,0,0,.6)"); r.addColorStop(.6, "rgba(0,0,0,.35)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
// wake: narrow at the top (next to the ship), widening and fading downwards
const wakeTex = canvasTex(g => {
  const l = g.createLinearGradient(0, 0, 0, 128);
  l.addColorStop(0, "rgba(255,255,255,.95)"); l.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = l; g.beginPath(); g.moveTo(54, 0); g.lineTo(74, 0); g.lineTo(126, 128); g.lineTo(2, 128); g.closePath(); g.fill();
  g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 3;
  g.beginPath(); g.moveTo(52, 0); g.lineTo(6, 120); g.moveTo(76, 0); g.lineTo(122, 120); g.stroke();
});

/* ----- model parts (ship length = 1 unit, bow towards -z, y is up) ----- */
const SPEC = {
  tanker: { w: .17, h: .075 }, cargo: { w: .16, h: .08 }, passenger: { w: .15, h: .07 }, fishing: { w: .19, h: .09 },
  tug: { w: .23, h: .1 }, pleasure: { w: .1, h: .05 }, other: { w: .17, h: .08 }
};
function hullShape(w) {
  const s = new T.Shape();
  s.moveTo(0, .5);
  s.bezierCurveTo(w * .9, .32, w, .1, w, -.14);
  s.lineTo(w, -.44);
  s.quadraticCurveTo(w, -.5, w * .6, -.5);
  s.lineTo(-w * .6, -.5);
  s.quadraticCurveTo(-w, -.5, -w, -.44);
  s.lineTo(-w, -.14);
  s.bezierCurveTo(-w, .1, -w * .9, .32, 0, .5);
  return s;
}
function slab(parent, shape, depth, y, color, scale) {
  const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  const m = new T.Mesh(g, mat(color));
  m.position.y = y; if (scale) m.scale.set(scale, 1, scale);
  parent.add(m); return m;
}
function box(parent, w, h, d, x, y, z, color, o) {
  const m = new T.Mesh(BOXG, mat(color, o)); m.scale.set(w, h, d); m.position.set(x, y + h / 2, z); parent.add(m); return m;
}
function cyl(parent, r, h, x, y, z, color) {
  const m = new T.Mesh(CYLG, mat(color)); m.scale.set(r, h, r); m.position.set(x, y + h / 2, z); parent.add(m); return m;
}
function tri(parent, pts, color) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3)); g.computeVertexNormals();
  const m = new T.Mesh(g, mat(color, { side: T.DoubleSide, flatShading: false })); parent.add(m); return m;
}

function build(cat, color, seed) {
  const g = new T.Group(), { w, h } = SPEC[cat], shape = hullShape(w);
  g.userData.lamps = [];
  slab(g, shape, h * .38, 0, 0x6b1d1d, .985);                                  // dark lower hull
  slab(g, shape, h * .62, h * .38, cat === "passenger" ? 0xf8fafc : color, 1); // coloured hull
  slab(g, shape, h * .02, h, cat === "passenger" ? 0xc9b287 : 0x4b5563, .9);   // deck
  const y0 = h * 1.02;
  switch (cat) {
    case "tanker":
      box(g, .012, .014, .52, 0, y0, -.04, 0xd1d5db);
      [-.3, -.14, .02, .18].forEach(z => cyl(g, .034, .014, 0, y0, z, 0x9ca3af));
      box(g, .2, .1, .09, 0, y0, .36, 0xf1f5f9); box(g, .15, .045, .07, 0, y0 + .1, .365, 0xe2e8f0);
      box(g, .205, .012, .092, 0, y0 + .06, .36, WIN);
      cyl(g, .022, .07, 0, y0 + .1, .43, color); cyl(g, .004, .09, 0, y0, -.4, 0xe5e7eb);
      break;
    case "cargo":
      for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) {
        const tiers = 1 + ((seed + r * 3 + c * 5) % 3);
        for (let t = 0; t < tiers; t++) box(g, .092, .042, .104, (c - 1) * .098, y0 + t * .043, -.36 + r * .115, BOXC[(seed * 7 + r * 3 + c * 5 + t) % 6]);
      }
      box(g, .24, .16, .07, 0, y0, .31, 0xf8fafc); box(g, .242, .014, .072, 0, y0 + .1, .31, WIN);
      cyl(g, .02, .06, 0, y0 + .16, .36, color);
      [-.22, .0].forEach(z => { box(g, .006, .17, .006, -.13, y0 + .06, z, 0xfacc15); box(g, .27, .006, .006, 0, y0 + .15, z, 0xfacc15); box(g, .006, .17, .006, .13, y0 + .06, z, 0xfacc15); });
      break;
    case "passenger":
      box(g, .26, .05, .7, 0, y0, 0, 0xf8fafc); box(g, .23, .05, .56, 0, y0 + .05, .02, 0xffffff); box(g, .19, .045, .4, 0, y0 + .1, 0, 0xf1f5f9);
      box(g, .262, .012, .69, 0, y0 + .02, 0, 0x1e3a5f); box(g, .232, .012, .55, 0, y0 + .07, .02, 0x1e3a5f);
      cyl(g, .032, .08, 0, y0 + .145, .14, color); cyl(g, .005, .06, 0, y0 + .145, -.12, 0xe5e7eb);
      break;
    case "fishing":
      box(g, .17, .13, .14, 0, y0, -.1, 0xf8fafc); box(g, .172, .02, .142, 0, y0 + .07, -.1, WIN);
      cyl(g, .008, .3, 0, y0, .05, 0x9ca3af); box(g, .3, .006, .006, 0, y0 + .22, .05, 0x9ca3af);
      box(g, .2, .03, .22, 0, y0, .25, 0x65a30d);
      break;
    case "tug":
      box(g, .22, .14, .16, 0, y0, -.02, 0xf8fafc); box(g, .222, .025, .162, 0, y0 + .08, -.02, WIN);
      cyl(g, .04, .09, 0, y0 + .14, .15, 0x111827); box(g, .3, .03, .05, 0, h * .55, -.38, 0x111827);
      break;
    case "pleasure":
      box(g, .11, .05, .18, 0, y0, .08, 0xf8fafc); cyl(g, .006, .8, 0, y0, -.12, 0xe5e7eb);
      tri(g, [0, y0 + .05, -.1, 0, y0 + .78, -.12, 0, y0 + .08, .32], 0xffffff);
      tri(g, [0, y0 + .05, -.14, 0, y0 + .7, -.12, 0, y0 + .04, -.46], color);
      break;
    default:
      box(g, .18, .09, .1, 0, y0, .28, 0xe2e8f0); box(g, .15, .03, .26, 0, y0, -.1, 0x374151); cyl(g, .02, .06, 0, y0 + .09, .32, 0x6b7280);
  }
  const top = cat === "pleasure" ? y0 + .5 : cat === "cargo" ? y0 + .2 : y0 + .17, ls = cat === "tug" || cat === "pleasure" || cat === "fishing" ? .05 : .035;
  navLight(g, 0xff3b30, -w * .46, y0 + .01, -.08, ls);   // port side, red
  navLight(g, 0x22e06b, w * .46, y0 + .01, -.08, ls);    // starboard side, green
  navLight(g, 0xffffff, 0, top, cat === "pleasure" ? -.12 : .3, ls * 1.1); // masthead, white
  return g;
}

function makeModel(it) {
  const { w } = SPEC[it.cat];
  const outer = new T.Group(), roll = new T.Group();
  const body = build(it.cat, it.color, it.seed); roll.add(body); outer.add(roll);
  const shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.scale.set(w * 2.8, 1.25, 1); shadow.position.y = .001; shadow.renderOrder = 1; outer.add(shadow);
  const wake = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: wakeTex, transparent: true, depthWrite: false }));
  wake.rotation.x = -Math.PI / 2; wake.position.set(0, .002, 1.2); wake.scale.set(w * 2.8, 1.4, 1); wake.renderOrder = 2; outer.add(wake);
  scene.add(outer);
  return { key: it.cat + it.color, outer, roll, lamps: body.userData.lamps, shadow, wake, w, yaw: -rad(it.yaw), ph: it.seed * 1.7, last: frameNo };
}
function dispose(m) { scene.remove(m.outer); m.outer.traverse(o => { if (o.isMesh && (o.geometry === undefined ? false : o.geometry !== BOXG && o.geometry !== CYLG)) o.geometry.dispose(); }); }

/* ----- public api ----- */
function init(parent) {
  try {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    if (!renderer.getContext()) return false;
  } catch (e) { return false; }
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const cv = renderer.domElement; cv.id = "gl"; parent.appendChild(cv);
  scene = new T.Scene();
  camera = new T.OrthographicCamera(-1, 1, 1, -1, -6000, 6000);
  camera.position.set(0, COS * 2000, SIN * 2000); camera.lookAt(0, 0, 0);
  hemi = new T.HemisphereLight(0xffffff, 0x445566, .8); scene.add(hemi);
  sun = new T.DirectionalLight(0xffffff, 1); scene.add(sun);
  ready = true; Ships3D.ready = true; Ships3D.canvas = cv;
  return true;
}
function resize(w, h) {
  if (!ready) return; W = Math.max(1, w); H = Math.max(1, h);
  renderer.setSize(W, H, true);
  camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2; camera.updateProjectionMatrix();
}
function setEnabled(on) {
  enabled = on; if (!ready) return;
  renderer.domElement.style.display = on ? "block" : "none";
  if (!on) for (const m of models.values()) m.outer.visible = false;
}
/* alt/az in degrees (az clockwise from north) */
function setLighting(alt, az, theme) {
  if (!ready) return;
  const a = rad(clamp(alt, 10, 85)), z = rad(az);
  sun.position.set(Math.sin(z) * Math.cos(a), Math.sin(a), -Math.cos(z) * Math.cos(a)).multiplyScalar(1000);
  const P = {
    day:   [0xfff3dc, 1.05, 0xdcefff, 0x6b8aa6, .85, .5],
    dusk:  [0xffa65e, .9, 0xc9a0c4, 0x3a2f4d, .7, .42],
    night: [0x9db9ff, .6, 0x5f7fbf, 0x101b33, .75, .22]
  }[theme] || [0xffffff, 1, 0xffffff, 0x445566, .8, .4];
  lightsLevel = theme === "night" ? 1 : theme === "dusk" ? .55 : 0;
  sun.color.set(P[0]); sun.intensity = P[1]; hemi.color.set(P[2]); hemi.groundColor.set(P[3]); hemi.intensity = P[4]; shadowOpacity = P[5];
  const len = clamp(.05 / Math.tan(rad(clamp(alt, 15, 80))), .02, .16);
  shadowDX = -Math.sin(z) * len; shadowDZ = Math.cos(z) * len;
}
/* items: { id, x, y (px in map container), L (length px), yaw (deg, clockwise from north), cat, color (css), seed, sog (kn) } */
function render(items, t, sea) {
  if (!ready || !enabled) return;
  frameNo++;
  const amp = .6 + (sea || 1) * .5;
  for (const it of items) {
    if (it.x < -140 || it.x > W + 140 || it.y < -140 || it.y > H + 140) continue;
    let m = models.get(it.id);
    if (m && m.key !== it.cat + it.color) { dispose(m); models.delete(it.id); m = null; }
    if (!m) { m = makeModel(it); models.set(it.id, m); }
    m.last = frameNo; m.outer.visible = true;
    m.outer.position.set(it.x - W / 2, 0, (it.y - H / 2) / COS);
    m.outer.scale.setScalar(it.L);
    const target = -rad(it.yaw); m.yaw += (target - m.yaw) * .1; m.outer.rotation.y = m.yaw;
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw);
    m.shadow.position.x = shadowDX * c - shadowDZ * s; m.shadow.position.z = shadowDX * s + shadowDZ * c;
    m.shadow.material.opacity = shadowOpacity;
    const lit = lightsLevel > 0; for (const l of m.lamps) { l.visible = lit; if (lit && l.material.opacity !== undefined && l.isSprite) l.material.opacity = lightsLevel * (.8 + .2 * Math.sin(t * 3 + m.ph)); }
    m.roll.rotation.z = Math.sin(t * 1.3 + m.ph) * .05 * amp;
    m.roll.rotation.x = Math.sin(t * 1.05 + m.ph * 1.7) * .025 * amp;
    m.roll.position.y = Math.sin(t * 1.7 + m.ph) * .005 * amp;
    const moving = it.sog > .5, len = .4 + clamp((it.sog || 0) / 16, 0, 1) * 1.6;
    m.wake.visible = false; // wakes are drawn by the effects layer (fx.js)
    if (moving) { m.wake.scale.y = len; m.wake.position.z = .5 + len / 2; m.wake.material.opacity = .55 + .2 * Math.sin(t * 2.2 + m.ph); }
  }
  for (const [id, m] of models) if (m.last !== frameNo) { m.outer.visible = false; if (frameNo - m.last > 1800) { dispose(m); models.delete(id); } }
  renderer.render(scene, camera);
}

window.Ships3D = { ready: false, canvas: null, init, resize, setEnabled, setLighting, render };
})();
