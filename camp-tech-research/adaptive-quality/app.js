import * as T from 'three';
import { loadTex, makeMats, U, SUN } from './scene/mats.js';
import { buildLand, landMesh, hAt, EYE, PATHS } from './scene/land.js';
import { buildWorld } from './scene/world.js';
import { Field } from './scene/field.js';
import { buildSky } from './scene/sky.js';
import { Upscale } from './upscale.js';
import { AdaptiveQuality } from './adaptive.js';
import { start } from './ui.js';
import { KNOBS, FULL, LOW, pixOf } from './knobs.js';
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), FC = window.FantasyControls, TEST = Q.has('test');
const canvas = $('#c'), R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.info.autoReset = false;
const scene = new T.Scene(); scene.fog = new T.Fog('#ffffff', 1, 2);
const cam = new T.PerspectiveCamera(50, 1, .09, 6000); cam.rotation.order = 'YXZ';
const sun = new T.DirectionalLight('#fff0d0', Math.PI * .98), hemi = new T.HemisphereLight('#dfe8ff', '#dcccaa', Math.PI * .86); sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 5, far: 170 }); Object.assign(sun.shadow, { bias: -.0005, normalBias: .035 }); scene.add(sun, sun.target, hemi);
const up = new Upscale(R), base = Q.has('dpr') ? +Q.get('dpr') : FC.pixelRatio(FC.mobile ? 2 : 2);
let world, field, land, skyAt, statics = [], shX = 1e9, shZ = 1e9, shSize = 0, tri0 = 1, tt = 0;

// ── 歩く道（自動で歩く時と計測に使う）──
const ROUTE = PATHS[0].pts.filter((p) => p.z < 30 && p.z > -128).sort((a, b) => b.z - a.z), CUM = [0]; for (let i = 1; i < ROUTE.length; i++) CUM.push(CUM[i - 1] + Math.hypot(ROUTE[i].x - ROUTE[i - 1].x, ROUTE[i].z - ROUTE[i - 1].z));
const LEN = CUM.at(-1), onRoute = (s) => { s = Math.max(0, Math.min(LEN - .01, s)); let i = 1; while (CUM[i] < s) i++; const f = (s - CUM[i - 1]) / (CUM[i] - CUM[i - 1]); return [ROUTE[i - 1].x + (ROUTE[i].x - ROUTE[i - 1].x) * f, ROUTE[i - 1].z + (ROUTE[i].z - ROUTE[i - 1].z) * f]; };
export function routePose(s) { const back = s > LEN, u = back ? 2 * LEN - s : s, d = back ? -1 : 1, [x, z] = onRoute(u), a = onRoute(u + 5 * d), b = onRoute(u - 1.5 * d); return { x, z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.sin(s * .16) * .22, pitch: -.08 + Math.sin(s * .11) * .03 }; }

// ── 1コマ描く。v＝いまの画質の値 ──
const P = { x: 0, z: 0, yaw: 0, pitch: -.09, vx: 0, vz: 0, y: 0 }, V0 = new T.Vector3(), LX = new T.Vector3(), LY = new T.Vector3();
const place = (p) => { Object.assign(P, p); P.y = hAt(P.x, P.z); };
function shadows(v, force) { // 影は歩いて約9mごとに描き直す。画素の升目にそろえてずれを防ぐ
  const x = P.x - Math.sin(P.yaw) * 20, z = P.z - Math.cos(P.yaw) * 20; if (!force && Math.hypot(x - shX, z - shZ) < 9) return; shX = x; shZ = z;
  if (!shSize) { shSize = 2560; sun.shadow.mapSize.set(2560, 2560); }
  V0.set(x, hAt(x, z), z); LX.set(0, 1, 0).cross(SUN).normalize(); LY.copy(SUN).cross(LX); const px = 60 / 2560, a = V0.dot(LX), b = V0.dot(LY); V0.addScaledVector(LX, Math.round(a / px) * px - a).addScaledVector(LY, Math.round(b / px) * px - b);
  sun.target.position.copy(V0); sun.position.copy(V0).addScaledVector(SUN, 85); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true;
}
function draw(t, v, o = {}) {
  U.uT.value = t; U.uP.value.set(P.x, P.y, P.z); U.uVeg.value = v.veg; U.uSoft.value = v.soft >= 1 ? 1e4 : 40 * v.soft; cam.position.set(P.x, P.y + EYE, P.z); cam.rotation.set(P.pitch, P.yaw, 0);
  for (const s of world.sails) s.children.forEach((c) => { c.rotation.z = s.userData.p + t * s.userData.v; });
  field.update(cam.position, v); world.flora.update(cam.position, v.far); skyAt(t); shadows(v, o.shadow); R.info.reset();
  if (v.res > .995) { R.setRenderTarget(null); R.render(scene, cam); } else up.render(scene, cam, v.res, o.filter || 'sharp');
}
function resize() { const w = innerWidth, h = innerHeight, a = w / h; R.setPixelRatio(base); R.setSize(w, h, false); up.setSize(canvas.width, canvas.height); cam.aspect = a; cam.fov = a >= 1.2 ? 50 : Math.min(70, 50 * (1 + (1.2 - a) * .62)); cam.updateProjectionMatrix(); }
addEventListener('resize', resize);

