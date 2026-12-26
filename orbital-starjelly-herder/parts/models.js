import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, rng } from './util.js';
import { glowTexture, textTexture, windowTexture } from './textures.js';
import { lookMode } from './models_look.js';
import { loadShared } from './tex_shared.js';   // [2026-12-17]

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

// Procedural texture caches for G39 look upgrades (lazy-created, zero network loads)
const _deckMarkCache = {};
function deckMarkTexture(mode) {
  if (_deckMarkCache[mode]) return _deckMarkCache[mode];
  if (typeof document === 'undefined') return null;
  const W = mode === 'pc' ? 1024 : 512, H = mode === 'pc' ? 2048 : 1024;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) return null;
  const sx = W / 102, sy = H / 720;
  const gx = (x) => (x + 51) * sx;
  const gz = (z) => (z + 425) * sy;

  // Deck edge safety stripes
  g.strokeStyle = 'rgba(235,186,42,0.78)';
  g.lineWidth = Math.max(2, 0.65 * sx);
  g.setLineDash([14 * sy, 10 * sy]);
  for (const ex of [-48.5, 48.5]) {
    g.beginPath(); g.moveTo(gx(ex), gz(-418)); g.lineTo(gx(ex), gz(288)); g.stroke();
  }
  g.setLineDash([]);

  // Catapult lanes (x = -28, +28)
  for (let ci = 0; ci < 2; ci++) {
    const cx = ci === 0 ? -28 : 28;
    // Outer lane boundary lines
    g.strokeStyle = 'rgba(232,238,245,0.52)';
    g.lineWidth = Math.max(1.5, 0.42 * sx);
    for (const dx of [-7.4, 7.4]) {
      g.beginPath(); g.moveTo(gx(cx + dx), gz(-415)); g.lineTo(gx(cx + dx), gz(260)); g.stroke();
    }
    // Center dashed launch line
    g.strokeStyle = 'rgba(240,245,250,0.68)';
    g.lineWidth = Math.max(1.5, 0.55 * sx);
    g.setLineDash([12 * sy, 14 * sy]);
    g.beginPath(); g.moveTo(gx(cx), gz(-415)); g.lineTo(gx(cx), gz(246)); g.stroke();
    g.setLineDash([]);
    // Forward launch chevrons pointing toward -Z (top of canvas)
    g.strokeStyle = 'rgba(235,190,48,0.62)';
    g.lineWidth = Math.max(1.5, 0.5 * sx);
    for (let z = 190; z >= -360; z -= 85) {
      g.beginPath();
      g.moveTo(gx(cx - 4.6), gz(z + 9));
      g.lineTo(gx(cx), gz(z - 5));
      g.lineTo(gx(cx + 4.6), gz(z + 9));
      g.stroke();
    }
    // Launch box & blast hazard bar behind catStartZ
    g.fillStyle = 'rgba(220,160,30,0.45)';
    g.fillRect(gx(cx - 6.8), gz(256), 13.6 * sx, 3.2 * sy);
    // Bay stencil numbers
    g.fillStyle = 'rgba(238,242,248,0.65)';
    g.font = `bold ${Math.round(4.6 * sx)}px Rajdhani, sans-serif`;
    g.textAlign = 'center';
    g.fillText(ci === 0 ? 'CAT 01' : 'CAT 02', gx(cx), gz(236));
  }

  // Central landing lane (x = 0, z = -60..+290)
  g.strokeStyle = 'rgba(245,180,55,0.58)';
  g.lineWidth = Math.max(1.5, 0.55 * sx);
  g.setLineDash([16 * sy, 14 * sy]);
  g.beginPath(); g.moveTo(gx(0), gz(-55)); g.lineTo(gx(0), gz(285)); g.stroke();
  g.setLineDash([]);
  // Touchdown arrestor bars
  g.fillStyle = 'rgba(235,238,245,0.42)';
  for (let z = 250; z >= 120; z -= 32) {
    g.fillRect(gx(-9.5), gz(z), 6.5 * sx, 1.4 * sy);
    g.fillRect(gx(3.0), gz(z), 6.5 * sx, 1.4 * sy);
  }
  // Bow foul line
  g.fillStyle = 'rgba(215,52,42,0.62)';
  g.fillRect(gx(-47), gz(-418), 94 * sx, 2.2 * sy);

  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = mode === 'pc' ? 8 : 4;
  _deckMarkCache[mode] = tx;
  return tx;
}

