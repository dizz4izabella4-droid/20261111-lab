import * as THREE from 'three';
import { LEN, L, N, cx, height } from './world.js';
import { createStream, MODES } from './stream.js';
const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search);
const canvas = $('view'), touch = window.FantasyControls?.mobile;
const S = { mode: Q.get('mode') in MODES ? Q.get('mode') : 'full', lite: Q.has('lite') || !!touch, net: Q.get('net') || 'asis', measure: Q.has('measure'), auto: null, rec: null };
const tint = { on: false }, P = { x: cx(4), s: 4, y: 0, yaw: 0, pitch: -0.02, v: 0 };
const VIEW = Q.has('vw') ? [+Q.get('vw'), +Q.get('vh')] : null;

/* ---------- GPU に確保した量の帳簿（呼び出しを横で数える） ---------- */
function ledger(gl) {
  const L = { bytes: 0, tex: 0, buf: 0, texN: 0, bufN: 0, up: 0 }, size = new WeakMap(), P = WebGL2RenderingContext.prototype; let bound = {}, unit = 0; const tx = {};
  const put = (o, n, k) => { if (!o) return; const d = n - (size.get(o) || 0); size.set(o, n); L[k] += d; L.bytes += d; };
  gl.createTexture = function () { L.texN++; return P.createTexture.call(gl); }; gl.createBuffer = function () { L.bufN++; return P.createBuffer.call(gl); };
  gl.deleteTexture = function (t) { if (t) { put(t, 0, 'tex'); L.texN--; } P.deleteTexture.call(gl, t); }; gl.deleteBuffer = function (b) { if (b) { put(b, 0, 'buf'); L.bufN--; } P.deleteBuffer.call(gl, b); };
  gl.bindBuffer = function (t, b) { bound[t] = b; P.bindBuffer.call(gl, t, b); };
  gl.bufferData = function (t, d, ...r) { const n = typeof d === 'number' ? d : d.byteLength; put(bound[t], n, 'buf'); L.up += n; P.bufferData.call(gl, t, d, ...r); };
  gl.bufferSubData = function (t, o, d, a, n) { L.up += n ? n * d.BYTES_PER_ELEMENT : d.byteLength; P.bufferSubData.apply(gl, arguments); };
  gl.activeTexture = function (u) { unit = u; P.activeTexture.call(gl, u); }; gl.bindTexture = function (t, o) { tx[unit + '_' + t] = o; P.bindTexture.call(gl, t, o); };
  gl.texStorage2D = function (t, lv, f, w, h) { let n = 0; for (let l = 0; l < lv; l++) n += Math.max(1, w >> l) * Math.max(1, h >> l) * 4; put(tx[unit + '_' + t], n, 'tex'); P.texStorage2D.call(gl, t, lv, f, w, h); };
  gl.texSubImage2D = function (...a) { L.up += a.length > 7 ? a[4] * a[5] * 4 : (a[6]?.width || 0) * (a[6]?.height || 0) * 4; P.texSubImage2D.apply(gl, a); };
  return L;
}
const ctx = canvas.getContext('webgl2', { antialias: !S.measure && !touch, powerPreference: 'high-performance', preserveDrawingBuffer: S.measure });
if (!ctx) { $('load').textContent = 'この環境では WebGL2 を開けませんでした。'; throw new Error('no webgl2'); }
const G = ledger(ctx), renderer = new THREE.WebGLRenderer({ canvas, context: ctx });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.18; renderer.info.autoReset = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.1, 700);
const hemi = new THREE.HemisphereLight(0xcfe2f2, 0x6a5a40, 1.7), sun = new THREE.DirectionalLight(0xffe6bd, 3.1); sun.position.set(-0.55, 0.75, 0.35); scene.add(hemi, sun);
scene.fog = new THREE.Fog(0xcdd9dc, 45, 330);
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { h: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 d;uniform vec3 h;void main(){vec3 n=normalize(d);float t=pow(clamp(n.y,0.,1.),.55);vec3 c=mix(h,vec3(.21,.42,.72),t);float g=max(dot(n,normalize(vec3(-.55,.42,-.7))),0.);c+=vec3(1.,.8,.5)*(pow(g,8.)*.14+pow(g,220.)*.5);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); sky.frustumCulled = false; scene.add(sky);
const season = [new THREE.Color(0xcfdcdf), new THREE.Color(0xe2cfb4)], tmp = new THREE.Color();

/* ---------- 素材の入手口：配信ファイル、または1枚版に埋め込んだもの。通信の遅さもここで再現する ---------- */
const NET = { asis: { name: '実際の回線' }, mid: { name: '20Mbps相当', bps: 20e6, rtt: 60 }, slow: { name: '5Mbps相当', bps: 5e6, rtt: 120 } };
let lineFree = 0, failNext = 0;
const wait = (ms, sig) => new Promise((a, b) => { const t = setTimeout(a, ms); sig?.addEventListener('abort', () => { clearTimeout(t); b(new DOMException('取り消し', 'AbortError')); }, { once: true }); });
async function source(name, sig) {
  if (failNext > 0 && name.startsWith('near')) { failNext--; await wait(80, sig); throw new Error('通信失敗（試験）'); }
  let b; if (window.__pack) b = await window.__pack(name); else { const r = await fetch('assets/' + name, { signal: sig, cache: S.measure ? 'no-store' : 'default' }); if (!r.ok) throw new Error(name + ' ' + r.status); b = await r.arrayBuffer(); }
  const n = NET[S.net]; if (n.bps) { const t = performance.now(), start = Math.max(t + n.rtt, lineFree); lineFree = start + b.byteLength * 8000 / n.bps; await wait(lineFree - t, sig); }
  return b;
}
const hillsMat = new THREE.MeshLambertMaterial({ vertexColors: true });
async function hills() {
  const raw = await new Response(new Blob([await source('hills.bin')]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [nv, ni] = new Uint32Array(raw, 0, 2), g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Float32Array(raw, 8, nv * 6), 6);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('color', new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(raw.slice(8 + nv * 24, 8 + nv * 24 + ni * 4)), 1)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, hillsMat); m.frustumCulled = false; scene.add(m);
}

/* ---------- 操作 ---------- */
const keys = new Set(), MAP = { KeyW: 1, ArrowUp: 1, KeyS: 1, ArrowDown: 1, KeyA: 1, ArrowLeft: 1, KeyD: 1, ArrowRight: 1, ShiftLeft: 1, ShiftRight: 1 };
addEventListener('keydown', (e) => { if (e.target.closest?.('textarea,select')) return; if (MAP[e.code]) { keys.add(e.code); e.preventDefault(); if (e.code[0] !== 'S' || e.code === 'KeyS') S.auto = null; } if (e.repeat) return; if (e.code === 'KeyF') panel(); if (e.code === 'KeyC') setTint(!tint.on); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
let drag = null, lx = 0, ly = 0;
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); } canvas.focus(); });
canvas.addEventListener('pointermove', (e) => { if (drag) { lx += e.clientX - drag[0]; ly += e.clientY - drag[1]; drag = [e.clientX, e.clientY]; } });
for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => (drag = null));
const has = (...k) => k.some((q) => keys.has(q)) ? 1 : 0;
function walk(dt) {
  const s0 = P.s; let auto = S.auto;
  if (auto) {
    P.s += auto.dir * auto.speed * dt;
    if (auto.swing) { if (P.s > auto.at + auto.swing) auto.dir = -1, auto.turns++; if (P.s < auto.at - auto.swing) auto.dir = 1, auto.turns++; }
    else if (P.s >= LEN - 5 && auto.dir > 0) { P.s = LEN - 5; auto.dir = -1; auto.onTurn?.(); } else if (P.s <= 4 && auto.dir < 0) { P.s = 4; auto.dir = 1; if (--auto.trips <= 0) { S.auto = null; auto.done?.(); } }
    P.x = cx(P.s); const look = cx(P.s + auto.dir * 7), ty = Math.atan2(-(look - P.x), 7) * auto.dir + (auto.dir > 0 ? 0 : Math.PI); let d = Math.atan2(Math.sin(ty - P.yaw), Math.cos(ty - P.yaw)); P.yaw += d * Math.min(1, dt * 4); P.pitch += (-0.03 - P.pitch) * Math.min(1, dt * 3); lx = ly = 0;
  } else {
    const c = window.FantasyControls?.read(canvas, dt) || { x: 0, z: 0, lookX: 0, lookY: 0 }; if (S.auto === null && (c.x || c.z)) S.auto = null;
    P.yaw -= (lx * 0.0042 + c.lookX * 0.0042); P.pitch = Math.max(-1.1, Math.min(1.1, P.pitch - (ly * 0.0036 + c.lookY * 0.0036))); lx = ly = 0;
    let f = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') + c.z, r = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + c.x; const n = Math.hypot(f, r); if (n > 1) { f /= n; r /= n; }
    const sp = (has('ShiftLeft', 'ShiftRight') || touch && Math.hypot(c.x, c.z) > 0.97 ? 8 : 4.3) * dt, si = Math.sin(P.yaw), co = Math.cos(P.yaw);
    P.x += (-si * f + co * r) * sp; P.s += (co * f + si * r) * sp;
    P.s = Math.max(3, Math.min(LEN - 3, P.s)); const w = 2.1, m = cx(P.s); P.x = Math.max(m - w, Math.min(m + w, P.x));
  }
  P.v += ((P.s - s0) / Math.max(dt, 1e-3) - P.v) * Math.min(1, dt * 5);
}
function draw() {
  const y = height(P.x, P.s) + 1.62; P.y = y; camera.position.set(P.x, y, -P.s); camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ');
  tmp.copy(season[0]).lerp(season[1], Math.min(1, Math.max(0, (P.s - 90) / 180))); scene.fog.color.copy(tmp); sky.material.uniforms.h.value.copy(tmp); sky.position.copy(camera.position);
  renderer.render(scene, camera);
}
function resize() { const [w, h] = VIEW || [innerWidth, innerHeight]; renderer.setPixelRatio(VIEW ? 1 : Math.min(devicePixelRatio || 1, S.lite ? 1.15 : 1.75)); renderer.setSize(w, h, !VIEW); camera.aspect = w / h; camera.fov = w < h ? 74 : 62; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

/* ---------- 計測つきの一コマ ---------- */
let stream, last = 0, running = false, started = false; const px = new Uint8Array(4), hist = [];
function frame(t) {
  if (!running) return; requestAnimationFrame(frame);
  const gap = last ? t - last : 16; last = t; const dt = Math.min(0.25, gap / 1000), up0 = G.up, t0 = performance.now();
  if (started) walk(Math.min(dt, S.auto ? 0.25 : 0.06));
  stream.update(dt, P.s, P.v, camera.position); const t1 = performance.now();
  draw(); stream.afterRender();
  if (S.measure) ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px); // 描画の完了まで待ち、GPU 側の時間もこのコマに入れる
  const t2 = performance.now(), rough = stream.rough(P.s);
  const row = [+t.toFixed(1), +gap.toFixed(1), +(t1 - t0).toFixed(2), +(t2 - t0).toFixed(2), +P.s.toFixed(1), G.up - up0, G.bytes, renderer.info.memory.geometries, renderer.info.memory.textures, rough ? 1 : 0, performance.memory?.usedJSHeapSize || 0, G.bufN];
  if (S.rec) S.rec.rows.push(row); hist.push(row); if (hist.length > 600) hist.shift();
  if (hud.next < t) { hud.next = t + 250; hud(); }
}
const q = (a, p) => { if (!a.length) return 0; const b = [...a].sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * p))]; };
export function summary(rows, extra = {}) {
  const g = rows.slice(1).map((r) => r[1]), med = q(g, 0.5), lim = Math.max(50, med * 2), mb = (b) => +(b / 1048576).toFixed(1), step = (r) => r.reduce((a, _, k) => a + (k && r[k][9] ? r[k][1] : 0), 0);
  return { コマ数: g.length, 間隔ms: { 中央: +med.toFixed(1), p95: +q(g, 0.95).toFixed(1), p99: +q(g, 0.99).toFixed(1), 最大: +Math.max(...g).toFixed(1) }, 長いコマ_基準ms: +lim.toFixed(0), 長いコマ数: g.filter((x) => x > lim).length, 長いコマの超過合計ms: +g.reduce((a, x) => a + Math.max(0, x > lim ? x - med : 0), 0).toFixed(0), 一コマ最大送信MB: mb(Math.max(...rows.map((r) => r[5]))), GPU確保MB: { 開始: mb(rows[0][6]), 最大: mb(Math.max(...rows.map((r) => r[6]))), 終了: mb(rows.at(-1)[6]) }, 形: [rows[0][7], Math.max(...rows.map((r) => r[7])), rows.at(-1)[7]], 絵: [rows[0][8], Math.max(...rows.map((r) => r[8])), rows.at(-1)[8]], 足元が粗い秒: +(step(rows) / 1000).toFixed(2), ...extra };
}
/* ---------- 画面の表示 ---------- */
const JP = { near: '近', mid: '中', far: '遠' };
function hud() {
  const st = stream.states(), i = Math.min(N - 1, Math.floor(P.s / L));
  [...$('strip').children].forEach((e, k) => { const a = st[k], c = `${a.t}${a.held === 'ready' ? ' held' : a.held ? ' busy' : ''}${k === i ? ' here' : ''}`; if (e.className !== c) e.className = c; });
  $('me').style.left = (P.s / LEN) * 100 + '%';
  if ($('panel').hidden) return;
  const r = hist.slice(-240), g = r.map((a) => a[1]);
  $('num').textContent = `道のり ${P.s.toFixed(0)} / ${LEN} m　速さ ${Math.abs(P.v).toFixed(1)} m/秒\nコマ間隔 中央 ${q(g, 0.5).toFixed(0)}・最大 ${Math.max(...g).toFixed(0)} ms（直近240コマ）\nGPUに確保 ${(G.bytes / 1048576).toFixed(0)} MB　形 ${renderer.info.memory.geometries}・絵 ${renderer.info.memory.textures}\n近い区画の器 ${stream.stat.slots || '都度作成'}　読込 ${stream.stat.loads}・解放 ${stream.stat.drops}・取消 ${stream.stat.cancels}・失敗 ${stream.stat.fails}\n通信 ${(stream.stat.bytes / 1048576).toFixed(1)} MB　描画 ${renderer.info.render.calls}回・${(renderer.info.render.triangles / 1000).toFixed(0)}千三角形`;
}
hud.next = 0;
function panel() { $('panel').hidden = !$('panel').hidden; $('panelBtn').setAttribute('aria-expanded', !$('panel').hidden); hud(); }
function setTint(v) { tint.on = v; $('tint').setAttribute('aria-pressed', v); }
const say = (m) => { $('msg').textContent = m; $('msg').hidden = !m; clearTimeout(say.t); if (m) say.t = setTimeout(() => ($('msg').hidden = true), 4500); };
function begin() { started = true; $('start').hidden = true; $('hud').hidden = false; canvas.focus(); }
function trip(speed, trips = 1, more = {}) { P.s = Math.max(4, Math.min(LEN - 5, P.s)); S.auto = { dir: 1, speed, trips, turns: 0, ...more }; }
function record() {
  P.s = 4; P.yaw = 0; const rec = (S.rec = { rows: [] }); say('往復を計測しています。画面を前に出したままお待ちください'); $('rec').disabled = true;
  trip(8, 1, { done() { S.rec = null; $('rec').disabled = false; $('out').hidden = false; $('out').value = JSON.stringify({ 方式: MODES[S.mode].name, 回線: NET[S.net].name, 軽量: S.lite, 画素: [canvas.width, canvas.height], 端末: navigator.userAgent, ...summary(rec.rows, { 読込: stream.stat.loads, 解放: stream.stat.drops }) }, null, 1); say('計測が終わりました'); } });
}
$('strip').innerHTML = '<i></i>'.repeat(N); $('panelBtn').onclick = panel; $('tint').onclick = () => setTint(!tint.on);
$('auto').onclick = () => { S.auto ? (S.auto = null) : trip(8, 99); say(S.auto ? '自動で往復します。もう一度押すと止まります' : '止めました'); canvas.focus(); };
$('rec').onclick = record; $('go').onclick = begin; $('fail').onclick = () => { failNext = 2; say('次の「近」の読み込みを2回失敗させます。中くらいの姿のまま歩けます'); };
$('copy').onclick = async () => { $('out').hidden = false; $('out').select(); try { await navigator.clipboard.writeText($('out').value); say('写しました'); } catch { say('枠の中から写してください'); } };
for (const [k, m] of Object.entries(MODES)) { const b = document.createElement('button'); b.textContent = m.name; b.dataset.m = k; b.setAttribute('aria-pressed', k === S.mode); b.onclick = () => { S.mode = k; boot(); }; $('modes').append(b); }
for (const [k, m] of Object.entries(NET)) { const b = document.createElement('button'); b.textContent = m.name; b.setAttribute('aria-pressed', k === S.net); b.onclick = () => { S.net = k; for (const c of $('nets').children) c.setAttribute('aria-pressed', c === b); boot(); }; $('nets').append(b); }
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; $('load').textContent = '描画が中断されました。ページを読み直してください。'; $('loader').hidden = false; });

