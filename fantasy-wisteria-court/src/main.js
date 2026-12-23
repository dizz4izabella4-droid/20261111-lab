import * as T from 'three';
import { loadTex, makeMats, U, SUN } from './mats.js';
import { buildCourt, YAW, EYE, diag } from './court.js';
import { at, rngOf } from './kit.js';
import { startSound } from './sound.js';
const $ = (s) => document.querySelector(s), Q = new URLSearchParams(location.search), FC = window.FantasyControls;
const store = { get: (k) => { try { return localStorage.getItem('fantasyWisteria.' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('fantasyWisteria.' + k, v); } catch { } } };
const quality = Q.get('q') || store.get('quality') || (FC.mobile ? 'lite' : 'std'), lite = quality === 'lite';
const FOV = 48.3; // 原画の縦画角（消失点から推定）

const canvas = $('#c');
const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(FC.pixelRatio(lite ? 1.25 : 2)); R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.fog = new T.Fog('#c9defa', 38, 330);
const cam = new T.PerspectiveCamera(FOV, 1, .08, 900); cam.rotation.order = 'YXZ';

const sun = new T.DirectionalLight('#fff0d2', Math.PI * .80); sun.castShadow = true;
{ const c = new T.Vector3(-4, 0, -11); sun.position.copy(c).addScaledVector(SUN, 40); sun.target.position.copy(c); const s = sun.shadow; s.mapSize.set(lite ? 1536 : 3072, lite ? 1536 : 3072); Object.assign(s.camera, { left: -14, right: 14, top: 15, bottom: -15, near: 5, far: 80 }); s.bias = -.0004; s.normalBias = .025; s.radius = 2.2; }
const hemi = new T.HemisphereLight('#e2e2ff', '#ffe3c4', Math.PI * .73); scene.add(sun, sun.target, hemi);

// 空
const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { s: { value: SUN } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform vec3 s; void main(){ vec3 v = normalize(d); float h = max(v.y, 0.); vec3 c = mix(vec3(.70,.86,.995), vec3(.36,.62,.965), smoothstep(0.,.42,h)); c = mix(c, vec3(.20,.47,.90), smoothstep(.4,1.,h)); c += vec3(.24,.17,.08)*pow(max(dot(v,s),0.),8.); gl_FragColor = vec4(c,1.); 
#include <colorspace_fragment>
}` });
skyMat.fragmentShader = skyMat.fragmentShader.replace('vec4(c,1.);', 'vec4(pow(c, vec3(1.9)),1.);');
const sky = new T.Mesh(new T.SphereGeometry(700, 32, 20), skyMat); sky.frustumCulled = false; sky.renderOrder = -5; scene.add(sky);

let world, water = [], fall = [], sound;
const step = async (t) => { $('#load span').textContent = t; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };

function clouds(tx) {
  const mk = (az, el, w, k, o = 1) => { const g = new T.PlaneGeometry(w, w / 2), u = (k % 2) * .5, v = 1 - ((k >> 1) + 1) * .5, a = g.attributes.uv; for (let i = 0; i < 4; i++) a.setXY(i, u + a.getX(i) * .5, v + a.getY(i) * .5); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: tx.clouds, transparent: true, opacity: o, depthWrite: false, fog: false, toneMapped: false })); const D = 600; m.position.set(Math.sin(az) * Math.cos(el) * D, Math.sin(el) * D, -Math.cos(az) * Math.cos(el) * D); m.lookAt(0, 0, 0); m.renderOrder = -4; scene.add(m); fall.push(['cloud', m, az, el]); };
  // 原画で雲が見える向き
  mk(-YAW + .47, .385, 185, 1); mk(-YAW + .225, .262, 105, 2, .95); mk(-YAW + .30, .235, 60, 0, .8); mk(-YAW - .9, .30, 200, 3);
  for (let i = 0; i < 9; i++) mk(1.4 + i * .47, .14 + (i * 37 % 10) * .035, 150 + (i * 53 % 7) * 26, i % 4, .95);
}
function hills() { // 遠景の丘
  const mk = (R0, h, c, seed, y) => { const n = 160, p = [], ix = [], r = rngOf(seed), ph = [r() * 6, r() * 6, r() * 6]; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, H = h * (.55 + .28 * Math.sin(a * 3 + ph[0]) + .2 * Math.sin(a * 7 + ph[1]) + .06 * Math.sin(a * 23 + ph[2])); p.push(Math.cos(a) * R0, y, Math.sin(a) * R0, Math.cos(a) * R0 * 1.12, y + Math.max(2, H), Math.sin(a) * R0 * 1.12); if (i < n) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, fog: false }))); };
  mk(420, 62, '#a9c6ea', 4, -4); mk(300, 34, '#a3c5bd', 9, -4); mk(190, 15, '#a5c787', 14, -3);
  const g = new T.Mesh(new T.CircleGeometry(215, 48), new T.MeshLambertMaterial({ color: '#a9cc68' })); g.rotation.x = -Math.PI / 2; g.position.y = -.12; scene.add(g);
  // ラベンダーの畝（テラスの眺め）
  const rows = new T.InstancedMesh(new T.CylinderGeometry(.5, .8, 1, 6, 1), new T.MeshLambertMaterial(), 26); const c = new T.Color(); for (let i = 0; i < 26; i++) { const p = diag(-34 + i * 2.8, 0, -46); rows.setMatrixAt(i, at(p.x, .1, p.z, YAW, Math.PI / 2, 0, [1, 58, 1])); rows.setColorAt(i, c.set(i % 5 === 4 ? '#a9cc68' : '#a68be0')); } rows.computeBoundingSphere(); scene.add(rows);
}
const N3 = `vec2 h2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453)*2.-1.; } float vn(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f); return mix(mix(dot(h2(i),f),dot(h2(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h2(i+vec2(0,1)),f-vec2(0,1)),dot(h2(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y); }`;
function fountain(c) {
  const surf = (R0, y, amp) => { const m = new T.Mesh(new T.CircleGeometry(R0, 40), new T.ShaderMaterial({ uniforms: { uT: U.uT, a: { value: amp } }, vertexShader: 'varying vec3 w; varying vec2 q; void main(){ q = position.xy; vec4 p = modelMatrix*vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }', fragmentShader: `varying vec3 w; varying vec2 q; uniform float uT, a; ${N3}
    float H(vec2 p){ float r = length(p); return .0035*sin((r-.62)*42. - uT*7.)*exp(-abs(r-.62)*3.5)*a + .010*vn(p*5. + uT*.45) + .005*vn(p*12. - uT*.7); }
    void main(){ float e=.012; vec3 n = normalize(vec3(H(q)-H(q+vec2(e,0)), e, H(q)-H(q+vec2(0,e)))); vec3 v = normalize(cameraPosition - w); float f = .05 + .95*pow(1.-max(dot(n,v),0.),4.); vec3 r = reflect(-v,n); vec3 sk = mix(vec3(.70,.86,1.),vec3(.22,.48,.92), smoothstep(0.,.6,r.y)); float cau = pow(max(0., 1.-abs(vn(q*5.+uT*.35)*3.)),3.); vec3 dp = mix(vec3(.16,.46,.68),vec3(.30,.66,.82), .35+.4*cau); vec3 col = mix(dp, sk, clamp(f*1.05+.10,0.,1.)); col += vec3(1.,.95,.85)*pow(max(dot(r, normalize(vec3(.5,.95,.65))),0.),180.)*1.6; float foam = smoothstep(.10,.0,abs(length(q)-.62))*a*smoothstep(.1,.45,vn(q*22.+uT*2.)+.25); col = mix(col, vec3(.95,.98,1.), foam*.55); gl_FragColor = vec4(pow(col, vec3(1.7)),1.);
#include <colorspace_fragment>
}` })); m.rotation.x = -Math.PI / 2; m.position.set(c.x, y, c.z); scene.add(m); water.push(m); };
  surf(1.37, .64, 1); surf(.53, 1.225, 0);
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uT: U.uT }, vertexShader: 'uniform float uT; attribute float ph; varying vec2 u; varying float p; void main(){ u = uv; p = ph; vec3 q = position; q.x += sin(uT*5.+ph*9.+uv.y*9.)*.005*uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(q,1.); }', fragmentShader: `varying vec2 u; varying float p; uniform float uT; ${N3} void main(){ float s = vn(vec2(u.x*3.+p*17., u.y*5. - uT*4.2 + p*7.))*.9+.55; float e = smoothstep(0.,.3,u.x)*smoothstep(1.,.7,u.x); float a = e*(.30+.6*s)*smoothstep(1.02,.85,u.y); gl_FragColor = vec4(mix(vec3(.72,.86,.98),vec3(1.),s), clamp(a,0.,.92)); 
#include <colorspace_fragment>
}` });
  const pos = [], uv = [], ph = [], ix = []; let n = 0;
  const jet = (a, r0, y0, vr, vy, y1, w, id) => { const S = 12, tEnd = (vy + Math.sqrt(vy * vy + 19.6 * (y0 - y1))) / 9.8; for (const tw of [0, 1.57]) { for (let i = 0; i <= S; i++) { const t = i / S * tEnd, r = r0 + vr * t, y = y0 + vy * t - 4.9 * t * t, W = w * (1 + i / S * .5), dx = Math.cos(a + 1.57) * Math.cos(tw) + Math.cos(a) * Math.sin(tw), dz = Math.sin(a + 1.57) * Math.cos(tw) + Math.sin(a) * Math.sin(tw); for (const s of [-1, 1]) { pos.push(c.x + Math.cos(a) * r + dx * W * s, y, c.z + Math.sin(a) * r + dz * W * s); uv.push(s * .5 + .5, i / S); ph.push(id * .137 % 1); } if (i < S) ix.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); n += 2; } } };
  for (let i = 0; i < 14; i++) jet(i / 14 * 6.283 + .1 * Math.sin(i * 5), .60, 1.26, .16 + .05 * Math.sin(i * 3), .12, .64, .009 + .006 * Math.abs(Math.sin(i * 2.3)), i);
  for (let i = 0; i < 9; i++) jet(i / 9 * 6.283, .02, 1.37, .10 + .035 * Math.sin(i * 4), 1.75 + .3 * Math.sin(i * 7), 1.23, .011, i + 20); for (let i = 0; i < 3; i++) jet(i * 2.1, .0, 1.37, .03, 2.0, 1.3, .015, i + 40);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('ph', new T.Float32BufferAttribute(ph, 1)); g.setIndex(ix); scene.add(new T.Mesh(g, mat));
}
let drift; function petals(mats, geo) { const n = lite ? 26 : 48, r = rngOf(9), me = new T.InstancedMesh(geo, mats.petal, n), c = new T.Color(); me.frustumCulled = false; const D = []; for (let i = 0; i < n; i++) { D.push([-9 + r() * 12, r() * 5, -14 + r() * 13, r() * 6.28, .16 + r() * .2, .04 + r() * .025]); me.setColorAt(i, c.set(i % 3 ? '#e9b8dd' : '#c49cf0')); } scene.add(me); drift = (t) => { const q = new T.Matrix4(); D.forEach(([x, y, z, p, v, s], i) => { const Y = ((y - t * v) % 5 + 5) % 5; q.copy(at(x + Math.sin(t * .5 + p) * .5 + (5 - Y) * -.25, Y + .02, z + Math.cos(t * .4 + p) * .4, p + t * .6, t * 1.1 + p, t * .8, s)); me.setMatrixAt(i, q); }); me.instanceMatrix.needsUpdate = true; }; drift(0); }

// ── 歩く・見回す ──
const VIEWS = { art: [0, 0, YAW, .063], pergola: [-6.9, -13.2, Math.PI + .32, .10], fountain: [2.9, -8.4, 1.05, .10], street: [-5.0, -28.2, Math.PI + .15, .10], terrace: [diag(-.6, 0, -4.6).x, diag(-.6, 0, -4.6).z, YAW - .02, .05] };
const P = { x: 0, z: 0, yaw: YAW, pitch: .063, vx: 0, vz: 0 }, keys = new Set(); let art = true;
const go = (n) => { const v = VIEWS[n]; Object.assign(P, { x: v[0], z: v[1], yaw: v[2], pitch: v[3], vx: 0, vz: 0 }); art = n === 'art'; };
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { go(b.dataset.go); canvas.focus(); }));
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && e.target === canvas) e.preventDefault(); if (e.code === 'KeyR') go('art'); });
addEventListener('keyup', (e) => keys.delete(e.code)); const clear = () => { keys.clear(); drag = null; }; addEventListener('blur', clear); document.addEventListener('visibilitychange', () => document.hidden && clear());
let drag = null, tl = null; const look = (dx, dy, k) => { P.yaw -= dx * k; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * k)); };
canvas.addEventListener('pointerdown', (e) => { canvas.focus(); hideHint(); if (e.pointerType === 'touch') { if (!tl && e.clientX < innerWidth * .42) { /* 右側は共通部品が受け持つ */ tl = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { } } return; } if (e.button === 0 || e.button === 2) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { if (tl && tl.id === e.pointerId) { look(e.clientX - tl.x, e.clientY - tl.y, .0045); tl.x = e.clientX; tl.y = e.clientY; } return; } if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, .0030); drag = { x: e.clientX, y: e.clientY }; } });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, (e) => { if (tl && tl.id === e.pointerId) tl = null; if (e.pointerType !== 'touch') drag = null; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
let hintT = 0; const hideHint = () => { clearTimeout(hintT); hintT = setTimeout(() => $('#hint').classList.add('off'), 3500); };
function collide(p) { for (let it = 0; it < 3; it++) for (const [ax, az, bx, bz, r] of world.solids) { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / l)) : 0, X = p.x - ax - dx * t, Z = p.z - az - dz * t, d = Math.hypot(X, Z), R1 = r + .26; if (d < R1 && d > 1e-6) { p.x += X / d * (R1 - d); p.z += Z / d * (R1 - d); } } }
function update(dt) {
  const c = FC.read(canvas, dt, {}); let x = c.x, z = c.z; const K = (a, b) => (keys.has(a) || keys.has(b)) ? 1 : 0; x += K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'); z += K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown'); const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; }
  if (c.lookX || c.lookY) look(c.lookX, c.lookY, .0045); if (c.reset) go('art'); if (n > 0) hideHint();
  const sp = K('ShiftLeft', 'ShiftRight') ? 3.6 : 2.1, s = Math.sin(P.yaw), o = Math.cos(P.yaw), tx = (x * o - z * s) * sp, tz = (-x * s - z * o) * sp, k = 1 - Math.exp(-dt * 9);
  P.vx += (tx - P.vx) * k; P.vz += (tz - P.vz) * k; if (!n && Math.hypot(P.vx, P.vz) < .01) P.vx = P.vz = 0;
  let L = Math.hypot(P.vx, P.vz) * dt, m = Math.max(1, Math.ceil(L / .1)); for (let i = 0; i < m; i++) { P.x += P.vx * dt / m; P.z += P.vz * dt / m; collide(P); }
}
function place() { cam.position.set(P.x, EYE, P.z); cam.rotation.set(P.pitch, P.yaw, 0); }
function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w / h >= 1 ? FOV : Math.min(72, FOV * (1 + (1 - w / h) * .75)); cam.updateProjectionMatrix(); }
addEventListener('resize', resize);
let last = 0, tt = 0, stopLoop = false, fN = 0, fT = 0;
function frame(now) { if (stopLoop) return; requestAnimationFrame(frame); if (document.hidden) { last = now; return; } const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; tt += dt; update(dt); draw(tt); fN++; fT += raw; if (fT > 1) { if (Q.has('fps')) $('#fps').textContent = `${(fN / fT).toFixed(0)}fps ${R.info.render.calls}draw ${(R.info.render.triangles / 1e3).toFixed(0)}k`; fN = fT = 0; } sound?.at(P, world.fountain); }
function draw(t) { U.uT.value = t; drift?.(t); place(); world.f.update(cam.position); sky.position.copy(cam.position); R.render(scene, cam); }

(async () => {
  try {
    resize(); await step('石と光を用意しています'); const tx = await loadTex(window.WISTERIA_TEX || Object.fromEntries(['ashlar', 'ashlar_n', 'flag', 'flag_n', 'slate', 'slate_n', 'trim', 'trim_n', 'wood', 'wood_n', 'dapple', 'clouds'].map(k => [k, `assets/${k}.webp`])));
    const mats = makeMats(tx); { const pm = new T.PMREMGenerator(R), s2 = new T.Scene(); s2.add(new T.Mesh(sky.geometry, skyMat)); mats.glass.envMap = pm.fromScene(s2).texture; }
    await step('中庭を建てています'); world = buildCourt(lite); U.uMask.value = world.mask;
    await step('藤を咲かせています'); world.k.build(mats, scene, { glass: false, flag: false }); world.f.build(mats, scene); clouds(tx); hills(); fountain(world.fountain); petals(mats, world.f.geo.petal);
    // 額縁の壁は、原画どおり木もれ日だけを落とす（壁そのものの影は描かない）
    await step('日が差すのを待っています'); draw(0); R.shadowMap.autoUpdate = false; $('#load').classList.add('off'); document.body.classList.add('ready');
    const snd = $('#snd'); let on = store.get('sound') !== 'off'; const lab = () => { snd.textContent = on ? '音：オン' : '音：オフ'; snd.setAttribute('aria-pressed', on); }; lab();
    snd.onclick = () => { on = !on; store.set('sound', on ? 'on' : 'off'); lab(); sound ??= startSound(); sound.set(on); };
    const first = (e) => { if (e.target === snd) return; if (on && !sound) { sound = startSound(); sound.set(true); } }; addEventListener('pointerup', first); addEventListener('keydown', first);
    hintT = setTimeout(() => $('#hint').classList.add('off'), 9000);
    window.WISTERIA = { P, go, draw, update, R, scene, cam, world, quality, stop() { stopLoop = true; }, info: () => ({ tri: R.info.render.triangles, calls: R.info.render.calls, geo: R.info.memory.geometries, tex: R.info.memory.textures }) };
    if (Q.has('view')) go(Q.get('view')); if (!Q.has('shot')) requestAnimationFrame((t) => { last = t; frame(t); });
  } catch (e) { console.error(e); $('#load span').textContent = '表示できませんでした：' + e.message; }
})();
$('#q').textContent = '画質：' + (lite ? '軽量' : '標準'); $('#q').onclick = () => { store.set('quality', lite ? 'std' : 'lite'); const u = new URL(location.href); u.searchParams.delete('q'); location.href === u.href ? location.reload() : location.replace(u); };
if (!/github\.io$|^127\.|^localhost$/.test(location.hostname)) $('#back').hidden = true; // 単体で開いたときは行き先がない