const _plumeTexCache = {};
function plumeTexture(mode) {
  if (_plumeTexCache[mode]) return _plumeTexCache[mode];
  if (typeof document === 'undefined') return null;
  const S = mode === 'pc' ? 256 : 128;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const g = c.getContext('2d');
  if (!g) return null;
  // v=0 (bottom, y=S) is nozzle exit; v=1 (top, y=0) is far tail fade-out
  const gr = g.createLinearGradient(0, S, 0, 0);
  gr.addColorStop(0.0, 'rgba(255,255,255,0.0)');
  gr.addColorStop(0.06, 'rgba(230,245,255,1.0)');
  gr.addColorStop(0.28, 'rgba(130,195,255,0.72)');
  gr.addColorStop(0.65, 'rgba(65,115,245,0.22)');
  gr.addColorStop(1.0, 'rgba(30,60,180,0.0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  // Subtle plasma shock bands
  g.fillStyle = 'rgba(220,240,255,0.16)';
  for (let i = 0; i < 4; i++) {
    const y = S * (0.82 - i * 0.16);
    g.fillRect(0, y, S, S * 0.035);
  }
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  tx.wrapS = THREE.RepeatWrapping;
  tx.wrapT = THREE.ClampToEdgeWrapping;
  _plumeTexCache[mode] = tx;
  return tx;
}

let _navGlowTex = null;
function navGlowTexture() {
  if (_navGlowTex) return _navGlowTex;
  _navGlowTex = glowTexture(64, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
  return _navGlowTex;
}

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
  const apply = (tx) => { for (const m of mats) { m.map = tx; m.bumpMap = null; if (!m.userData.detail) m.roughnessMap = null; if (fn) fn(m); m.needsUpdate = true; } };   // [2026-12-15] 細部（detail）を重ねた材質は艶のムラを残す
  const c = _skinCache[file];
  if (c) { if (c.tx) apply(c.tx); else c.cb.push(apply); return; }
  const e = _skinCache[file] = { tx: null, cb: [apply] };
  new THREE.TextureLoader().load(`textures/${file}.webp`, (tx) => {
    tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; e.tx = tx; e.cb.forEach(f => f(tx)); e.cb.length = 0; });
}

// [2026-12-15] 母艦の細かい凹み（法線）と艶のムラ（粗さ）を重ねる。模様（map）はそのまま。
// 素材は利用者がGoogleドライブに集めた ambientCG Concrete034（CC0）。粗さはムラが見えるよう濃淡を強めた。rx, ry は繰り返しの数
function detail(mats, rx, ry) {
  for (const m of mats) m.userData.detail = true;
  const set = (f, key, fn) => loadShared(`textures/${f}.webp`, (tx) => {   // [2026-12-17] 船体と甲板で同じ画像を 2 回読んでいた → 1 回にして共有
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rx, ry); tx.anisotropy = 4;
    for (const m of mats) { m[key] = tx; if (fn) fn(m); m.needsUpdate = true; } });
  set('tex_hull_dent_n', 'normalMap', (m) => { m.bumpMap = null; m.normalScale.set(0.35, 0.35); });
  set('tex_hull_dent_r', 'roughnessMap', (m) => { if (!m.userData.rough0) { m.userData.rough0 = m.roughness; m.roughness = Math.min(1, m.roughness * 1.7); } });   // 粗さの画像は平均0.59なので、全体の艶が変わらないよう戻す
}