/* ---------- 起動・方式の切り替え ---------- */
let caps, env; 
async function boot() {
  const my = (boot.n = (boot.n || 0) + 1); running = false; S.auto = null; S.rec = null; $('rec').disabled = false; $('loader').hidden = false; $('load').textContent = `「${MODES[S.mode].name}」で景色を用意しています`; for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.m === S.mode);
  if (stream) { // 前の方式が持っていた物をすべて外す
    stream.dispose(); scene.traverse((o) => { if (o.isMesh && o !== sky && o.material !== hillsMat) { const m = o.material; if (m.map) { const h = renderer.properties.get(m.map); if (m.map.image === null || m.map.version === 0) { h.__webglTexture && ctx.deleteTexture(h.__webglTexture); renderer.properties.remove(m.map); } else m.map.dispose(); } o.geometry.dispose(); m.dispose(); o.isInstancedMesh && o.dispose(); } });
    for (const o of [...scene.children]) if (o.isMesh && o !== sky && o.material !== hillsMat) scene.remove(o); }
  if (!caps) { caps = JSON.parse(new TextDecoder().decode(await source('caps.json'))); await hills(); }
  const t0 = performance.now(); lineFree = 0;
  stream = createStream({ renderer, scene, caps, source, mode: S.mode, tint, texSkip: S.lite ? 1 : 0, grassScale: S.lite ? 0.5 : 1, workerUrl: window.__workerUrl || new URL('./worker.js', import.meta.url), log: (k, d) => { logs.push([+performance.now().toFixed(0), k, +P.s.toFixed(1), d]); if (k === 'worker-error') $('load').textContent = 'この環境では段階的な読み込みの裏方（Worker）を動かせませんでした。別のブラウザでお試しください。'; }, tune: env || {} });
  while (!stream.ready(P.s)) { if (my !== boot.n) return; stream.update(0.05, P.s, 0, camera.position); draw(); stream.afterRender(); $('bar').style.width = stream.progress(P.s) * 100 + '%'; await new Promise((r) => setTimeout(r, 8)); }
  for (let k = 0; k < 14; k++) stream.update(0.05, P.s, 0, camera.position); draw(); stream.afterRender(); stream.stat.late = 0;
  bootMs = performance.now() - t0; $('loader').hidden = true; if (!started) $('start').hidden = false; last = 0; hist.length = 0; running = true; if (!manual) requestAnimationFrame(frame);
}
let bootMs = 0; const logs = [], manual = Q.has('manual');
if (Q.has('tune')) env = JSON.parse(Q.get('tune'));
if (touch) $('help').textContent = '左の丸で歩く・右の丸で見回す（いっぱいに倒すと走る）';
window.ST = { P, S, G, get stream() { return stream; }, get bootMs() { return bootMs; }, logs, renderer, scene, camera, trip, begin, summary, tint, setTint, setFail: (n) => (failNext = n),
  startRec() { S.rec = { rows: [] }; return S.rec; }, stopRec() { const r = S.rec; S.rec = null; return r.rows; },
  // 一コマずつ進めて撮る（実画・境界試験用）
  step(dt = 1 / 30) { if (S.auto) walk(dt); stream.update(dt, P.s, P.v, camera.position); draw(); stream.afterRender(); },
  settle: async (s, ms = 20000) => { P.s = s; P.x = cx(s); const t = performance.now(); while (performance.now() - t < ms) { stream.update(0.1, P.s, 0, camera.position); draw(); stream.afterRender(); if (!stream.rough(P.s, 29.9) && stream.ch.every((c) => !c.near || c.near.st === 'ready')) break; await new Promise((r) => setTimeout(r, 5)); } for (let k = 0; k < 12; k++) stream.update(0.1, P.s, 0, camera.position); draw(); stream.afterRender(); } };
boot().then(() => (window.__ready = true)).catch((e) => { console.error(e); window.__err = String(e.stack || e); $('load').textContent = '用意に失敗しました：' + e.message; });
