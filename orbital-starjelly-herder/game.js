import * as THREE from 'three';
import { Player, FLIGHT } from './parts/player.js';
import { Input } from './parts/input.js';
import { TouchControls } from './parts/touch.js';
import { IS_PHONE } from './parts/quality.js';
import { buildMobileSuit, poseMS } from './parts/ms.js';
import { buildFlier, attachFlier, setShownForm, poseFlier } from './parts/flier.js';
import { panelTextures, glowTexture } from './parts/textures.js';
import { ACTIONS, loadKeys, keysLabel } from './parts/keys.js';
import { clamp, damp, rng } from './parts/util.js';

const $ = (id) => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const G = {
  timeLimit: 300,          // 秒
  nestR: 170,              // 巣の半径(m)
  fleeBase: 170, fleeSpeedK: 0.22,   // 怖がる距離 = 170m + 機体の速さ×0.22（巡航300m/s で約236m、ブースト800m/s で約346m）
  flee: 650,               // 逃げる強さ(m/s²)
  wake: 0.9,               // 機体の進む向きへ流される強さ
  scatterFrom: 520,        // この速さ(m/s)より速く近づくと、群れが四方へ散る
  calmMax: 38, panicMax: 185,
  cohesion: 1.0, align: 1.2, contagion: 0.8, sepR: 28, sep: 900, nbR: 230,
  wander: 12, homePull: 1.2, drag: 0.45, worldR: 4300,
  playerR: 7,
};

const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !IS_PHONE, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, IS_PHONE ? 1.25 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02040a);
scene.fog = new THREE.FogExp2(0x02040a, 0.00016);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.5, 30000);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

scene.add(new THREE.HemisphereLight(0xb8d8ff, 0x201810, 1.1));
const sun = new THREE.DirectionalLight(0xfff1dd, 2.2); sun.position.set(0.5, 0.6, 0.85); scene.add(sun);

{
  const r = rng(7), n = 1800, p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); p.set([Math.cos(a) * s * 18000, u * 18000, Math.sin(a) * s * 18000], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfe6ff, size: 1.6, sizeAttenuation: false, fog: false })));
}
{
  const pts = [];
  for (let rr = 500; rr <= 4000; rr += 500) for (let i = 0; i < 96; i++) { const a0 = i / 96 * Math.PI * 2, a1 = (i + 1) / 96 * Math.PI * 2; pts.push(Math.cos(a0) * rr, 0, Math.sin(a0) * rr, Math.cos(a1) * rr, 0, Math.sin(a1) * rr); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; pts.push(Math.cos(a) * 250, 0, Math.sin(a) * 250, Math.cos(a) * 4000, 0, Math.sin(a) * 4000); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1d4058, transparent: true, opacity: 0.55 })));
}
const NEST = V(0, 0, 0);
const nest = new THREE.Group(); scene.add(nest);
const nestWire = new THREE.Mesh(new THREE.IcosahedronGeometry(G.nestR, 2), new THREE.MeshBasicMaterial({ color: 0xffc75a, wireframe: true, transparent: true, opacity: 0.35 }));
const nestCore = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
const nestShell = new THREE.Mesh(new THREE.SphereGeometry(G.nestR, 32, 20), new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }));
nest.add(nestWire, nestCore, nestShell);
const GLOW = glowTexture(128);
{ const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: 0xffc860, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(260); nest.add(s); }

