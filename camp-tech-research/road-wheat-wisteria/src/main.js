import * as T from 'three';
import * as WM from 'wheat:mats'; import * as WL from 'wheat:land'; import { buildWorld } from 'wheat:world'; import { Field as WField } from 'wheat:field'; import { buildSky } from 'wheat:sky'; import { startSound as windSound } from 'wheat:sound';
import * as RM from 'road:mats'; import * as RL from 'road:land'; import { Field as RField } from 'road:field';
import * as CM from 'court:mats'; import * as X from 'court:extras'; import { startSound as courtSound } from 'court:sound';
import { YAW, COURT, PORT_W, c2w, w2c, padD } from './frame.js'; import { ROAD, LEN, near as nearRoad, off, at as along } from './design.js'; import { ss, lerp } from 'gen:util';
import { pack, build, revive, Group, warm } from './stream.js'; import { makeMap } from './map.js';
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), FC = window.FantasyControls;
const store = { get: (k) => { try { return localStorage.getItem('campRoadWW.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('campRoadWW.' + k, v); } catch { } } };
const quality = Q.get('q') || store.get('quality') || (FC.mobile ? 'lite' : 'std'), lite = quality === 'lite';

const canvas = $('#c'), R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(FC.pixelRatio(lite ? 1.25 : 2)); R.toneMapping = T.NeutralToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.autoClear = false; R.info.autoReset = false;
// 空・麦・街道・中庭・中庭の遠景を別々の場面にし、同じ奥行きの上へ順に描く。中庭だけは自分の座標のまま、カメラを移して描く
const sS = new T.Scene(), sW = new T.Scene(), sR = new T.Scene(), sC = new T.Scene(), sB = new T.Scene(); sW.fog = new T.Fog('#ffffff', 1, 2); sR.fog = sW.fog; sC.fog = new T.Fog('#c9defa', 38, 330); sB.fog = sC.fog;
const cam = new T.PerspectiveCamera(50, 1, .08, 6000), camC = new T.PerspectiveCamera(50, 1, .08, 6000); cam.rotation.order = camC.rotation.order = 'YXZ';
const LW = { sun: ['#fff0d0', Math.PI * .98], sky: ['#dfe8ff', '#dcccaa', Math.PI * .86] }, LC = { sun: ['#fff0d2', Math.PI * .80], sky: ['#e2e2ff', '#ffe3c4', Math.PI * .73] }; // それぞれの原本 main.js の光
const light = (scene, L, h, size, far, b, nb, rad) => { const s = new T.DirectionalLight(...L.sun), a = new T.HemisphereLight(...L.sky); s.castShadow = true; s.shadow.mapSize.set(size, size); Object.assign(s.shadow.camera, { left: -h, right: h, top: h, bottom: -h, near: 5, far }); s.shadow.bias = b; s.shadow.normalBias = nb; s.shadow.radius = rad; scene.add(s, s.target, a); return { s, a, x: 1e9, z: 1e9, h }; };
const hw = lite ? 20 : 30, lW = light(sW, LW, hw, lite ? 1024 : 2560, 170, -.0005, .035, 2), lR = light(sR, LW, hw, lite ? 1024 : 2560, 170, -.0005, .035, 2), lC = light(sC, LC, 15, lite ? 1536 : 3072, 80, -.0004, .025, 2.2); { const b = light(sB, LC, 1, 16, 10, 0, 0, 1); b.s.castShadow = false; b.s.position.copy(CM.SUN).multiplyScalar(40); }

// 空気：中庭の材質は、遠くから見る間は麦側の空気遠近、近づくにつれ原本の霧へ
const K = { value: 0 }, SCw = new T.Vector3(CM.SUN.x * Math.cos(YAW) + CM.SUN.z * Math.sin(YAW), CM.SUN.y, -CM.SUN.x * Math.sin(YAW) + CM.SUN.z * Math.cos(YAW)), uYaw = { value: new T.Vector2(Math.cos(YAW), Math.sin(YAW)) };
Object.assign(WM.U, { uK: K, uSC: { value: SCw } }); Object.assign(RM.U, { uCY: uYaw, uCO: { value: new T.Vector2(COURT.x, COURT.z) } }); Object.assign(CM.U, { uAirK: K, uYaw });
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vOff; varying float vFD; uniform vec2 uYaw;\n#endif';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvOff = transpose(mat3(viewMatrix))*mvPosition.xyz; vFD = -mvPosition.z; if (uYaw.x != 0. || uYaw.y != 0.) vOff.xz = vec2(vOff.x*uYaw.x + vOff.z*uYaw.y, -vOff.x*uYaw.y + vOff.z*uYaw.x);\n#endif';
T.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vOff; varying float vFD; uniform float uAirK;\n${WM.AIR}\n#endif`;
T.ShaderChunk.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb = uAirK >= 1. ? mix(gl_FragColor.rgb, vec3(.7882,.8706,.9804), smoothstep(38.,330.,vFD)) : mix(haze(gl_FragColor.rgb, vOff), mix(gl_FragColor.rgb, vec3(.7882,.8706,.9804), smoothstep(38.,330.,vFD)), uAirK);\n#endif';
const airify = (m, k, tag) => { m.onBeforeCompile = (s) => { s.uniforms.uAirK = k; s.uniforms.uYaw = uYaw; }; m.customProgramCacheKey = () => 'air' + tag; };

let land, world, wField, rField, skyAt, skyDome, cloudsW, cloudsC, tx, texC, matR, matC, rland, cW, bW, dW, townSolids = [], roadSolids = [], fountain = new T.Vector3(), handed = null, stats = { road: 'まだ', town: 'まだ' };
const G = {}; // 小分けの組
const step = async (t) => { $('#load span').textContent = t; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };

// ── 立ち位置 ──（世界座標＝麦の座標。中庭では自分の座標へ移す）
const inn = (a, b) => { const [x, z] = c2w(a, b); return [x, z]; };
const VIEWS = { wheat: [0, 0, 0, -.0899], north: [26.4, -124, -.10, -.02], port: [27.3, -143, .10, -.03], valley: [...off(62, 0), .02, 0], rise: [...off(118, .2), -.12, -.02], gate: [...off(226, 0), .02, .03], street: [...inn(-5.0, -28.2), Math.PI + .15 + YAW, .10], court: [...inn(0, 0), 28.2 * Math.PI / 180 + YAW, .063], out: [...inn(-6.4, -36), YAW + .05, .02] };
const P = { x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, y: 0 }, keys = new Set(); let where = { zone: 'wheat', s: -1, inside: false, k: 0 };
function locate() { const [a, b] = w2c(P.x, P.z), n = nearRoad(P.x, P.z), town = b > -44.5 && padD(P.x, P.z) < 8; const s = town ? LEN + 44.5 + b : P.z > -146 && n.s < 8 ? -Math.hypot(P.x - PORT_W.x, P.z - PORT_W.z) : n.s; where = { zone: town ? 'town' : s < 6 ? 'wheat' : 'road', s, a, b, d: n.d, inside: town && b > -16.45, k: town ? 1 : ss(96, 222, s) }; return where; }
const groundY = (x, z) => where.zone === 'town' ? COURT.y : rland && z < -152.6 ? RL.hAt(x, z) : WL.hAt(x, z);
const go = (n) => { const v = Array.isArray(n) ? n : VIEWS[n] || VIEWS.north; Object.assign(P, { x: v[0], z: v[1], yaw: v[2], pitch: v[3] ?? 0, vx: 0, vz: 0 }); locate(); P.y = groundY(P.x, P.z); fov = 0; };
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', async () => { go(b.dataset.go); await ready(); canvas.focus(); }));
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && e.target === canvas) e.preventDefault(); if (e.code === 'KeyR') go('north'); if (e.code === 'KeyM') $('#m').click(); });
addEventListener('keyup', (e) => keys.delete(e.code)); let drag = null, tl = null; const clear = () => { keys.clear(); drag = null; }; addEventListener('blur', clear); document.addEventListener('visibilitychange', () => document.hidden && clear());
const look = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * k)); };
canvas.addEventListener('pointerdown', (e) => { canvas.focus(); hideHint(); if (e.pointerType === 'touch') { if (!tl && e.clientX < innerWidth * .42) { tl = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { } } return; } if (e.button === 0 || e.button === 2) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { if (tl && tl.id === e.pointerId) { look(e.clientX - tl.x, e.clientY - tl.y, .0045); tl.x = e.clientX; tl.y = e.clientY; } return; } if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, .0030); drag = { x: e.clientX, y: e.clientY }; } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, (e) => { if (tl && tl.id === e.pointerId) tl = null; if (e.pointerType !== 'touch') drag = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let hintT = 0; const hideHint = () => { clearTimeout(hintT); hintT = setTimeout(() => $('#hint').classList.add('off'), 3500); };
// ── ぶつかり ──
const push = (p, L, near) => { for (const [ax, az, bx, bz, r] of L) { if (Math.abs(ax - p.x) > near) continue; const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l)) : 0, X = p.x - ax - dx * t, Z = p.z - az - dz * t, d = Math.hypot(X, Z), R1 = r + .27; if (d < R1 && d > 1e-6) { p.x += X / d * (R1 - d); p.z += Z / d * (R1 - d); } } };
const roam = (s) => lerp(11, 1.9, ss(LEN - 18, LEN - 1, s));
const ends = () => rland ? [0, LEN] : [0, 3];
function fence(p) { // 歩ける幅：麦の道から15m（原本どおり）、街道から11m、街の口は道幅
  const n = nearRoad(p.x, p.z), lr = rland ? roam(n.s) : 0; if (n.d <= lr && rland) return; let m = 1e9, q = null; for (const c of WL.PATHS) for (const a of c.pts) { if (a.z < -147 && rland) continue; const d = (a.x - p.x) ** 2 + (a.z - p.z) ** 2; if (d < m) { m = d; q = a; } } m = Math.sqrt(m); const lim = 15; if (m <= lim) return; if (rland && n.d - lr < m - lim) { p.x = n.p[0] + (p.x - n.p[0]) / n.d * lr; p.z = n.p[2] + (p.z - n.p[2]) / n.d * lr; } else { p.x = q.x + (p.x - q.x) / m * lim; p.z = q.z + (p.z - q.z) / m * lim; }
}
const cp = { x: 0, z: 0 }; let hits = 0;
function collide(p) { for (let it = 0; it < 3; it++) { if (p.z > -190) push(p, world.solids, 12); if (rland && p.z < -140 && p.z > -390) push(p, roadSolids, 12); if (townSolids.length && p.z < -290) { [cp.x, cp.z] = w2c(p.x, p.z); push(cp, townSolids, 60); [p.x, p.z] = c2w(cp.x, cp.z); } } const [, b] = w2c(p.x, p.z); if (!(b > -44.5 && padD(p.x, p.z) < 8)) fence(p); }
function update(dt) {
  const c = FC.read(canvas, dt, {}); let x = c.x, z = c.z; const K1 = (a, b) => (keys.has(a) || keys.has(b)) ? 1 : 0; x += K1('KeyD', 'ArrowRight') - K1('KeyA', 'ArrowLeft'); z += K1('KeyW', 'ArrowUp') - K1('KeyS', 'ArrowDown'); const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; }
  if (c.lookX || c.lookY) look(c.lookX, c.lookY, .0045); if (c.reset) go('north'); if (n > 0) hideHint(); locate();
  const crop = where.zone === 'wheat' ? land.at(P.x, P.z)[1] / 255 : rland && where.zone === 'road' ? rland.at(P.x, P.z)[1] / 255 : 0, k = where.k, sp = (K1('ShiftLeft', 'ShiftRight') ? lerp(5.2, 3.6, k) : lerp(2.5, 2.1, k)) * (1 - .35 * crop), s = Math.sin(P.yaw), o = Math.cos(P.yaw), tX = (x * o - z * s) * sp, tZ = (-x * s - z * o) * sp, e = 1 - Math.exp(-dt * 9);
  P.vx += (tX - P.vx) * e; P.vz += (tZ - P.vz) * e; if (!n && Math.hypot(P.vx, P.vz) < .01) P.vx = P.vz = 0;
  const L = Math.hypot(P.vx, P.vz) * dt, m = Math.max(1, Math.ceil(L / .1)); if (L > 0) for (let i = 0; i < m; i++) { P.x += P.vx * dt / m; P.z += P.vz * dt / m; collide(P); } locate(); P.y += (groundY(P.x, P.z) - P.y) * (1 - Math.exp(-dt * 14));
}
let fov = 0; function resize() { const w = innerWidth, h = innerHeight, a = w / h, f = lerp(50, 48.3, where.k); if (canvas._w !== w || canvas._h !== h) { R.setSize(w, h, false); canvas._w = w; canvas._h = h; } const old = a >= 1.2 ? f : Math.min(70, f * (1 + (1.2 - a) * .62)), v = lerp(old, a >= 1 ? f : Math.min(72, f * (1 + (1 - a) * .75)), where.k); for (const c of [cam, camC]) { c.aspect = a; c.fov = v; c.updateProjectionMatrix(); } fov = f; }
addEventListener('resize', () => { fov = 0; resize(); });

