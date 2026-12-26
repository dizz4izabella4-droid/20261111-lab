import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, convexGeo } from './models.js';
import { makePlume } from './fx.js';
import { damp, clamp } from './util.js';

// Original humanoid "mobile suit" (about 16 m tall). Origin = pelvis. Front = -Z, up = +Y.
export const MS_SCHEMES = {
  lead: { main: 0xe7e9ed, sub: 0x2a323d, accent: 0x17a99c, trim: 0xf07a1c, visor: [0.35, 2.8, 2.2] },
  two: { main: 0x3f6db0, sub: 0x1f2b3f, accent: 0xc8772a, trim: 0xd8cfb0, visor: [3.0, 1.4, 0.3] },
  three: { main: 0xb8352f, sub: 0x3a1f21, accent: 0x7a1f3a, trim: 0xf2a2c9, visor: [3.0, 0.6, 2.0] },
};
export const MS_STAND_H = 9.5;   // pelvis height above the soles when standing
export const MS_CROUCH_H = 8.1;

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** vertical armour block (octagonal section), centred, optional taper toward bottom (b*) / top (t*) */
function blk(w, h, d, o = {}) {
  const { c = 0.3, tw = 1, td = 1, bw = 1, bd = 1 } = o;
  const cc = Math.min(c, Math.min(w * bw, d * bd, w * tw, d * td) * 0.45);
  const g = loft([{ z: -h / 2, w: w * bw, h: d * bd, c: cc }, { z: h / 2, w: w * tw, h: d * td, c: cc }], 0.25);
  g.rotateX(-Math.PI / 2);
  return g;
}
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
function prep(g) { const x = g.index ? g.toNonIndexed() : g; if (!x.attributes.uv) { const n = x.attributes.position.count; x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); } return x; }

