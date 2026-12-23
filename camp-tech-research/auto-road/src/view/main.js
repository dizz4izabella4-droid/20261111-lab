import * as T from 'three';
import { loadTex, makeMats, patch, U, SUN } from './mats.js';
import { Ground, Far, outer, waters, farRoads } from './ground.js';
import { plantLib } from './plants.js';
import { Scatter } from './scatter.js';
import { Field } from './field.js';
import { Props } from './templates.js';
import { buildSky } from './sky.js';
import { startSound } from './sound.js';
import { MapPanel } from './map.js';
import { Ledger } from '../gen/ledger.js';
import { TILE } from '../gen/world.js';
import { digest } from '../gen/chunk.js';
import * as D from '../gen/demo.js';
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), FC = window.FantasyControls;
const store = { get: (k) => { try { return localStorage.getItem('autoRoad.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('autoRoad.' + k, v); } catch { } } };
const quality = Q.get('q') || store.get('quality') || (FC.mobile ? 'lite' : 'std'), lite = quality === 'lite', RAD = lite ? 2 : 3, EYE = 1.6; // 近景は 5×5 か 7×7 区画
const canvas = $('#c'), R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.setPixelRatio(FC.pixelRatio(lite ? 1.25 : 2)); R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const scene = new T.Scene(); scene.fog = new T.Fog('#ffffff', 1, 2); const cam = new T.PerspectiveCamera(52, 1, .09, 6000); cam.rotation.order = 'YXZ';
const sun = new T.DirectionalLight('#fff0d0', Math.PI * .98), hemi = new T.HemisphereLight('#dfe8ff', '#dcccaa', Math.PI * .86); sun.castShadow = true; { const s = sun.shadow, h = lite ? 22 : 34; s.mapSize.set(lite ? 1024 : 2560, lite ? 1024 : 2560); Object.assign(s.camera, { left: -h, right: h, top: h, bottom: -h, near: 5, far: 190 }); s.bias = -.0005; s.normalBias = .04; s.radius = 2; } scene.add(sun, sun.target, hemi);
U.uR.value = (RAD - .02) * TILE;
let L, mode = Q.get('mode') || 'C', ground, far, scat, field, props, skyAt, sound, roads, wk, ver = 0, pend = new Map(), ready = [], farReady = [], map;
const stat = { chunks: 0, genLate: 0, up: 0, maxUp: 0, peak: 0 };
const P = { x: 0, z: 0, yaw: 0, pitch: -.03, vx: 0, vz: 0, y: 0 }, keys = new Set();

// ── 生成の依頼と受け取り ──
function sendDef() { ver++; wk.postMessage({ def: { ...L.def, plans: undefined }, plans: L.plans, mode, ver }); pend.clear(); ready = ready.filter(c => c.ver === ver); farReady = farReady.filter(c => c.ver === ver); }
function ask(tx, tz, isFar) { const k = (isFar ? 'f' : '') + tx + ',' + tz; if (pend.has(k)) return; pend.set(k, 1); wk.postMessage({ tx, tz, far: isFar, ver, key: k }); }
function askFar(tiles) { const c = [P.x / TILE, P.z / TILE]; tiles.sort((a, b) => Math.hypot(a[0] - c[0], a[1] - c[1]) - Math.hypot(b[0] - c[0], b[1] - c[1])).forEach(([x, z]) => ask(x, z, true)); }
const allTiles = () => { const o = []; for (let z = -17; z < 17; z++) for (let x = -17; x < 17; x++) o.push([x, z]); return o; };
function stream() { // 進む先を優先して頼み、範囲の外は置き場へ戻す
  if (!ver) return;
  const fx = P.x + P.vx * 5, fz = P.z + P.vz * 5, cx = Math.floor(P.x / TILE), cz = Math.floor(P.z / TILE), want = []; for (let j = -RAD; j <= RAD; j++) for (let i = -RAD; i <= RAD; i++) want.push([cx + i, cz + j, Math.hypot((cx + i + .5) * TILE - fx, (cz + j + .5) * TILE - fz)]);
  let n = 0; for (const [x, z] of want.sort((a, b) => a[2] - b[2])) { const k = x + ',' + z, t = ground.tiles.get(k); if (t && !t.old) continue; if (n++ < 3 && pend.size < 6 || !far.done) ask(x, z, false); }
  for (const [k, t] of ground.tiles) if (Math.abs(t.c.tx - cx) > RAD || Math.abs(t.c.tz - cz) > RAD) { ground.remove(k); scat.remove(k); field.dirty(); }
}
function take(budget = 1) { while (budget-- > 0 && ready.length) { const c = ready.shift(), t = performance.now(), cx = Math.floor(P.x / TILE), cz = Math.floor(P.z / TILE); if (Math.abs(c.tx - cx) > RAD || Math.abs(c.tz - cz) > RAD) continue; const k = ground.add(c); scat.add(k, c); field.dirty(); shX = 1e9; stat.chunks++; const d = performance.now() - t; stat.maxUp = Math.max(stat.maxUp, d); stat.peak = Math.max(stat.peak, ground.tiles.size); } for (let i = 0; i < (far.done ? 24 : 400) && farReady.length; i++) far.add(farReady.shift()); if (far.tiles.size >= 34 * 34) far.done = true; if (far.done && !farReady.length && ![...pend.keys()].some(k => k[0] === 'f')) far.flush(false); }
const hAt = (x, z) => ground.h(x, z) ?? L.W.ground(x, z);
// 台帳が変わった：影響した区画だけを作り直す
function apply(box) { // box: null＝全部、または [[x,z,r],…]
  const hit = ([x, z]) => !box || box.some(b => { const X = Math.max(x * TILE, Math.min(b[0], (x + 1) * TILE)), Z = Math.max(z * TILE, Math.min(b[1], (z + 1) * TILE)); return Math.hypot(X - b[0], Z - b[1]) <= b[2]; }), tiles = allTiles().filter(hit); sendDef(); askFar(tiles); for (const t of ground.tiles.values()) if (hit([t.c.tx, t.c.tz])) t.old = true; const pr = props.sync(L.W); roads = farRoads(L.W, roads, scene); stream(); map?.draw(); return { tiles: tiles.length, of: 34 * 34, ...pr }; }
export function boxesOf(ids, plans) { const o = []; for (const id of ids) for (const p of plans.map(q => q[id]).filter(Boolean)) p.pts.forEach((a, i) => { if (i % 5 === 0) o.push([a[0], a[2], 34]); }); return o; }
const app = { get L() { return L; }, get mode() { return mode; }, P, D, boxesOf, apply,
  setLedger(n, box = null) { L = n; map && (map.L = n); return apply(box); },
  keepPlace(fn) { const a = L.locate(P.x, P.z), r = fn(), q = L.resolve(a); if (q) { P.x = q[0]; P.z = q[1]; P.y = hAt(P.x, P.z); } return r; },
  warp(x, z, yaw) { Object.assign(P, { x, z, yaw: yaw ?? P.yaw, vx: 0, vz: 0, pitch: -.03 }); P.y = L.W.walkY(x, z, L.W.ground(x, z)); stream(); },
  onEdge(id, u, back) { const p = L.plans[id]; if (!p) return; const i = Math.round(u * (p.pts.length - 1)), a = p.pts[Math.max(0, i - 2)], b = p.pts[Math.min(p.pts.length - 1, i + 4)], s = back ? -1 : 1; app.warp(p.pts[i][0], p.pts[i][2], Math.atan2(-(b[0] - a[0]) * s, -(b[2] - a[2]) * s)); } };

// ── 歩く・見回す ──
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && e.target === canvas) e.preventDefault(); if (e.code === 'KeyM') map.toggle(); }); addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null, tl = null; const clear = () => { keys.clear(); drag = null; }; addEventListener('blur', clear); document.addEventListener('visibilitychange', () => document.hidden && clear());
const look = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * k)); };
canvas.addEventListener('pointerdown', (e) => { canvas.focus(); hideHint(); if (e.pointerType === 'touch') { if (!tl && e.clientX < innerWidth * .42) { tl = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { } } return; } if (e.button === 0 || e.button === 2) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { if (tl && tl.id === e.pointerId) { look(e.clientX - tl.x, e.clientY - tl.y, .0045); tl.x = e.clientX; tl.y = e.clientY; } return; } if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, .0030); drag = { x: e.clientX, y: e.clientY }; } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, (e) => { if (tl && tl.id === e.pointerId) tl = null; if (e.pointerType !== 'touch') drag = null; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let hintT = 0; const hideHint = () => { clearTimeout(hintT); hintT = setTimeout(() => $('#hint').classList.add('off'), 3000); };
const ROAM = 16, hits = []; let solidAt = [1e9, 0];
function collide(p) {
  if (Math.hypot(p.x - solidAt[0], p.z - solidAt[1]) > 3) { solidAt = [p.x, p.z]; hits.length = 0; const add = (s, x, z, X, Z, r) => { if (Math.min(Math.abs(x - p.x), Math.abs(X - p.x)) < 9 && Math.min(Math.abs(z - p.z), Math.abs(Z - p.z)) < 9) hits.push([x, z, X, Z, r]); }; for (const t of ground.tiles.values()) { if (Math.abs((t.c.tx + .5) * TILE - p.x) > 26 || Math.abs((t.c.tz + .5) * TILE - p.z) > 26) continue; const s = t.c.solids; for (let i = 0; i < s.length; i += 5) add(0, s[i], s[i + 1], s[i + 2], s[i + 3], s[i + 4]); } for (const s of props.solids(p.x, p.z)) add(0, ...s); }
  for (let it = 0; it < 3; it++) for (const [ax, az, bx, bz, r] of hits) { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l)) : 0, X = p.x - ax - dx * t, Z = p.z - az - dz * t, d = Math.hypot(X, Z), r1 = r + .27; if (d < r1 && d > 1e-6) { p.x += X / d * (r1 - d); p.z += Z / d * (r1 - d); } }
}
function roamOk(x, z) { const W = L.W, q = W.index.near(x, z); if (W.index.deck(x, z) != null) return true; const g = hAt(x, z); if (g < W.water(x, z) - .15) return false; if (W.def.nodes.some(n => Math.hypot(x - n.x, z - n.z) < n.r + 4)) return true; return !!q && q.d < ROAM; }
const yAt = (x, z) => L.W.walkY(x, z, hAt(x, z));
function update(dt) {
  const c = FC.read(canvas, dt, {}); let x = c.x, z = c.z; const K = (a, b) => (keys.has(a) || keys.has(b)) ? 1 : 0; x += K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'); z += K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown'); const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; } if (c.lookX || c.lookY) look(c.lookX, c.lookY, .0045); if (n > 0) { hideHint(); auto = null; }
  if (auto) auto(dt); const sp = K('ShiftLeft', 'ShiftRight') ? 5.6 : 2.6, s = Math.sin(P.yaw), o = Math.cos(P.yaw), tx = (x * o - z * s) * sp, tz = (-x * s - z * o) * sp, k = 1 - Math.exp(-dt * 9); if (!auto) { P.vx += (tx - P.vx) * k; P.vz += (tz - P.vz) * k; } if (!auto && !n && Math.hypot(P.vx, P.vz) < .01) P.vx = P.vz = 0;
  const l = Math.hypot(P.vx, P.vz) * dt, m = Math.max(1, Math.ceil(l / .1)); const free = roamOk(P.x, P.z); if (l > 0) for (let i = 0; i < m; i++) { const ox = P.x, oz = P.z; P.x += P.vx * dt / m; P.z += P.vz * dt / m; collide(P); if (free && !roamOk(P.x, P.z)) { if (roamOk(P.x, oz)) P.z = oz; else if (roamOk(ox, P.z)) P.x = ox; else { P.x = ox; P.z = oz; } } } P.y += (yAt(P.x, P.z) - P.y) * (1 - Math.exp(-dt * 14));
}
let auto = null; app.walk = (id, back, speed = 2.6, done) => { // 道に沿って自動で歩く（確認用）
  const p = L.plans[id], N = p.pts.length - 1; let s = 0; const S = p.S, T0 = S[N], pt = (v) => { v = Math.max(0, Math.min(T0, back ? T0 - v : v)); let i = 1; while (i < N && S[i] < v) i++; const t = (v - S[i - 1]) / (S[i] - S[i - 1]); return [p.pts[i - 1][0] + (p.pts[i][0] - p.pts[i - 1][0]) * t, p.pts[i - 1][2] + (p.pts[i][2] - p.pts[i - 1][2]) * t]; }; app.onEdge(id, back ? 1 : 0, back); auto = (dt) => { s += speed * dt; const a = pt(s), b = pt(s + 5.5), dx = a[0] - P.x, dz = a[1] - P.z, d = Math.hypot(dx, dz) || 1, v = Math.min(speed * 1.6, d / dt); P.vx = dx / d * v; P.vz = dz / d * v; const y = Math.atan2(-(b[0] - P.x), -(b[1] - P.z)); P.yaw += Math.atan2(Math.sin(y - P.yaw), Math.cos(y - P.yaw)) * Math.min(1, dt * 1.6); P.pitch += (-.03 - P.pitch) * dt; if (s > T0) { auto = null; P.vx = P.vz = 0; done?.(); } }; }; app.stopWalk = () => { auto = null; };