export function buildFighter(t, schemeName = 'lead') {
  const S = SCHEMES[schemeName];
  const pbrMode = lookMode('fighterMaterialPBR');
  const panelMode = lookMode('fighterPanelDetail');
  const abMode = lookMode('fighterAfterburner');

  const armor = (color) => {
    if (pbrMode === 'pc') {
      return new THREE.MeshPhysicalMaterial({
        color, metalness: 0.38, roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.28, envMapIntensity: 1.25,
        map: t.fighter.map, bumpMap: t.fighter.bump, bumpScale: 1.2, roughnessMap: t.fighter.rough,
      });
    }
    const m = new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.42, map: t.fighter.map, bumpMap: t.fighter.bump, bumpScale: 1.2, roughnessMap: t.fighter.rough });
    if (pbrMode === 'lite') { m.envMapIntensity = 1.15; m.roughness = 0.39; }
    return m;
  };
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a2e35, metalness: 0.75, roughness: 0.38, map: t.fighter.map, bumpMap: t.fighter.bump, bumpScale: 0.8 });
  if (pbrMode === 'pc') { frameMat.metalness = 0.82; frameMat.roughness = 0.32; frameMat.envMapIntensity = 1.35; }
  else if (pbrMode === 'lite') { frameMat.envMapIntensity = 1.2; }

  const glassMat = pbrMode === 'pc'
    ? new THREE.MeshPhysicalMaterial({
      color: 0x081624, metalness: 0.9, roughness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.04,
      iridescence: 0.65, iridescenceIOR: 1.45, envMapIntensity: 1.8, emissive: 0x061524,
    })
    : new THREE.MeshStandardMaterial({ color: 0x08121c, metalness: 1.0, roughness: 0.05, emissive: 0x05101a });
  if (pbrMode === 'lite') glassMat.envMapIntensity = 1.5;

  const M = {
    white: armor(S.white), main: armor(S.main), accent: armor(S.accent), trim: armor(S.trim),
    frame: frameMat,
    glass: glassMat,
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

  // [G39] Fighter panel detail (merged into existing buckets: zero extra draw calls)
  if (panelMode !== 'off') {
    // Canopy structural arch & central bow frame
    parts.frame.push(new THREE.BoxGeometry(1.18, 0.09, 0.14).translate(0, 1.48, -2.95));
    parts.frame.push(new THREE.BoxGeometry(0.1, 0.12, 2.4).rotateX(0.14).translate(0, 1.42, -3.7));
    // Under-wing hardpoint pylons
    both('frame', new THREE.BoxGeometry(0.18, 0.52, 2.1).translate(4.1, -0.42, 3.6));
    both('white', new THREE.BoxGeometry(0.28, 0.18, 2.4).translate(4.1, -0.68, 3.55));
    if (panelMode === 'pc') {
      // Secondary outer wing pylons
      both('frame', new THREE.BoxGeometry(0.14, 0.4, 1.5).translate(6.2, -0.5, 4.9));
      // Fuselage RCS attitude thruster housings (fore & aft)
      both('frame', new THREE.BoxGeometry(0.24, 0.28, 0.42).translate(1.42, 0.42, -4.4));
      both('frame', new THREE.BoxGeometry(0.26, 0.3, 0.48).translate(1.62, 0.35, 5.8));
      // Dorsal radiator louvers
      for (let k = 0; k < 4; k++) {
        parts.frame.push(new THREE.BoxGeometry(1.05, 0.08, 0.28).rotateX(-0.35).translate(0, 1.66, 0.6 + k * 1.15));
      }
      // Nose pitot probe & ventral sensor chin pod
      parts.frame.push(cyl(0.04, 0.025, 0.95, 8).translate(0, -0.17, -10.75));
      parts.frame.push(new THREE.BoxGeometry(0.46, 0.22, 1.35).translate(0, -0.82, -5.8));
      parts.trim.push(new THREE.BoxGeometry(0.32, 0.08, 0.22).translate(0, -0.88, -6.48));
      // Upper wing accent strake fairings
      both('accent', new THREE.BoxGeometry(0.22, 0.16, 2.2).translate(5.2, -0.02, 4.1));
    }
  }

  // [G39] Nozzle internal vector petals (merged into frame on PC)
  if (abMode === 'pc') {
    for (const sx of [-1.95, 1.95]) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const p = new THREE.BoxGeometry(0.26, 0.08, 0.95);
        p.translate(0, 0.84, 0);
        p.rotateZ(a);
        p.translate(sx, -0.45, 8.75);
        parts.frame.push(p);
      }
    }
  }

  const group = new THREE.Group();
  for (const k in parts) {
    if (!parts[k].length) continue;
    const mesh = new THREE.Mesh(merge(parts[k]), M[k]);
    mesh.castShadow = k !== 'glow' && k !== 'eye'; mesh.receiveShadow = mesh.castShadow;
    group.add(mesh);
  }

  // [G39] Fighter additive afterburner plume cones (1 draw call)
  if (abMode !== 'off') {
    const abParts = [];
    const seg = abMode === 'pc' ? 16 : 10;
    for (const sx of [-1.95, 1.95]) {
      abParts.push(cyl(0.14, 0.62, abMode === 'pc' ? 3.2 : 2.5, seg, true).translate(sx, -0.45, abMode === 'pc' ? 10.1 : 9.75));
      if (abMode === 'pc') {
        abParts.push(cyl(0.06, 0.38, 2.2, 12, true).translate(sx, -0.45, 9.6));
      }
    }
    const pTex = plumeTexture(abMode);
    const abMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.85, 1.35, 2.8),
      map: pTex || null,
      transparent: true,
      opacity: abMode === 'pc' ? 0.78 : 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const abMesh = new THREE.Mesh(merge(abParts), abMat);
    group.add(abMesh);
  }

  // wing-tip nav lights
  const navG = new THREE.SphereGeometry(0.12, 8, 6);
  const red = new THREE.Mesh(navG, new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 0.3, 0.2) })); red.position.set(-9.1, -0.37, 6.4);
  const grn = new THREE.Mesh(navG, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 6, 0.8) })); grn.position.set(9.1, -0.37, 6.4);
  group.add(red, grn);

  // [G39] Soft nav-light bloom sprites (PC only)
  if (abMode === 'pc') {
    const gt = navGlowTexture();
    const rSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: new THREE.Color(2.4, 0.25, 0.15), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    rSp.position.copy(red.position); rSp.scale.setScalar(1.1);
    const gSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, color: new THREE.Color(0.2, 2.4, 0.45), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    gSp.position.copy(grn.position); gSp.scale.setScalar(1.1);
    group.add(rSp, gSp);
  }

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
  const deckMode = lookMode('carrierDeckDetails');
  const superMode = lookMode('carrierSuperstructure');
  const plumeMode = lookMode('carrierEnginePlume');
  const hullArmorMode = lookMode('carrierHullArmor');
  const lightAtmMode = lookMode('carrierLightAtmosphere');

  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x8d96a3, metalness: 0.55, roughness: 0.55, map: t.hull.map, bumpMap: t.hull.bump, bumpScale: 2.0, roughnessMap: t.hull.rough });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xa8adb4, metalness: 0.4, roughness: 0.6, map: t.deck.map, bumpMap: t.deck.bump, bumpScale: 1.5, roughnessMap: t.deck.rough });
  // [2026-12-09] 甲板に実写テクスチャ（Gemini 指示書17）。UV は面ごとに0〜1なので、甲板（104×730m）の上面は10m四方になるよう繰り返す
  new THREE.TextureLoader().load('textures/tex_carrier_deck.webp', (tx) => {
    tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; tx.repeat.set(10, 73);
    deckMat.map = tx; deckMat.bumpMap = null; if (!deckMat.userData.detail) deckMat.roughnessMap = null; deckMat.needsUpdate = true; });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.7, roughness: 0.45, map: t.hull.map, bumpMap: t.hull.bump, bumpScale: 1.5 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0x9c1c22, metalness: 0.3, roughness: 0.5, map: t.hull.map });
  if (hullArmorMode !== 'off') {
    hullMat.envMapIntensity = 1.25;
    darkMat.envMapIntensity = 1.3;
    redMat.envMapIntensity = 1.15;
    deckMat.envMapIntensity = 1.15;
  }
  skin('tex_carrier_body', [hullMat], (m) => { m.color.set(0xd2d8e0); });
  skin('tex_carrier_hull_dark', [darkMat], (m) => { m.color.set(0xd8d8d8); });
  skin('tex_carrier_trim_red', [redMat], (m) => { m.color.set(0xe6dcdc); });
  if (hullArmorMode !== 'off') { detail([hullMat, darkMat, redMat], 4, 8); detail([deckMat], 5, 70); }   // [2026-12-15] 船体は約21×10m、甲板は約21×10mごとに繰り返す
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

  // [G39] Hull armor ribs, conduits & radiator fins (1 InstancedMesh draw)
  if (hullArmorMode !== 'off') {
    const rA = rng(509);
    const ribN = hullArmorMode === 'pc' ? 320 : 80;
    const ribMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.72, roughness: 0.42, envMapIntensity: 1.3 });
    const ribMesh = new THREE.InstancedMesh(gb, ribMat, ribN);
    const _rc = new THREE.Color();
    let ri = 0;
    const putR = (x, y, z, sx, sy, sz, shade) => {
      if (ri >= ribN) return;
      m4.compose(p.set(x, y, z), q.identity(), s.set(sx, sy, sz));
      ribMesh.setMatrixAt(ri, m4);
      _rc.setRGB(shade * 0.42, shade * 0.46, shade * 0.52);
      ribMesh.setColorAt(ri, _rc);
      ri++;
    };
    const ribSteps = hullArmorMode === 'pc' ? 28 : 10;
    // Transverse hull ribs along main flanks
    for (let i = 0; i < ribSteps; i++) {
      const z = -270 + (i / Math.max(1, ribSteps - 1)) * 560;
      const hx = hullHalf(z) + 0.6;
      for (const side of [-1, 1]) putR(side * hx, 0, z, 1.4, 34, 2.2, 0.75 + rA() * 0.25);
    }
    // Longitudinal sponson conduits & radiator fins
    const sponSteps = hullArmorMode === 'pc' ? 22 : 8;
    for (let i = 0; i < sponSteps; i++) {
      const z = -185 + (i / Math.max(1, sponSteps - 1)) * 415;
      for (const side of [-1, 1]) {
        putR(side * 106.8, -14, z, 1.5, 10, 2.6, 0.55 + rA() * 0.2);
        if (hullArmorMode === 'pc') putR(side * 84, -29.2, z, 16, 1.4, 2.2, 0.6 + rA() * 0.2);
      }
    }
    // Dorsal & bow armor collars + ventral radiator fins
    while (ri < ribN) {
      const z = -260 + rA() * 540;
      const side = rA() < 0.5 ? -1 : 1;
      putR(side * (hullHalf(z) + 0.4), (rA() - 0.5) * 28, z, 1.2, 1.6 + rA() * 3, 10 + rA() * 24, 0.65 + rA() * 0.35);
    }
    ribMesh.instanceMatrix.needsUpdate = true;
    if (ribMesh.instanceColor) ribMesh.instanceColor.needsUpdate = true;
    ribMesh.castShadow = hullArmorMode === 'pc';
    ribMesh.receiveShadow = true;
    group.add(ribMesh);
  }

  // [G39] Superstructure detail (bridge mullions, comms mast, turrets, hangar bay)
  let radarMesh = null;
  if (superMode !== 'off') {
    // Rotating phased-array radar bar atop island mast
    const radGeo = merge([
      new THREE.BoxGeometry(16, 2.2, 1.8),
      new THREE.BoxGeometry(2.4, 3.2, 2.4).translate(-7.5, 0, 0),
      new THREE.BoxGeometry(2.4, 3.2, 2.4).translate(7.5, 0, 0),
    ]);
    radarMesh = new THREE.Mesh(radGeo, darkMat);
    radarMesh.position.set(85, 122.5, 100);
    radarMesh.castShadow = superMode === 'pc';
    radarMesh.receiveShadow = true;
    group.add(radarMesh);

    // Bow & sponson stern hangar bay openings with warm amber work-light strips
    const bayLights = [
      new THREE.BoxGeometry(26, 0.7, 0.7).translate(0, -14, -459.5),
      new THREE.BoxGeometry(24, 0.8, 0.8).translate(-84, 14, 250.5),
      new THREE.BoxGeometry(24, 0.8, 0.8).translate(84, 14, 250.5),
      new THREE.BoxGeometry(24, 0.8, 0.8).translate(-84, -14, 250.5),
      new THREE.BoxGeometry(24, 0.8, 0.8).translate(84, -14, 250.5),
    ];
    if (superMode === 'pc') {
      // Bridge secondary illuminated console strip & observation frame
      bayLights.push(new THREE.BoxGeometry(16, 1.1, 0.5).translate(85, 76, 59.6));
      for (const mx of [-6.5, 0, 6.5]) darkParts.push(new THREE.BoxGeometry(0.65, 4.2, 0.9).translate(85 + mx, 86, 59.5));
      darkParts.push(new THREE.BoxGeometry(22, 0.9, 2.2).translate(85, 88.2, 59.2));
      darkParts.push(new THREE.BoxGeometry(22, 0.9, 2.2).translate(85, 83.8, 59.2));
      // Comms mast cross-arms & sensor pods
      darkParts.push(new THREE.BoxGeometry(14, 0.8, 0.8).translate(85, 118, 100));
      darkParts.push(new THREE.BoxGeometry(10, 0.7, 0.7).translate(85, 112, 100));
      darkParts.push(new THREE.BoxGeometry(6, 0.7, 0.7).translate(80, 110, 75));
      hullParts.push(new THREE.BoxGeometry(4.5, 3.2, 5.5).translate(74, 68, 72));
      hullParts.push(new THREE.BoxGeometry(4.5, 3.2, 5.5).translate(96, 68, 118));
    }
    const bayLightMesh = new THREE.Mesh(merge(bayLights), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.55, 0.65) }));
    group.add(bayLightMesh);

    // Instanced point-defense twin turrets on sponsons (PC only)
    if (superMode === 'pc') {
      const turGeo = merge([
        new THREE.CylinderGeometry(2.6, 3.2, 2.0, 10),
        new THREE.BoxGeometry(3.4, 1.8, 3.6).translate(0, 1.4, -0.3),
        cyl(0.24, 0.28, 4.8, 8).translate(-0.75, 1.6, -3.4),
        cyl(0.24, 0.28, 4.8, 8).translate(0.75, 1.6, -3.4),
      ]);
      const turSpots = [
        [-84, 29, -170, 0.35], [-84, 29, -40, 0.65], [-84, 29, 95, 0.85], [-84, 29, 210, 1.1],
        [84, 29, -170, -0.35], [84, 29, -40, -0.65], [84, 29, 175, -0.9], [84, 29, 230, -1.1],
      ];
      const turMesh = new THREE.InstancedMesh(turGeo, darkMat, turSpots.length);
      const _eu = new THREE.Euler();
      for (let i = 0; i < turSpots.length; i++) {
        const [tx, ty, tz, ry] = turSpots[i];
        m4.compose(p.set(tx, ty, tz), q.setFromEuler(_eu.set(0, ry, 0)), s.set(1, 1, 1));
        turMesh.setMatrixAt(i, m4);
      }
      turMesh.castShadow = turMesh.receiveShadow = true;
      group.add(turMesh);
    }
  }

  // [G39] Flight deck markings, jet blast deflectors & launch rails
  if (deckMode !== 'off') {
    const dmTex = deckMarkTexture(deckMode);
    if (dmTex) {
      const dm = new THREE.Mesh(
        new THREE.PlaneGeometry(102, 720),
        new THREE.MeshStandardMaterial({ map: dmTex, transparent: true, roughness: 0.65, metalness: 0.15, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
      );
      dm.rotation.x = -Math.PI / 2;
      dm.position.set(0, 40.03, -65);
      dm.receiveShadow = true;
      group.add(dm);
    }
    // [2026-12-15] 発艦位置の床：滑り止めの鉄板（ambientCG MetalPlates006・CC0、利用者がGoogleドライブに集めた素材）。甲板の印はこの上に描かれる
    {
      const padMat = new THREE.MeshStandardMaterial({ color: 0xc4cad2, metalness: 0.6, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 });
      const ld = new THREE.TextureLoader();
      for (const [f, key] of [['tex_tread_plate', 'map'], ['tex_tread_plate_n', 'normalMap'], ['tex_tread_plate_r', 'roughnessMap']]) ld.load(`textures/${f}.webp`, (tx) => {
        if (key === 'map') tx.colorSpace = THREE.SRGBColorSpace;
        tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(8, 12); tx.anisotropy = 8; padMat[key] = tx; padMat.needsUpdate = true; });   // 約2m四方ごと
      for (const cx of CARRIER.catX) {
        const pad = new THREE.Mesh(new THREE.PlaneGeometry(17, 26), padMat);   // 両側の壁（中心から±8.8m）の内側、甲板の上 1.5cm
        pad.rotation.x = -Math.PI / 2; pad.position.set(cx, 40.015, CARRIER.catStartZ - 1); pad.receiveShadow = true; group.add(pad);
      }
    }
    // Jet blast deflectors: raised behind CAT 01 (player bay), flush-stowed on CAT 02 (clear of tandem wingman launch path)
    const jbdParts = [
      new THREE.BoxGeometry(14, 4.4, 1.1).rotateX(0.52).translate(CARRIER.catX[0], 41.7, CARRIER.catStartZ + 14),
      new THREE.BoxGeometry(14, 0.35, 4.6).translate(CARRIER.catX[1], 40.18, CARRIER.catStartZ + 14),
    ];
    if (deckMode === 'pc') {
      for (const ox of [-4.2, 4.2]) {
        jbdParts.push(new THREE.BoxGeometry(0.7, 3.2, 0.7).rotateX(-0.55).translate(CARRIER.catX[0] + ox, 41.1, CARRIER.catStartZ + 16.2));
      }
    }
    add(merge(jbdParts), darkMat, deckMode === 'pc');

    // Catapult launch rail channels & deck safety curbing (PC only)
    if (deckMode === 'pc') {
      const railParts = [];
      for (const cx of CARRIER.catX) {
        for (const ox of [-1.8, 1.8]) railParts.push(new THREE.BoxGeometry(0.45, 0.24, 675).translate(cx + ox, 40.12, -88));
      }
      for (const ex of [-51.4, 51.4]) {
        railParts.push(new THREE.BoxGeometry(1.1, 0.65, 724).translate(ex, 40.32, -65));
      }
      add(merge(railParts), darkMat, false);
    }
  }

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

  // [G39] Multi-layer carrier engine plumes & internal turbine stator rings
  let plumeOuter = null, plumeInner = null;
  if (plumeMode !== 'off') {
    if (plumeMode === 'pc') {
      const turbParts = [];
      for (const sx of [-34, 34]) for (const sy of [-17, 17]) {
        turbParts.push(cyl(9.5, 9.5, 2.4, 20, true).translate(sx, sy, 389));
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const v = new THREE.BoxGeometry(1.1, 13.5, 2.0);
          v.rotateZ(a);
          v.translate(sx, sy, 389);
          turbParts.push(v);
        }
      }
      add(merge(turbParts), nozMat, false);
    }
    const pTex = plumeTexture(plumeMode);
    const outerParts = [], innerParts = [];
    const seg = plumeMode === 'pc' ? 24 : 16;
    const outLen = plumeMode === 'pc' ? 92 : 74;
    for (const sx of [-34, 34]) for (const sy of [-17, 17]) {
      // Placed relative to z = 392 so scaling z expands cleanly from the nozzle exit
      outerParts.push(cyl(6.2, 13.8, outLen, seg, true).translate(sx, sy, outLen * 0.5));
      if (plumeMode === 'pc') innerParts.push(cyl(2.4, 8.8, 58, 18, true).translate(sx, sy, 29));
    }
    const outMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.65, 1.15, 2.7),
      map: pTex || null,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    plumeOuter = new THREE.Mesh(merge(outerParts), outMat);
    plumeOuter.position.z = 394;
    group.add(plumeOuter);

    if (innerParts.length) {
      const inMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(1.4, 2.0, 3.6),
        map: pTex || null,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      plumeInner = new THREE.Mesh(merge(innerParts), inMat);
      plumeInner.position.z = 394;
      group.add(plumeInner);
    }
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

  // [G39] Soft additive halo cards over deck guide lights (PC only)
  let lightHalos = null;
  if (lightAtmMode === 'pc') {
    const hg = new THREE.PlaneGeometry(4.2, 5.6);
    hg.rotateX(-Math.PI / 2);
    const hmat = new THREE.MeshBasicMaterial({
      map: engGlowTex, color: 0xffffff, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    lightHalos = new THREE.InstancedMesh(hg, hmat, lightPos.length);
    const _zCol = new THREE.Color(0, 0, 0);
    for (let i = 0; i < lightPos.length; i++) {
      const [x, y, z] = lightPos[i];
      m4.makeTranslation(x, y + 0.25, z);
      lightHalos.setMatrixAt(i, m4);
      lightHalos.setColorAt(i, _zCol);
    }
    group.add(lightHalos);
  }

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

  // [G39] Shuttle status beacon (attached as child of shuttle so it tracks launch travel)
  let shuttleBeaconMat = null;
  if (lightAtmMode !== 'off') {
    shuttleBeaconMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.9, 0.2) });
    const sb = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 0.9), shuttleBeaconMat);
    sb.position.set(0, 0.85, 3.6);
    shuttle.add(sb);
  }

  const occluders = [hullMesh, deck];

  // Preallocated scratch colors for zero-alloc per-frame updateLights
  const _c = new THREE.Color();
  const _cHalo = new THREE.Color();
  let blinkT = 0;
  return {
    group, lights, lightPos, rmesh, shuttle, occluders,
    /** mode: 'idle' | 'ready' | 'launch' ; phase 0..1 */
    updateLights(dt, mode, phase) {
      blinkT += dt;
      rmesh.material.color.setRGB(8, 1, 0.8).multiplyScalar(Math.sin(blinkT * 3) > 0.6 ? 1 : 0.04);
      if (radarMesh) radarMesh.rotation.y += dt * 0.75;
      if (plumeOuter) {
        const pf = 1.0 + 0.045 * Math.sin(blinkT * 23.0) + 0.025 * Math.sin(blinkT * 41.0);
        plumeOuter.scale.z = pf;
        if (plumeInner) plumeInner.scale.z = 1.0 + 0.07 * Math.sin(blinkT * 37.0 + 1.1);
      }
      if (shuttleBeaconMat) {
        if (mode === 'launch') shuttleBeaconMat.color.setRGB(0.6, 3.2, 4.0);
        else if (mode === 'ready') {
          const rk = 0.45 + 0.55 * Math.sin(blinkT * 10.0);
          shuttleBeaconMat.color.setRGB(0.25 * rk, 3.2 * rk, 1.3 * rk);
        } else {
          const ik = 0.55 + 0.45 * Math.sin(blinkT * 2.5);
          shuttleBeaconMat.color.setRGB(1.6 * ik, 0.95 * ik, 0.2 * ik);
        }
      }
      for (let i = 0; i < lightPos.length; i++) {
        const [x, , z, kind] = lightPos[i];
        if (kind === 1) { // landing lane: amber sweep toward bow
          const k = Math.max(0, Math.sin((z * 0.03) + blinkT * 6)); _c.setRGB(3.5 * k + 0.25, 2.0 * k + 0.12, 0.3 * k); }
        else {
          const isCat1 = x < 0;
          if (mode === 'launch' && isCat1) {
            const head = CARRIER.catStartZ - phase * 700;
            const k = z > head ? 0.4 : Math.max(0, 1 - (head - z) / 140);
            _c.setRGB(0.4 * k, 6 * k + 0.3, 2.2 * k + 0.15);
          } else if (mode === 'ready' && isCat1) {
            const k = (Math.sin(z * 0.06 + blinkT * 9) * 0.5 + 0.5);
            _c.setRGB(0.2, 3.0 * k + 0.6, 1.2 * k + 0.2);
          } else {
            const k = Math.sin(z * 0.02 - blinkT * 2) > 0.92 ? 1 : 0.0;
            _c.setRGB(0.3 + 2.5 * k, 0.6 + 2.2 * k, 1.2 + 1.5 * k);
          }
        }
        lights.setColorAt(i, _c);
        if (lightHalos) {
          _cHalo.copy(_c).multiplyScalar(0.38);
          lightHalos.setColorAt(i, _cHalo);
        }
      }
      lights.instanceColor.needsUpdate = true;
      if (lightHalos && lightHalos.instanceColor) lightHalos.instanceColor.needsUpdate = true;
    },
  };
}