let _wmTex = null;
function wingmanSkin(...mats) {
  if (!_wmTex) { _wmTex = new THREE.TextureLoader().load('textures/tex_wingman_armor.webp'); _wmTex.colorSpace = THREE.SRGBColorSpace; _wmTex.wrapS = _wmTex.wrapT = THREE.RepeatWrapping; _wmTex.anisotropy = 8; }
  for (const m of mats) { m.map = _wmTex; m.bumpMap = null; m.roughnessMap = null; m.needsUpdate = true; }
}
export function buildMobileSuit(t, schemeName = 'lead') {
  const S = MS_SCHEMES[schemeName];
  const armor = (color, rough = 0.42, metal = 0.3) => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, map: t.fighter.map, bumpMap: t.fighter.bump, bumpScale: 1.1, roughnessMap: t.fighter.rough });
  const M = {
    main: armor(S.main), sub: armor(S.sub, 0.5, 0.45), accent: armor(S.accent), trim: armor(S.trim),
    frame: new THREE.MeshStandardMaterial({ color: 0x3a3e45, metalness: 0.8, roughness: 0.38, map: t.fighter.map, bumpMap: t.fighter.bump, bumpScale: 0.6 }),
    visor: new THREE.MeshBasicMaterial({ color: new THREE.Color(...S.visor) }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.1, 2.4) }),
  };
  // [2026-12-09] 僚機の装甲に実写テクスチャ（Gemini 指示書17）。読めるまでは従来の模様。画像は白〜明るい灰なので、機体の色（S.main など）をそのまま掛ける
  wingmanSkin(M.main, M.sub, M.accent, M.trim);

  const root = new THREE.Group();
  const J = {};
  const joint = (name, parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.parts = {}; parent.add(g); J[name] = g; return g; };
  const put = (j, mat, g) => { (j.userData.parts[mat] ||= []).push(g); };

  // ---------------- body
  const body = joint('body', root, 0, 0, 0);
  put(body, 'frame', at(blk(2.4, 1.6, 2.0), 0, 0.5, 0));
  put(body, 'frame', at(blk(2.5, 1.3, 2.1, { tw: 1.1 }), 0, 1.8, 0));
  put(body, 'main', at(blk(2.1, 0.5, 0.3), 0, 1.55, -1.08));
  put(body, 'main', at(blk(2.1, 0.45, 0.3), 0, 2.1, -1.12));
  put(body, 'sub', at(blk(4.2, 2.6, 3.0, { bw: 0.75, bd: 0.9, c: 0.5 }), 0, 3.3, 0));
  put(body, 'main', at(blk(4.8, 1.1, 3.2, { bw: 0.95, c: 0.4 }), 0, 4.45, 0.05));
  for (const s of [-1, 1]) {
    put(body, 'main', at(blk(1.75, 2.0, 0.5, { bw: 0.7, c: 0.15 }), s * 1.1, 3.35, -1.42, 0, s * 0.18, 0));
    for (let k = 0; k < 3; k++) put(body, 'frame', at(new THREE.BoxGeometry(0.9, 0.12, 0.2), s * 1.15, 4.1 - k * 0.26 - 0.6, -1.72));
    put(body, 'trim', at(new THREE.BoxGeometry(0.12, 1.4, 0.1), s * 0.28, 3.3, -1.55));
    // skirts
    put(body, 'main', at(blk(1.5, 1.9, 0.35, { bw: 0.85, c: 0.12 }), s * 0.95, -0.45, -1.05, 0.15, 0, -s * 0.05));
    put(body, 'accent', at(new THREE.BoxGeometry(0.2, 1.3, 0.1), s * 0.95, -0.4, -1.27, 0.15, 0, 0));
    put(body, 'main', at(blk(0.35, 2.0, 1.8, { bw: 0.9, c: 0.12 }), s * 1.85, -0.35, 0, 0, 0, s * 0.12));
  }
  put(body, 'main', at(blk(2.4, 1.6, 0.35, { c: 0.12 }), 0, -0.3, 1.05, -0.15, 0, 0));
  put(body, 'sub', at(blk(1.4, 1.3, 1.6, { bw: 0.55, bd: 0.7 }), 0, -0.55, -0.1));
  put(body, 'accent', at(new THREE.BoxGeometry(0.5, 1.6, 0.1), 0, 3.15, -1.56));
  put(body, 'frame', at(blk(1.2, 0.8, 1.2), 0, 5.2, 0));

  // ---------------- head (visor + single swept crest; original design)
  const head = joint('head', body, 0, 5.55, -0.15);
  put(head, 'main', at(blk(1.5, 1.35, 1.75, { tw: 0.85, td: 0.9, c: 0.35 }), 0, 0.3, 0));
  put(head, 'frame', at(blk(1.05, 0.7, 0.45, { bw: 0.75 }), 0, 0.05, -0.8));
  put(head, 'visor', at(new THREE.BoxGeometry(1.2, 0.2, 0.08), 0, 0.42, -0.9));
  put(head, 'sub', at(new THREE.BoxGeometry(1.3, 0.12, 0.12), 0, 0.58, -0.88));
  put(head, 'accent', convexGeo([V(0.06, 0.95, -0.55), V(0.06, 1.0, 0.25), V(0.04, 1.85, 0.75), V(0.04, 1.6, 1.0), V(-0.06, 0.95, -0.55), V(-0.06, 1.0, 0.25), V(-0.04, 1.85, 0.75), V(-0.04, 1.6, 1.0)], 0.3));
  for (const s of [-1, 1]) put(head, 'trim', at(new THREE.BoxGeometry(0.16, 0.5, 0.7), s * 0.8, 0.2, -0.2));

  // ---------------- backpack
  const pack = joint('pack', body, 0, 3.4, 1.55);
  put(pack, 'frame', at(blk(3.4, 3.0, 1.5, { c: 0.3 }), 0, 0, 0.6));
  put(pack, 'main', at(blk(3.0, 0.6, 1.8, { c: 0.2 }), 0, 1.6, 0.6));
  put(pack, 'sub', at(blk(1.6, 2.2, 0.4), 0, 0.1, 1.42));
  const nozzles = { main: [], calf: [], front: [], binder: [] };
  const mkNozzle = (parent, x, y, z, dir, r, kind) => {
    const n = new THREE.Group(); n.position.set(x, y, z);
    n.quaternion.setFromUnitVectors(V(0, 0, 1), dir.clone().normalize());
    const g = new THREE.CylinderGeometry(r * 1.25, r, r * 2.4, 16, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, r * 0.9);
    const nm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x24272c, metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide })); n.add(nm);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 16), M.glow); disc.position.z = r * 0.3; n.add(disc);
    const pl = makePlume(r * 1.05); pl.position.z = r * 1.9; n.add(pl);
    n.userData.plume = pl; n.userData.r = r;
    parent.add(n); nozzles[kind].push(n);
    return n;
  };
  for (const s of [-1, 1]) {
    mkNozzle(pack, s * 0.9, -1.6, 0.9, V(0, -0.85, 0.5), 0.5, 'main');
    const bnd = joint(s < 0 ? 'binderL' : 'binderR', pack, s * 1.8, 0.9, 0.9);
    put(bnd, 'main', at(blk(0.8, 3.4, 1.0, { tw: 0.6, td: 0.8 }), s * 0.4, 1.2, 0.3, 0, 0, -s * 0.15));
    put(bnd, 'accent', at(new THREE.BoxGeometry(0.15, 2.2, 0.5), s * 0.85, 1.3, 0.2, 0, 0, -s * 0.15));
    mkNozzle(bnd, s * 0.3, -0.5, 0.5, V(s * 0.2, -0.9, 0.4), 0.3, 'binder');
    bnd.rotation.z = -s * 0.25; bnd.rotation.x = 0.35;
    // front retro verniers in the skirts
    mkNozzle(body, s * 0.95, -1.3, -1.25, V(0, -0.35, -1), 0.22, 'front');
  }

  // ---------------- arms
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'L' : 'R';
    const sh = joint('s' + L, body, s * 2.75, 4.3, 0);
    put(sh, 'main', at(blk(1.9, 1.7, 2.5, { bw: 0.85, c: 0.4 }), s * 0.55, 0.35, 0));
    put(sh, 'accent', at(new THREE.BoxGeometry(0.4, 0.2, 2.3), s * 0.55, 1.22, 0));
    put(sh, 'trim', at(new THREE.BoxGeometry(0.1, 0.9, 1.4), s * 1.5, 0.2, 0));
    put(sh, 'frame', at(new THREE.SphereGeometry(0.6, 12, 8), 0, 0, 0));
    put(sh, 'frame', at(blk(0.95, 2.0, 0.95), s * 0.2, -1.2, 0));
    const el = joint('e' + L, sh, s * 0.2, -2.35, 0);
    put(el, 'frame', at(new THREE.SphereGeometry(0.5, 10, 8), 0, 0, 0));
    put(el, 'main', at(blk(1.15, 2.6, 1.25, { tw: 0.9, c: 0.25 }), 0, -1.3, 0));
    put(el, 'sub', at(new THREE.BoxGeometry(1.2, 0.35, 1.3), 0, -2.45, 0));
    const hd = joint('h' + L, el, 0, -2.75, 0);
    put(hd, 'frame', at(blk(0.75, 0.9, 0.8), 0, -0.35, 0));
    put(hd, 'frame', at(new THREE.BoxGeometry(0.7, 0.5, 0.3), 0, -0.85, -0.25));
    if (s < 0) { // shield on the left forearm
      const P = (y, z) => [V(-0.75, y, z), V(-1.05, y, z)];
      const pts = [...P(-0.2, -1.05), ...P(-0.2, 1.05), ...P(-3.3, 0.85), ...P(-4.2, 0), ...P(-3.3, -0.85)];
      put(el, 'main', convexGeo(pts, 0.3));
      put(el, 'accent', convexGeo([V(-1.06, -0.5, -0.25), V(-1.06, -0.5, 0.25), V(-1.06, -3.2, 0.2), V(-1.06, -3.2, -0.2), V(-1.15, -0.5, -0.25), V(-1.15, -0.5, 0.25), V(-1.15, -3.2, 0.2), V(-1.15, -3.2, -0.2)], 0.3));
    } else { // long beam rifle, axis along hand -Y
      const rf = joint('rifle', hd, 0, -0.6, -0.4);
      put(rf, 'sub', at(blk(0.55, 4.4, 1.0, { c: 0.15 }), 0, -1.2, -0.2));
      put(rf, 'frame', at(new THREE.CylinderGeometry(0.2, 0.22, 3.4, 12), 0, -5.0, -0.25));
      put(rf, 'accent', at(new THREE.CylinderGeometry(0.3, 0.26, 0.6, 12), 0, -6.8, -0.25));
      put(rf, 'frame', at(new THREE.BoxGeometry(0.35, 1.4, 0.35), 0, -0.6, -0.95));
      put(rf, 'trim', at(new THREE.BoxGeometry(0.3, 0.6, 0.12), 0, -1.6, -0.75));
      put(rf, 'frame', at(new THREE.BoxGeometry(0.3, 0.8, 0.9), 0, 0.6, 0.3));
      const mz = new THREE.Object3D(); mz.position.set(0, -7.2, -0.25); rf.add(mz); J.muzzle = mz;
    }
  }

  // ---------------- legs
  for (const s of [-1, 1]) {
    const L = s < 0 ? 'L' : 'R';
    const hp = joint('hip' + L, body, s * 1.0, -0.6, 0);
    put(hp, 'frame', at(new THREE.SphereGeometry(0.65, 12, 8), 0, 0, 0));
    put(hp, 'frame', at(blk(1.15, 3.2, 1.25), 0, -1.75, 0));
    put(hp, 'main', at(blk(1.3, 2.4, 0.4, { c: 0.12 }), 0, -1.6, -0.7));
    const kn = joint('k' + L, hp, 0, -3.6, 0);
    put(kn, 'accent', at(blk(0.95, 0.85, 0.5, { c: 0.15 }), 0, 0.05, -0.8));
    put(kn, 'main', at(blk(1.5, 4.2, 1.9, { tw: 0.85, td: 0.8, bw: 1.05, c: 0.35 }), 0, -2.15, 0.1));
    put(kn, 'trim', at(new THREE.BoxGeometry(0.16, 1.6, 0.1), 0, -1.6, -0.88));
    put(kn, 'sub', at(new THREE.BoxGeometry(1.2, 0.8, 0.3), 0, -3.3, 1.08));
    mkNozzle(kn, 0, -3.65, 0.8, V(0, -0.55, 0.8), 0.32, 'calf');
    const an = joint('a' + L, kn, 0, -4.35, 0);
    put(an, 'frame', at(blk(1.3, 0.9, 3.0, { tw: 0.9, td: 0.75 }), 0, -0.45, -0.35));
    put(an, 'main', at(blk(1.2, 0.5, 1.0, { c: 0.15 }), 0, -0.6, -1.65));
    put(an, 'sub', at(new THREE.BoxGeometry(1.0, 0.6, 0.6), 0, -0.5, 1.0));
  }

  // ---------------- build meshes per joint & material
  for (const name in J) {
    const j = J[name]; const parts = j.userData.parts; if (!parts) continue;
    for (const k in parts) {
      const mesh = new THREE.Mesh(mergeGeometries(parts[k].map(prep)), M[k]);
      mesh.castShadow = k !== 'visor'; mesh.receiveShadow = k !== 'visor';
      j.add(mesh);
    }
    delete j.userData.parts;
  }
  // RCS puff points
  const rcs = [];
  for (const [jn, p] of [['sL', V(-1.5, 0.6, 0)], ['sR', V(1.5, 0.6, 0)], ['kL', V(-0.8, -1.5, 0)], ['kR', V(0.8, -1.5, 0)], ['head', V(0, 0.2, -0.8)]]) {
    const o = new THREE.Object3D(); o.position.copy(p); J[jn].add(o); rcs.push(o);
  }
  root.userData = { J, nozzles, rcs, pose: {}, M };
  return root;
}