function resize() { const w = innerWidth, h = innerHeight, a = w / h; if (canvas._w !== w || canvas._h !== h) { R.setSize(w, h, false); canvas._w = w; canvas._h = h; } cam.aspect = a; cam.fov = a >= 1.2 ? 52 : Math.min(70, 52 * (1 + (1.2 - a) * .55)); cam.updateProjectionMatrix(); map?.draw(); } addEventListener('resize', resize);
let shX = 1e9, shZ = 1e9; const V0 = new T.Vector3(); function shadows() { const h = lite ? 13 : 22, x = P.x - Math.sin(P.yaw) * h, z = P.z - Math.cos(P.yaw) * h; if (Math.hypot(x - shX, z - shZ) < (lite ? 7 : 9)) return; shX = x; shZ = z; V0.set(x, hAt(x, z), z); sun.target.position.copy(V0); sun.position.copy(V0).addScaledVector(SUN, 95); sun.target.updateMatrixWorld(); R.shadowMap.needsUpdate = true; }
let last = 0, tt = 0, stopLoop = false, fN = 0, fT = 0, sT = 0;
function step(dt) { tt += dt; update(dt); if ((sT += dt) > .2) { sT = 0; stream(); if (sound) { const [T0, M, K] = L.W.climate(P.x, P.z), [d, , w] = L.W.river(P.x, P.z), [l] = L.W.lakeD(P.x, P.z); sound.at(tt, { T: T0, cv: L.W.cover(P.x, P.z, T0, M, K), wd: Math.min(d - w, l) }); } } take(1); props.update(P.x, P.z, 1); }
function frame(now) { if (stopLoop) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const raw = (now - last) / 1000; last = now; step(Math.min(.05, raw)); draw(tt); fN++; fT += raw; if (fT > 1) { if (Q.has('fps')) $('#fps').textContent = `${(fN / fT).toFixed(0)}fps ${R.info.render.calls}draw ${(R.info.render.triangles / 1e3).toFixed(0)}k`; fN = fT = 0; map?.here(); } }
function draw(t) { U.uT.value = t; U.uP.value.set(P.x, P.y, P.z); cam.position.set(P.x, P.y + EYE, P.z); cam.rotation.set(P.pitch, P.yaw, 0); cam.updateMatrixWorld(); field.update(cam.position); scat.update(cam, P.yaw); skyAt(t); shadows(); R.render(scene, cam); }
const settle = async () => { for (let i = 0; i < 4000; i++) { stream(); take(3); props.update(P.x, P.z, 3); far.done && far.flush(true); if (far.done && !pend.size && !ready.length && !farReady.length && !far.dirtyMac.size && ground.tiles.size >= (RAD * 2 + 1) ** 2 && ![...ground.tiles.values()].some(t => t.old) && !props.update(P.x, P.z, 9)) return true; await new Promise(r => setTimeout(r, 4)); } return false; };