// ── 描く ──
const V0 = new T.Vector3(), V1 = new T.Vector3(), col = [new T.Color(), new T.Color()];
function shadow(l, x, z, y, sun, far, move) { if (Math.hypot(x - l.x, z - l.z) < move) return false; l.x = x; l.z = z; V0.set(x, y, z); l.s.target.position.copy(V0); l.s.position.copy(V0).addScaledVector(sun, far); l.s.target.updateMatrixWorld(); return true; }
let cMode = '';
function shadowC() { // 中庭の中では原本と同じ固定の影。外では歩く場所に合わせる
  if (where.inside) { if (cMode === 'in') return false; cMode = 'in'; lC.h = 0; Object.assign(lC.s.shadow.camera, { left: -14, right: 14, top: 15, bottom: -15 }); lC.s.shadow.camera.updateProjectionMatrix(); lC.x = 1e9; return shadow(lC, -4, -11, 0, CM.SUN, 40, 0); }
  if (padD(P.x, P.z) > 45) return false; if (cMode !== 'out') { cMode = 'out'; Object.assign(lC.s.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26 }); lC.s.shadow.camera.updateProjectionMatrix(); lC.x = 1e9; } const y = P.yaw - YAW; return shadow(lC, where.a - Math.sin(y) * 14, Math.min(where.b - Math.cos(y) * 14, 4), 0, CM.SUN, 40, 7);
}
function gateRect() { // 門の開口が画面のどこに見えるか
  let x0 = 1, x1 = -1, y0 = 1, y1 = -1, back = 0; for (const x of [-4.2, -1.9]) for (const y of [-.02, 3.45]) for (const z of [-16, -16.95]) { V1.set(x, y, z).applyMatrix4(camC.matrixWorldInverse); if (V1.z > -.1) { back++; continue; } V1.applyMatrix4(camC.projectionMatrix); x0 = Math.min(x0, V1.x); x1 = Math.max(x1, V1.x); y0 = Math.min(y0, V1.y); y1 = Math.max(y1, V1.y); } if (back === 8) return null; if (back) return (Math.cos(P.yaw - YAW) < 0) === where.inside ? null : [-1, -1, 1, 1]; /* 門のすぐ近く・通り抜け中は、向いている側の景色を全面に描く */ x0 = Math.max(-1, x0); x1 = Math.min(1, x1); y0 = Math.max(-1, y0); y1 = Math.min(1, y1); return x1 > x0 && y1 > y0 ? [x0, y0, x1, y1] : null;
}
const SMALL = /^(rac\d|sprig\d|white2?|violet|rose|hydr|petal|lav|ivy\d|bush)$/;
function lod() { // 遠いものは軽い形へ、見えない小物は描かない
  const c = cam.position, d2 = (m, p) => Math.hypot(m.userData.c.x - p.x, m.userData.c.z - p.z) - m.userData.r;
  for (const m of G.road?.meshes || []) if (m.userData.live) { const d = d2(m, c); if (m.userData.lo) m.geometry = d > (m.geometry === m.userData.lo ? 26 : 29) ? m.userData.lo : m.userData.hi; m.visible = /^(daisy|yellow|pink|lace|lupin)/.test(m.name) ? d < (lite ? 24 : 38) : m.name === 'stone' ? d < (lite ? 90 : 150) : true; }
  const cast = !!G.town?.done && !where.inside && padD(P.x, P.z) < 60; for (const m of casters) m.visible = cast; if (cast !== lod.cast) { lod.cast = cast; lR.x = 1e9; } for (const m of G.town?.meshes || []) if (m.userData.live) { const d = m.userData.c.distanceTo(camC.position) - Math.min(4, m.userData.r); if (m.userData.lo) m.geometry = d > (m.geometry === m.userData.lo ? 9.2 : 10.2) ? m.userData.lo : m.userData.hi; m.visible = where.inside ? true : SMALL.test(m.name) ? d2(m, camC.position) < (m.userData.c.z > -14 ? 34 : lite ? 60 : 95) : true; }
}
function draw(t) { // 中庭の中では街道を、街路では中庭の遠景を、門から見える枠の広さだけ描く（どちら側から見ても門の向こうが変わらない）
  const k = where.k; K.value = k; if (Math.abs(fov - lerp(50, 48.3, k)) > .02) resize(); R.toneMappingExposure = lerp(1, 1.05, k); for (const U of [WM.U, RM.U, CM.U]) U.uT.value = t; for (const U of [WM.U, RM.U]) U.uP.value.set(P.x, P.y, P.z);
  lR.s.intensity = lerp(LW.sun[1], LC.sun[1], k); lR.a.intensity = lerp(LW.sky[2], LC.sky[2], k); lR.a.color.set(LW.sky[0]).lerp(col[0].set(LC.sky[0]), k); lR.a.groundColor.set(LW.sky[1]).lerp(col[1].set(LC.sky[1]), k);
  const eye = lerp(1.6, 1.55, k); cam.position.set(P.x, P.y + eye, P.z); cam.rotation.set(P.pitch, P.yaw, 0); cam.updateMatrixWorld(); camC.position.set(where.a, P.y + eye - COURT.y, where.b); camC.rotation.set(P.pitch, P.yaw - YAW, 0); camC.updateMatrixWorld(); camC.matrixWorldInverse.copy(camC.matrixWorld).invert();
  for (const s of world.sails) s.children.forEach(c => { c.rotation.z = s.userData.p + t * s.userData.v; }); wField.update(cam.position); rField?.update(cam.position); world.flora.update(cam.position); skyAt(t); if (cloudsC) { cloudsC.position.copy(cam.position); cloudsC.visible = k > 0; cloudsC.children.forEach(c => { c.material.opacity = c.userData.o * k; }); } cloudsW.visible = k < 1; lod(); const town = G.town?.live.size; if (town) X.tick(t);
  R.info.reset(); R.setScissorTest(false); R.clear(); const h = lite ? 13 : 20, x = P.x - Math.sin(P.yaw) * h, z = P.z - Math.cos(P.yaw) * h;
  const outer = (still) => { if (!still && shadow(lW, x, z, WL.hAt(x, z), WM.SUN, 85, lite ? 7 : 9)) R.shadowMap.needsUpdate = true; R.render(sW, cam); if (rland) { if (!still && shadow(lR, x, z, WL.hAt(x, z), WM.SUN, 85, lite ? 7 : 9)) R.shadowMap.needsUpdate = true; R.render(sR, cam); } };
  R.render(sS, cam); const g = town && where.zone === 'town' ? gateRect() : null; if (where.inside) R.render(sB, camC); else outer(); { if (g) { const w = innerWidth, H = innerHeight, X0 = Math.floor((g[0] + 1) / 2 * w), Y0 = Math.floor((g[1] + 1) / 2 * H), W1 = Math.max(1, Math.ceil((g[2] + 1) / 2 * w) - X0), H1 = Math.max(1, Math.ceil((g[3] + 1) / 2 * H) - Y0); R.setScissor(X0, Y0, W1, H1); R.setScissorTest(true); R.setViewport(X0, Y0, W1, H1); cam.setViewOffset(w, H, X0, H - Y0 - H1, W1, H1); R.clearDepth(); R.render(sS, cam); if (where.inside) outer(true); else { camC.setViewOffset(w, H, X0, H - Y0 - H1, W1, H1); R.render(sB, camC); camC.clearViewOffset(); } cam.clearViewOffset(); R.setViewport(0, 0, w, H); R.setScissorTest(false); } }
  if (town) { if (shadowC()) R.shadowMap.needsUpdate = true; R.render(sC, camC); } R.shadowMap.needsUpdate = false; draw.gate = g;
}