// ---------------------------------------------------------------- posing (AMBAC limb motion + thrusters)
const SET = (o, k, v) => { o[k] = v; };
export function poseMS(ms, dt, st) {
  const { J, nozzles, pose } = ms.userData;
  const av = st.angVel || { x: 0, y: 0, z: 0 };
  const T = {};
  if (st.mode === 'crouch' || st.mode === 'launch') {
    Object.assign(T, { lean: st.mode === 'launch' ? -0.35 : -0.15, hip: 0.6, knee: -1.2, ank: 0.6, hipZ: 0.05, sLx: 0.25, sLz: -0.15, eL: 0.8 });
  } else if (st.mode === 'stand') {
    Object.assign(T, { lean: 0, hip: 0.05, knee: -0.15, ank: 0.1, hipZ: 0.06, sLx: 0.15, sLz: -0.12, eL: 0.6 });
  } else if (st.mode === 'limp') {   // [2026-12-11] 止まった機体（初回任務の曳航）：手足をだらんと下げる。形・部品は変えない
    Object.assign(T, { lean: 0.12, hip: 0.25, knee: -0.55, ank: 0.25, hipZ: 0.04, sLx: 0.05, sLz: -0.06, eL: 0.25 });
  } else { // fly
    const base = st.boost ? -1.15 : st.brake ? 0.28 : -0.5 - clamp(st.speed / 600, 0, 0.3);
    T.lean = base + clamp(av.x * 0.12, -0.25, 0.25);
    T.hip = (st.boost ? -0.3 : st.brake ? 0.95 : -0.05) - av.x * 0.28;
    T.knee = st.boost ? -0.25 : st.brake ? -1.05 : -0.6;
    T.ank = st.boost ? 0.55 : 0.3;
    T.hipZ = 0.1 + Math.abs(av.y) * 0.18;
    T.sLx = -0.15 + av.x * 0.35 - (st.boost ? 0.5 : 0);
    T.sLz = -(0.25 + Math.max(0, av.y) * 0.45 + Math.max(0, av.z) * 0.12);
    T.eL = st.boost ? 0.25 : 0.7;
  }
  T.eR = st.mode === 'limp' ? 0.2 : 0.65;
  T.sRx = st.mode === 'limp' ? 0.1 : 1.55 - T.lean - T.eR;        // keep the rifle aimed along the flight path
  T.sRz = 0.12 + Math.max(0, -av.y) * 0.3;
  T.bodyZ = -av.z * 0.06; T.bodyY = av.y * 0.1;
  T.head = clamp(-T.lean * 0.55, -0.2, 0.75);
  T.binder = st.boost ? 0.75 : st.brake ? 0.0 : 0.35;
  const k = 1 - Math.exp(-7 * dt);
  for (const key in T) pose[key] = pose[key] === undefined ? T[key] : pose[key] + (T[key] - pose[key]) * k;
  const p = pose;
  J.body.rotation.set(p.lean, p.bodyY, p.bodyZ);
  J.head.rotation.x = p.head;
  J.sR.rotation.set(p.sRx, 0, p.sRz); J.eR.rotation.x = p.eR;
  J.sL.rotation.set(p.sLx, 0, p.sLz); J.eL.rotation.x = p.eL;
  for (const s of ['L', 'R']) {
    const sg = s === 'L' ? -1 : 1;
    J['hip' + s].rotation.set(p.hip + (s === 'L' ? 0.08 : -0.08) * (st.mode === 'fly' ? 1 : 0), 0, sg * p.hipZ);
    J['k' + s].rotation.x = p.knee; J['a' + s].rotation.x = p.ank;
  }
  J.binderL.rotation.x = p.binder; J.binderR.rotation.x = p.binder;
  // thrusters
  const f = st.mode === 'fly' || st.mode === 'launch' ? (st.nitro ? 2.5 : st.boost ? 1.6 : 0.35 + (st.throttle || 0) * 0.7) : st.mode === 'limp' ? 0 : 0.12;   // limp：噴射を止める
  for (const n of nozzles.main) setPlume(n, f, 1);
  for (const n of nozzles.binder) setPlume(n, st.boost ? 1.2 : f * 0.5, 1);
  for (const n of nozzles.calf) setPlume(n, st.boost ? 1.3 : f * 0.6, 1);
  for (const n of nozzles.front) setPlume(n, st.brake && st.mode === 'fly' ? 1.4 : 0, 1);
}
function setPlume(n, f, on) {
  const pl = n.userData.plume;
  pl.visible = f > 0.02;
  pl.scale.set(1, 1, (1.2 + f * 4.5) * n.userData.r * 2);
  pl.material.uniforms.k.value = 0.2 + f * 0.45;
}
