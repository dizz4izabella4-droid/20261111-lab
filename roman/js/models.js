import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, rng } from './util.js';
import { glowTexture, textTexture, windowTexture } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function convexGeo(points, uvScale = 0.1) {
  const g = new ConvexGeometry(points);
  return boxUV(g, uvScale);
}
function oct(w, h, c, x = 0, y = 0, z = 0) {
  return [[-w / 2 + c, h / 2], [w / 2 - c, h / 2], [w / 2, h / 2 - c], [w / 2, -h / 2 + c], [w / 2 - c, -h / 2], [-w / 2 + c, -h / 2], [-w / 2, -h / 2 + c], [-w / 2, h / 2 - c]]
    .map(([a, b]) => V(a + x, b + y, z));
}
/** convex loft through octagonal sections [{z,w,h,c,x,y}] */
export function loft(sections, uvScale = 0.1) {
  const pts = [];
  for (const s of sections) pts.push(...oct(s.w, s.h, s.c ?? Math.min(s.w, s.h) * 0.2, s.x || 0, s.y || 0, s.z));
  return convexGeo(pts, uvScale);
}
function plate(pts2, thick, uvScale) { // pts: array of [x,y,z] center line; thickness along y
  const pts = []; for (const [x, y, z] of pts2) { pts.push(V(x, y + thick / 2, z), V(x, y - thick / 2, z)); }
  return convexGeo(pts, uvScale);
}
function mirrorX(g) { const m = g.index ? g.toNonIndexed() : g.clone(); m.scale(-1, 1, 1); // fix winding
  const p = m.attributes.position; for (let i = 0; i < p.count; i += 3) { swap(p, i + 1, i + 2); swap(m.attributes.normal, i + 1, i + 2); swap(m.attributes.uv, i + 1, i + 2); }
  return m; }
function swap(a, i, j) { for (let k = 0; k < a.itemSize; k++) { const t = a.array[i * a.itemSize + k]; a.array[i * a.itemSize + k] = a.array[j * a.itemSize + k]; a.array[j * a.itemSize + k] = t; } }
function prep(g) { let x = g.index ? g.toNonIndexed() : g; if (!x.attributes.uv) boxUV(x, 0.1); return x; }
function merge(list) { return mergeGeometries(list.map(prep)); }
function cyl(rt, rb, len, seg, open = false) { const g = new THREE.CylinderGeometry(rt, rb, len, seg, 1, open); g.rotateX(Math.PI / 2); return g; }

// ======================================================================
// Fighter (length ~19 m, nose toward -Z)
// ======================================================================
export const SCHEMES = {
  lead: { white: 0xe9ecf0, main: 0x1f45a8, accent: 0xc8202a, trim: 0xe8b414, eye: [0.4, 3.0, 1.2] },
  two: { white: 0xc9cdd2, main: 0x3d5b3a, accent: 0xd06a1a, trim: 0xd9d9d9, eye: [3.0, 0.9, 0.4] },
  three: { white: 0xe4e2ea, main: 0x5b3c8e, accent: 0xcf3f86, trim: 0xd7c7ef, eye: [2.6, 0.6, 2.6] },
};

// [2026-12-10] 実写テクスチャ（Gemini 指示書20）。1回だけ読み込み、読めたら対象の材質の map を差し替える（読めなければ従来の模様のまま）
const _skinCache = {};
function skin(file, mats, fn) {
  const apply = (tx) => { for (const m of mats) { m.map = tx; m.bumpMap = null; m.roughnessMap = null; if (fn) fn(m); m.needsUpdate = true; } };
  const c = _skinCache[file];
  if (c) { if (c.tx) apply(c.tx); else c.cb.push(apply); return; }
  const e = _skinCache[file] = { tx: null, cb: [apply] };
  new THREE.TextureLoader().load(`textures/${file}.webp`, (tx) => {
    tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; e.tx = tx; e.cb.forEach(f => f(tx)); e.cb.length = 0; });
}

