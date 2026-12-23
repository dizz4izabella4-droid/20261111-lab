import * as T from 'three';
import { loadTex, makeMats, U, SUN } from './vendor/wheat/mats.js';
import { Field } from './vendor/wheat/field.js';
import { buildSky } from './vendor/wheat/sky.js';
import { setSite, buildLand, landMesh, hAt, EYE, PATHS } from './site.js';
import { resolve, siteOf, validate, world } from './check.js';
import { generate } from './generate.js';
import { buildItems, partMats, decode } from './build.js';
import { rawMats } from './raw.js';
import { COTTAGE_FOOT } from './parts/waka-geo.js';
import ledger from '../ledger/parts.json';
import recipe from '../ledger/recipe-yard.json';
import A from '../layouts/a.json'; import B from '../layouts/b.json'; import C from '../layouts/c.json';
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), FC = window.FantasyControls, LAY = { a: A, b: B, c: C };
const lite = (Q.get('q') || (FC.mobile ? 'lite' : 'std')) === 'lite', rawOn = Q.get('mat') === 'raw', seed = Q.get('seed');
const layout = seed ? generate(recipe, ledger, +seed | 0) : LAY[Q.get('set')] || A;
const canvas = $('#c'), R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: Q.has('mask') });
R.setPixelRatio(FC.pixelRatio(lite ? 1.25 : 2)); R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new T.Scene(); scene.fog = new T.Fog('#ffffff', 1, 2); const cam = new T.PerspectiveCamera(50, 1, .09, 6000); cam.rotation.order = 'YXZ';
const sun = new T.DirectionalLight('#fff0d0', Math.PI * .98), hemi = new T.HemisphereLight('#dfe8ff', '#dcccaa', Math.PI * .86); sun.castShadow = true; // 光は「麦穂」の値のまま
{ const s = sun.shadow, h = lite ? 20 : 30; s.mapSize.set(lite ? 1024 : 2560, lite ? 1024 : 2560); Object.assign(s.camera, { left: -h, right: h, top: h, bottom: -h, near: 5, far: 170 }); s.bias = -.0005; s.normalBias = .035; s.radius = 2; } scene.add(sun, sun.target, hemi);
const VIEWS = { main: [1.5, 8.5, .16, -.045], yard: [-.2, -5.2, .72, -.05], road: [1.6, -4.4, -.62, -.12], joint1: [-1.9, -17.2, .82, -.10], joint2: [-9.6, -4.6, .62, -.16], house: [-1.8, -8.8, .95, .02], back: [5.6, -25, 2.55, -.03], tree: [5.6, -8.6, -.95, .16] };
const P = { x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, y: 0 }, keys = new Set(); let W, field, land, skyAt, shX = 1e9, shZ = 1e9, stopLoop = false, last = 0, tt = 0;
const go = (n) => { const v = VIEWS[n] || VIEWS.main; Object.assign(P, { x: v[0], z: v[1], yaw: v[2], pitch: v[3], vx: 0, vz: 0, y: hAt(v[0], v[1]) }); };
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && e.target === canvas) e.preventDefault(); if (e.code === 'KeyR') go('main'); }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); drag = null; });
let drag = null, tl = null; const look = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * k)); }; // 指を右へ→右を向く
canvas.addEventListener('pointerdown', (e) => { canvas.focus(); if (e.pointerType === 'touch') { if (!tl && e.clientX < innerWidth * .42) { tl = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { } } return; } drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { if (tl?.id === e.pointerId) { look(e.clientX - tl.x, e.clientY - tl.y, .0045); tl.x = e.clientX; tl.y = e.clientY; } return; } if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, .003); drag = { x: e.clientX, y: e.clientY }; } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, (e) => { if (tl?.id === e.pointerId) tl = null; if (e.pointerType !== 'touch') drag = null; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const BODY = .27, ROAM = 30;
function collide(p) { let m = 1e9, q = null; for (const a of PATHS[0].pts) { const d = Math.hypot(a.x - p.x, a.z - p.z); if (d < m) { m = d; q = a; } } if (m > ROAM) { p.x = q.x + (p.x - q.x) / m * ROAM; p.z = q.z + (p.z - q.z) / m * ROAM; } /* 歩ける範囲の端で柵へ押し込まないよう、当たりは後に解く */ for (let it = 0; it < 4; it++) for (const [ax, az, bx, bz, r] of W.solids) { if (Math.abs(ax - p.x) > 12) continue; const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l)) : 0, X = p.x - ax - dx * t, Z = p.z - az - dz * t, d = Math.hypot(X, Z), q = r + BODY; if (d < q && d > 1e-6) { p.x += X / d * (q - d); p.z += Z / d * (q - d); } } }
const move = (dx, dz) => { const m = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .08)); for (let i = 0; i < m; i++) { P.x += dx / m; P.z += dz / m; collide(P); } };
function update(dt) { const c = FC.read(canvas, dt, {}), K = (a, b) => (keys.has(a) || keys.has(b)) ? 1 : 0; let x = c.x + K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'), z = c.z + K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown'); const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; } if (c.lookX || c.lookY) look(c.lookX, c.lookY, .0045); if (c.reset) go('main'); const sp = K('ShiftLeft', 'ShiftRight') ? 5.2 : 2.5, s = Math.sin(P.yaw), o = Math.cos(P.yaw), k = 1 - Math.exp(-dt * 9); P.vx += ((x * o - z * s) * sp - P.vx) * k; P.vz += ((-x * s - z * o) * sp - P.vz) * k; if (Math.hypot(P.vx, P.vz) > .005) move(P.vx * dt, P.vz * dt); P.y += (hAt(P.x, P.z) - P.y) * (1 - Math.exp(-dt * 14)); }
function resize() { const w = innerWidth, h = innerHeight, a = w / h; R.setSize(w, h, false); cam.aspect = a; cam.fov = a >= 1.2 ? 50 : Math.min(70, 50 * (1 + (1.2 - a) * .62)); cam.updateProjectionMatrix(); } addEventListener('resize', resize);
const V0 = new T.Vector3(); function shadows(force) { const h = lite ? 13 : 20, x = P.x - Math.sin(P.yaw) * h, z = P.z - Math.cos(P.yaw) * h; if (!force && Math.hypot(x - shX, z - shZ) < 9) return; shX = x; shZ = z; V0.set(x, hAt(x, z), z); sun.target.position.copy(V0); sun.position.copy(V0).addScaledVector(SUN, 85); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true; }
function draw(t, f) { U.uT.value = t; U.uP.value.set(P.x, P.y, P.z); cam.position.set(P.x, P.y + EYE, P.z); cam.rotation.set(P.pitch, P.yaw, 0); field.update(cam.position); W.update(cam.position); skyAt(t); shadows(f); R.render(scene, cam); }
function frame(now) { if (stopLoop) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const dt = Math.min(.05, (now - last) / 1000); last = now; tt += dt; update(dt); draw(tt); }
const footprint = (Rz) => Rz.items.flatMap(i => i.pts ? i.pts.slice(1).map((b, k) => ({ a: i.pts[k], b, r: i.p.kind === 'wall' ? .2 : .02 })) : i.p.kind === 'house' ? COTTAGE_FOOT.flatMap(([x0, z0, x1, z1]) => { const s = i.params?.scale ?? 1, m = (z0 + z1) / 2, h = (z1 - z0) / 2 * s; return [{ a: world(i, s, x0 + (z1 - z0) / 2, m), b: world(i, s, x1 - (z1 - z0) / 2, m), r: h + .12, bare: 1 }, { a: world(i, s, x0, z1), b: world(i, s, x1, z1), r: .1, bare: 1 }, { a: world(i, s, x0, z0), b: world(i, s, x1, z0), r: .1 }]; }) : [{ a: i.at, b: i.at, r: i.p.footRadius * .8, bare: 1 }]);
(async () => { try {
  const b64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0)), D = window.KIT_DATA, src = { ...D.tex }; if (!rawOn) for (const k of Object.keys(src)) if (k.startsWith('raw_')) delete src[k];
  const tx = await loadTex(src), mats = partMats(makeMats(tx), tx), buf = await new Response(new Blob([b64(D.trees)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), trees = decode(buf, D.meta);
  setSite(siteOf(layout, ledger)); const Rz = resolve(layout, ledger); land = buildLand(footprint(Rz)); landMesh(scene, tx, lite);
  W = buildItems(scene, mats, Rz, { lite, trees, raw: rawOn ? rawMats(tx) : null, dress: (f) => { for (const [k, x, z] of [['lupin', 2.6, 1.2], ['lace', 2.75, -.6], ['daisy', 2.5, -2.4], ['yellow', -2.2, -5.6], ['daisy1', -2.9, -6.4], ['lupin1', -4.6, -6.2], ['lace1', -2.1, -8.2], ['lupin', 3.3, -9.2], ['yellow', 3.4, -11.6], ['daisy', -1.7, -3.2], ['lace', -1.9, 1.4], ['pink', 2.5, 3.2]]) f.flower(k, x, z); f.bush(-13.6, -13.4, .8); f.bush(-14.9, -14.6, .65); f.bush(13.6, -21, .9); } });
  skyAt = buildSky(scene, tx, lite); field = new Field(scene, land, lite); resize(); go(Q.get('view') || 'main'); draw(0); $('#load').remove();
  window.KIT = { T, R, scene, cam, P, W, U, layout, ledger, res: Rz, hAt, go, draw, update, move, collide, resize, look, validate: () => validate(layout, ledger), generate: (s) => generate(recipe, ledger, s), lite, tex: tx, mats, BODY, stop() { stopLoop = true; }, info: () => ({ tri: R.info.render.triangles, calls: R.info.render.calls, geo: R.info.memory.geometries, tex: R.info.memory.textures }) };
  if (!Q.has('shot')) requestAnimationFrame((t) => { last = t; frame(t); });
} catch (e) { console.error(e); $('#load').textContent = '表示できませんでした：' + e.message; window.KIT_ERR = String(e.stack || e); } })();
const nav = (o) => { const u = new URL(location.href); for (const k in o) o[k] == null ? u.searchParams.delete(k) : u.searchParams.set(k, o[k]); location.replace(u); };
document.querySelectorAll('[data-set]').forEach(b => { b.setAttribute('aria-pressed', !seed && (Q.get('set') || 'a') === b.dataset.set); b.onclick = () => nav({ set: b.dataset.set, seed: null }); });
$('#gen').textContent = seed ? `自動配置 ${seed}` : '自動配置'; $('#gen').setAttribute('aria-pressed', !!seed); $('#gen').onclick = () => nav({ seed: (+seed || 0) + 1, set: null });
$('#mat').textContent = rawOn ? '材質：原本のまま' : '材質：なじませ'; $('#mat').onclick = () => nav({ mat: rawOn ? null : 'raw' }); document.querySelectorAll('[data-go]').forEach(b => { b.onclick = () => { go(b.dataset.go); canvas.focus(); }; });
$('#parts').innerHTML = layout.items.map(i => `<li>${ledger.parts.find(p => p.id === i.part).label}<small>${i.id}</small></li>`).join('');