// ── 仕事量の見積もり（描かずに数える）──
const nearV = KNOBS.near.v, vegV = KNOBS.veg.v, farV = KNOBS.far.v, lerpAt = (V, v) => { let i = 0; while (i < V.length - 2 && v < V[i + 1]) i++; return [i, Math.max(0, Math.min(1, (V[i] - v) / (V[i] - V[i + 1])))]; };
function table(x, z, yaw) { // その場所・向きでの三角形数を、段の組み合わせごとに
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) + .08, cosF = Math.cos(half), F = nearV.map((n) => field.estimate(x, z, fx, fz, cosF, n, vegV, vegV.map(() => 0))); let st = 0; const far = farV.map(() => 0);
  for (const m of statics) { const s = m.boundingSphere || m.geometry.boundingSphere, dx = s.center.x - x, dz = s.center.z - z, d = Math.hypot(dx, dz); if (m.frustumCulled && d > s.radius && (dx * fx + dz * fz) / d < cosF - s.radius / d) continue; if (m.userData.k === 'clump' || m.userData.k === 'blob') farV.forEach((v, i) => { far[i] += world.flora.triOf(m, d - s.radius, v); }); else if (!m.userData.petal || d - s.radius < 38) st += m.userData.tri; }
  return { F, st, far };
}
function triOf(tb, v) { const [a, f] = lerpAt(nearV, v.near), [b, g] = lerpAt(vegV, v.veg), [c, h] = lerpAt(farV, v.far), L = (p, q, k) => p + (q - p) * k; return L(L(tb.F[a][b], tb.F[a][b + 1], g), L(tb.F[a + 1][b], tb.F[a + 1][b + 1], g), f) + tb.st + L(tb.far[c], tb.far[c + 1], h); }
let here, ahead; const look = (p, q) => { here = table(p.x, p.z, p.yaw); ahead = q ? table(q.x, q.z, q.yaw) : here; };
const load = (v, w) => ({ pix: pixOf(v), tri: triOf(w === 'ahead' ? ahead : here, v) / tri0 });

(async () => {
  try {
    const step = async (t) => { $('#load span').textContent = t; await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); }; resize();
    await step('大地をならしています'); const tx = await loadTex(window.TEX); const mats = makeMats(tx); land = buildLand(false); landMesh(scene, tx, false);
    await step('風車を建てています'); world = buildWorld(scene, mats, land, false); skyAt = buildSky(scene, tx, false);
    scene.traverse((o) => { if (o.isMesh) { if (!o.boundingSphere && !o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const g = o.geometry; o.userData.tri = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); o.userData.petal = (world.flora.small || []).includes(o); statics.push(o); } });
    await step('麦をそよがせています'); field = new Field(scene, land, false);
    place({ x: 0, z: 0, yaw: 0, pitch: -.0899 }); look(P); tri0 = triOf(here, FULL);
    window.AQ = { T, R, scene, cam, P, U, place, draw, routePose, LEN, look, load, table, triOf, KNOBS, FULL, LOW, pixOf, AdaptiveQuality, up, field, world, get here() { return here; }, get ahead() { return ahead; }, get tri0() { return tri0; }, info: () => ({ tri: R.info.render.triangles, calls: R.info.render.calls }), sync() { const g = R.getContext(), px = new Uint8Array(4); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } };
    draw(0, FULL); document.body.classList.add('ready');
    if (!TEST) await start(window.AQ, { canvas, FC, hAt, PATHS, world, resize, land, step });
    $('#load').classList.add('off');
  } catch (e) { console.error(e); $('#load span').textContent = '表示できませんでした：' + e.message; }
})();