export function buildFighter(t, schemeName = 'lead') {
  const S = SCHEMES[schemeName];
  const armor = (color) => new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.42, map: t.fighter.map, bumpMap: t.fighter.bump, bumpScale: 1.2, roughnessMap: t.fighter.rough });
  const M = {
    white: armor(S.white), main: armor(S.main), accent: armor(S.accent), trim: armor(S.trim),
    frame: new THREE.MeshStandardMaterial({ color: 0x2a2e35, metalness: 0.75, roughness: 0.38, map: t.fighter.map, bumpMap: t.fighter.bump, bumpScale: 0.8 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x08121c, metalness: 1.0, roughness: 0.05, emissive: 0x05101a }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.1, 2.4), toneMapped: true }),
    eye: new THREE.MeshBasicMaterial({ color: new THREE.Color(...S.eye) }),
  };
  const parts = { white: [], main: [], accent: [], trim: [], frame: [], glass: [], glow: [], eye: [] };
  const both = (key, g) => { parts[key].push(g, mirrorX(g)); };

  parts.white.push(loft([{ z: -6.2, w: 1.7, h: 1.3, c: 0.45, y: 0.1 }, { z: -2, w: 3.0, h: 2.3, c: 0.65 }, { z: 5, w: 3.3, h: 2.5, c: 0.65 }, { z: 7.4, w: 2.6, h: 2.0, c: 0.5 }], 0.12));
  parts.white.push(loft([{ z: -9.6, w: 0.35, h: 0.25, c: 0.08, y: -0.12 }, { z: -6.2, w: 1.7, h: 1.3, c: 0.45, y: 0.1 }], 0.12));
  parts.accent.push(loft([{ z: -10.4, w: 0.1, h: 0.08, c: 0.02, y: -0.16 }, { z: -9.55, w: 0.38, h: 0.27, c: 0.08, y: -0.12 }], 0.2));
  parts.glass.push(loft([{ z: -5.0, w: 0.5, h: 0.25, c: 0.1, y: 0.95 }, { z: -3.0, w: 1.35, h: 1.0, c: 0.35, y: 1.1 }, { z: -0.6, w: 1.1, h: 0.6, c: 0.25, y: 1.05 }]));
  // dorsal spine
  parts.main.push(loft([{ z: -0.8, w: 1.2, h: 0.5, c: 0.2, y: 1.35 }, { z: 6.6, w: 1.6, h: 0.7, c: 0.25, y: 1.35 }], 0.12));
  // shoulders (blue)
  both('main', loft([{ z: -3.2, w: 1.25, h: 1.6, c: 0.35, x: 2.05, y: 0.15 }, { z: 3.2, w: 1.7, h: 2.1, c: 0.45, x: 2.3, y: 0.15 }], 0.12));
  // intake vents (yellow slats)
  for (let k = 0; k < 3; k++) both('trim', new THREE.BoxGeometry(0.9, 0.16, 0.12).translate(2.1, 0.55 - k * 0.32, -3.3));
  // wings
  const wing = plate([[1.4, 0, -0.6], [1.4, 0, 5.6], [8.6, -0.35, 6.7], [8.3, -0.35, 3.9]], 0.32, 0.12);
  both('white', wing);
  both('accent', plate([[8.25, -0.35, 3.85], [8.6, -0.35, 6.75], [9.1, -0.37, 6.75], [8.85, -0.37, 4.6]], 0.26, 0.2));
  both('main', plate([[3.2, 0.12, 0.7], [3.2, 0.12, 2.0], [7.6, -0.2, 4.8], [7.4, -0.2, 4.2]], 0.1, 0.2));
  // canards
  both('white', plate([[1.2, 0.2, -5.0], [1.2, 0.2, -3.6], [3.0, 0.1, -3.2], [2.9, 0.1, -3.7]], 0.14, 0.2));
  // tail fins
  both('white', convexGeo([V(1.25, 1.0, 3.4), V(1.35, 1.0, 7.2), V(2.35, 3.4, 7.5), V(2.2, 3.4, 6.0), V(1.15, 1.0, 3.4), V(1.25, 1.0, 7.2), V(2.25, 3.4, 7.5), V(2.1, 3.4, 6.0)], 0.2));
  both('accent', convexGeo([V(2.2, 3.4, 6.0), V(2.35, 3.4, 7.5), V(2.42, 3.75, 7.6), V(2.32, 3.75, 6.6), V(2.1, 3.4, 6.0), V(2.25, 3.4, 7.5), V(2.32, 3.75, 7.6), V(2.22, 3.75, 6.6)], 0.2));
  // V antenna
  both('trim', convexGeo([V(0.12, 0.95, -5.3), V(0.12, 0.95, -4.7), V(1.7, 2.45, -4.15), V(1.6, 2.5, -4.35), V(0.06, 0.95, -5.3), V(0.06, 0.95, -4.7), V(1.64, 2.45, -4.15), V(1.54, 2.5, -4.35)], 0.3));
  // engines
  for (const sx of [-1.95, 1.95]) {
    parts.frame.push(cyl(0.9, 0.9, 7, 20).translate(sx, -0.45, 4.6));
    parts.frame.push(cyl(0.98, 0.78, 1.3, 20, true).translate(sx, -0.45, 8.6));
    parts.white.push(cyl(1.02, 1.02, 2.2, 20).translate(sx, -0.45, 2.3));
    parts.glow.push(new THREE.CircleGeometry(0.72, 20).translate(0, 0, 0).rotateY(0).translate(sx, -0.45, 8.45));
  }
  // camera eye
  parts.eye.push(new THREE.BoxGeometry(0.9, 0.08, 0.05).translate(0, 0.35, -7.45));
  parts.eye.push(new THREE.BoxGeometry(0.06, 0.06, 0.06).translate(0, 0.55, -7.2));

  const group = new THREE.Group();
  for (const k in parts) {
    if (!parts[k].length) continue;
    const mesh = new THREE.Mesh(merge(parts[k]), M[k]);
    mesh.castShadow = k !== 'glow' && k !== 'eye'; mesh.receiveShadow = mesh.castShadow;
    group.add(mesh);
  }
  // wing-tip nav lights
  const navG = new THREE.SphereGeometry(0.12, 8, 6);
  const red = new THREE.Mesh(navG, new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.3, 0.2) })); red.position.set(-9.1, -0.37, 6.4);
  const grn = new THREE.Mesh(navG, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 6, 0.8) })); grn.position.set(9.1, -0.37, 6.4);
  group.add(red, grn);
  group.userData.nozzles = [V(-1.95, -0.45, 9.2), V(1.95, -0.45, 9.2)];
  group.userData.navLights = [red, grn];
  return group;
}

