import * as THREE from 'three';
import { L, N, LEN, IDS, NAMES, STYLE, cx, height, ss } from './world.js';
import { createStage, MODES, TUNE } from './stage.js';
import { createSource, loadManifest, checkManifest, canVerify } from './source.js';
const $ = (i) => document.getElementById(i), Q = new URLSearchParams(location.search), PACK = window.__pack;
const canvas = $('view'), touch = !!window.FantasyControls?.mobile, measure = Q.has('measure'), manual = Q.has('manual'), VIEW = Q.has('vw') ? [+Q.get('vw'), +Q.get('vh')] : null;
const S = { mode: Q.get('mode') in MODES ? Q.get('mode') : 'store', lite: Q.has('lite') || touch, persist: Q.get('cache') !== 'off', auto: null, rec: null };
const P = { x: 0, s: 4, yaw: 0, pitch: -.03, v: 0 };

/* ---------- GPU に確保した量の帳簿（stream-tiers の ledger と同じ数え方） ---------- */
function ledger(gl) {
  const K = { bytes: 0, tex: 0, buf: 0, texN: 0, bufN: 0, up: 0 }, size = new WeakMap(), G = WebGL2RenderingContext.prototype, bound = {}, tx = {}; let unit = 0;
  const put = (o, n, k) => { if (!o) return; const d = n - (size.get(o) || 0); size.set(o, n); K[k] += d; K.bytes += d; };
  gl.createTexture = function () { K.texN++; return G.createTexture.call(gl); }; gl.createBuffer = function () { K.bufN++; return G.createBuffer.call(gl); };
  gl.deleteTexture = function (t) { if (t) { put(t, 0, 'tex'); K.texN--; } G.deleteTexture.call(gl, t); }; gl.deleteBuffer = function (b) { if (b) { put(b, 0, 'buf'); K.bufN--; } G.deleteBuffer.call(gl, b); };
  gl.bindBuffer = function (t, b) { bound[t] = b; G.bindBuffer.call(gl, t, b); };
  gl.bufferData = function (t, d, ...r) { const n = typeof d === 'number' ? d : d.byteLength; put(bound[t], n, 'buf'); if (typeof d !== 'number') K.up += n; G.bufferData.call(gl, t, d, ...r); };
  gl.activeTexture = function (u) { unit = u; G.activeTexture.call(gl, u); }; gl.bindTexture = function (t, o) { tx[unit + '_' + t] = o; G.bindTexture.call(gl, t, o); };
  gl.texStorage2D = function (t, lv, f, w, h) { let n = 0; for (let l = 0; l < lv; l++) n += Math.max(1, w >> l) * Math.max(1, h >> l) * 4; put(tx[unit + '_' + t], n, 'tex'); G.texStorage2D.call(gl, t, lv, f, w, h); };
  gl.texSubImage2D = function (...a) { K.up += a.length > 7 ? a[4] * a[5] * 4 : (a[6]?.width || 0) * (a[6]?.height || 0) * 4; G.texSubImage2D.apply(gl, a); }; return K;
}
const ctx = canvas.getContext('webgl2', { antialias: !measure && !touch, powerPreference: 'high-performance', preserveDrawingBuffer: measure || manual });
if (!ctx) { $('load').textContent = 'この環境では WebGL2 を開けませんでした。'; throw new Error('no webgl2'); }
const G = ledger(ctx), renderer = new THREE.WebGLRenderer({ canvas, context: ctx });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .1, 700), hemi = new THREE.HemisphereLight(0xcfe2f6, 0x7d6a48, 1.55), sun = new THREE.DirectionalLight(0xffeccb, 3.6), SUN = new THREE.Vector3(-.62, .66, -.28).normalize();
sun.castShadow = true; sun.shadow.mapSize.setScalar(S.lite ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 190 }); sun.shadow.normalBias = .06; sun.shadow.bias = -.0006; scene.add(hemi, sun, sun.target); scene.fog = new THREE.Fog(0xcfe0e4, 22, 175);
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { h: { value: new THREE.Color() }, d0: { value: SUN } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 h,d0;float r(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(r(i),r(i+vec2(1,0)),f.x),mix(r(i+vec2(0,1)),r(i+vec2(1,1)),f.x),f.y);}
  void main(){vec3 v=normalize(d);float t=pow(clamp(v.y,0.,1.),.5);vec3 c=mix(h,vec3(.17,.38,.72),t);vec2 q=v.xz/(v.y+.18)*1.5;float a=0.,k=.5;for(int i=0;i<5;i++){a+=k*n(q);q=q*2.1+3.;k*=.5;}float m=smoothstep(.46,.74,a)*smoothstep(.02,.22,v.y);c=mix(c,vec3(1.,.97,.92)*(.86+.3*smoothstep(.5,.8,a)),m*.85);float g=max(dot(v,d0),0.);c+=vec3(1.,.82,.55)*(pow(g,6.)*.12+pow(g,300.)*.8);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); sky.frustumCulled = false; sky.userData.keep = true; scene.add(sky);

