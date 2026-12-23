import * as T from 'three';
import { loadTex, makeMats, U, SUN } from './mats.js';
import { buildLand, landMesh, hAt, groundAt, sAt, onBridge, EYE, PATHS, BR, WATER } from './land.js';
import { buildWorld } from './world.js';
import { Field } from './field.js';
import { Water } from './water.js';
import { buildSky } from './sky.js';
import { startSound } from './sound.js';
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), FC = window.FantasyControls;
const store = { get: (k) => { try { return localStorage.getItem('fantasyBirchLake.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('fantasyBirchLake.' + k, v); } catch { } } };
const quality = Q.get('q') || store.get('quality') || (FC.mobile ? 'lite' : 'std'), lite = quality === 'lite';
const FOV = 42, WALK_FOV = 50, PITCH = -.092; // 主景の縦画角と見下ろし

const canvas = $('#c'), R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(FC.pixelRatio(lite ? 1.25 : 2)); R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new T.Scene(); scene.fog = new T.Fog('#ffffff', 1, 2); // 空気遠近の計算は mats.js の haze()
const cam = new T.PerspectiveCamera(FOV, 1, .09, 6000); cam.layers.enable(1); // 層1＝草花。湖の映り込みには描かない
 cam.rotation.order = 'YXZ';
const sun = new T.DirectionalLight('#fff0d0', Math.PI * .98), hemi = new T.HemisphereLight('#dfe8ff', '#dcccaa', Math.PI * .86); sun.castShadow = true;
{ const s = sun.shadow, h = lite ? 20 : 30; s.mapSize.set(lite ? 1024 : 2560, lite ? 1024 : 2560); Object.assign(s.camera, { left: -h, right: h, top: h, bottom: -h, near: 5, far: 170 }); s.bias = -.0005; s.normalBias = .035; s.radius = 2; } scene.add(sun, sun.target, hemi);
let world, field, land, lake, skyAt, sound, shX = 1e9, shZ = 1e9, shF = 0;
const step = async (t) => { $('#load span').textContent = t; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };

// ── 歩く・見回す ──
const VIEWS = { art: [0, 0, -.02, PITCH], shore: [-2.2, -7.4, -.35, -.26], bridge: [-1.2, -25.31, -1.2, -.05], grove: [-20.6, -39.0, .42, .03], lake: [-24.1, -51.6, -1.35, -.06], back: [-13.6, -31.2, -2.2, -.08], south: [-.9, 46.5, -.35, -.02], west: [-68.6, -107.3, .80, 0], east: [76.6, -48.8, 1.15, -.05] };
const P = { x: 0, z: 0, yaw: 0, pitch: PITCH, vx: 0, vz: 0, y: 0 }, keys = new Set(); let fov = FOV, art = true;
const go = (n) => { const v = VIEWS[n] || VIEWS.art; Object.assign(P, { x: v[0], z: v[1], yaw: v[2], pitch: v[3], vx: 0, vz: 0, y: groundAt(v[0], v[1]) }); if (n === 'art' && innerWidth < innerHeight) P.yaw = .17; /* 縦画面では左の白樺と橋が入る向きへ */ art = n === 'art'; fov = art ? FOV : WALK_FOV; resize(); };
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { go(b.dataset.go); canvas.focus(); }));
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && e.target === canvas) e.preventDefault(); if (e.code === 'KeyR') go('art'); });
addEventListener('keyup', (e) => keys.delete(e.code)); let drag = null, tl = null; const clear = () => { keys.clear(); drag = null; }; addEventListener('blur', clear); document.addEventListener('visibilitychange', () => document.hidden && clear());
const look = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * k)); };
canvas.addEventListener('pointerdown', (e) => { canvas.focus(); hideHint(); if (e.pointerType === 'touch') { if (!tl && e.clientX < innerWidth * .42) { /* 右側は共通部品が受け持つ */ tl = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { } } return; } if (e.button === 0 || e.button === 2) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { if (tl && tl.id === e.pointerId) { look(e.clientX - tl.x, e.clientY - tl.y, .0045); tl.x = e.clientX; tl.y = e.clientY; } return; } if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, .0030); drag = { x: e.clientX, y: e.clientY }; } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, (e) => { if (tl && tl.id === e.pointerId) tl = null; if (e.pointerType !== 'touch') drag = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let hintT = 0; const hideHint = () => { clearTimeout(hintT); hintT = setTimeout(() => $('#hint').classList.add('off'), 3500); };
const ROAM = 15; // 道の中心から歩いて離れられる距離
function near(p) { let m = 1e9, q = null; for (const c of PATHS) for (const a of c.pts) { const d = (a.x - p.x) ** 2 + (a.z - p.z) ** 2; if (d < m) { m = d; q = a; } } return [Math.sqrt(m), q]; }
function collide(p) {
  for (let it = 0; it < 3; it++) for (const [ax, az, bx, bz, r] of world.solids) { if (p.x < Math.min(ax, bx) - 12 || p.x > Math.max(ax, bx) + 12) continue; const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l)) : 0, X = p.x - ax - dx * t, Z = p.z - az - dz * t, d = Math.hypot(X, Z), R1 = r + .27; if (d < R1 && d > 1e-6) { p.x += X / d * (R1 - d); p.z += Z / d * (R1 - d); } }
  if (!onBridge(p.x, p.z)) for (let i = 0; i < 4; i++) { const h = hAt(p.x, p.z), q = WATER - .22 - h; if (q <= 0) break; const gx = hAt(p.x + .3, p.z) - hAt(p.x - .3, p.z), gz = hAt(p.x, p.z + .3) - hAt(p.x, p.z - .3), g = Math.hypot(gx, gz) || 1, k = Math.min(.12, q / Math.max(g / .6, .1)); p.x += gx / g * k; p.z += gz / g * k; } // 足首より深い水へは入らない
  const [d, q] = near(p); if (d > ROAM) { p.x = q.x + (p.x - q.x) / d * ROAM; p.z = q.z + (p.z - q.z) / d * ROAM; }
}
function update(dt) {
  const c = FC.read(canvas, dt, {}); let x = c.x, z = c.z; const K = (a, b) => (keys.has(a) || keys.has(b)) ? 1 : 0; x += K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'); z += K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown'); const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; }
  if (c.lookX || c.lookY) look(c.lookX, c.lookY, .0045); if (c.reset) go('art'); if (n > 0) { hideHint(); art = false; }
  const sp = K('ShiftLeft', 'ShiftRight') ? 5.2 : 2.5, s = Math.sin(P.yaw), o = Math.cos(P.yaw), tx = (x * o - z * s) * sp, tz = (-x * s - z * o) * sp, k = 1 - Math.exp(-dt * 9);
  P.vx += (tx - P.vx) * k; P.vz += (tz - P.vz) * k; if (!n && Math.hypot(P.vx, P.vz) < .01) P.vx = P.vz = 0;
  const L = Math.hypot(P.vx, P.vz) * dt, m = Math.max(1, Math.ceil(L / .1)); if (L > 0) for (let i = 0; i < m; i++) { P.x += P.vx * dt / m; P.z += P.vz * dt / m; collide(P); }
  P.y += (groundAt(P.x, P.z) - P.y) * (1 - Math.exp(-dt * 14)); const f = art ? FOV : WALK_FOV; if (Math.abs(f - fov) > .01) { fov += (f - fov) * (1 - Math.exp(-dt * 1.6)); resize(); }
}
function resize() { const w = innerWidth, h = innerHeight, a = w / h; if (canvas._w !== w || canvas._h !== h) { R.setSize(w, h, false); canvas._w = w; canvas._h = h; lake?.size(w * R.getPixelRatio(), h * R.getPixelRatio()); } cam.aspect = a; cam.fov = a >= 1.2 ? fov : Math.min(70, fov * (1 + (1.2 - a) * .62)); cam.updateProjectionMatrix(); }
addEventListener('resize', resize);
const V0 = new T.Vector3();
function shadows() { // 影は、動く物に付けず、歩いて場所が変わったときだけ描き直す
  const h = lite ? 13 : 20, x = P.x - Math.sin(P.yaw) * h, z = P.z - Math.cos(P.yaw) * h; if (Math.hypot(x - shX, z - shZ) < (lite ? 7 : 9)) return; shX = x; shZ = z; V0.set(x, hAt(x, z), z); sun.target.position.copy(V0); sun.position.copy(V0).addScaledVector(SUN, 85); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true;
}
let last = 0, tt = 0, stopLoop = false, fN = 0, fT = 0;
function frame(now) { if (stopLoop) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; tt += dt; update(dt); draw(tt); fN++; fT += raw; if (fT > 1) { if (Q.has('fps')) $('#fps').textContent = `${(fN / fT).toFixed(0)}fps ${stat.calls}draw ${(stat.tri / 1e3).toFixed(0)}k`; fN = fT = 0; } sound?.at(tt, Math.hypot(P.x - (BR.A[0] + BR.B[0]) / 2, P.z - (BR.A[1] + BR.B[1]) / 2)); }
function draw(t) { U.uT.value = t; U.uP.value.set(P.x, P.y, P.z); cam.position.set(P.x, P.y + EYE, P.z); cam.rotation.set(P.pitch, P.yaw, 0); cam.updateMatrixWorld(); field.update(cam.position); world.flora.update(cam.position); skyAt(t); shadows(); if (sAt(P.x, P.z) < 16 || nDraw++ % 3 === 0) { world.grove.update(cam.position, 1); lake.render(scene, cam); } else R.info.render.calls = R.info.render.triangles = 0; /* 湖から離れたら映り込みは3コマに1回 */ world.grove.update(cam.position); const f = { calls: R.info.render.calls, tri: R.info.render.triangles }; R.render(scene, cam); stat.calls = f.calls + R.info.render.calls; stat.tri = f.tri + R.info.render.triangles; }
let nDraw = 0; const stat = { calls: 0, tri: 0 };