const rocks = [];
{
  const r = rng(20261226), mat = new THREE.MeshStandardMaterial({ color: 0x6c6a66, roughness: 0.95, flatShading: true });
  const spots = [[1500, 150, -1700], [-1800, -250, -900], [900, -400, 1900], [-600, 500, 2300], [2600, 0, 400], [-2700, 300, 1200], [300, 650, -2600], [-1200, -600, -2400]];
  for (let i = 0; i < 22; i++) {
    const base = spots[i % spots.length], rad = 35 + r() * 110;
    const pos = V(base[0] + (r() - 0.5) * 900, base[1] + (r() - 0.5) * 500, base[2] + (r() - 0.5) * 900);
    if (pos.length() < 600) pos.setLength(700 + r() * 300);
    const geo = new THREE.IcosahedronGeometry(rad, 1); const a = geo.attributes.position;
    for (let k = 0; k < a.count; k++) { const f = 0.78 + r() * 0.4; a.setXYZ(k, a.getX(k) * f, a.getY(k) * f, a.getZ(k) * f); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.position.copy(pos); m.rotation.set(r() * 6, r() * 6, r() * 6); scene.add(m);
    rocks.push({ pos, r: rad * 1.05 });
  }
}

const jellies = [];
function makeJellies() {
  jellies.length = 0;
  const r = rng(424242);
  const add = (cx, cy, cz, n, spread, stray) => { for (let i = 0; i < n; i++) jellies.push({ pos: V(cx + (r() - 0.5) * spread, cy + (r() - 0.5) * spread, cz + (r() - 0.5) * spread), vel: V((r() - 0.5) * 20, (r() - 0.5) * 20, (r() - 0.5) * 20), home: V(cx, cy, cz), w: V(), scare: 0, cap: false, capT: 0, stray, ph: r() * 6.28 }); };
  add(950, 200, -1050, 24, 240, false);          // 大きな群れ
  add(-1750, -150, -850, 3, 80, true);           // 迷子（岩のかげ）
  add(950, -320, 1850, 3, 80, true);
  add(-550, 520, 2250, 3, 80, true);
  add(2500, 60, 380, 3, 80, true);
}
makeJellies();
const JN = jellies.length;
const jGeo = new THREE.OctahedronGeometry(6, 0);
const jMesh = new THREE.InstancedMesh(jGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), JN); scene.add(jMesh);
const jGlowPos = new Float32Array(JN * 3), jGlowCol = new Float32Array(JN * 3);
const jGlowGeo = new THREE.BufferGeometry();
jGlowGeo.setAttribute('position', new THREE.BufferAttribute(jGlowPos, 3)); jGlowGeo.setAttribute('color', new THREE.BufferAttribute(jGlowCol, 3));
const jGlow = new THREE.Points(jGlowGeo, new THREE.PointsMaterial({ map: GLOW, size: 46, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
jGlow.frustumCulled = false; scene.add(jGlow);
const C_CALM = new THREE.Color(0.35, 1, 0.9), C_STRAY = new THREE.Color(0.6, 0.75, 1), C_PANIC = new THREE.Color(1, 0.35, 0.7), C_CAP = new THREE.Color(1, 0.82, 0.35);
const _c = new THREE.Color(), _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _s4 = V(1, 1, 1);

const T = { fighter: panelTextures({ size: IS_PHONE ? 256 : 512, seed: 3, base: [232, 234, 238], minPanel: 36, grime: 0.16 }) };
const model = buildMobileSuit(T, 'lead'); attachFlier(model, buildFlier(T, 'lead')); scene.add(model);
const flierModel = model.userData.flier;
const afMark = new THREE.Group();
afMark.add(new THREE.Mesh(new THREE.OctahedronGeometry(2.5, 0), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, wireframe: true })));
{ const ring = new THREE.Mesh(new THREE.TorusGeometry(5, 0.25, 6, 32), new THREE.MeshBasicMaterial({ color: 0x9fe8ff })); ring.rotation.x = Math.PI / 2; afMark.add(ring); }
scene.add(afMark);

const player = new Player();
const input = new Input(canvas);
const isTouch = IS_PHONE || /[?&]touch\b/.test(location.search);
let paused = false;
const touch = isTouch ? new TouchControls({ onPause: () => togglePause() }) : null;
if (touch) input.touch = touch;

const S = { started: false, over: false, t: 0, timing: false, cap: 0, msgT: 0, hitCd: 0, best: null };
try { S.best = JSON.parse(localStorage.getItem('orbFreeFlight01.best') || 'null'); } catch (e) { /* */ }
function resetRun() {
  makeJellies();
  player.reset(); player.pos.set(0, 40, 420); player.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(player.pos, V(950, 200, -1050), V(0, 1, 0)));
  player.vel.copy(player.fwd).multiplyScalar(FLIGHT.cruiseSpeed * player.throttle);
  chase.q.copy(player.quat);
  Object.assign(S, { over: false, t: 0, timing: false, cap: 0, msgT: 0, hitCd: 0 });
}
const chase = { q: new THREE.Quaternion() };

let AC = null;
function chime(f = 880, d = 0.25, v = 0.08) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(v, AC.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d);
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + d);
  } catch (e) { /* */ }
}
function say(t, s = 1.6) { const m = $('msg'); m.textContent = t; m.style.opacity = 1; S.msgT = s; }