/* ---------- 操作（共通部品 controls-v1 ＋ キー・マウス。向きは指の動きどおり） ---------- */
const keys = new Set(), MAP = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']); let drag = null, lx = 0, ly = 0;
addEventListener('keydown', (e) => { if (e.target.closest?.('textarea,button,a') && !MAP.has(e.code)) return; if (MAP.has(e.code)) { keys.add(e.code); e.preventDefault(); if (!e.code.startsWith('Shift')) S.auto = null; } if (e.repeat) return; if (e.code === 'KeyF') panel(); if (e.code === 'KeyC') setMark(!mark); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); } canvas.focus(); });
canvas.addEventListener('pointermove', (e) => { if (drag) { lx += e.clientX - drag[0]; ly += e.clientY - drag[1]; drag = [e.clientX, e.clientY]; } }); for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, () => (drag = null));
const has = (...k) => (k.some((q) => keys.has(q)) ? 1 : 0), S0 = 4, S1 = LEN - 6;
function walk(dt) {
  const s0 = P.s, a = S.auto; const c = window.FantasyControls?.read(canvas, dt) || { x: 0, z: 0, lookX: 0, lookY: 0 }; if (a && (c.x || c.z)) S.auto = null;
  if (S.auto) { P.s += a.dir * a.speed * dt; if (P.s >= (a.to ?? S1) && a.dir > 0) { P.s = a.to ?? S1; a.dir = -1; a.onTurn?.(); } else if (P.s <= (a.from ?? S0) && a.dir < 0) { P.s = a.from ?? S0; a.dir = 1; if (--a.trips <= 0) { S.auto = null; a.done?.(); } }
    P.x = cx(P.s); const ty = Math.atan2(-(cx(P.s + 7) - P.x), 7) + (a.dir > 0 ? 0 : Math.PI), d = Math.atan2(Math.sin(ty - P.yaw), Math.cos(ty - P.yaw)); P.yaw += d * Math.min(1, dt * 4); P.pitch += (-.02 - P.pitch) * Math.min(1, dt * 3); lx = ly = 0;
  } else {
    P.yaw -= (lx + c.lookX) * .0042; P.pitch = Math.max(-1.1, Math.min(1.1, P.pitch - (ly + c.lookY) * .0036)); lx = ly = 0; let f = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') + c.z, r = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + c.x; const n = Math.hypot(f, r); if (n > 1) { f /= n; r /= n; }
    const sp = (has('ShiftLeft', 'ShiftRight') || touch && Math.hypot(c.x, c.z) > .97 ? 8 : 4.3) * dt, si = Math.sin(P.yaw), co = Math.cos(P.yaw); P.x += (-si * f + co * r) * sp; P.s = Math.max(S0, Math.min(S1, P.s + (co * f + si * r) * sp)); const m = cx(P.s); P.x = Math.max(m - 1.35, Math.min(m + 1.35, P.x)); }
  P.v += ((P.s - s0) / Math.max(dt, 1e-3) - P.v) * Math.min(1, dt * 5);
}
const col = (k, s) => { const a = new THREE.Color(STYLE.A[k]), b = new THREE.Color(STYLE.B[k]), c = new THREE.Color(STYLE.C[k]); return a.lerp(b, ss(-14, 14, s - L)).lerp(c, ss(-14, 14, s - 2 * L)); }; let shadowS = -1e9;
function draw() {
  const y = height(P.x, P.s) + 1.62; camera.position.set(P.x, y, -P.s); camera.rotation.set(P.pitch, P.yaw, 0, 'YXZ'); const h = col('haze', P.s); scene.fog.color.copy(h); sky.material.uniforms.h.value.copy(h); sky.position.copy(camera.position); sun.color.copy(col('sun', P.s));
  if (stage?.takeDirty() || Math.abs(P.s - shadowS) > 8) { shadowS = Math.round(P.s / 4) * 4; const x = cx(shadowS); sun.target.position.set(x, height(x, shadowS), -shadowS); sun.position.copy(sun.target.position).addScaledVector(SUN, 95); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; } // 影は、物が増減した時と8m動いた時だけ描き直す
  renderer.render(scene, camera);
}
function resize() { const [w, h] = VIEW || [innerWidth, innerHeight]; renderer.setPixelRatio(VIEW ? 1 : Math.min(devicePixelRatio || 1, S.lite ? 1.15 : 1.75)); renderer.setSize(w, h, !VIEW); camera.aspect = w / h; camera.fov = w < h ? 74 : 60; camera.updateProjectionMatrix(); } addEventListener('resize', resize); resize();