// ======================================================================
// Orbital carrier "ALBATROSS"  (bow toward -Z, flight deck top at y = 40)
// ======================================================================
export const CARRIER = {
  deckY: 40,
  catX: [-28, 28],
  catStartZ: 250,
  bowZ: -430,
  sternZ: 300,
  boxes: [ // AABBs for collision [minx,miny,minz,maxx,maxy,maxz]
    [-65, -40, -300, 65, 35, 330],
    [-52, 34, -430, 52, 40, 300],
    [-50, -30, -460, 50, 25, -300],
    [62, -28, -200, 106, 28, 250], [-106, -28, -200, -62, 28, 250],
    [-45, -75, -250, 45, -25, 280],
    [70, 28, 40, 100, 96, 140],
    [-65, -40, 330, 65, 40, 402],
  ],
};

export function buildCarrier(t) {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x8d96a3, metalness: 0.55, roughness: 0.55, map: t.hull.map, bumpMap: t.hull.bump, bumpScale: 2.0, roughnessMap: t.hull.rough });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xa8adb4, metalness: 0.4, roughness: 0.6, map: t.deck.map, bumpMap: t.deck.bump, bumpScale: 1.5, roughnessMap: t.deck.rough });
  // [2026-12-09] 甲板に実写テクスチャ（Gemini 指示書17）。UV は面ごとに0〜1なので、甲板（104×730m）の上面は10m四方になるよう繰り返す
  new THREE.TextureLoader().load('textures/tex_carrier_deck.webp', (tx) => {
    tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; tx.repeat.set(10, 73);
    deckMat.map = tx; deckMat.bumpMap = null; deckMat.roughnessMap = null; deckMat.needsUpdate = true; });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.7, roughness: 0.45, map: t.hull.map, bumpMap: t.hull.bump, bumpScale: 1.5 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0x9c1c22, metalness: 0.3, roughness: 0.5, map: t.hull.map });
  skin('tex_carrier_body', [hullMat], (m) => { m.color.set(0xd2d8e0); });
  skin('tex_carrier_hull_dark', [darkMat], (m) => { m.color.set(0xd8d8d8); });
  skin('tex_carrier_trim_red', [redMat], (m) => { m.color.set(0xe6dcdc); });
  const S = 0.012;
  const add = (g, m, cast = true) => { const me = new THREE.Mesh(g, m); me.castShadow = cast; me.receiveShadow = true; group.add(me); return me; };
  const hullParts = [], darkParts = [], redParts = [];

  hullParts.push(loft([{ z: -300, w: 120, h: 70, c: 16 }, { z: 330, w: 130, h: 80, c: 18 }], S));
  hullParts.push(loft([{ z: -460, w: 44, h: 22, c: 6, y: -14 }, { z: -300, w: 120, h: 70, c: 16 }], S));
  darkParts.push(loft([{ z: -250, w: 70, h: 40, c: 10, y: -52 }, { z: 280, w: 90, h: 50, c: 12, y: -52 }], S));
  for (const sx of [-1, 1]) {
    hullParts.push(loft([{ z: -200, w: 44, h: 56, c: 10, x: sx * 84 }, { z: 250, w: 44, h: 56, c: 10, x: sx * 84 }], S));
    hullParts.push(loft([{ z: -250, w: 20, h: 30, c: 6, x: sx * 84 }, { z: -200, w: 44, h: 56, c: 10, x: sx * 84 }], S));
    redParts.push(new THREE.BoxGeometry(1.2, 6, 440).translate(sx * 106.4, 12, 25));
    darkParts.push(new THREE.BoxGeometry(46, 4, 30).translate(sx * 84, 30, -120));
  }
  darkParts.push(loft([{ z: 330, w: 130, h: 80, c: 18 }, { z: 380, w: 110, h: 70, c: 16 }], S));
  // island / bridge
  hullParts.push(loft([{ z: 40, w: 30, h: 44, c: 6, x: 85, y: 50 }, { z: 140, w: 34, h: 44, c: 6, x: 85, y: 50 }], S));
  hullParts.push(loft([{ z: 60, w: 22, h: 26, c: 5, x: 85, y: 82 }, { z: 125, w: 26, h: 26, c: 5, x: 85, y: 82 }], S));
  darkParts.push(new THREE.BoxGeometry(2, 30, 2).translate(85, 110, 100), new THREE.BoxGeometry(1.2, 18, 1.2).translate(80, 104, 75));
  darkParts.push(new THREE.CylinderGeometry(9, 2, 4, 24).rotateZ(0.5).translate(92, 100, 112));
  // flight deck slab
  const deck = add(merge([new THREE.BoxGeometry(104, 6, 730).translate(0, 37, -65)]), deckMat);
  // catapult walls
  const wallParts = [];
  for (const cx of CARRIER.catX) for (const s of [-1, 1]) wallParts.push(new THREE.BoxGeometry(2.4, 5, 660).translate(cx + s * 10, 42.5, -100));
  add(merge(wallParts), darkMat);
  // greebles (instanced boxes)
  const r = rng(5); const gb = new THREE.BoxGeometry(1, 1, 1);
  const gN = 900; const gm = new THREE.InstancedMesh(gb, darkMat, gN);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  let gi = 0;
  const putG = (x, y, z, sx, sy, sz) => { if (gi >= gN) return; m4.compose(p.set(x, y, z), q.identity(), s.set(sx, sy, sz)); gm.setMatrixAt(gi++, m4); };
  const hullHalf = (z) => 60 + (z + 300) / 630 * 5;
  for (let i = 0; i < 300; i++) { const side = r() < 0.5 ? -1 : 1; const z = -290 + r() * 610, sx = 1 + r() * 3; putG(side * (hullHalf(z) + sx / 2 - 0.3), -17 + r() * 34, z, sx, 2 + r() * 8, 3 + r() * 16); }
  for (let i = 0; i < 200; i++) { const side = r() < 0.5 ? -1 : 1; const sy = 1 + r() * 4; putG(side * (84 + (r() - 0.5) * 20), 28 + sy / 2 - 0.3, -190 + r() * 430, 2 + r() * 6, sy, 2 + r() * 10); }
  for (let i = 0; i < 200; i++) { const z = -240 + r() * 510, k = (z + 250) / 530; const hk = 40 + k * 10, wk = 70 + k * 20, ck = 10 + k * 2; const sy = 2 + r() * 3;
    putG((r() - 0.5) * 2 * (wk / 2 - ck - 3), -(52 + hk / 2) - sy / 2 + 0.3, z, 2 + r() * 8, sy, 2 + r() * 12); }
  for (let i = 0; i < 160; i++) { const side = r() < 0.5 ? -1 : 1; const sx = 1 + r() * 2; putG(side * (106 + sx / 2 - 0.3), -17 + r() * 34, -190 + r() * 430, sx, 1 + r() * 5, 2 + r() * 10); }
  while (gi < gN) { const z = -230 + r() * 480, k = (z + 300) / 630; const sy = 2 + r() * 2; putG((r() - 0.5) * 80, -(35 + k * 5) - sy / 2 + 0.3, z, 2 + r() * 6, sy, 2 + r() * 8); }
  gm.castShadow = gm.receiveShadow = true; group.add(gm);

  const hullMesh = add(merge(hullParts), hullMat);
  add(merge(darkParts), darkMat);
  add(merge(redParts), redMat);

  // engines
  const nozzleParts = [], glowParts = [];
  for (const sx of [-34, 34]) for (const sy of [-17, 17]) {
    nozzleParts.push(cyl(17, 14, 26, 32, true).translate(sx, sy, 392));
    nozzleParts.push(cyl(14.5, 14.5, 6, 32).translate(sx, sy, 380));
    glowParts.push(new THREE.CircleGeometry(13.5, 32).translate(sx, sy, 386));
  }
  const nozMat = new THREE.MeshStandardMaterial({ color: 0x24272c, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide });
  skin('tex_engine_nozzle', [nozMat], (m) => { m.color.set(0xb0b0b0); });
  add(merge(nozzleParts), nozMat);
  add(merge(glowParts), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 2.0, 4.2) }), false);
  const engGlowTex = glowTexture(128, [[0, 'rgba(160,210,255,1)'], [0.3, 'rgba(90,150,255,0.35)'], [1, 'rgba(60,100,255,0)']]);
  for (const sx of [-34, 34]) for (const sy of [-17, 17]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: engGlowTex, color: new THREE.Color(0.7, 0.9, 1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.position.set(sx, sy, 398); sp.scale.setScalar(48); group.add(sp);
  }

  // window strips & bridge glass
  const wt = windowTexture(11); wt.repeat.set(6, 1);
  const winMat = new THREE.MeshBasicMaterial({ map: wt, color: new THREE.Color(1.6, 1.6, 1.6), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
  skin('tex_carrier_windows', [winMat], (m) => { m.map.repeat.set(30, 1); m.color.setRGB(1.3, 1.3, 1.3); });   // 14m四方に1枚（窓の列）
  for (const sx of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(420, 14), winMat);
    pl.rotation.y = sx * Math.PI / 2; pl.position.set(sx * 106.3, -2, 25); group.add(pl);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(20, 3.5, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.4, 0.8) }));
  bridge.position.set(85, 86, 59.7); group.add(bridge);
  // hull lettering
  const lt = textTexture([{ str: 'ALBATROSS', font: 'bold 150px Rajdhani, sans-serif', color: 'rgba(235,238,242,0.92)', x: 20, y: 150 },
    { str: 'CVS-07  ORBITAL CARRIER GROUP 3', font: '38px Share Tech Mono, monospace', color: 'rgba(235,238,242,0.75)', x: 26, y: 215 }]);
  for (const sx of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(120, 30), new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.6, metalness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    pl.rotation.y = sx * Math.PI / 2; pl.position.set(sx * 61.5, 0, -150);
    group.add(pl);
  }
  const deckNum = textTexture([{ str: '07', font: 'bold 220px Rajdhani, sans-serif', color: 'rgba(240,240,240,0.7)', x: 300, y: 210 }]);
  const dn = new THREE.Mesh(new THREE.PlaneGeometry(80, 20), new THREE.MeshStandardMaterial({ map: deckNum, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  dn.rotation.x = -Math.PI / 2; dn.rotation.z = Math.PI; dn.position.set(0, 40.05, 230); group.add(dn);

  // deck guide lights (catapults + landing lane)
  const lightPos = [];
  for (const cx of CARRIER.catX) for (const sx of [-1, 1]) for (let z = 255; z > -425; z -= 12) lightPos.push([cx + sx * 8.6, 40.4, z, 0]);
  for (const sx of [-1, 1]) for (let z = 295; z > -60; z -= 15) lightPos.push([sx * 12, 40.3, z, 1]);
  const lg = new THREE.BoxGeometry(0.9, 0.5, 2.2);
  const lmat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: true });
  const lights = new THREE.InstancedMesh(lg, lmat, lightPos.length);
  lightPos.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); lights.setMatrixAt(i, m4); lights.setColorAt(i, new THREE.Color(0, 0, 0)); });
  group.add(lights);

  // blinking running lights
  const runPos = [];
  for (const sx of [-1, 1]) for (let z = -420; z <= 290; z += 60) runPos.push([sx * 52, 40.6, z]);
  for (const sx of [-1, 1]) runPos.push([sx * 106.5, 28, -200], [sx * 106.5, 28, 250], [sx * 66, -40, 330]);
  runPos.push([85, 126, 100], [-0, -78, -250], [0, 25, -462]);
  const rmesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.8, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 1, 0.8) }), runPos.length);
  runPos.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); rmesh.setMatrixAt(i, m4); });
  group.add(rmesh);

  // catapult shuttle
  const shuttle = new THREE.Mesh(new THREE.BoxGeometry(5, 1.4, 9), darkMat); shuttle.position.set(CARRIER.catX[0], 40.7, CARRIER.catStartZ); group.add(shuttle);

  const occluders = [hullMesh, deck];

  let blinkT = 0;
  return {
    group, lights, lightPos, rmesh, shuttle, occluders,
    /** mode: 'idle' | 'ready' | 'launch' ; phase 0..1 */
    updateLights(dt, mode, phase) {
      blinkT += dt;
      rmesh.material.color.setRGB(8, 1, 0.8).multiplyScalar(Math.sin(blinkT * 3) > 0.6 ? 1 : 0.04);
      const c = new THREE.Color();
      for (let i = 0; i < lightPos.length; i++) {
        const [x, , z, kind] = lightPos[i];
        if (kind === 1) { // landing lane: amber sweep toward bow
          const k = Math.max(0, Math.sin((z * 0.03) + blinkT * 6)); c.setRGB(3.5 * k + 0.25, 2.0 * k + 0.12, 0.3 * k); }
        else {
          const isCat1 = x < 0;
          if (mode === 'launch' && isCat1) {
            const head = CARRIER.catStartZ - phase * 700;
            const k = z > head ? 0.4 : Math.max(0, 1 - (head - z) / 140);
            c.setRGB(0.4 * k, 6 * k + 0.3, 2.2 * k + 0.15);
          } else if (mode === 'ready' && isCat1) {
            const k = (Math.sin(z * 0.06 + blinkT * 9) * 0.5 + 0.5);
            c.setRGB(0.2, 3.0 * k + 0.6, 1.2 * k + 0.2);
          } else {
            const k = Math.sin(z * 0.02 - blinkT * 2) > 0.92 ? 1 : 0.0;
            c.setRGB(0.3 + 2.5 * k, 0.6 + 2.2 * k, 1.2 + 1.5 * k);
          }
        }
        lights.setColorAt(i, c);
      }
      lights.instanceColor.needsUpdate = true;
    },
  };
}