// ======================================================================
// Wreck hulks (landmarks in the debris field)
// ======================================================================
export function buildHulk(t, seed, mat) {
  const intMode = lookMode('hulkInteriorDetail');
  const glowMode = lookMode('hulkEmergencyGlow');

  const r = rng(seed);
  // Independent PRNG for G39 details so original geometry & collision chunks stay bit-identical
  const r2 = (intMode !== 'off' || glowMode !== 'off') ? rng((seed ^ 0x9e3779b9) >>> 0) : null;
  const group = new THREE.Group();
  const chunks = [];
  const W = 70 + r() * 40, H = 46 + r() * 20;
  const n = 3 + (r() * 2 | 0);
  const hullG = [], darkG = [], emerG = [];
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
      // [G39] Fractured bulkhead interior decks, cross-bracing & conduits (merged into darkG)
      if (intMode !== 'off') {
        const deckLayers = intMode === 'pc' ? 2 : 1;
        for (let dl = 0; dl < deckLayers; dl++) {
          const dy = (dl - (deckLayers - 1) * 0.5) * (h0 * 0.34);
          const fl = new THREE.BoxGeometry(w0 * 0.72, 1.3, 14 + r2() * 12).toNonIndexed();
          fl.rotateX((r2() - 0.5) * 0.14);
          fl.translate((r2() - 0.5) * 4, dy, end + dir * (4 + r2() * 6));
          darkG.push(fl);
        }
        const strutN = intMode === 'pc' ? 4 : 2;
        for (let k = 0; k < strutN; k++) {
          const L = 12 + r2() * 22;
          const p = cyl(0.55, 0.55, L, 6).toNonIndexed();
          p.rotateX((r2() - 0.5) * 0.9); p.rotateY((r2() - 0.5) * 0.9);
          p.translate((r2() - 0.5) * w0 * 0.65, (r2() - 0.5) * h0 * 0.65, end + dir * (L * 0.4));
          darkG.push(p);
        }
      }
      // [G39] Emergency beacons & smoldering deck slits at fractured ends
      if (glowMode !== 'off') {
        const bn = glowMode === 'pc' ? 4 : 2;
        for (let k = 0; k < bn; k++) {
          const isSlit = k % 2 === 0;
          const eg = isSlit
            ? new THREE.BoxGeometry(4.5 + r2() * 5, 0.9, 1.1).toNonIndexed()
            : new THREE.BoxGeometry(1.4, 1.4, 1.4).toNonIndexed();
          eg.translate((r2() - 0.5) * w0 * 0.65, (r2() - 0.5) * h0 * 0.58, end + dir * (1.2 + r2() * 3.5));
          emerG.push(eg);
        }
      }
    }
    // [G39] Broken dorsal sensor mast on hulk section (PC only)
    if (intMode === 'pc' && r2() < 0.65) {
      const mH = 16 + r2() * 20;
      const mast = new THREE.BoxGeometry(1.6, mH, 1.6).toNonIndexed();
      mast.rotateZ((r2() - 0.5) * 0.65);
      mast.rotateX((r2() - 0.5) * 0.45);
      mast.translate((r2() - 0.5) * w0 * 0.45, h0 * 0.5 + mH * 0.35, len * (0.25 + r2() * 0.5));
      darkG.push(mast);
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
    for (let k = emerG._done || 0; k < emerG.length; k++) emerG[k].applyMatrix4(m4);
    emerG._done = emerG.length;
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
  if (glowMode !== 'off') dmat.envMapIntensity = 1.25;
  const dmesh = new THREE.Mesh(merge(darkG), dmat); dmesh.castShadow = dmesh.receiveShadow = true; group.add(dmesh);
  if (emerG.length) {
    const emesh = new THREE.Mesh(merge(emerG), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 1.05, 0.35) }));
    group.add(emesh);
  }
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