/* ---------- 通信口：配信ファイル／1枚版の埋め込み。失敗と破損の試験もここ ---------- */
const fault = { fail: 0, corrupt: 0, match: '' }, reply = (b) => new Response(b);
async function fetcher(u, o) {
  const hit = (k) => fault[k] > 0 && u.includes(fault.match) && fault[k]--; if (hit('fail')) { await new Promise((r) => setTimeout(r, 60)); throw new TypeError('通信失敗（試験）'); }
  const r = PACK ? reply(await PACK(u.split('/assets/')[1] || u)) : await fetch(u, o); if (hit('corrupt') && r.ok) { const b = new Uint8Array(await r.arrayBuffer()); b[b.length >> 1] ^= 255; return reply(b); } return r;
}
const logs = [], log = (k, d) => { logs.push([Math.round(performance.now()), k, +P.s.toFixed(1), d]); if (logs.length > 400) logs.shift(); if (k === 'fail') say('部品を1つ読めませんでした。代わりの姿のまま、時間をおいて取り直します'); };
const source = createSource({ base: PACK ? 'https://single.invalid/assets/' : 'assets/', persist: S.persist && !PACK, fetcher, log });
const getManifest = async (f) => (PACK ? { m: checkManifest(JSON.parse(new TextDecoder().decode(await PACK(f)))), from: 'single' } : loadManifest('assets/' + f, { persist: S.persist }));

source.onGone(async () => { if (getManifest.busy) return; getManifest.busy = true; try { const { m, from } = await getManifest('manifest.json'); if (from !== 'last' && stage && m.version > stage.manifest.version) { stage.setManifest(m); log('update', { v: m.version }); } } catch {} finally { getManifest.busy = false; } }); // 開いたまま配信が更新され、古い部品が消えた時