// ── 小分け先読み ──
const LOAD = { road: -40, town: -70, free: 0 }; // 麦の中での境目（z）。先へ進むと順に読み、戻ると描画側の記憶を放す
const hand = []; let busy = 0, quads = null, casters = [], texQ = []; /* 戻ってきたとき、画像を1コマに1枚ずつ送り直す */ async function loadRoad() { stats.road = '作っている'; busy++; const p = await build('road', lite); matR ??= RM.makeMats(tx); hand.push(...p.hand); RL.HGrid.set(p.H); for (const [k, a, n, f, y] of [['uH', p.uH, 300, T.RedFormat, T.HalfFloatType], ['uSplat', p.splat, 1024, T.RGBAFormat, T.UnsignedByteType]]) { const t = new T.DataTexture(a, n, n, f, y); t.magFilter = T.LinearFilter; t.minFilter = k === 'uH' ? T.LinearFilter : T.LinearMipmapLinearFilter; t.generateMipmaps = k !== 'uH'; if (k !== 'uH') t.anisotropy = 8; t.needsUpdate = true; RM.U[k].value = t; R.initTexture(t); await rest(); }
  const at = (x, z) => { const k = RM.REG.s / 1024, i = Math.floor((x - RM.REG.x) / k), j = Math.floor((z - RM.REG.z) / k); return i < 0 || j < 0 || i >= 1024 || j >= 1024 ? [0, 0, 0, 0] : p.splat.subarray((j * 1024 + i) * 4, (j * 1024 + i) * 4 + 4); };
  const mat = RL.landMaterial(tx, WL.MAP.t), tiles = p.tiles.map(q => { const g = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['aPave', 1]]) g.setAttribute(k, new T.BufferAttribute(q[k], n)); g.setIndex(new T.BufferAttribute(q.index, 1)); g.computeBoundingSphere(); const m = new T.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.visible = false; m.userData = { hi: g, c: g.boundingSphere.center, r: g.boundingSphere.radius }; sR.add(m); return m; });
  for (const m of tiles) { m.visible = true; warm(R, sR, cam, m); m.visible = false; await rest(); }
  // 網の目がそろってから、麦の大地の該当マスを抜いて一度に入れ替える
  const ix = dW.geometry.index.array, cut = new Set((quads = p.quads).map(([i, j]) => (j * (p.grid[0] - 1) + i) * 6)), o = new Uint32Array(ix.length - cut.size * 6); let n = 0; for (let i = 0; i < ix.length; i += 6) if (!cut.has(i)) { o.set(ix.subarray(i, i + 6), n); n += 6; } dW.geometry.setIndex(new T.BufferAttribute(o, 1)); roadSolids = p.solids; await rest();
  rField = new RField(sR, { at }, lite); rland = { at }; tiles.forEach(m => { m.visible = true; }); clearWheat(); G.road = new Group('road', sR, cam, revive(p, matR)); G.road.want(true, P.x, P.z); stats.roadMs = p.ms; stats.road = '置いている'; busy--; lR.x = 1e9; }