(async () => {
  try {
    go('art'); await step('湖に水を張っています'); const tx = await loadTex(window.BIRCH_TEX); const mats = makeMats(tx); land = buildLand(lite); landMesh(scene, tx, lite); lake = new Water(scene, R, lite); canvas._w = 0;
    await step('石橋を架け、白樺を植えています'); world = buildWorld(scene, mats, land, lite); skyAt = buildSky(scene, tx, lite);
    await step('草をそよがせています'); field = new Field(scene, land, lite); go('art');
    try { const k = JSON.parse(sessionStorage.getItem('fantasyBirchLake.pose')); sessionStorage.removeItem('fantasyBirchLake.pose'); if (k) { Object.assign(P, k); art = k.art; fov = art ? FOV : WALK_FOV; resize(); } } catch { }
    if (Q.has('view')) go(Q.get('view')); draw(0); $('#load').classList.add('off'); document.body.classList.add('ready');
    const snd = $('#snd'); let on = store.get('sound') !== 'off'; const lab = () => { snd.textContent = on ? '音：オン' : '音：オフ'; snd.setAttribute('aria-pressed', on); }; lab();
    snd.onclick = () => { on = !on; store.set('sound', on ? 'on' : 'off'); lab(); sound ??= startSound(); sound.set(on); };
    const first = (e) => { if (e.target === snd) return; if (on && !sound) { sound = startSound(); sound.set(true); } }; addEventListener('pointerup', first); addEventListener('keydown', first);
    hintT = setTimeout(() => $('#hint').classList.add('off'), 9000);
    // つなぎ口（向きは「ステージの外へ出る向き」。yaw=0 が -z）
    const anchors = { south: { x: -1, z: 47, yaw: Math.PI + .05, width: 1.96 }, west: { x: -71, z: -109, yaw: .86, width: 1.84 }, east: { x: 78, z: -49.5, yaw: -1.03, width: 1.6 } }; for (const a of Object.values(anchors)) a.y = +hAt(a.x, a.z).toFixed(3);
    window.BIRCH = { paths: PATHS, P, go, draw, update, R, scene, cam, world, land, hAt, groundAt, onBridge, near, anchors, quality, water: WATER, ROAM, stop() { stopLoop = true; }, info: () => ({ ...stat, geo: R.info.memory.geometries, tex: R.info.memory.textures }) };
    if (!Q.has('shot')) requestAnimationFrame((t) => { last = t; frame(t); });
  } catch (e) { console.error(e); $('#load span').textContent = '表示できませんでした：' + e.message; }
})();
$('#q').textContent = '画質：' + (lite ? '軽量' : '標準'); $('#q').onclick = () => { store.set('quality', lite ? 'std' : 'lite'); try { sessionStorage.setItem('fantasyBirchLake.pose', JSON.stringify({ x: P.x, z: P.z, y: P.y, yaw: P.yaw, pitch: P.pitch, art })); } catch { } const u = new URL(location.href); u.searchParams.delete('q'); u.searchParams.delete('view'); location.href === u.href ? location.reload() : location.replace(u); };
if (!/github\.io$|^127\.|^localhost$/.test(location.hostname)) $('#back').hidden = true; // 単体で開いたときは行き先がない