/* ---------- 一コマ ---------- */
let stage = null, last = 0, running = false, started = false, mark = false; const hist = [], px = new Uint8Array(4);
function frame(t) {
  if (!running) return; requestAnimationFrame(frame); const gap = last ? t - last : 16; last = t; const dt = Math.min(.25, gap / 1000), u0 = G.up, t0 = performance.now(); if (started) walk(Math.min(dt, S.auto ? .25 : .06));
  stage.update(dt, P.s, P.v, camera.position); const t1 = performance.now(); draw(); if (measure) ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px);
  const row = [+t.toFixed(1), +gap.toFixed(1), +(t1 - t0).toFixed(2), +P.s.toFixed(1), G.up - u0, G.bytes, source.stat.netBytes, stage.store.size, stage.audit().length, stage.secs.some((q) => L * q.i - 3 < P.s && P.s < L * (q.i + 1) + 3 && !q.readyMs) ? 1 : 0]; if (S.rec) S.rec.push(row); hist.push(row); if (hist.length > 300) hist.shift(); if (hud.next < t) { hud.next = t + 250; hud(); }
}
const pc = (a, p) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * p))] : 0; }, mb = (b) => +(b / 1048576).toFixed(1);
function summary(rows) { const g = rows.slice(1).map((r) => r[1]), med = pc(g, .5); return { コマ数: g.length, 間隔ms: { 中央: +med.toFixed(1), p95: +pc(g, .95).toFixed(1), 最大: +Math.max(...g).toFixed(1) }, 中央の2倍超: g.filter((x) => x > Math.max(50, med * 2)).length, 送信MB: { 合計: mb(rows.reduce((a, r) => a + r[4], 0)), 一コマ最大: mb(Math.max(...rows.map((r) => r[4]))) }, GPU確保MB: { 開始: mb(rows[0][5]), 平均: mb(rows.reduce((a, r) => a + r[5], 0) / rows.length), 最大: mb(Math.max(...rows.map((r) => r[5]))), 終了: mb(rows.at(-1)[5]) }, 台帳のずれ: Math.max(...rows.map((r) => r[8])), 区画の用意待ちコマ: rows.filter((r) => r[9]).length }; }