const _a = V(), _b = V(), _cen = V(), _al = V(), _sep = V(), _d = V();
function stepJellies(dt) {
  const ps = player.speed, R = G.fleeBase + ps * G.fleeSpeedK;
  const pv = player.vel;
  for (let i = 0; i < JN; i++) {
    const j = jellies[i];
    if (j.cap) {   // 巣の中：ゆっくり回る
      j.capT += dt; _d.copy(j.pos).sub(NEST);
      const rr = _d.length(), want = G.nestR * 0.55;
      _a.set(-_d.z, 0, _d.x).setLength(14).addScaledVector(_d, (want - rr) / Math.max(rr, 1) * 0.8);
      j.vel.lerp(_a, 1 - Math.exp(-1.5 * dt)); j.pos.addScaledVector(j.vel, dt); j.scare = damp(j.scare, 0, 3, dt); continue;
    }
    _cen.set(0, 0, 0); _al.set(0, 0, 0); _sep.set(0, 0, 0); let n = 0, ns = 0;
    for (let k = 0; k < JN; k++) {
      if (k === i) continue; const o = jellies[k]; if (o.cap) continue;
      _d.copy(j.pos).sub(o.pos); const dd = _d.lengthSq();
      if (dd < G.nbR * G.nbR) { _cen.add(o.pos); _al.add(o.vel); ns += o.scare; n++; if (dd < G.sepR * G.sepR) _sep.addScaledVector(_d, 1 / Math.max(dd, 4)); }
    }
    _a.set(0, 0, 0);
    if (n) { _cen.divideScalar(n).sub(j.pos); _a.addScaledVector(_cen, G.cohesion * 0.1); _al.divideScalar(n).sub(j.vel); _a.addScaledVector(_al, G.align * 0.5); }
    _a.addScaledVector(_sep, G.sep);
    j.w.x += (Math.random() - 0.5) * 3 * dt; j.w.y += (Math.random() - 0.5) * 3 * dt; j.w.z += (Math.random() - 0.5) * 3 * dt; j.w.clampLength(0, 1);
    _a.addScaledVector(j.w, G.wander);
    if (j.scare < 0.05) { _b.copy(j.home).sub(j.pos); const hl = _b.length(); if (hl > 150) _a.addScaledVector(_b, G.homePull / hl); }
    { const l = j.pos.length(); if (l > G.worldR) _a.addScaledVector(j.pos, -(l - G.worldR) * 0.02 / l); }
    for (const rk of rocks) { _d.copy(j.pos).sub(rk.pos); const l = _d.length(), m = rk.r + 30; if (l < m) _a.addScaledVector(_d, (m - l) * 3 / Math.max(l, 1)); }
    _d.copy(j.pos).sub(player.pos); const dl = _d.length();
    let sc = 0;
    if (dl < R && !S.over) {
      const s = 1 - dl / R; sc = s;
      _a.addScaledVector(_d, G.flee * s / Math.max(dl, 1));
      _a.addScaledVector(pv, G.wake * s);                       // 機体の進む向きへ流される
      if (ps > G.scatterFrom && s > 0.25) { _b.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).setLength(900 * s); _a.add(_b); sc = 1; }   // 散る
    }
    j.scare = Math.max(sc, n ? G.contagion * ns / n : 0, damp(j.scare, 0, 1.2, dt));   // 怖がりは群れにうつる
    j.vel.addScaledVector(_a, dt).multiplyScalar(Math.exp(-G.drag * dt));
    const vmax = G.calmMax + (G.panicMax - G.calmMax) * Math.min(1, j.scare * 1.4);
    if (j.vel.length() > vmax) j.vel.setLength(damp(j.vel.length(), vmax, 4, dt));
    j.pos.addScaledVector(j.vel, dt);
    if (j.pos.distanceTo(NEST) < G.nestR * 0.92) {
      j.cap = true; S.cap++; chime(660 + S.cap * 18, 0.35, 0.07);
      if (S.cap === JN) { finish(true); }
      else if (S.cap % 6 === 0) say(`${S.cap} ひき入った！`);
    }
  }
}