async function loadTown() { stats.town = '画像を読む'; busy++; texC ??= await CM.loadTex(await pack('court')).then(async t => { for (const v of Object.values(t)) { v.needsUpdate = true; R.initTexture(v); await rest(); } return t; }); stats.town = '作っている'; const p = await build('town', lite);
  if (!matC) { matC = CM.makeMats(texC); const pm = new T.PMREMGenerator(R), s2 = new T.Scene(), d = skyDome.clone(), k0 = K.value; s2.add(d); K.value = 1; matC.glass.envMap = pm.fromScene(s2).texture; K.value = k0; pm.dispose(); airify(matC.glass, K, 'g'); }
  const [mk, mw, mh] = p.mask, t = new T.DataTexture(mk, mw, mh, T.RGBAFormat); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; CM.U.uMask.value = t; townSolids = p.solids; hand.push(...p.hand); fountain.fromArray(p.fountain); const L = revive(p, matC), pet = L.find(m => m.name === 'petal'); await rest();
  X.init(cloudsC = new T.Group(), lite); X.clouds(texC); cloudsC.children.forEach(m => { m.userData.o = m.material.opacity; }); cloudsC.rotation.y = YAW; cloudsC.visible = false; sS.add(cloudsC); X.init(sB, lite); X.hills(); sB.traverse(m => { if (m.isMesh && m.material.isMeshLambertMaterial) airify(m.material, { value: 1 }, 'b'); });
  const n0 = sC.children.length; X.init(sC, lite); X.fountain(fountain); X.petals(matC, pet.geometry); const extra = sC.children.slice(n0); await rest(); G.town = new Group('town', sC, camC, L); G.town.want(true, 0, 0); G.town.extra = extra;
  { const M = new T.Matrix4().makeRotationY(YAW).setPosition(COURT.x, COURT.y, COURT.z), mat = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); for (const m of L) { if (!(m.isInstancedMesh ? m.name === 'clump' && m.userData.c.z < -17 : /^(ashlar|slate|trim|wood|plain)$/.test(m.name))) continue; let q; if (m.isInstancedMesh) { q = new T.InstancedMesh(m.geometry, mat, 0); q.count = m.count; q.instanceMatrix = m.instanceMatrix; q.boundingSphere = m.boundingSphere; } else q = new T.Mesh(m.geometry, mat); q.castShadow = true; q.receiveShadow = false; q.matrixAutoUpdate = false; q.matrix.copy(M); q.visible = false; q.name = 'caster'; sR.add(q); casters.push(q); } } // 街の建物と木の影を、街道側の地面にも落とす（形は共用、色は描かない）
  stats.townMs = p.ms; stats.town = '置いている'; busy--; }
