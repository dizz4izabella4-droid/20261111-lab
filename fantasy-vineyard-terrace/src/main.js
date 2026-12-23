import * as T from 'three';
import { loadTex, makeMats, U, SUN } from './mats.js';
import { buildLand, landMesh, hAt, EYE, PATHS, SOUTH } from './land.js';
import { buildWorld } from './world.js';
import { Field } from './field.js';
import { buildSky } from './sky.js';
import { startSound } from './sound.js';
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), FC = window.FantasyControls;
const store = { get: (k) => { try { return localStorage.getItem('fantasyVineyard.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('fantasyVineyard.' + k, v); } catch { } } };
const quality = Q.get('q') || store.get('quality') || (FC.mobile ? 'lite' : 'std'), lite = quality === 'lite';
const FOV = 42, WALK_FOV = 50, PITCH = -.1859; // 原画の縦画角と地平線（門・扉・道幅の大きさから推定）

const canvas = $('#c'), R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(FC.pixelRatio(lite ? 1.25 : 2)); R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new T.Scene(); scene.fog = new T.Fog('#ffffff', 1, 2); // 空気遠近の計算は mats.js の haze()
const cam = new T.PerspectiveCamera(FOV, 1, .09, 6000); cam.rotation.order = 'YXZ';
const sun = new T.DirectionalLight('#ffe9c0', Math.PI * 1.06), hemi = new T.HemisphereLight('#dbe6ff', '#e0c898', Math.PI * .78); sun.castShadow = true;
{ const s = sun.shadow, h = lite ? 20 : 27; s.mapSize.set(lite ? 1024 : 2560, lite ? 1024 : 2560); Object.assign(s.camera, { left: -h, right: h, top: h, bottom: -h, near: 5, far: 170 }); s.bias = -.0005; s.normalBias = .035; s.radius = 2; } scene.add(sun, sun.target, hemi);
let world, field, land, skyAt, sound, shX = 1e9, shZ = 1e9, shF = 0;
const step = async (t) => { $('#load span').textContent = t; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };

// ── 歩く・見回す ──
const VIEWS = { art: [0, 0, 0, PITCH], vine: [.5, -2.6, -.62, -.16], gate: [.9, -12.4, -.42, -.10], yard: [5.6, -19.6, -.72, .04], shed: [9.4, -20.6, -1.35, .02], down: [-3.9, -22.5, .28, -.10], terrace: [-4.9, -36.5, .95, .10], valley: [-10.9, -63, -.30, -.10], crest: [-34.6, -12.2, -.80, -.13], south: [.4, 38, .05, -.04], north: [-14, -117, -.1, -.06], west: [-48, -55.5, .55, -.05], back: [-1, -11, 2.95, .02], tree: [-.2, -2.0, 1.0, .18] };
const P = { x: 0, z: 0, yaw: 0, pitch: PITCH, vx: 0, vz: 0, y: 0 }, keys = new Set(); let fov = FOV, art = true;
const go = (n) => { const v = VIEWS[n] || VIEWS.art; Object.assign(P, { x: v[0], z: v[1], yaw: v[2], pitch: v[3], vx: 0, vz: 0, y: hAt(v[0], v[1]) }); if (n === 'art' && innerWidth < innerHeight) P.yaw = -.13; /* 縦画面では谷と門が入る向きへ */ art = n === 'art'; fov = art ? FOV : WALK_FOV; resize(); };
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { go(b.dataset.go); canvas.focus(); }));
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && e.target === canvas) e.preventDefault(); if (e.code === 'KeyR') go('art'); });
addEventListener('keyup', (e) => keys.delete(e.code)); let drag = null, tl = null; const clear = () => { keys.clear(); drag = null; }; addEventListener('blur', clear); document.addEventListener('visibilitychange', () => document.hidden && clear());
const look = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * k)); };
canvas.addEventListener('pointerdown', (e) => { canvas.focus(); hideHint(); if (e.pointerType === 'touch') { if (!tl && e.clientX < innerWidth * .42) { /* 右側は共通部品が受け持つ */ tl = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { } } return; } if (e.button === 0 || e.button === 2) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { if (tl && tl.id === e.pointerId) { look(e.clientX - tl.x, e.clientY - tl.y, .0045); tl.x = e.clientX; tl.y = e.clientY; } return; } if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, .0030); drag = { x: e.clientX, y: e.clientY }; } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, (e) => { if (tl && tl.id === e.pointerId) tl = null; if (e.pointerType !== 'touch') drag = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let hintT = 0; const hideHint = () => { clearTimeout(hintT); hintT = setTimeout(() => $('#hint').classList.add('off'), 3500); };
let gateOpen = 0; const ROAM = 15; // 道の中心から歩いて離れられる距離
function near(p) { let m = 1e9, q = null; for (const c of PATHS) for (const a of c.pts) { const d = (a.x - p.x) ** 2 + (a.z - p.z) ** 2; if (d < m) { m = d; q = a; } } return [Math.sqrt(m), q]; }
function collide(p) {
  for (let it = 0; it < 3; it++) for (const [ax, az, bx, bz, r] of world.solids) hit(ax, az, bx, bz, r);
  function hit(ax, az, bx, bz, r) { if (Math.min(ax, bx) - p.x > 4 || p.x - Math.max(ax, bx) > 4) return; const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l)) : 0, X = p.x - ax - dx * t, Z = p.z - az - dz * t, d = Math.hypot(X, Z), R1 = r + .27; if (d < R1 && d > 1e-6) { p.x += X / d * (R1 - d); p.z += Z / d * (R1 - d); } }
  if (gateOpen < .55) hit(...world.farm.gateSolid);
  const [d, q] = near(p); if (d > ROAM) { p.x = q.x + (p.x - q.x) / d * ROAM; p.z = q.z + (p.z - q.z) / d * ROAM; }
  p.z = Math.min(p.z, SOUTH - .4 + Math.max(0, Math.abs(p.x) - 2) * .1); // 南の塀の先へは出ない
}
function update(dt) {
  const c = FC.read(canvas, dt, {}); let x = c.x, z = c.z; const K = (a, b) => (keys.has(a) || keys.has(b)) ? 1 : 0; x += K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'); z += K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown'); const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; }
  if (c.lookX || c.lookY) look(c.lookX, c.lookY, .0045); if (c.reset) go('art'); if (n > 0) { hideHint(); art = false; }
  const sp = K('ShiftLeft', 'ShiftRight') ? 5.2 : 2.5, s = Math.sin(P.yaw), o = Math.cos(P.yaw), tx = (x * o - z * s) * sp, tz = (-x * s - z * o) * sp, k = 1 - Math.exp(-dt * 9);
  P.vx += (tx - P.vx) * k; P.vz += (tz - P.vz) * k; if (!n && Math.hypot(P.vx, P.vz) < .01) P.vx = P.vz = 0;
  const L = Math.hypot(P.vx, P.vz) * dt, m = Math.max(1, Math.ceil(L / .1)); if (L > 0) for (let i = 0; i < m; i++) { P.x += P.vx * dt / m; P.z += P.vz * dt / m; collide(P); }
  gateOpen = world.farm.update(dt, P.x, P.z); P.y += (hAt(P.x, P.z) - P.y) * (1 - Math.exp(-dt * 14)); const f = art ? FOV : WALK_FOV; if (Math.abs(f - fov) > .01) { fov += (f - fov) * (1 - Math.exp(-dt * 1.6)); resize(); }
}
function resize() { const w = innerWidth, h = innerHeight, a = w / h; if (canvas._w !== w || canvas._h !== h) { R.setSize(w, h, false); canvas._w = w; canvas._h = h; } cam.aspect = a; cam.fov = a >= 1.2 ? fov : Math.min(70, fov * (1 + (1.2 - a) * .62)); cam.updateProjectionMatrix(); }
addEventListener('resize', resize);
const V0 = new T.Vector3();
function shadows() { // 影は、動く物に付けず、歩いて場所が変わったときだけ描き直す
  const h = lite ? 13 : 20, x = P.x - Math.sin(P.yaw) * h, z = P.z - Math.cos(P.yaw) * h; if (Math.hypot(x - shX, z - shZ) < (lite ? 7 : 9)) return; shX = x; shZ = z; V0.set(x, hAt(x, z), z); sun.target.position.copy(V0); sun.position.copy(V0).addScaledVector(SUN, 85); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true;
}
let last = 0, tt = 0, stopLoop = false, fN = 0, fT = 0;
function frame(now) { if (stopLoop) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; tt += dt; update(dt); draw(tt); fN++; fT += raw; if (fT > 1) { if (Q.has('fps')) $('#fps').textContent = `${(fN / fT).toFixed(0)}fps ${R.info.render.calls}draw ${(R.info.render.triangles / 1e3).toFixed(0)}k`; fN = fT = 0; } sound?.at(tt, land.at(P.x, P.z)[1] / 255 + (land.at(P.x + 2, P.z)[1] + land.at(P.x - 2, P.z)[1]) / 500, P.z); }
function draw(t) { U.uT.value = t; U.uP.value.set(P.x, P.y, P.z); cam.position.set(P.x, P.y + EYE, P.z); cam.rotation.set(P.pitch, P.yaw, 0); field.update(cam.position); world.flora.update(cam.position); world.vines.update(cam.position); skyAt(t); shadows(); R.render(scene, cam); }