function collide(dt) {
  S.hitCd -= dt;
  for (const rk of rocks) {
    _d.copy(player.pos).sub(rk.pos); const l = _d.length(), m = rk.r + G.playerR;
    if (l < m) {
      _d.divideScalar(Math.max(l, 1e-3)); player.pos.copy(rk.pos).addScaledVector(_d, m);
      const vn = player.vel.dot(_d); if (vn < 0) player.vel.addScaledVector(_d, -vn * 1.3);
      player.vel.multiplyScalar(0.6);
      if (S.hitCd <= 0) { S.hitCd = 0.6; chime(160, 0.2, 0.1); }
    }
  }
}

function finish(clear) {
  if (S.over) return; S.over = true; S.timing = false;
  const rec = { cap: S.cap, t: Math.round(S.t * 10) / 10, clear };
  const better = !S.best || rec.cap > S.best.cap || (rec.cap === S.best.cap && rec.t < S.best.t);
  if (better) { S.best = rec; try { localStorage.setItem('orbFreeFlight01.best', JSON.stringify(rec)); } catch (e) { /* */ } }
  chime(clear ? 1046 : 520, 0.8, 0.09);
  showPanel(`<h1>${clear ? 'ぜんぶ巣に入った！' : '時間です'}</h1>
    <div style="font-size:18px">巣に入れた数：<b>${S.cap} / ${JN}</b>　かかった時間：<b>${fmt(S.t)}</b></div>
    <div>${better ? 'じぶんの記録を更新しました。' : S.best ? `じぶんの記録：${S.best.cap} ひき・${fmt(S.best.t)}` : ''}</div>
    <button class="go" id="go" type="button">もう一度</button>`, () => { resetRun(); hidePanel(); });
}
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function keyTable() {
  const km = loadKeys(), L = (id) => keysLabel(km, id);
  return `<tr><td>機首の向き</td><td>マウス（クリックで固定）／矢印キー</td></tr>
  <tr><td>オービット</td><td>${L('up')}/${L('down')} 速さ　${L('left')}/${L('right')} ロール　${L('boost')} ブースト　${L('space')} ブレーキ</td></tr>
  <tr><td>アサルト</td><td>${L('up')}/${L('down')} 前後　${L('left')}/${L('right')} 横へ　${L('space')}/${L('sink')} 上下　${L('q')}/${L('e')} ロール　${L('thl')}/${L('thr')} 素早く横へ　${L('boost')} クイックブースト</td></tr>
  <tr><td>変形</td><td>${L('xform')}（オービット ⇄ アサルト）</td></tr>
  <tr><td>その他</td><td>${L('turn')} 振り向き　Esc／P 一時停止　R やり直し</td></tr>`;
}
$('keys').innerHTML = keyTable();
function showPanel(html, onGo) { $('pbox').innerHTML = html + '<a class="back" href="../orbital-minigames/">ミニゲーム集へ戻る</a>'; $('panel').classList.remove('hidden'); const g = $('go'); if (g) g.onclick = () => { onGo(); }; }
function hidePanel() { $('panel').classList.add('hidden'); input.requestLock(); }
$('go').onclick = () => { S.started = true; resetRun(); hidePanel(); chime(880, 0.2, 0.05); };
function togglePause() {
  if (!S.started || S.over) return; paused = !paused;
  if (paused) { showPanel(`<h1>一時停止</h1><table>${keyTable()}</table><button class="go" id="go" type="button">つづける</button><button class="retry" id="retry" type="button">最初からやり直す</button>`, () => { paused = false; hidePanel(); }); $('retry').onclick = () => { paused = false; resetRun(); hidePanel(); }; }
  else hidePanel();
}
addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (e.code === 'KeyR' && S.started && !paused) { resetRun(); hidePanel(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && S.started && !S.over && !paused) togglePause(); });