const makeLedger = (m) => D.build(Ledger, m); app.make = makeLedger; app.Ledger = Ledger;
app.setMode = (m) => { mode = m; app.setLedger(makeLedger(m)); $('#mode').value = m; };
(async () => {
  try {
    const say = async (t) => { $('#load span').textContent = t; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); }; resize(); await say('街道を引いています'); L = makeLedger(mode); const tx = await loadTex(window.ROAD_TEX), mats = makeMats(tx); mats.farTree = patch(new T.MeshLambertMaterial({ vertexColors: true }), { wrap: .42 });
    await say('木を育てています'); const lib = plantLib(lite); ground = new Ground(scene, tx, R, lite); far = new Far(scene, lib, mats, lite); ground.far = far; scat = new Scatter(scene, lib, mats, lite); field = new Field(scene, ground, lite); props = new Props(scene, mats, lib, lite); skyAt = buildSky(scene, tx, lite); outer(scene, L.W, lite); waters(scene, L.W);
    wk = new Worker(URL.createObjectURL(new Blob([window.ROAD_WORKER], { type: 'text/javascript' }))); wk.onmessage = ({ data: c }) => { if (c.skip) { if (c.ver === ver) pend.delete(c.skip); return; } if (c.ver !== ver) return; pend.delete((c.far ? 'f' : '') + c.tx + ',' + c.tz); (c.far ? farReady : ready).push(c); }; wk.onerror = (e) => console.error('worker', e.message);
    const at = (Q.get('at') || 'E1:0.06').split(':'); app.onEdge(at[0], +at[1], at[2] === 'back'); sendDef(); stream(); askFar(allTiles()); props.sync(L.W); roads = farRoads(L.W, null, scene); await say('景色を並べています'); await settle(); R.compile(scene, cam);
    map = new MapPanel(app, $('#map')); app.map = map; app.far = far; Object.assign(app, { R, scene, cam, ground, scat, field, props, stat, step, draw, settle, digest, stream, take, hAt, yAt, roamOk, quality, stop() { stopLoop = true; }, info: () => ({ tri: R.info.render.triangles, calls: R.info.render.calls, geo: R.info.memory.geometries, tex: R.info.memory.textures }) }); window.ROAD = app;
    draw(0); $('#load').classList.add('off'); document.body.classList.add('ready'); const snd = $('#snd'); let on = store.get('sound') !== 'off'; const lab = () => { snd.textContent = on ? '音：オン' : '音：オフ'; snd.setAttribute('aria-pressed', on); }; lab(); snd.onclick = () => { on = !on; store.set('sound', on ? 'on' : 'off'); lab(); sound ??= startSound(); sound.set(on); }; const first = (e) => { if (e.target === snd) return; if (on && !sound) { sound = startSound(); sound.set(true); } }; addEventListener('pointerup', first); addEventListener('keydown', first);
    $('#mapb').onclick = () => map.toggle(); $('#mode').value = mode; $('#mode').onchange = (e) => { app.setMode(e.target.value); canvas.focus(); }; hintT = setTimeout(() => $('#hint').classList.add('off'), 9000); if (Q.has('map')) map.toggle(true); if (!Q.has('shot')) requestAnimationFrame((t) => { last = t; frame(t); });
  } catch (e) { console.error(e); $('#load span').textContent = '表示できませんでした：' + e.message; }
})();
$('#q').textContent = '画質：' + (lite ? '軽量' : '標準'); $('#q').onclick = () => { store.set('quality', lite ? 'std' : 'lite'); const u = new URL(location.href); u.searchParams.delete('q'); location.href === u.href ? location.reload() : location.replace(u); };
if (!/github\.io$|^127\.|^localhost$/.test(location.hostname)) $('#back').hidden = true;