(async () => {
  try {
    go('art'); await step('段丘を築いています'); const tx = await loadTex(window.VINEYARD_TEX); const mats = makeMats(tx); land = buildLand(lite); const map = landMesh(scene, tx, lite).map;
    await step('葡萄を植え、農園を建てています'); world = buildWorld(scene, mats, land, lite, map); skyAt = buildSky(scene, tx, lite);
    await step('草をそよがせています'); field = new Field(scene, land, lite); go('art');
    try { const k = JSON.parse(sessionStorage.getItem('fantasyVineyard.pose')); sessionStorage.removeItem('fantasyVineyard.pose'); if (k) { Object.assign(P, k); art = k.art; fov = art ? FOV : WALK_FOV; resize(); } } catch { }
    if (Q.has('view')) go(Q.get('view')); draw(0); $('#load').classList.add('off'); document.body.classList.add('ready');
    const snd = $('#snd'); let on = store.get('sound') !== 'off'; const lab = () => { snd.textContent = on ? '音：オン' : '音：オフ'; snd.setAttribute('aria-pressed', on); }; lab();
    snd.onclick = () => { on = !on; store.set('sound', on ? 'on' : 'off'); lab(); sound ??= startSound(); sound.set(on); };
    const first = (e) => { if (e.target === snd) return; if (on && !sound) { sound = startSound(); sound.set(true); } }; addEventListener('pointerup', first); addEventListener('keydown', first);
    hintT = setTimeout(() => $('#hint').classList.add('off'), 9000);
    // つなぎ口（向きは「ステージの外へ出る向き」。yaw=0 が -z）
    const anchors = { south: { x: .15, z: 40, yaw: Math.PI - .06, width: 1.9 }, north: { x: -14, z: -120, yaw: -.13, width: 1.28 }, west: { x: -50, z: -58, yaw: .71, width: 1.2 } }; for (const a of Object.values(anchors)) a.y = +hAt(a.x, a.z).toFixed(3);
    window.VINEYARD = { paths: PATHS, P, go, draw, update, R, scene, cam, world, land, hAt, near, anchors, quality, ROAM, SOUTH, stop() { stopLoop = true; }, info: () => ({ tri: R.info.render.triangles, calls: R.info.render.calls, geo: R.info.memory.geometries, tex: R.info.memory.textures }) };
    if (!Q.has('shot')) requestAnimationFrame((t) => { last = t; frame(t); });
  } catch (e) { console.error(e); $('#load span').textContent = '表示できませんでした：' + e.message; }
})();
$('#q').textContent = '画質：' + (lite ? '軽量' : '標準'); $('#q').onclick = () => { store.set('quality', lite ? 'std' : 'lite'); try { sessionStorage.setItem('fantasyVineyard.pose', JSON.stringify({ x: P.x, z: P.z, y: P.y, yaw: P.yaw, pitch: P.pitch, art })); } catch { } const u = new URL(location.href); u.searchParams.delete('q'); u.searchParams.delete('view'); location.href === u.href ? location.reload() : location.replace(u); };
if (!/github\.io$|^127\.|^localhost$/.test(location.hostname)) $('#back').hidden = true; // 単体で開いたときは行き先がない