// ======================================================================
// Wreck hulks (landmarks in the debris field)
// ======================================================================
export function buildHulk(t, seed, mat) {
  const r = rng(seed);
  const group = new THREE.Group();
  const chunks = [];
  const W = 70 + r() * 40, H = 46 + r() * 20;
  const n = 3 + (r() * 2 | 0);
  const hullG = [], darkG = [];
  let z = 0;
  for (let i = 0; i < n; i++) {
    const len = 70 + r() * 90;
    const w0 = W * (0.9 + r() * 0.15), h0 = H * (0.9 + r() * 0.15);
    const parts = [];
    // main hull section (octagonal loft)
    parts.push(loft([{ z: 0, w: w0, h: h0, c: h0 * 0.22 }, { z: len, w: w0 * 0.97, h: h0 * 0.97, c: h0 * 0.22 }], 0.012));
    // jagged broken ends: shards
    for (const end of [0, len]) {
      const dir = end === 0 ? -1 : 1;
      if ((i === 0 && end === 0) || (i === n - 1 && end === len && r() < 0.3)) continue;
      for (let k = 0; k < 7; k++) {
        const pts = [];
        const cx = (r() - 0.5) * w0 * 0.8, cy = (r() - 0.5) * h0 * 0.8;
        const sx = 6 + r() * 16, sy = 4 + r() * 12, sz = 6 + r() * 22;
        for (let j = 0; j < 8; j++) pts.push(V(cx + (r() - 0.5) * sx, cy + (r() - 0.5) * sy, end + dir * r() * sz));
        pts.push(V(cx, cy, end - dir * 2));
        parts.push(convexGeo(pts, 0.012));
      }
      // exposed frame ribs
      for (let k = 0; k < 6; k++) {
        const L = 8 + r() * 26; const b = new THREE.BoxGeometry(1.4, 1.4, L).toNonIndexed();
        b.rotateX((r() - 0.5) * 0.8); b.rotateY((r() - 0.5) * 0.8);
        b.translate((r() - 0.5) * w0 * 0.85, (r() - 0.5) * h0 * 0.85, end + dir * L * 0.45);
        darkG.push(b);
      }
    }
    // greebles on top / sides
    for (let k = 0; k < 40; k++) {
      const gx = 2 + r() * 8, gy = 1 + r() * 4, gz = 3 + r() * 14;
      const b = new THREE.BoxGeometry(gx, gy, gz).toNonIndexed();
      const side = r();
      if (side < 0.5) b.translate((r() - 0.5) * (w0 - h0 * 0.44 - 4), h0 / 2 + gy / 2 - 0.3, 8 + r() * (len - 16));
      else { const sg = side < 0.75 ? -1 : 1; b.translate(sg * (w0 / 2 + gx / 2 - 0.3), (r() - 0.5) * (h0 - h0 * 0.44 - 4), 8 + r() * (len - 16)); }
      darkG.push(b);
    }
    // place section with a twist/drift (the ship broke apart)
    const rot = new THREE.Euler((r() - 0.5) * 0.35 * i, (r() - 0.5) * 0.4 * i, (r() - 0.5) * 0.5 * i);
    const off = V((r() - 0.5) * 20 * i, (r() - 0.5) * 20 * i, z);
    const m4 = new THREE.Matrix4().compose(off, new THREE.Quaternion().setFromEuler(rot), V(1, 1, 1));
    for (const g of parts) { g.applyMatrix4(m4); hullG.push(g); }
    const dStart = darkG.length;
    // apply same matrix to the dark parts created for this section
    for (let k = darkG._done || 0; k < darkG.length; k++) darkG[k].applyMatrix4(m4);
    darkG._done = darkG.length;
    // collision spheres along the section
    const steps = Math.max(2, Math.round(len / (Math.min(w0, h0) * 0.8)));
    for (let k = 0; k <= steps; k++) {
      const c = V(0, 0, len * k / steps).applyMatrix4(m4);
      chunks.push({ center: c, radius: Math.min(w0, h0) * 0.5 + 3, len });
    }
    z += len + 25 + r() * 60;
  }
  const mesh = new THREE.Mesh(merge(hullG), mat); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  const dmat = new THREE.MeshStandardMaterial({ color: 0x2c3037, metalness: 0.7, roughness: 0.5, map: t.hulk.map });
  const dmesh = new THREE.Mesh(merge(darkG), dmat); dmesh.castShadow = dmesh.receiveShadow = true; group.add(dmesh);
  // electrical sparks
  const gt = glowTexture(64, [[0, 'rgba(255,230,190,1)'], [0.35, 'rgba(255,150,70,0.45)'], [1, 'rgba(255,90,30,0)']]);
  const sparks = [];
  for (let i = 0; i < 8; i++) {
    const c = chunks[r() * chunks.length | 0];
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: new THREE.Color(3, 1.7, 0.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.position.copy(c.center).add(V((r() - 0.5) * W * 0.6, (r() - 0.5) * H * 0.6, (r() - 0.5) * 30));
    sp.scale.setScalar(6 + r() * 8); sp.userData.ph = r() * 10; group.add(sp); sparks.push(sp);
  }
  return { group, chunks, sparks };
}