const rest = () => new Promise(r => fast ? setTimeout(r, 0) : requestAnimationFrame(() => setTimeout(r, 0))); let fast = true, started = {};
function clearWheat() { // 街道と街に重なる遠景の茂み・家を片づける
  const m4 = new T.Matrix4(), blob = world.flora.geo.blob, raw = (x, z, b) => z < -146 && (padD(x, z) < 26 || nearRoad(x, z).d < (b && z < -185 ? 42 : 13)), B = []; for (const m of sW.children) if (m.isInstancedMesh) for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); if (raw(m4.elements[12], m4.elements[14], m.geometry === blob)) B.push([m4.elements[12], m4.elements[14]]); } const bad = (x, z) => z < -143 && z > -520 && B.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.6); for (const m of sW.children) { // 1株の一部だけが残らないよう、隣り合う葉の塊もいっしょに外す
    if (m.isInstancedMesh && m.count) { let n = 0; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); if (bad(m4.elements[12], m4.elements[14])) continue; if (n !== i) { m.setMatrixAt(n, m4); if (m.instanceColor) for (let q = 0; q < 3; q++) m.instanceColor.array[n * 3 + q] = m.instanceColor.array[i * 3 + q]; } n++; } if (n !== m.count) { stats.cleared = (stats.cleared || 0) + m.count - n; m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } else if (m.name === 'plain' && m !== dW) { const a = m.geometry.attributes, p = a.position.array, n = p.length / 3; let w = 0; for (let i = 0; i < n; i += 3) { if (padD(p[i * 3], p[i * 3 + 2]) < 34) continue; if (w !== i) for (const q of Object.values(a)) q.array.copyWithin(w * q.itemSize, i * q.itemSize, (i + 3) * q.itemSize); w += 3; } if (w !== n) { m.geometry.setDrawRange(0, w); for (const q of Object.values(a)) q.needsUpdate = true; } } }
}
function stream() { // 毎コマ呼ぶ
  const z = P.z, w = where, onRoad = w.zone !== 'wheat'; if (!started.road && (onRoad || z < LOAD.road)) { started.road = loadRoad().catch(fail); } if (!started.town && G.road && (onRoad || z < LOAD.town)) { started.town = loadTown().catch(fail); }
  if (G.road) G.road.want(onRoad || z < (G.road.on ? LOAD.free : LOAD.road), P.x, P.z); if (G.town) { const on = onRoad || z < (G.town.on ? LOAD.free - 20 : LOAD.town); if (!on && G.town.on) { for (const t of [...Object.values(texC), CM.U.uMask.value]) t.dispose(); stats.freed = (stats.freed || 0) + 1; } if (on && !G.town.on) texQ = stats.freed ? [...Object.values(texC), CM.U.uMask.value] : []; G.town.want(on, w.a, w.b); }
  if (G.wheat) G.wheat.want(!(w.s > (G.wheat.on ? 200 : 170)), P.x, P.z);
  const t0 = performance.now(); let n = 0; if (texQ.length) { do R.initTexture(texQ.pop()); while (fast && texQ.length); if (!fast) return; } for (const g of [G.town, G.road, G.wheat]) { while (g && g.q.length && (n === 0 || fast || performance.now() - t0 < 3)) { g.step(R); n++; if (!fast && performance.now() - t0 > 3) break; } } if (G.road?.done) stats.road = 'そろった'; else if (G.road && !G.road.on) stats.road = '放した'; if (G.town?.done) { stats.town = 'そろった'; lCready(); } else if (G.town && !G.town.on) { stats.town = '放した'; cMode = ''; }
}
let lcr = false; function lCready() { if (!lcr) { lcr = true; cMode = ''; } }
const fail = (e) => { console.error(e); busy = 0; stats.error = e.message; };
async function ready() { // 飛んだ先に必要な組がそろうまで幕を下ろす
  const need = () => { locate(); const r = where.zone !== 'wheat' || P.z < -100; return r && !(G.road?.done && G.town?.done) && !stats.error; }; if (!need()) return; $('#load').classList.remove('off'); fast = true; while (need()) { $('#load span').textContent = '街道と街を置いています'; stream(); await new Promise(r => setTimeout(r, 4)); } fast = false; P.y = groundY(P.x, P.z); $('#load').classList.add('off');
}
let last = 0, tt = 0, stopLoop = false, fN = 0, fT = 0, sound = null, map;
function frame(now) { if (stopLoop) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; tt += dt; update(dt); stream(); draw(tt); map?.tick(P, where, stats); fN++; fT += raw; if (fT > 1) { if (Q.has('fps')) $('#fps').textContent = `${(fN / fT).toFixed(0)}fps ${R.info.render.calls}draw ${(R.info.render.triangles / 1e3).toFixed(0)}k\n街道 ${stats.road}／街 ${stats.town}`; fN = fT = 0; } listen(); }
let ear = ''; function listen() { if (!sound) return; const n = where.k > (ear === 'court' ? .42 : .58) ? 'court' : 'wheat'; if (n !== ear) { ear = n; sound.wheat.set(sound.on && n === 'wheat'); sound.court.set(sound.on && n === 'court'); } sound.wheat.at(tt, (rland && where.zone === 'road' ? rland : land).at(P.x, P.z)[1] / 255, Math.hypot(P.x - 37, P.z + 172)); sound.court.at({ x: where.a, z: where.b }, fountain); }