/* ---------- 画面 ---------- */
const ST = { ready: '●', idle: '○', failed: '×' }, short = { 'tree.oak0': '楢 1', 'tree.oak1': '楢 2', 'tree.birch0': '白樺', 'tree.fir0': 'もみ', rock: '岩', wallstone: '石垣の石', grass: '草', daisy: '野の花', gate: '木の門', house: '家', arch: '石アーチ', 'tex.bark': '樹皮の絵', 'tex.bark_n': '樹皮の凹凸', 'tex.rock': '岩肌の絵', 'tex.rock_n': '岩肌の凹凸', 'tex.dirt': '土の絵', 'tex.dirt_n': '土の凹凸', 'tex.wood': '木目の絵', 'tex.rubble': '石積みの絵', 'tex.shingle': '板葺きの絵', 'tex.litter': '落ち葉の絵' };
function hud() {
  if (!stage) return; for (const [i, e] of [...$('strip').children].entries()) { const q = stage.secs[i]; e.className = q.state === 'out' ? '' : q.readyMs ? 'on' : 'busy'; } $('me').style.left = P.s / LEN * 100 + '%';
  const t = stage.store.table(), refs = t.reduce((a, e) => a + e.refs.length, 0); $('brief').textContent = `GPUに ${t.length} 個・${mb(t.reduce((a, e) => a + (['ready', 'idle'].includes(e.st) ? e.bytes : 0), 0))}MB　参照 ${refs}`; if ($('panel').hidden) return;
  const g = hist.map((r) => r[1]), q = stage.store.stat, c = source.stat; $('num').textContent = `コマ間隔 中央 ${pc(g, .5).toFixed(0)}・最大 ${Math.max(0, ...g).toFixed(0)} ms（直近${g.length}コマ）\nGPUに確保 ${mb(G.bytes)}MB（影・遠景を含む全体）\n通信 ${mb(c.netBytes)}MB・${c.net}回　端末の控えから ${mb(c.cacheBytes)}MB・${c.cache}回\n送信 ${q.uploads}個　使い回し ${q.hits + q.joins + q.revives}回　解放 ${q.disposes}個\n失敗 ${q.fails}・照合不一致 ${c.corrupt}　目録 v${stage.manifest.version}（${Object.entries(stage.versions()).map(([k, v]) => k + '=v' + v).join(' ')}）\n台帳のずれ ${stage.audit().length}　照合 ${canVerify() ? 'SHA-256' : 'この環境では大きさだけ'}`;
  const by = {}; for (const e of t) for (const id of Object.keys(stage.manifest.assets)) if (e.file.startsWith('blobs/' + id.replace('.', '-') + '.')) (by[id] ??= []).push(e);
  $('tbl').innerHTML = '<tr><th>部品<th>A<th>B<th>C<th>GPU上</tr>' + Object.keys(stage.manifest.assets).map((id) => { const l = by[id] || []; return `<tr><td>${short[id]}` + IDS.map((s) => { const e = l.find((e) => e.refs.some((o) => o.startsWith(s + '#'))); return `<td>${stage.manifest.sections[s].need.includes(id) ? (e ? ST[e.st] || '…' : '·') : ''}`; }).join('') + `<td>${l.filter((e) => ['ready', 'idle'].includes(e.st)).length || ''}${l.some((e) => e.st === 'idle') ? ' 控え' : ''}</tr>`; }).join('');
}
hud.next = 0; function panel() { $('panel').hidden = !$('panel').hidden; $('panelBtn').setAttribute('aria-expanded', !$('panel').hidden); hud(); } function setMark(v) { mark = v; stage?.setMark(v); $('mark').setAttribute('aria-pressed', v); }
const say = (m) => { $('msg').textContent = m; $('msg').hidden = !m; clearTimeout(say.t); if (m) say.t = setTimeout(() => ($('msg').hidden = true), 4500); };
function begin() { started = true; $('start').hidden = true; $('hud').hidden = false; canvas.focus(); } const trip = (speed, trips = 1, o = {}) => { S.auto = { dir: 1, speed, trips, ...o }; };
$('go').onclick = begin; $('panelBtn').onclick = panel; $('mark').onclick = () => setMark(!mark); $('auto').onclick = () => { S.auto ? (S.auto = null) : trip(6, 99); say(S.auto ? '自動で往復します。もう一度押すと止まります' : '止めました'); };
$('fail').onclick = async () => { await source.clear(); fault.match = 'tree-oak1'; fault.fail = 3; say('控えを消し、次に「楢 2」を通信で取る時に3回失敗させます。遠い姿のまま立ち、数秒後に取り直します'); if (stage.mode === 'pack') { fault.match = '/packs/'; } };
$('v2').onclick = async () => { try { const to = stage.manifest.version === 1 ? 'manifest-v2.json' : 'manifest.json', { m } = await getManifest(to); stage.setManifest(m); say(`目録を v${m.version} にしました。いま見えている区画はそのまま、次に入る区画から岩肌が変わります`); hud(); } catch (e) { say('目録を読めませんでした。いまの版のまま続けます'); } };
$('wipe').onclick = async () => { await source.clear(); say('この端末に保存した部品を消しました'); };
$('rec').onclick = () => { P.s = S0; S.rec = []; $('rec').disabled = true; const n0 = { ...source.stat }, q0 = { ...stage.store.stat }; say('往復を計測しています。画面を前に出したままお待ちください'); trip(8, 1, { done() { const r = S.rec; S.rec = null; $('rec').disabled = false; $('out').hidden = false; $('out').value = JSON.stringify({ 方式: MODES[S.mode].name, 軽量: S.lite, 画素: [canvas.width, canvas.height], 端末: navigator.userAgent, ...summary(r), 通信MB: mb(source.stat.netBytes - n0.netBytes), 控えからMB: mb(source.stat.cacheBytes - n0.cacheBytes), GPUへ送った部品: stage.store.stat.uploads - q0.uploads }, null, 1); say('計測が終わりました'); } }); };
$('copy').onclick = async () => { $('out').hidden = false; $('out').select(); try { await navigator.clipboard.writeText($('out').value); say('写しました'); } catch { say('枠の中から写してください'); } };
for (const [k, m] of Object.entries(MODES)) { const b = document.createElement('button'); b.textContent = m.name; b.dataset.m = k; b.title = m.note; b.onclick = () => { S.mode = k; boot(); }; $('modes').append(b); }
$('strip').innerHTML = IDS.map((k) => `<i>${NAMES[k]}</i>`).join(''); if (touch) $('help').textContent = '左の丸で歩く・右の丸で見回す（いっぱいに倒すと走る）';