const marks = {};
function mark(id, color) { if (!marks[id]) { const e = document.createElement('div'); e.className = 'mk'; e.style.color = color; e.innerHTML = '<i></i><span></span>'; $('arrows').appendChild(e); marks[id] = e; } return marks[id]; }
const _p = V();
function placeMark(id, color, pos, label) {
  const e = mark(id, color); _p.copy(pos).applyMatrix4(camera.matrixWorldInverse); const behind = _p.z > 0;
  _p.copy(pos).project(camera); let x = _p.x, y = _p.y; if (behind) { x = -x; y = -y; }
  const inside = !behind && Math.abs(x) < 0.92 && Math.abs(y) < 0.88;
  const arrow = e.firstChild;
  if (!inside) { const m = Math.max(Math.abs(x) / 0.9, Math.abs(y) / 0.84, 1e-6); x /= m; y /= m; arrow.style.display = 'block'; arrow.style.transform = `rotate(${Math.atan2(x, y)}rad)`; }
  else arrow.style.display = 'none';
  e.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth - 30}px, ${(-y * 0.5 + 0.5) * innerHeight - 10}px)`;
  e.lastChild.textContent = label; e.style.display = 'block';
}
function hideMark(id) { if (marks[id]) marks[id].style.display = 'none'; }

const rc = $('radar').getContext('2d');
const _inv = new THREE.Quaternion(), _l = V();
function drawRadar() {
  const W = 360, H = 360, cx = W / 2, cy = H / 2, RNG = 2600, k = 150 / RNG;
  rc.clearRect(0, 0, W, H);
  rc.fillStyle = 'rgba(0,20,34,.55)'; rc.beginPath(); rc.ellipse(cx, cy, 165, 165, 0, 0, 7); rc.fill();
  rc.strokeStyle = 'rgba(120,220,255,.35)'; rc.lineWidth = 2;
  for (const f of [0.33, 0.66, 1]) { rc.beginPath(); rc.ellipse(cx, cy, 150 * f, 150 * f, 0, 0, 7); rc.stroke(); }
  rc.beginPath(); rc.moveTo(cx, cy - 150); rc.lineTo(cx, cy + 150); rc.moveTo(cx - 150, cy); rc.lineTo(cx + 150, cy); rc.stroke();
  _inv.copy(player.quat).invert();
  const dot = (pos, col, r) => {
    _l.copy(pos).sub(player.pos).applyQuaternion(_inv);
    let x = _l.x * k, z = _l.z * k, y = _l.y * k; const m = Math.hypot(x, z); if (m > 150) { x *= 150 / m; z *= 150 / m; y *= 150 / m; }
    y = clamp(y, -60, 60);
    rc.strokeStyle = col; rc.globalAlpha = 0.7; rc.beginPath(); rc.moveTo(cx + x, cy + z); rc.lineTo(cx + x, cy + z - y); rc.stroke(); rc.globalAlpha = 1;
    rc.fillStyle = col; rc.beginPath(); rc.arc(cx + x, cy + z - y, r, 0, 7); rc.fill();
  };
  dot(NEST, '#ffc75a', 9);
  for (const j of jellies) if (!j.cap) dot(j.pos, j.scare > 0.3 ? '#ff7ab8' : j.stray ? '#a9c3ff' : '#6fffe6', 4);
  rc.fillStyle = '#fff'; rc.beginPath(); rc.moveTo(cx, cy - 10); rc.lineTo(cx - 7, cy + 8); rc.lineTo(cx + 7, cy + 8); rc.fill();
}

const clock = new THREE.Clock();
const _v = V(), _v2 = V(), _mm = new THREE.Matrix4(), _qd = V();
function update(dt) {
  if (touch) { touch.show(S.started && !paused && !S.over && !input.realPad); touch.setForm(player.form, 'flight'); }
  const inp = input.poll(player.form);
  if (S.started && !paused && !S.over) {
    if (!S.timing && (Math.abs(inp.pitch) + Math.abs(inp.yaw) + Math.abs(inp.roll) + Math.abs(inp.throttleDelta) > 0.05 || inp.boost || inp.xform)) S.timing = true;
    if (S.timing) { S.t += dt; if (S.t >= G.timeLimit) finish(false); }
    {
      if (inp.dodge && player.form === 'cruise') { _qd.set(inp.dodge.x, inp.dodge.y, 0).applyQuaternion(player.quat); player.dodge(_qd); }
      if (inp.barrel) player.startRoll(inp.barrel);
      if (inp.qb && player.form === 'ms' && !player.xf) { player.inputDir(inp, _qd); player.quickBoost(_qd, null); }
      if (inp.xform) chime(player.form === 'ms' ? 520 : 740, 0.12, 0.04);
      player.update(dt, inp);
    }
    collide(dt);
    stepJellies(dt);
  } else if (!S.started) {   // タイトルの間：群れだけ動かして見せる
    player.pos.set(0, 40, 420); stepJellies(dt * 0.5);
  }
  input.endFrame();
}
function draw(dt) {
  model.position.copy(player.pos); model.quaternion.copy(player.quat);
  const pForm = player.xf ? player.xf.to : player.form;
  const pSt = { mode: 'fly', angVel: player.angVel, boost: player.boosting, nitro: player.nitroT > 0, brake: player.brake, throttle: player.throttle, speed: player.speed };
  poseMS(model, dt, pSt); setShownForm(model, pForm);
  model.visible = pForm === 'cruise'; if (pForm === 'cruise') poseFlier(flierModel, dt, pSt);
  afMark.visible = pForm === 'ms'; afMark.position.copy(player.pos); afMark.quaternion.copy(player.quat); afMark.rotateY(performance.now() * 0.002);
  const tt = performance.now() * 0.001;
  for (let i = 0; i < JN; i++) {
    const j = jellies[i];
    _c.copy(j.cap ? C_CAP : j.stray ? C_STRAY : C_CALM).lerp(C_PANIC, j.cap ? 0 : clamp(j.scare * 1.3, 0, 1));
    const pulse = 1 + 0.25 * Math.sin(tt * 3 + j.ph);
    _s4.setScalar(pulse); _q4.setFromAxisAngle(_v.set(0, 1, 0), tt + j.ph); _m4.compose(j.pos, _q4, _s4);
    jMesh.setMatrixAt(i, _m4); jMesh.setColorAt(i, _c);
    j.pos.toArray(jGlowPos, i * 3); jGlowCol[i * 3] = _c.r * 0.8; jGlowCol[i * 3 + 1] = _c.g * 0.8; jGlowCol[i * 3 + 2] = _c.b * 0.8;
  }
  jMesh.instanceMatrix.needsUpdate = true; if (jMesh.instanceColor) jMesh.instanceColor.needsUpdate = true;
  jGlowGeo.attributes.position.needsUpdate = true; jGlowGeo.attributes.color.needsUpdate = true;
  nestWire.rotation.y += dt * 0.1; nestCore.scale.setScalar(1 + 0.15 * Math.sin(tt * 2) + S.cap / JN * 0.8);
  chase.q.slerp(player.quat, 1 - Math.exp(-6 * dt));
  const boostK = player.boosting ? 1 : 0;
  const msK = player.form === 'ms' ? 1 : 0;
  const back = 34 + boostK * 8 - (player.brake ? 5 : 0) + msK * 6;
  camera.position.copy(_v.set(0, 8 + msK * 4, back).applyQuaternion(chase.q)).add(player.pos);
  const look = _v2.set(0, 4, -70).applyQuaternion(chase.q).add(player.pos);
  _mm.lookAt(camera.position, look, _v.set(0, 1, 0).applyQuaternion(chase.q)); camera.quaternion.setFromRotationMatrix(_mm);
  camera.fov = damp(camera.fov, 65 - msK * 6 + boostK * 7, 4, dt); camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  $('count').textContent = `巣 ${S.cap} / ${JN}`;
  $('sub').textContent = S.started ? `${fmt(S.t)} / ${fmt(G.timeLimit)}　${pForm === 'ms' ? 'アサルト' : 'オービット'}` : '';
  $('spd').innerHTML = `${pForm === 'ms' ? 'アサルトフォーム' : 'オービットフォーム'}<br>${Math.round(player.speed)} m/s${player.speed > G.scatterFrom ? '<br><span style="color:#ff6080">速すぎ：群れが散る</span>' : ''}`;
  if (S.started && !S.over) {
    placeMark('nest', '#ffc75a', NEST, `巣 ${Math.round(player.pos.distanceTo(NEST))}m`);
    let best = null, bd = 1e9; for (const j of jellies) if (!j.cap) { const d = j.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = j; } }
    if (best && bd > 260) placeMark('herd', '#6fffe6', best.pos, `くらげ ${Math.round(bd)}m`); else hideMark('herd');
  } else { hideMark('nest'); hideMark('herd'); }
  if (S.msgT > 0) { S.msgT -= dt; if (S.msgT <= 0) $('msg').style.opacity = 0; }
  drawRadar();
  renderer.render(scene, camera);
}
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  draw(dt);
}
resetRun();
frame();