(async () => {
  try {
    go(Q.get('at') || 'north'); resize(); await step('麦の丘を用意しています'); tx = await WM.loadTex(await pack('wheat')); const mats = WM.makeMats(tx); land = WL.buildLand(lite); WL.landMesh(sW, tx, lite); dW = sW.children.find(m => m.isMesh && m.geometry.index && m.receiveShadow);
    await step('風車を建てています'); world = buildWorld(sW, mats, land, lite); const tmp = new T.Scene(); skyAt = buildSky(tmp, tx, lite); const [a, b, c, d] = [...tmp.children]; skyDome = a; cloudsW = b; sS.add(a, b); sW.add(c, d);
    await step('麦をそよがせています'); wField = new WField(sW, land, lite); const nearKinds = sW.children.filter(m => m.isInstancedMesh && m.boundingSphere && m.geometry !== world.flora.geo.blob && m.geometry !== world.flora.geo.clumpS && m.geometry !== world.flora.geo.clump); nearKinds.forEach(m => { m.userData = { hi: m.geometry, c: m.boundingSphere.center, r: m.boundingSphere.radius }; });
    G.wheat = new Group('wheat', sW, cam, nearKinds); nearKinds.forEach(m => { m.visible = true; m.userData.live = true; G.wheat.live.add(m); }); G.wheat.on = true;
    go(Q.get('at') || 'north'); try { const k = JSON.parse(sessionStorage.getItem('campRoadWW.pose')); sessionStorage.removeItem('campRoadWW.pose'); if (k) go([k.x, k.z, k.yaw, k.pitch]); } catch { }
    await ready(); fast = false; go([P.x, P.z, P.yaw, P.pitch]); draw(0); $('#load').classList.add('off'); document.body.classList.add('ready'); map = makeMap($('#map'), { land: WL, world, go: async (v) => { go(v); await ready(); }, LOAD, town: () => townSolids, road: () => roadSolids, hand, quads: () => rland ? quads : null });
    $('#m').onclick = () => { const on = $('#map').classList.toggle('on'); $('#m').setAttribute('aria-pressed', on); map.show(on); };
    const snd = $('#snd'); let on = store.get('sound') !== 'off'; const lab = () => { snd.textContent = on ? '音：オン' : '音：オフ'; snd.setAttribute('aria-pressed', on); }; lab(); const begin = () => { sound ??= { wheat: windSound(), court: courtSound() }; sound.on = on; ear = ''; if (!on) { sound.wheat.set(false); sound.court.set(false); ear = where.k > .5 ? 'court' : 'wheat'; } };
    snd.onclick = () => { on = !on; store.set('sound', on ? 'on' : 'off'); lab(); begin(); }; const first = (e) => { if (e.target === snd || sound || !on) return; begin(); }; addEventListener('pointerup', first); addEventListener('keydown', first);
    hintT = setTimeout(() => $('#hint').classList.add('off'), 9000);
    window.TRIAL = { P, go, ready, draw, update, stream, locate, collide, R, cam, camC, scenes: { sS, sW, sR, sC, sB }, G, stats, keys, ROAD, LEN, off, along, w2c, c2w, COURT, YAW, groundY, get where() { return where; }, quality, wheatPath: WL.PATHS[0].pts, setFast(v) { fast = v; }, world, solids: () => [roadSolids, townSolids], stop() { stopLoop = true; }, info: () => ({ tri: R.info.render.triangles, calls: R.info.render.calls, geo: R.info.memory.geometries, tex: R.info.memory.textures }) };
    if (!Q.has('shot')) requestAnimationFrame((t) => { last = t; frame(t); });
  } catch (e) { console.error(e); $('#load span').textContent = '表示できませんでした：' + e.message; }
})();
$('#q').textContent = '画質：' + (lite ? '軽量' : '標準'); $('#q').onclick = () => { store.set('quality', lite ? 'std' : 'lite'); try { sessionStorage.setItem('campRoadWW.pose', JSON.stringify({ x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch })); } catch { } const u = new URL(location.href); u.searchParams.delete('q'); u.searchParams.delete('at'); location.href === u.href ? location.reload() : location.replace(u); };