/* ---------- 起動・方式の切り替え・描画の中断からの復帰 ---------- */
let bootMs = 0; const tuneQ = Q.has('tune') ? JSON.parse(Q.get('tune')) : {}; let man = null;
async function boot() {
  const my = (boot.n = (boot.n || 0) + 1); running = false; S.auto = S.rec = null; $('rec').disabled = false; $('loader').hidden = false; $('load').textContent = `「${MODES[S.mode].name}」で景色を用意しています`; for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.m === S.mode); $('note').textContent = MODES[S.mode].note;
  if (stage) { man = stage.manifest; stage.dispose(); stage = null; } const t0 = performance.now(); if (!man) { const r = await getManifest(Q.get('m') === '2' ? 'manifest-v2.json' : 'manifest.json'); man = r.m; log('manifest', { v: man.version, from: r.from }); source.sweep(man).catch(() => {}); }
  P.x = cx(P.s); const st = await createStage({ scene, renderer, source, manifest: man, mode: S.mode, lite: S.lite, tune: tuneQ, log, unsafe: Q.has('unsafe') }); if (my !== boot.n) { st.dispose(); return; } stage = st; stage.setMark(mark);
  while (!stage.ready(P.s)) { if (my !== boot.n) return; if (ctx.isContextLost()) return; stage.update(.1, P.s, 0, camera.position); draw(); await new Promise((r) => setTimeout(r, 8)); } draw(); bootMs = performance.now() - t0; $('loader').hidden = true; if (!started) $('start').hidden = false; last = 0; hist.length = 0; running = true; if (!manual) requestAnimationFrame(frame);
}
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; if (stage) { man = stage.manifest; stage.dispose(); stage = null; } $('load').textContent = '描画が中断されました。景色を用意し直します'; $('loader').hidden = false; }); canvas.addEventListener('webglcontextrestored', () => { G.bytes = G.tex = G.buf = 0; shadowS = -1e9; boot(); });
const settleAt = async (s, ms = 60000) => { P.s = s; P.x = cx(s); P.yaw = Math.atan2(-(cx(s + 7) - P.x), 7); P.pitch = -.02; P.v = 0; const t = performance.now(); do { stage.update(.25, P.s, 0, camera.position); camera.position.set(P.x, 0, -P.s); await new Promise((r) => setTimeout(r, 4)); if (performance.now() - t > ms) throw new Error('整わない ' + s); } while (!stage.steady() || !stage.ready(s)); for (let k = 0; k < 6; k++) stage.update(.25, P.s, 0, camera.position); shadowS = -1e9; draw(); draw(); };
window.SA = { P, S, G, get stage() { return stage; }, get bootMs() { return bootMs; }, source, logs, renderer, scene, camera, ctx, trip, begin, summary, fault, boot, hud, setMark, settleAt, getManifest, draw, startRec() { S.rec = []; }, stopRec() { const r = S.rec; S.rec = null; return r; }, step(dt = 1 / 30) { if (S.auto) walk(dt); stage.update(dt, P.s, P.v, camera.position); draw(); } };
boot().then(() => (window.__ready = true)).catch((e) => { console.error(e); window.__err = String(e.stack || e); $('load').textContent = '用意に失敗しました：' + e.message; });
