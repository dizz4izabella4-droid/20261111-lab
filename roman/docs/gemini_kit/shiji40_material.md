# 指示書40の材料：役割が空欄のファイル（44個）

作り方：Claude が `node tools/code_map/code_map.mjs .` の「役割」が `—` の行を抜き出し、各ファイルについて下の4つを並べた。ゲームのコードを読めない人でも役割の1行が書けるように、ファイルの頭の部分も付けてある。

## 役割が書いてあるファイルの例（書き方の見本）

- `js/acefx.js`：操縦席から見える「エースパイロット感」の演出（主観視点だけ。機体の外見・外からのカメラは作らない）
- `js/audio.js`：Synthesized sound: engine, boost, whooshes, impacts, explosi…
- `js/bgm.js`：BGM: 場面名 → 曲 の対応表で切り替える。いまは全場面が同じ1曲。曲が増えたらここに足すだけ。
- `js/collapse.js`：レーザーで壊した構造物の「崩れ」（見た目だけ）。当たり判定の箱を外す処理は destruct.js のまま。
- `js/controls_table.js`：操作表（2026-12-16）。操作の「案内の文字」はここだけ直す。
- `js/course.js`：巨大構造物コース: structures.js(Gemini製+当たり判定修正)を、飛行テスト場(Range)と同じ口で…
- `js/descent.js`：EMBER LINE：宇宙から街へ途切れずに降りていく話の最初の形（話・敵の配置はこれから本人が決める）。
- `js/destruct.js`：構造物を壊す仕組み。
- `js/devmode.js`：開発者モードのオン・オフ（2026-12-16）。読むのも書くのもここだけ。保存名 roman.devMode（'1'＝…
- `js/director.js`：会話アルゴリズム AIDirector v2（ORBITAL LANCER 対応版）を、ゲームのモジュールにしたもの。
- `js/drones.js`：敵ドローン（体当たり型）。昔の戦い（戦場跡）の生き残りの無人機で、採掘区・工業区の外れにも流れてきている。
- `js/edgearrows.js`：画面端の矢印：画面の外にいる敵機の方向を、画面のふちに三角で示す。

## `js/cockpit.js`（305行）

- 公開する名前：Cockpit
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：mfd、Cockpit、frame、scan、drawRadar、drawADI、drawStatus

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { MonitorHud } from './monitor.js';
// The cockpit lives in its own scene, in ship-local coordinates (eye at origin, looking -Z).
// It is rendered last with a cleared depth buffer so it never clips the world.
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
const _lq = new THREE.Quaternion(), _le = new THREE.Euler(0, 0, 0, 'YXZ');
function mfd(size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { c, ctx: c.getContext('2d'), tex, size };
}
export class Cockpit {
  constructor(t) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.02, 30);
    this.headPos = new THREE.Vector3(); this.headVel = new THREE.Vector3();
    this.headRot = new THREE.Vector3(); this.headQuat = new THREE.Quaternion();
    this.lookYaw = 0; this.lookPitch = 0;   // [2026-12-13] 首の動き（headlook.js）。G で揺れる頭の上に重ねる
    this.mfdTimer = 0; this.time = 0;
    const S = this.scene;
    // ---------- lights: a closed cockpit is lit by the panoramic monitor itself (env) + small interior lamps
    this.scene.environmentIntensity = 0.75;
    this.fill = new THREE.PointLight(0xffe2b8, 0.25, 2.5, 2); this.fill.position.set(0, 0.6, 0.2); S.add(this.fill);
    this.glowL = new THREE.PointLight(0x7fe9ff, 0.12, 1.2, 2); this.glowL.position.set(0, -0.3, -0.45); S.add(this.glowL);
    this.warnL = new THREE.PointLight(0xff3020, 0.0, 3, 2); this.warnL.position.set(0, 0.2, 0.1); S.add(this.warnL);
    // ---------- materials
    const frameM = new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.7, roughness: 0.42, map: t.cockpit.map, bumpMap: t.cockpit.bump, bumpScale: 0.5 });
    const consoleM = new THREE.MeshStandardMaterial({ color: 0x454b54, metalness: 0.4, roughness: 0.66 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x15171b, metalness: 0.4, roughness: 0.75 });
    const gripM = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.1, roughness: 0.85 });
    const trimM = new THREE.MeshStandardMaterial({ color: 0xd28a2a, metalness: 0.3, roughness: 0.5 });
    const ledM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.65, 0.55) });
    this.ledM = ledM;
    // [2026-12-09] 実写系の内装テクスチャ（Gemini 指示書14）。読めるまでは上の単色のまま。画像は暗めなので、色を白にして画像の明るさをそのまま使う。
    // repeat：枠・計器台＝1枚が約50cm、にぎり＝約10cm になるように（ExtrudeGeometry の UV はメートル、円柱・トーラスは0〜1）
    const ld = new THREE.TextureLoader();
    const skin = (file, mat, repeat, extra) => ld.load(`textures/${file}.webp`, (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; tx.repeat.set(...repeat);
      mat.map = tx; mat.color.set(0xffffff); if (extra) extra(mat); mat.needsUpdate = true;
```

## `js/debris.js`（258行）

- 公開する名前：rockGeo、DebrisField
- このファイルを読み込んでいる所：`js/main.js`、`js/mission_m1.js`
- 一番上の段の関数・クラス：rockGeo、chunkGeo、trussGeo、rockMaterial、DebrisField

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, makeNoise3D, fbm3, clamp } from './util.js';
import { convexGeo, buildHulk } from './models.js';
const TABLE = 8192, CELL = 120;
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
export function rockGeo(detail, seed, squash) {   // [2026-12-11] 初回任務の道中の岩でも使う
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const n = makeNoise3D(seed), n2 = makeNoise3D(seed + 9);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i).normalize();
    let d = 1 + fbm3(n, _v.x * 1.4, _v.y * 1.4, _v.z * 1.4, 5) * 0.75;
    const ridge = 1 - Math.abs(fbm3(n2, _v.x * 3, _v.y * 3, _v.z * 3, 3));
    d += (ridge - 0.6) * 0.12;
    // craters
    d -= Math.max(0, n2(_v.x * 5 + 7, _v.y * 5, _v.z * 5) - 0.55) * 0.5;
    _v.multiplyScalar(d).multiply(squash);
    p.setXYZ(i, _v.x, _v.y, _v.z);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
function chunkGeo(seed) {
  const r = rng(seed); const parts = [];
  const k = 3 + (r() * 3 | 0);
  for (let i = 0; i < k; i++) {
    const w = 0.6 + r() * 1.6, h = 0.08 + r() * 0.5, d = 0.6 + r() * 1.8;
    const pts = [];
    for (let j = 0; j < 10; j++) pts.push(new THREE.Vector3((r() - 0.5) * w, (r() - 0.5) * h, (r() - 0.5) * d));
    pts.push(new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, 0, d / 2));
    const g = convexGeo(pts, 0.25);
    g.rotateX((r() - 0.5) * 2); g.rotateY(r() * 6); g.rotateZ((r() - 0.5) * 2);
    g.translate((r() - 0.5) * 1.0, (r() - 0.5) * 0.8, (r() - 0.5) * 1.0);
    parts.push(g);
  }
  // a broken pipe
```

## `js/flier.js`（784行）

- 公開する名前：buildFlier、poseFlier、attachFlier、setShownForm
- このファイルを読み込んでいる所：`js/main.js`、`js/wingmen.js`
- 一番上の段の関数・クラス：swapAttr、mirrorX、prep、mergeBucket、chineRing、diamondRing、facetedWing、finSlab、sawtoothStrip、setPlume、buildFlier、poseFlier、attachFlier、setShownForm

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MS_SCHEMES } from './ms.js';
import { loft, convexGeo } from './models.js';
import { makePlume } from './fx.js';
import { clamp, boxUV } from './util.js';
import { flierLookMode } from './flier_look.js';
// Original angular twin-engine stealth air-superiority fighter (G40 cruise form).
// Axes: nose toward -Z, up +Y, right +X. Origin at fuselage centre of lift.
// Dimensions: length ~19 m (z = -10.4 .. +8.5), wingspan ~13.5 m, height ~5.0 m.
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const MAX_SURF = 20 * DEG;
const BRAKE_RUD = 25 * DEG;
const ZERO_AV = { x: 0, y: 0, z: 0 };
const _lastForm = new WeakMap();
const _col = new THREE.Color();
function swapAttr(attr, i, j) {
  const s = attr.itemSize;
  const arr = attr.array;
  for (let k = 0; k < s; k++) {
    const a = i * s + k;
    const b = j * s + k;
    const tmp = arr[a];
    arr[a] = arr[b];
    arr[b] = tmp;
  }
}
function mirrorX(g) {
  const m = g.index ? g.toNonIndexed() : g.clone();
  m.scale(-1, 1, 1);
  const pos = m.attributes.position;
  const nrm = m.attributes.normal;
  const uv = m.attributes.uv;
  const col = m.attributes.color;
  for (let i = 0; i < pos.count; i += 3) {
    swapAttr(pos, i + 1, i + 2);
    if (nrm) swapAttr(nrm, i + 1, i + 2);
    if (uv) swapAttr(uv, i + 1, i + 2);
    if (col) swapAttr(col, i + 1, i + 2);
```

## `js/flier_look.js`（37行）

- 公開する名前：FLIER_LOOK、LOOK、flierLookMode、lookMode
- このファイルを読み込んでいる所：`js/flier.js`
- 一番上の段の関数・クラス：readQualityTier、flierLookMode

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import { IS_PHONE, PHONE_TUNE, loadQuality } from './quality.js';
// Visual detail toggles for roman/js/flier.js (G40 cruise-form stealth fighter).
// Mirrors models_look.js so PC ('high'), Lite ('mid' or phone), and 'low'/'min'
// stay within their respective draw-call and triangle budgets while always
// building the core silhouette.
export const FLIER_LOOK = {
  materialPBR: true,
  surfaceDetail: true,
  emissiveStrips: true,
  plumeDetail: true,
};
export const LOOK = FLIER_LOOK;
function readQualityTier() {
  try {
    if (typeof location !== 'undefined') return loadQuality();
  } catch (e) { /* headless / non-browser fallback */ }
  return 'high';
}
/**
 * Returns the visual detail tier for a given FLIER_LOOK flag:
 * - 'off'  : flag is false, or quality tier is 'low' / 'min' (lite geometry without small details)
 * - 'lite' : phone (IS_PHONE / PHONE_TUNE) or non-phone 'mid' tier (lightweight version)
 * - 'pc'   : non-phone 'high' tier (full PC quality)
 */
export function flierLookMode(key) {
  if (!FLIER_LOOK[key]) return 'off';
  const tier = readQualityTier();
  if (tier === 'low' || tier === 'min') return 'off';
  if (IS_PHONE || PHONE_TUNE || tier !== 'high') return 'lite';
  return 'pc';
}
export const lookMode = flierLookMode;
```

## `js/fx.js`（267行）

- 公開する名前：SpeedStreaks、Trail、makePlume、Particles、Explosions、ほか1
- このファイルを読み込んでいる所：`js/flier.js`、`js/main.js`、`js/ms.js`、`js/playerarms.js`、`js/weapons.js`、`js/wingmen.js`
- 一番上の段の関数・クラス：SpeedStreaks、Trail、makePlume、Particles、Explosions、Shake

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { glowTexture } from './textures.js';
import { clamp, smoothstep } from './util.js';
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
// ---------------------------------------------------------------- speed streaks
export class SpeedStreaks {
  constructor(scene, n = 700, box = 260) {
    this.n = n; this.box = box;
    this.p = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) this.p[i] = (Math.random() * 2 - 1) * box;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 6); this.col = new Float32Array(n * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  update(camPos, vel) {
    const B = this.box, sp = vel.length();
    const k = smoothstep(30, 380, sp);
    const len = 0.03 + k * 0.05;
    for (let i = 0; i < this.n; i++) {
      const o = i * 3;
      for (let a = 0; a < 3; a++) {
        const c = a === 0 ? camPos.x : a === 1 ? camPos.y : camPos.z;
        let d = this.p[o + a] - c;
        if (d > B) this.p[o + a] -= 2 * B; else if (d < -B) this.p[o + a] += 2 * B;
      }
      const x = this.p[o], y = this.p[o + 1], z = this.p[o + 2];
      this.pos[i * 6] = x; this.pos[i * 6 + 1] = y; this.pos[i * 6 + 2] = z;
      this.pos[i * 6 + 3] = x - vel.x * len; this.pos[i * 6 + 4] = y - vel.y * len; this.pos[i * 6 + 5] = z - vel.z * len;
      const dist = Math.hypot(x - camPos.x, y - camPos.y, z - camPos.z);
      const f = (1 - clamp(dist / B, 0, 1)) * (0.15 + k * 0.85) * 0.9;
      this.col[i * 6] = 0.55 * f; this.col[i * 6 + 1] = 0.75 * f; this.col[i * 6 + 2] = 1.0 * f;
      this.col[i * 6 + 3] = 0; this.col[i * 6 + 4] = 0; this.col[i * 6 + 5] = 0;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }
```

## `js/headlook.js`（96行）

- 公開する名前：LOOK、HeadLook、headLookButtons
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：HeadLook、headLookButtons

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { clamp, damp } from './util.js';
// [2026-12-13] 首の動き（視線の先回り）。設定：操縦席は全周スクリーン、パイロットはバイザー付きのヘルメット。
//   首を振ると、
//     スクリーン側（照準・速度ベクトル・敵の印・航路点・端の矢印・操縦席の計器パネル）は機体と宇宙に付いたまま、
//     バイザー側（速度・推力・ブースト・シールド・耐久・武装・警告など自分の状態）は頭についてくる。
//   旋回では曲がる先を、FA OFF の横滑りでは進む向きを、着艦では甲板の方（少し下）を見る。
//   オフ＝これまでどおり視線は機首に固定。設定は localStorage 'roman.headLook'（既定オン）。酔いやすい人向けにタイトルと一時停止画面で切り替えられる。
export const LOOK = {
  turnYaw: 0.34, turnPitch: 0.2,   // 機体の角速度(rad/s)→首の角度(rad)。旋回の先を見る量
  maxYaw: 0.42, maxUp: 0.3, maxDown: 0.45,   // 首の角度の上限（約24°・17°・26°）
  drift: 0.45, driftMin: 60,       // FA OFF で横滑りしているとき、進む向きを見る重み・最低速度(m/s)
  land: 0.6, landDown: 0.12,       // 着艦：目標（航路点・甲板）を見る重み・少し下を見る角度
  rate: 3.2,                       // 首が目標の角度に追いつく速さ（小さいほどゆっくり）
  blend: 2.5,                      // オン・オフを切り替えたときのなめらかさ
  visorLag: 26, visorMax: 16,      // バイザー表示の遅れ（px／首の角速度 rad/s）と上限(px)
};
const KEY = 'roman.headLook';
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();
export class HeadLook {
  constructor() {
    this.on = true;
    try { this.on = localStorage.getItem(KEY) !== '0'; } catch (e) { /* */ }
    this.k = this.on ? 1 : 0;       // オンの度合い（切り替えをなめらかに）
    this.yaw = 0; this.pitch = 0;   // 首の角度（オンの度合いを掛ける前）
    this.outYaw = 0; this.outPitch = 0;   // 実際に使う首の角度
    this.visorX = 0; this.visorY = 0;     // バイザー表示のずれ(px)
    this.listeners = [];
  }
  set(on) {
    this.on = !!on;
    try { localStorage.setItem(KEY, this.on ? '1' : '0'); } catch (e) { /* */ }
    for (const f of this.listeners) f(this.on);
  }
  toggle() { this.set(!this.on); return this.on; }
  onChange(f) { this.listeners.push(f); }
  /**
   * @param dt 経過秒（一時停止中は 0）
   * @param pl 自機（pos・quat・vel・angVel・speed・drift・flip）
   * @param o.active 飛行中・着艦中だけ true（タイトル・出撃準備・発艦は正面）
```

## `js/hud.js`（106行）

- 公開する名前：HUD
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：HUD

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
const _v = new THREE.Vector3();
const $ = (id) => document.getElementById(id);
export class HUD {
  constructor() {
    this.root = $('hud');
    this.el = {
      fpm: $('fpm'), stick: $('stick'), spd: $('spd'), gval: $('gval'), gbar: $('gbar').firstElementChild,
      thr: $('thr').firstElementChild, boost: $('boost'), boostI: $('boost').firstElementChild, nitro: $('nitro'), nitroI: $('nitro') && $('nitro').firstElementChild,
      fa: $('mFA'), form: $('mFORM'), xform: $('xform'), bst: $('mBST'), brk: $('mBRK'), shield: $('shield'), hull: $('hull'),
      cc: $('ccCount'), chain: $('ccChain'), pts: $('acePts'), nm: $('nearmiss'), home: $('home'), w2: $('w2'), w3: $('w3'),
      warn: $('warn'), prompt: $('prompt'),
    };
    this.warnText = ''; this.promptText = '';
    this.thrEl = [];   // [2026-12-11] 向かってくる敵ドローンの印（画面外は端の赤い矢印）
  }
  /** [緑の光 2026-12-15] EMBER LINE の追う光の目印（画面外は端の緑の矢印）。t：{ pos, label } か null */
  lightMark(t, cam, dist) {
    if (!this.lightEl) { const el = document.createElement('div'); el.className = 'mk light'; el.innerHTML = '<div class="d"></div><span></span><em></em>'; this.root.appendChild(el); this.lightEl = el
    const el = this.lightEl;
    if (!t) { el.style.display = 'none'; return; }
    this.marker(el, t.pos, cam, `${Math.round(dist)}m`);
    const sp = el.querySelector('span'); if (sp.textContent !== t.label) sp.textContent = t.label;
  }
  threatMarks(list, cam) {
    while (this.thrEl.length < list.length) {
      const el = document.createElement('div'); el.className = 'mk threat'; el.innerHTML = '<div class="d"></div><span>DRONE</span><em></em>';
      this.root.appendChild(el); this.thrEl.push(el);
    }
    this.thrEl.forEach((el, i) => {
      const t = list[i]; if (!t) { el.style.display = 'none'; return; }
      this.marker(el, t.pos, cam, `${Math.round(t.dist)}m`);
      const sp = el.querySelector('span'), lb = t.label || 'DRONE'; if (sp.textContent !== lb) sp.textContent = lb;   // [2026-12-12] 艦隊の敵機は ENEMY
      el.classList.toggle('close', t.dist < 600);
    });
  }
  show(on) { this.root.classList.toggle('hidden', !on); }
  marker(el, worldPos, cam, label, edge = true) {
    // [2026-12-12] 後ろかどうかはカメラから見た奥行きで決める（遠景の外＝40kmより遠い物は投影の z が 1 を超えるので、正面でも「後ろ」と誤って裏返っていた）
    const behind = _v.copy(worldPos).applyMatrix4(cam.matrixWorldInverse).z > 0;
```

## `js/input.js`（235行）

- 公開する名前：Input
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：Input

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import { clamp } from './util.js';
import { loadKeys } from './keys.js';
// Keyboard + mouse (virtual stick, pointer lock when possible) + gamepad (Xbox standard mapping).
// poll(form) で、巡航形態（'cruise'）と MS 形態（'ms'）それぞれの操作に読み替える。
//
// Xbox  巡航形態: 左スティック=ピッチ・ロール / LB・RB=ヨー / 右スティック上下=スロットル
//                 RT=ブースト / LT=エアブレーキ
//       MS形態  : 右スティック=向き / 左スティック=前後（上で前進）・左右スライド / LT・RT=左右スラスター（押し込み量で強さ）
//                 A=メインスラスター（地上はジャンプ）。前＋A＝クイックブースト・押し続けでブースト、後＋A＝後ろを向く / LB・RB=ロール   [2026-12-13]
//       巡航    : A＋左スティック＝その向きへ回避（RT を短く押す回避も残す）  [2026-12-13]
//       攻撃    : X=攻撃①・B=攻撃②。武装は形態で決まる：巡航＝ミサイル・レーザー、MS＝拡散・ホーミング（十字下の切替はなし）  [2026-12-13]
//       スマホの画面ボタン（仮想パッド）はこれまでどおり：B＝QB（長押しでブースト）、A＝攻撃②
//                 セットA：①拡散レーザー（ニードル）②ホーミングレーザー（光弾）／ セットB：①ミサイル ②極太レーザー
//                 （巡航のバレルロール・MS の AMBAC 反転は廃止。MS の旧 QB ボタン A は攻撃②に）
//       共通    : Y=変形 / 左スティック押し込み=慣性ドリフト / 十字上=着艦 / 十字下=（視点は廃止）
//                 メニュー=一時停止 / ビュー=調整パネル（テスト場）
const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.rumbleScale = 1;   // [2026-12-15] 演出の強さ：振動の倍率（main.js が設定。0 なら振動しない）
    this.keys = new Set(); this.pressed = new Set();
    this.stick = { x: 0, y: 0 }; this.locked = false;
    this.wheel = 0;
    this.mouseL = false; this.mouseR = false; this.atkPrev = false;
    this.km = loadKeys();   // キーコンフィグ（keys.js）[2026-12-09]
    this.out = { laser: false, msl: false, pitch: 0, yaw: 0, roll: 0, throttleDelta: 0, boost: false, brake: false, thrust: false,
      slideX: 0, slideY: 0, fwd: 0, rev: 0, dash: 0, qb: false, flip: false, barrel: 0, xform: false, drift: false, view: false, land: false };
    this.gpPrev = {}; this.gpHit = {}; this.pad = null; this.padActive = false;
    addEventListener('keydown', (e) => {
      if (['Space', 'ShiftLeft', 'ShiftRight', 'Tab'].includes(e.code)) e.preventDefault();
      if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; }   // キーコンフィグの「キーを押してください」
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code); this.padActive = false;
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseL = false; this.mouseR = false; });
    addEventListener('mousedown', (e) => { if (e.target !== this.canvas) return; if (e.button === 0) this.mouseL = true; if (e.button === 1) { e.preventDefault(); this.mouseM = true; } if (e.button ==
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseL = false; if (e.button === 1) this.mouseM = false; if (e.button === 2) this.mouseR = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());   // マウス右＝切替（レーザー）
```

## `js/main.js`（2522行）

- 公開する名前：—
- このファイルを読み込んでいる所：なし
- 一番上の段の関数・クラス：boot

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { clamp, damp, smoothstep } from './util.js';
import { panelTextures, rockTexture, solarTexture, containerTexture, setAniso } from './textures.js';
import { createSpace, SUN_DIR } from './space.js';
import { buildCarrier, CARRIER } from './models.js';
import { buildMobileSuit, poseMS, MS_CROUCH_H, MS_STAND_H } from './ms.js';
import { buildFlier, poseFlier, attachFlier, setShownForm } from './flier.js';   // [G40] 巡航形態の戦闘機
import { DebrisField } from './debris.js';
import { Cockpit } from './cockpit.js';
import { AceFx, ACE } from './acefx.js';   // [2026-12-13] 操縦席から見えるエース感の演出
import { subsButtons } from './subspos.js';   // [2026-12-13] 字幕の大きさ・位置（一時停止画面）
import { EPISODES_SHOWN, epById, epByStart, thickLocked } from './episodes.js';   // [2026-12-13] 各話のコード名と並び順（並べ替えは episodes.js だけ）
import { Descent, DSC } from './descent.js';   // [2026-12-13] EMBER LINE：宇宙から街へ途切れずに降りる
import { EmberLine, makePropMux } from './ember/ember_line.js';   // [EMBER 骨組み] 第二話 EMBER LINE の進行役
import { RescueDirector } from './rescue/director.js';   // [RESCUE G10]
import { StageHost } from './stage/stage_host.js'; // [STAGE G14]
const STAGE_EMPTY = []; // [STAGE G14]
import { HeadLook, headLookButtons } from './headlook.js';   // [2026-12-13] 首の動き（スクリーン側とバイザー側の表示を分ける）
import { SpeedStreaks, Particles, Explosions, Shake, Trail } from './fx.js';
import { AudioSys } from './audio.js';
import { Radio, LINES as RADIO_LINES } from './radio.js';
import { Weapons, rayAABB, LASER, MISSILE, visR, AMMO, LASER_NORMAL } from './weapons.js';
import { indexVisuals, destroyBox, restoreAll, beamHitsBox, breakHooks } from './destruct.js';
import { Collapse } from './collapse.js';
import { Drones } from './drones.js';
import { EnemyFleet, WingGuns, CB, ENEMY_MARK, E as ENEMY } from './enemies.js';   // [2026-12-12] 待機する敵艦隊から3機編隊が発艦／僚機のライフル
import { RinSniper } from './rin_sniper.js'; // [G8]
import { MON } from './monitor.js';   // [2026-12-13] 軽い画質で計器の文字を太く
import { PlayerArms, NEEDLE, ORB, BLADE } from './playerarms.js';
import { EdgeArrows } from './edgearrows.js';   // [2026-12-12] 画面外の敵の方向   // [2026-12-12] 自機の追加武器
import { Targets } from './targets.js';
import { TutTargets } from './tut_targets.js'; // [G41]
import { Hostiles, HOSTILE } from './hostiles.js';   // [2026-12-13] 群れ（特攻自爆ドローン）・番機・浮遊物
import { Bgm } from './bgm.js';
```

## `js/mission_m1.js`（659行）

- 公開する名前：M1、MissionM1
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：MissionM1、mulberry32

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import { keysLabel } from './keys.js';   // [2026-12-14] 極太のボタン名
// [2026-12-11] 初回任務（ミッション1）：軌道照射砲を止めて、動けなくなったハルとリンを曳航して帰る。
// 設計：ORBITAL_初回任務_実装設計書 v7.4（ノラ作成）。台詞は承認済みの29行（conversation/m1_lines.json）をそのまま使う。Claude は台詞を書かない。
// 段階：P0_BRIEF（甲板で艦長の語り）→ P1_APPROACH（発艦〜砲から4km）→ P2_DECOY（ハルが囮・リンが給電）
//       → P3_STRIKE（強化の一撃で砲の核を撃つ）→ P4_RETURN（二機を曳航して帰る。速さは自動で制限・BGMなし）→ P5_DOCK（自動着艦）→ 結果。
// 失敗は2つ：時間切れ'late'、コロニーへの誤射（極太のときだけ）'colony'。どちらも発艦からやり直し。
// [2026-12-11 試遊の手直し] 砲は艦首の先 約100km（ブーストで2〜3分）。道中に岩の帯。ハルは道中も囮でも縦横無尽に飛び、被弾は砲を止めたあと（結果の前）の出来事にした。
//   リンは自機のそばで支える。強化の一撃は「リンと接続した一撃」（weapons.linkShot、色が違う）。クリアすると自機が改修され、ふだんも極太を単独で3発撃てる（roman.m1Cleared）。
//   台詞29行の文面は変えていない。鳴らす順番だけ：8〜10（囮・給電）→15・16→（一撃）→17・18→ハル被弾→11〜14→19〜25→（帰投の暗転）→26→27〜29。
// main.js とのつなぎ目：setupLaunch（begin）・発艦（onLaunched）・毎フレーム（update / prepUpdate）・レーザーの当たり（coreHit）・着艦の終わり（showResult）。
// 未決の所は仮の実装（下の M1 の値）。本人の決定が出たら、ここだけを差し替える。
import * as THREE from 'three';
import { rockGeo } from './debris.js';
import { M1Nav, NAV } from './m1_nav.js';   // [2026-12-12] 往路の道案内
export const M1 = {
  limit: 360,        // 制限時間（発艦から。秒）。[試遊の手直し] 往路がブーストで約2分20秒になったので 240→360（往路で不当に迫らないように）
  contact: 4000,     // 砲の中心からこの距離に入ったら P2（m）
  pinDist: 1500,     // [2026-12-15] 砲台に着いたら、砲の真横のこの距離へ移す（m）
  decoyR: 1100,      // ハルの囮の軌道の半径（m）
  decoyUp: 600,      // 囮の軌道の高さ（砲の中心より上。強化の一撃の射線に入りにくくする。仮）
  decoySpeed: 480,   // 囮の速さ（m/s）。上下にも大きく振る（縦横無尽）
  supplySec: 20,     // 【未決・仮】リンの給電：20秒で自動に満ちる（かつ P2 の最後の台詞が鳴り終わったら）
  rinBack: 40,       // 給電中、リンは自機の後ろ 40m
  towBack: 4, towGap: 44, towDown: 8, pullSec: 4,   // 曳航：自機の左右・少し下に並ぶ（間隔 44m）。遠くても線を伸ばして4秒で引き寄せる（案2）
  // [2026-12-15] 本人「牽引するときは牽引ロープも見せて、リンとハルのロボットは変な格好のまま固めて牽引」：元は自機の後ろ 30m（追いかけるカメラ＝後ろ 34m の真横で見えなかった）。
  //   カメラより前の、自機の左右・少し下に置いて見えるように。姿勢は捕まえた瞬間の変な格好のまま、自機に対して固める
  capMin: 120, capMax: 300,              // 曳航の速さの上限（m/s）
  towCap: false,     // [2026-12-15] 本人「帰りの速さの上限つけなくていい」：曳航の帰り道の速さの上限をなくした（true で元に戻る。ブースト禁止はそのまま）
  homeLine: 3000,    // 母艦まで 3,000m で「母艦が見えてきました」
  dockDist: 1500,    // 母艦まで 1,500m で自動着艦（P5）
  boltEvery: 0.4, boltSpeed: 1600,       // 砲の防衛射撃（見た目だけ。当たり判定なし。ハルには当たらない）
  // 道中の岩の帯（初回任務の間だけ出す）：砲までの直線のまわりに、z が belt0〜belt1 の間に beltN 本。1本は半径 beltR の円盤に beltRocks 個。岩どうしの隙間は gapMin 以上
  // [2026-12-12 試遊] 岩が小さく素通りできた → 大岩（半径220〜520m）の「壁」を4層ずらして重ね、まっすぐ飛ぶと必ずどれかに当たるようにした。岩どうしの隙間は gapMin（表面どうし）以上あけて、よけて抜けられる
  belt0: -16000, belt1: -94000, beltN: 11, beltR: 3600, beltLayers: 4, layerGap: 1300, beltDepth: 120, beltRocks: 120, rockMin: 220, rockMax: 520, gapMin: 200, seed: 4101,
  beltShow: 11000,   // 帯の見た目は、自機からこの距離（z）以内の帯だけ出す（軽さのため）
  skipHome: 8000,    // 帰り道の会話（19〜25行目）が終わったら、母艦から この距離の所まで暗転で帰投する（約100kmを曳航速度で飛ぶと5分以上かかるため。仮）
  lateBeam: 1.5,
  afterglow: 30,     // [2026-12-13] 本人「帰り道、自動帰還までが早すぎる。もう少し余韻を楽しみたい」：帰り道の会話が終わってから暗転で帰投するまでの秒（以前は約2秒）     // 時間切れ：砲がコロニーへ撃つ光（秒）
};
const SPK = { 'タカモリ': 'CTRL', 'ハル': 'L2', 'リン': 'L3', 'ミオ': 'AI' };
```

## `js/models.js`（931行）

- 公開する名前：convexGeo、loft、SCHEMES、buildFighter、CARRIER、ほか2
- このファイルを読み込んでいる所：`js/cine/space_shots.js`、`js/debris.js`、`js/flier.js`、`js/main.js`、`js/ms.js`
- 一番上の段の関数・クラス：convexGeo、oct、loft、plate、mirrorX、swap、prep、merge、cyl、deckMarkTexture、plumeTexture、navGlowTexture、skin、detail、buildFighter、buildCarrier、buildHulk

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV, rng } from './util.js';
import { glowTexture, textTexture, windowTexture } from './textures.js';
import { lookMode } from './models_look.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function convexGeo(points, uvScale = 0.1) {
  const g = new ConvexGeometry(points);
  return boxUV(g, uvScale);
}
function oct(w, h, c, x = 0, y = 0, z = 0) {
  return [[-w / 2 + c, h / 2], [w / 2 - c, h / 2], [w / 2, h / 2 - c], [w / 2, -h / 2 + c], [w / 2 - c, -h / 2], [-w / 2 + c, -h / 2], [-w / 2, -h / 2 + c], [-w / 2, h / 2 - c]]
    .map(([a, b]) => V(a + x, b + y, z));
}
/** convex loft through octagonal sections [{z,w,h,c,x,y}] */
export function loft(sections, uvScale = 0.1) {
  const pts = [];
  for (const s of sections) pts.push(...oct(s.w, s.h, s.c ?? Math.min(s.w, s.h) * 0.2, s.x || 0, s.y || 0, s.z));
  return convexGeo(pts, uvScale);
}
function plate(pts2, thick, uvScale) { // pts: array of [x,y,z] center line; thickness along y
  const pts = []; for (const [x, y, z] of pts2) { pts.push(V(x, y + thick / 2, z), V(x, y - thick / 2, z)); }
  return convexGeo(pts, uvScale);
}
function mirrorX(g) { const m = g.index ? g.toNonIndexed() : g.clone(); m.scale(-1, 1, 1); // fix winding
  const p = m.attributes.position; for (let i = 0; i < p.count; i += 3) { swap(p, i + 1, i + 2); swap(m.attributes.normal, i + 1, i + 2); swap(m.attributes.uv, i + 1, i + 2); }
  return m; }
function swap(a, i, j) { for (let k = 0; k < a.itemSize; k++) { const t = a.array[i * a.itemSize + k]; a.array[i * a.itemSize + k] = a.array[j * a.itemSize + k]; a.array[j * a.itemSize + k] = t; } }
function prep(g) { let x = g.index ? g.toNonIndexed() : g; if (!x.attributes.uv) boxUV(x, 0.1); return x; }
function merge(list) { return mergeGeometries(list.map(prep)); }
function cyl(rt, rb, len, seg, open = false) { const g = new THREE.CylinderGeometry(rt, rb, len, seg, 1, open); g.rotateX(Math.PI / 2); return g; }
// Procedural texture caches for G39 look upgrades (lazy-created, zero network loads)
const _deckMarkCache = {};
function deckMarkTexture(mode) {
  if (_deckMarkCache[mode]) return _deckMarkCache[mode];
  if (typeof document === 'undefined') return null;
  const W = mode === 'pc' ? 1024 : 512, H = mode === 'pc' ? 2048 : 1024;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
```

## `js/models_look.js`（38行）

- 公開する名前：LOOK、lookMode
- このファイルを読み込んでいる所：`js/models.js`
- 一番上の段の関数・クラス：readQualityTier、lookMode

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import { IS_PHONE, PHONE_TUNE, loadQuality } from './quality.js';
// Visual upgrade toggles for roman/js/models.js (TASK G39).
// Set any flag to false to disable that enhancement; with every flag false,
// models.js produces the exact original geometry, materials, and lighting.
export const LOOK = {
  carrierDeckDetails: true,
  carrierSuperstructure: true,
  carrierEnginePlume: true,
  carrierHullArmor: true,
  carrierLightAtmosphere: true,
  fighterMaterialPBR: true,
  fighterPanelDetail: true,
  fighterAfterburner: true,
  hulkInteriorDetail: true,
  hulkEmergencyGlow: true,
};
function readQualityTier() {
  try {
    if (typeof location !== 'undefined') return loadQuality();
  } catch (e) { /* headless / non-browser fallback */ }
  return 'high';
}
/**
 * Returns the visual detail tier for a given LOOK flag:
 * - 'off'  : flag is false, or quality tier is 'low' / 'min' (exact original look)
 * - 'lite' : phone (IS_PHONE / PHONE_TUNE) or non-phone 'mid' tier (lightweight version)
 * - 'pc'   : non-phone 'high' tier (full M4 PC quality)
 */
export function lookMode(key) {
  if (!LOOK[key]) return 'off';
  const tier = readQualityTier();
  if (tier === 'low' || tier === 'min') return 'off';
  if (IS_PHONE || PHONE_TUNE || tier !== 'high') return 'lite';
  return 'pc';
}
```

## `js/monitor.js`（194行）

- 公開する名前：MON、MonitorHud
- このファイルを読み込んでいる所：`js/cockpit.js`、`js/main.js`
- 一番上の段の関数・クラス：makePanel、MonitorHud

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
// 360度モニター上の計器群（試作表示）。モニター球の内側に、視界の縁へ貼り付く計器パネルを置く。
// 実測値: 姿勢・速度ベクトル・角速度・G・位置・ブースト・最寄り障害物までの距離・FPS・イベントログ
// 飾り値: REACTOR / COOLANT / CPU / データ流（本物の計測ではなく、雰囲気用に揺らしている）
const G = '#7dffc8', GD = 'rgba(125,255,200,0.40)', AMB = '#ffc15a', AMBD = 'rgba(255,193,90,0.40)', RED = '#ff5a5a', CY = '#7fd3ff';
// [2026-12-13] 軽い画質（低・最軽量）とスマホでは文字を太くし、パネルを不透明にする（解像度が下がっても読めるように）。main.js が切り替える
export const MON = { bold: false };
const FONT = (px) => `${MON.bold ? 'bold ' : ''}${px}px "Share Tech Mono", ui-monospace, Menlo, monospace`;
const R = 2.0;
const D2R = Math.PI / 180;
function makePanel(scene, w, h, yawDeg, pitchDeg, angW, scale = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const pw = 2 * R * Math.tan(angW * D2R / 2), ph = pw * h / w;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.92 }));
  m.renderOrder = 0;
  const y = yawDeg * D2R, p = pitchDeg * D2R;
  m.position.set(Math.sin(y) * Math.cos(p) * R, Math.sin(p) * R, -Math.cos(y) * Math.cos(p) * R);
  m.lookAt(0, 0, 0); // 前面が中心（頭）を向く
  scene.add(m);
  return { c, ctx: c.getContext('2d'), tex, w, h, mesh: m };
}
const pad = (v, n, d = 0) => (v < 0 ? '-' : ' ') + Math.abs(v).toFixed(d).padStart(n, '0');
const hexs = () => Math.floor(Math.random() * 65535).toString(16).toUpperCase().padStart(4, '0');
export class MonitorHud {
  constructor(scene) {
    this.t = 0; this.timer = 0;
    this.tl = makePanel(scene, 512, 400, -33, 17, 20);
    this.tr = makePanel(scene, 512, 400, 33, 17, 20);
    this.tape = makePanel(scene, 768, 96, 0, 29, 36);
    this.left = makePanel(scene, 256, 512, -33, -4, 10);
    this.right = makePanel(scene, 256, 512, 33, -4, 10);
    this.hist = { spd: [], g: [], bst: [] }; this.logs = []; this.stream = [];
    for (let i = 0; i < 14; i++) this.stream.push(`${hexs()} ${hexs()} ${hexs()}`);
    this.deco = { reactor: 98, cool: 41, cpu: 22 };
  }
  // 最小UI: 飛行データ・推進系は小さく薄く、TLM・LOGは隠す
  setMinimal(on) {
    for (const p of [this.tl, this.tr]) { p.mesh.scale.setScalar(on ? 0.7 : 1); p.mesh.material.opacity = on ? 0.5 : 0.92; }
    for (const p of [this.left, this.right]) p.mesh.visible = !on;
```

## `js/ms.js`（235行）

- 公開する名前：MS_SCHEMES、MS_STAND_H、MS_CROUCH_H、buildMobileSuit、poseMS
- このファイルを読み込んでいる所：`js/enemies.js`、`js/flier.js`、`js/main.js`、`js/wingmen.js`
- 一番上の段の関数・クラス：blk、prep、wingmanSkin、buildMobileSuit、poseMS、setPlume

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loft, convexGeo } from './models.js';
import { makePlume } from './fx.js';
import { damp, clamp } from './util.js';
// Original humanoid "mobile suit" (about 16 m tall). Origin = pelvis. Front = -Z, up = +Y.
export const MS_SCHEMES = {
  lead: { main: 0xe7e9ed, sub: 0x2a323d, accent: 0x17a99c, trim: 0xf07a1c, visor: [0.35, 2.8, 2.2] },
  two: { main: 0x3f6db0, sub: 0x1f2b3f, accent: 0xc8772a, trim: 0xd8cfb0, visor: [3.0, 1.4, 0.3] },
  three: { main: 0xb8352f, sub: 0x3a1f21, accent: 0x7a1f3a, trim: 0xf2a2c9, visor: [3.0, 0.6, 2.0] },
};
export const MS_STAND_H = 9.5;   // pelvis height above the soles when standing
export const MS_CROUCH_H = 8.1;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** vertical armour block (octagonal section), centred, optional taper toward bottom (b*) / top (t*) */
function blk(w, h, d, o = {}) {
  const { c = 0.3, tw = 1, td = 1, bw = 1, bd = 1 } = o;
  const cc = Math.min(c, Math.min(w * bw, d * bd, w * tw, d * td) * 0.45);
  const g = loft([{ z: -h / 2, w: w * bw, h: d * bd, c: cc }, { z: h / 2, w: w * tw, h: d * td, c: cc }], 0.25);
  g.rotateX(-Math.PI / 2);
  return g;
}
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };
function prep(g) { const x = g.index ? g.toNonIndexed() : g; if (!x.attributes.uv) { const n = x.attributes.position.count; x.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
let _wmTex = null;
function wingmanSkin(...mats) {
  if (!_wmTex) { _wmTex = new THREE.TextureLoader().load('textures/tex_wingman_armor.webp'); _wmTex.colorSpace = THREE.SRGBColorSpace; _wmTex.wrapS = _wmTex.wrapT = THREE.RepeatWrapping; _wmTex.anisot
  for (const m of mats) { m.map = _wmTex; m.bumpMap = null; m.roughnessMap = null; m.needsUpdate = true; }
}
export function buildMobileSuit(t, schemeName = 'lead') {
  const S = MS_SCHEMES[schemeName];
  const armor = (color, rough = 0.42, metal = 0.3) => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, map: t.fighter.map, bumpMap: t.fighter.bump, bumpScale: 1.1, roughness
  const M = {
    main: armor(S.main), sub: armor(S.sub, 0.5, 0.45), accent: armor(S.accent), trim: armor(S.trim),
    frame: new THREE.MeshStandardMaterial({ color: 0x3a3e45, metalness: 0.8, roughness: 0.38, map: t.fighter.map, bumpMap: t.fighter.bump, bumpScale: 0.6 }),
    visor: new THREE.MeshBasicMaterial({ color: new THREE.Color(...S.visor) }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 1.1, 2.4) }),
  };
  // [2026-12-09] 僚機の装甲に実写テクスチャ（Gemini 指示書17）。読めるまでは従来の模様。画像は白〜明るい灰なので、機体の色（S.main など）をそのまま掛ける
  wingmanSkin(M.main, M.sub, M.accent, M.trim);
```

## `js/player.js`（271行）

- 公開する名前：FLIGHT、FLIGHT_DEFAULT、dashFull、Player
- このファイルを読み込んでいる所：`js/cine/space_shots.js`、`js/main.js`
- 一番上の段の関数・クラス：dashFull、Player

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { clamp, damp, moveTowards } from './util.js';
const _sd = new THREE.Vector3();   // [2026-12-14] 横のスラスター用
const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _t = new THREE.Vector3();
const _dq = new THREE.Quaternion(), _iq = new THREE.Quaternion();
const _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _sw = new THREE.Vector3(), _sf = new THREE.Vector3(), _sh = new THREE.Vector3(), _sq = new THREE.Quaternion();   // [2026-12-14] スマホの巡航の旋回用
export const FLIGHT = {
  pitchRate: 1.75, yawRate: 1.15, rollRate: 3.3, steerYaw: 1.25, steerBank: 0.87,   // steer*：スマホの巡航（左スティックの方向へ曲がる）の旋回の速さ・傾き [2026-12-14]
  minSpeed: 50, cruiseSpeed: 300, boostSpeed: 800, brakeSpeed: 25,
  nitroSpeed: 1250, nitroAccel: 1100, nitroTime: 3, nitroRecharge: 12,   // [2026-12-15] オービットの A＝ニトロ：3秒だけブーストより一段速く。使うとゲージが空になり、12秒で溜まる
  rollTime: 0.55, rollKick: 75, rollShift: 100,   // [2026-12-15] ロールオーバーで横へずれる距離（m）。本人「目の前の隕石一つ分ズレてほしい」（大きい岩は差し渡し約40〜140m）
  sideSpeed: 170, sideAccel: 900,   // [2026-12-15] 巡航の LB/RB 押し続け：前進したまま横へ滑る速さ(m/s)・寄せる強さ
  // translation (FA ON = nose-following; FA OFF = inertial drift)
  latDamp: 2.3,        // FA ON: sideways velocity decay /s (smaller = slides more)
  accelUp: 150, accelDown: 100, boostAccel: 520, brakeAccel: 300, boostKick: 70,
  driftBoostAccel: 480, driftThrust: 90, driftMax: 1000,
  // MS形態（人型）: 向きと移動を分けて操る
  msPitchRate: 2.3, msYawRate: 2.3,
  msDashSpeed: 520, msDashAccel: 3200,   // [2026-12-14] 本人「人型のときは左右スラスターの出力をかなり上げて瞬時に目の前の隕石を左右に避けられるように」：加速 1100→3200、速さ 460→520   // [2026-12-11] MS形態：左右スラスターで高速に横移動。組み替え後はパッドの LT/RT（押し込み量で強さ）・キーボード
  msRollRate: 2.4,                        // [2026-12-11] MS形態のロール（パッドの LB/RB・キーボードの Q/E）を戻した
  // [2026-12-12 試遊] トリガーを最大まで引くと、横移動はクイックブースト並み（目標の速さ・加速を上げる）。途中までは今まで通り押し込み量に比例
  msDashFullSpeed: 700, msDashFullAccel: 5200, msDashFullFrom: 0.85,
  // [2026-12-12 試遊] ロールにもスラスターの推進力：押し続けると回る速さが msRollThrust 倍まで上がる（msRollSpool 秒で）
  msRollThrust: 1.8, msRollSpool: 0.35,
  msFwdMax: 260, msRevMax: 110, msSlideMax: 340, msAccel: 240, msSideAccel: 2600,   // [2026-12-14] 左スティック・A/D の横滑りも強く：速さ 170→340、横向きだけ加速 2600（前後は 240 のまま）
  msBoostSpeed: 650, msBoostAccel: 650,
  msBoostSide: 300,   // [2026-12-15] ブースト中の LT/RT：前への勢いはそのまま、横へ最大 約300m/s を足す
  qbSpeed: 260, qbTime: 0.12, qbCost: 0.08, qbCooldown: 0.15,
  kickSpeed: 400, kickRange: 40,   // [2026-12-09] 壁蹴りを易しく：届く距離 15→40m
  // 特注機（僚機より一世代新しい推進系）: ゲージは長持ち・すぐ戻る
  boostDrain: 0.11, boostRecharge: 0.5, boostLockRecharge: 0.3, boostResume: 0.3, unlimited: 1,   // [2026-12-12 試遊] ブースト・クイックブーストはし放題（ゲージを減らさない）
  flipTime: 0.35, transformTime: 0.5,
  // [2026-12-12] 自機の動き：ボタンは増やさない
  dodgeTap: 0.22,   // 巡航のクイック回避：ブーストをこの秒数より短く押して離すと、左スティックの向きへ横滑り
  dodgeTilt: 0.45,  //   スティックをこれ以上倒しているときだけ
  dodgeDist: 70, dodgeTime: 0.28, dodgeCool: 0.35,   //   滑る距離(m)・かかる時間・次に出せるまで(秒)
  turnTime: 0.45,
  slideTime: 1.4, slideLat: 0.25, slideDecel: 0.5,   // ブーストを離した後の慣性の滑り：秒数・横の減速の倍率・前の減速の倍率（小さいほど滑る）   // クイックターン（右スティック押し込み）：180°振り向く時間。巡航・MS どちらでも
};
export const FLIGHT_DEFAULT = { ...FLIGHT };
```

## `js/playerarms.js`（309行）

- 公開する名前：NEEDLE、ORB、BLADE、PlayerArms
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：glowTex、segD2、PlayerArms

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { Trail } from './fx.js';
// [2026-12-12] 自機の追加武器（Claude Duet のテッサ担当）。役割と手触りだけをサイファー（バーチャロン）から借り、名前・見た目・音はオリジナル。
//   拡散ニードル（NEEDLE）: 細い光の針を円すい状に一斉に撃つ。押しっぱなしで撃ち続ける
//   追尾光弾（ORB）      : よく曲がる光の玉。ブースト中・クイックブースト中は2発
//   光刃（BLADE）        : MS形態だけ。前方の近くに敵がいるとき攻撃ボタンで踏み込んで斬る（選んでいる武器より優先。極太レーザー選択中は出ない）
// どれも機体を止めない。当たり判定は標的と同じ { pos, r, alive }（hp があれば削り、0で撃墜）
// [2026-12-12 試遊] 拡散レーザー（ニードル）はもっと連射：冷却 1.2→0.2秒、1回 15→10本。ホーミングレーザー（光弾）は約2倍の大きさ（見た目・当たり）
export const NEEDLE = { count: 10, cone: 0.04, speed: 1400, life: 1.0, cool: 0.2, dmg: 2, hitR: 6, len: 14, assist: 0.96, assistRange: 1700 };   // assist：前方この内積以内の標的へ、先回りして中心を向ける
export const ORB = { speed0: 520, speedMax: 950, accel: 900, turn: 3.6, life: 6, cool: 4, range: 3200, aim: 0.55, hitR: 12, twinGap: 12, size: 18, trailW: 2.8 };
// [2026-12-13] 本人の希望で役割を分けた。
//   拡散（NEEDLE）：散弾。近いほど強く（1本 4）、遠いほど弱い（1本 1）。遠いほど当たりの幅が広がる（6→22m）。耐久1の群れは遠くからでも落とせ、硬い番機は近くで当てる
//   ホーミング（ORB）：威力が高く、当たると爆発する（半径 110m の相手と浮遊物を巻き込む。巻き込みの威力 14）
Object.assign(NEEDLE, { cone: 0.065, life: 1.2, dmgNear: 4, dmgFar: 1, near: 200, far: 1400, hitRFar: 22 });
Object.assign(ORB, { blast: 110, splash: 14 });
export const BLADE = { reach: 240, cone: 0.55, lunge: 900, swing: 0.32, cool: 0.9, cutR: 45 };   // reach＝踏み込める距離。踏み込みの間は標的へ寄せ続け、cutR まで寄れば斬る
const _pv = new THREE.Vector3(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const FWD = new THREE.Vector3(0, 0, -1), UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0);
function glowTex(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [k, s] of stops) gr.addColorStop(k, s);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** 線分 a→b と点 p の距離の2乗 */
function segD2(a, b, p) {
  _d.subVectors(b, a); const l2 = _d.lengthSq(); let k = l2 > 0 ? _v2.subVectors(p, a).dot(_d) / l2 : 0;
  k = Math.max(0, Math.min(1, k)); return _v2.copy(a).addScaledVector(_d, k).distanceToSquared(p);
}
export class PlayerArms {
  /** o: { scene, targets (tgtAll), weapons (撃墜は weapons._kill に任せて、得点・爆発・記録を同じにする), audio, shake, input, muzzle(outP) } */
  constructor(o) {
    Object.assign(this, o);
    // ---- 拡散ニードル（1本の線分ジオメトリにまとめて描く）
    const N = NEEDLE.count * 8;
    this.nd = []; for (let i = 0; i < N; i++) this.nd.push({ on: false, p: new THREE.Vector3(), q: new THREE.Vector3(), v: new THREE.Vector3(), o: new THREE.Vector3(), t: 0 });
    this.ndPos = new Float32Array(N * 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.ndPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.ndMesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 3.2, 3.0), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    this.ndMesh.frustumCulled = false; o.scene.add(this.ndMesh);
    this.ndCool = 0;
```

## `js/quality.js`（221行）

- 公開する名前：LEVELS、MEM、IS_PHONE、memFor、LOWVIS、ほか7
- このファイルを読み込んでいる所：`js/flier_look.js`、`js/main.js`、`js/models_look.js`、`js/space.js`、`js/stage/stage_look.js`、`js/tut_targets.js`
- 一番上の段の関数・クラス：detectPhone、memFor、shrinkImage、installTextureCap、loadQuality、savedQuality、defaultQuality、chooseQuality、Quality、qualityButtons

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
// 画質切替（高・中・低・最軽量）[2026-12-09 追加、2026-12-11 最軽量と起動時の負荷選択を追加]
// 低スペック端末でも動くように、描画の重い所を段階で落とす。保存名 roman.quality（'high' | 'mid' | 'low'）。
//  すぐ変わるもの：解像度（ピクセル比）・影・ブルーム（光のにじみ）・アンチエイリアス（MSAA）
//  次に開いたときから変わるもの：地球の焼き込み解像度・機体などのテクスチャの細かさ（起動時に作るため）
// 起動時に決まる項目（変えると次に開いたときから）：earth・tex・stars（星の数の倍率）・debris（デブリの数の倍率）・fx（粒子・流れる線の数の倍率）・aniso（斜めから見た模様の細かさ）・view（構造物を描く距離 m。無し＝全部）
// [2026-12-11] 最軽量（min）：低スペック端末向け。解像度を半分にし、星・デブリ・粒子を減らす。構造物・母艦の当たり判定と航路は変えない
export const LEVELS = {
  //        ピクセル比の上限        影の解像度  ブルーム  MSAA  地球      テクスチャ倍率
  high: { label: '高', labelEn: 'HIGH', noteEn: 'Shadows, bloom and smooth edges. For newer PCs', pr: 1.5, shadow: 2048, bloom: true, msaa: 4, earth: 4096, tex: 1, stars: 1, debris: 1, fx: 1, aniso: 8,
    note: '影・光のにじみ・なめらかな縁。新しめのPC向け' },
  mid:  { label: '中', labelEn: 'MEDIUM', noteEn: 'Standard. Default for phones and laptops', pr: 1,   shadow: 1024, bloom: true, msaa: 0, earth: 4096, tex: 1, stars: 1, debris: 1, fx: 1, aniso: 8,
    note: '標準。スマホやノートPCの既定' },
  low:  { label: '低', labelEn: 'LOW', noteEn: 'No shadows or bloom, lower resolution and texture detail', pr: 0.7, shadow: 0,    bloom: false, msaa: 0, earth: 2048, tex: 0.5, stars: 1, debris: 1, fx: 
    note: '影と光のにじみを切り、解像度と模様を落とす' },
  min:  { label: '最軽量', labelEn: 'LOWEST', noteEn: 'For old devices. Half resolution, smaller images, fewer distant bodies, stars, debris and particles (hit areas unchanged)', pr: 0.5, shadow: 0, bloo
    note: '古い端末向け。解像度は半分、画像を小さく、遠くの飾りの天体を減らし、星・デブリ・爆発の粒を減らす（当たり判定はそのまま）' },
};
// [2026-12-13] スマホで落ちる対策（メモリ）。起動時に読む画像は全部で約570MB（描画用のメモリ）あり、どの段階でも同じ大きさで読んでいた。
//   texMax：読み込む画像の長い辺の上限(px。0＝そのまま)／skyMax：背景の天の川・星雲（横長3枚）／discMax：遠くの天体の円盤画像
//   discSkip：読み込まない遠景の飾り（名前の先頭）／voiceMB：声の音の作り置きの上限(MB。0＝無制限)／voicePreload：機体AIの声の部品を先読みするか
//   スマホ（指で触る端末）は ?full が無ければ、どの段階でも PHONE_CAP を上限にする
export const MEM = {
  high: { texMax: 0, skyMax: 0, discMax: 0, discSkip: [], voiceMB: 0, voicePreload: true },
  mid:  { texMax: 0, skyMax: 0, discMax: 0, discSkip: [], voiceMB: 0, voicePreload: true },
  low:  { texMax: 1024, skyMax: 2048, discMax: 512, discSkip: [], voiceMB: 64, voicePreload: false },
  min:  { texMax: 512, skyMax: 1024, discMax: 256, discSkip: ['sb_', 'st_', 'disc2_'], voiceMB: 24, voicePreload: false },
};
const PHONE_CAP = { texMax: 1024, skyMax: 2048, discMax: 512, discSkip: [], voiceMB: 48, voicePreload: false };
// [2026-12-14] スマホの判定。(pointer: coarse) だけだと、ペン付きの Galaxy など一部の Android は「細かい指し方」と答えて外れる。
//   any-pointer（どれか1つでも指）と、タッチ点の数＋端末名（Android・iPhone・iPad・Mobile）でも拾う。Windows のタッチ付きノートPCは拾わない
function detectPhone() {
  if (typeof matchMedia === 'undefined') return false;
  if (matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches) return true;
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  const tp = nav.maxTouchPoints || 0, ua = nav.userAgent || '';
  if (tp > 0 && /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua)) return true;
  if (tp > 1 && /Macintosh/.test(ua)) return true;   // iPadOS はデスクトップの名前を名乗る
  return false;
}
```

## `js/radio.js`（387行）

- 公開する名前：SPK、WING_CUT_KEY、isWingLine、LINES、FACE_OF、ほか1
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：faceName、Radio

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import { isDevMode } from './devmode.js';   // [2026-12-16] 開発者モードで字幕の横に台詞番号
// Radio chatter: English speech (Web Speech API) + Japanese subtitles. The player never speaks.
export const SPK = {
  CTRL: { tag: 'ALBATROSS / TAKAMORI', ja: '艦長 高森', color: '#ffd27a', voice: 'm', pitch: 0.7, rate: 0.95 },
  L2: { tag: 'LANCER 2 / HARU', ja: '春', color: '#9fd6ff', voice: 'f2', pitch: 0.92, rate: 1.06 },
  L3: { tag: 'LANCER 3 / RIN', ja: '凛', color: '#ffa8d8', voice: 'f', pitch: 1.12, rate: 1.1 },
  AI: { tag: 'SYSTEM', ja: '機体AI', color: '#9effc1', voice: 'ai', pitch: 0.62, rate: 1.0 },
};
const L = (s, en, ja) => ({ s, en, ja });
// [2026-12-14] 僚機（ハル・リン）のセリフを切る設定。一時停止画面の字幕の列で切り替え、端末に保存
export const WING_CUT_KEY = 'roman.wingcut';
const WING_IDS = new Set(['L2', 'L3', 'HARU', 'RIN', 'ハル', 'リン']);
export const isWingLine = (l) => !!l && WING_IDS.has(l.s);
// each key: list of variants; each variant: a sequence of lines (an exchange)
export const LINES = {
  boot: [[L('AI', 'Main generator online. All systems nominal.', 'メイン動力起動。全システム正常。')]],
  launch_ready: [[
    L('CTRL', 'Lancer One, catapult one is yours. Deck is clear. Launch at your discretion.', 'ランサー1、第1カタパルトを譲渡。デッキクリア。発進のタイミングは任せる。'),
  ]],
  launch_go: [[L('AI', 'Catapult engaged.', 'カタパルト接続。'), L('CTRL', 'Lancer One, launch confirmed. Good luck out there.', 'ランサー1、発進を確認。幸運を。')]],
  wing_launch: [[L('L2', 'Lancer Two, launching!', 'ランサー2、出るぞ！'), L('L3', 'Lancer Three, right behind you.', 'ランサー3、続きます。')]],
  formation: [[L('L2', 'Two, on your left wing.', '2番機、左につきました。'), L('L3', 'Three, holding right. Lead, the floor is yours.', '3番機、右を維持。隊長、どうぞお好きに。')]],
  brief: [[
    L('CTRL', 'Albatross to Lancer flight. The debris belt is your playground today. Free flight, no live targets.', 'アルバトロスよりランサー隊へ。本日はデブリ帯で自由飛行。実弾目標はなし。'),
    L('L2', 'So we just go dance with rocks?', 'つまり岩と踊ってこいってことか？'),
    L('CTRL', 'Correct. Try not to bring any of them home.', 'その通り。お土産に持ち帰らないように。'),
  ]],
  near: [
    [L('L2', 'Whoa, that was closer than it looked!', 'うおっ、見た目より近かったぞ！')],
    [L('L3', 'Nice line, Lead.', 'いいラインです、隊長。')],
    [L('L2', 'You are threading needles out there!', '針の穴を通してやがる！')],
    [L('L3', 'I felt that one from here.', 'こっちまでヒヤッとしました。')],
    [L('L2', 'Show-off.', '見せつけやがって。')],
    [L('CTRL', 'Lancer One, Albatross. Please stop scaring my deck crew.', 'ランサー1、こちら母艦。整備班が青ざめている。ほどほどにしてくれ。')],
    [L('L3', 'Clean pass. Not even a scratch.', 'きれいに抜けました。傷ひとつなし。')],
  ],
  razor: [
    [L('L3', 'That was less than a meter! Are you even human?', '1メートル切ってましたよ！人間ですか？')],
    [L('L2', 'Paint-swap distance! Unbelievable.', '塗装がこすれる距離だぞ！信じられん。')],
  ],
```

## `js/range.js`（118行）

- 公開する名前：RANGE_Z0、gridMaterial、Range
- このファイルを読み込んでいる所：`js/hakoniwa.js`、`js/main.js`、`js/practice.js`
- 一番上の段の関数・クラス：mulberry32、gridTextures、boxMesh、gridMaterial、Range

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
// 飛行テスト場: 距離感と操縦感を確かめるための、グリッド付きの単純な構造物群。
// 1マス=10m、太い線=100m。座標は「コース上の距離 s（m）」で配置し、-Z 方向へ伸びる。
// 衝突は全て軸平行の箱（AABB）との球判定なので、見た目と当たりが一致する。
export const RANGE_Z0 = -4000;       // コース開始点（母艦から離すため）
const CELL = 100;                    // テクスチャ1枚 = 100m
const SLAB = 210, SLAB_Y = 160;      // 回廊の外殻（外側へ抜けられないよう厚くする）
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; 
function gridTextures() {
  const N = 1024, step = N / 10;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d')]; };
  const [cc, c] = mk(), [ec, e] = mk();
  c.fillStyle = '#161c24'; c.fillRect(0, 0, N, N);
  e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  // faint noise so large flat faces still show motion parallax
  const r = mulberry32(7);
  for (let i = 0; i < 2600; i++) { const v = 20 + (r() * 22 | 0); c.fillStyle = `rgb(${v},${v + 4},${v + 10})`; c.fillRect(r() * N, r() * N, 3 + r() * 14, 3 + r() * 14); }
  const line = (ctx, col, w, pos, wrap) => { ctx.fillStyle = col; ctx.fillRect(pos - w / 2, 0, w, N); ctx.fillRect(0, pos - w / 2, N, w); if (wrap) { ctx.fillRect(N - w / 2, 0, w / 2, N); ctx.fillRect
  for (let i = 1; i < 10; i++) line(e, i === 5 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.26)', i === 5 ? 3 : 2, i * step);
  for (let i = 1; i < 10; i++) line(c, '#2c3846', 2, i * step);
  line(e, '#fff', 9, 0, true);        // 100m 線（タイル境界）
  line(c, '#4a5d73', 9, 0, true);
  const map = new THREE.CanvasTexture(cc), em = new THREE.CanvasTexture(ec);
  for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
  return { map, em };
}
function boxMesh(b, mat) {
  const w = b[3] - b[0], h = b[4] - b[1], d = b[5] - b[2];
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // px nx py ny pz nz
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / CELL, uv.getY(k) * dims[f][1] / CELL); }
  const m = new THREE.Mesh(g, mat);
  m.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
  m.castShadow = m.receiveShadow = true;
  return m;
}
// [Claude追記 2026-12-09] 箱庭の F4（グリッド柄に切り替え）で使う、テスト場と同じ柄の材質（1つを共有）
let _gridMat = null;
export function gridMaterial() {
  if (_gridMat) return _gridMat;
```

## `js/space.js`（763行）

- 公開する名前：SUN_DIR、createSpace
- このファイルを読み込んでいる所：`js/cine/space_shots.js`、`js/main.js`、`js/stage/comet/comet_dest.js`
- 一番上の段の関数・クラス：bakeEarth、createSpace

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { GLSL_NOISE, rng } from './util.js';
import { glowTexture } from './textures.js';
import { IS_PHONE, PHONE_TUNE, loadQuality } from './quality.js';
import { LOOK } from './space_look.js';
// Background universe, rendered first in its own scene (units: km).
// Earth radius 6371, we orbit 400 km above. The playfield (meters) is mapped in with scale 0.001.
export const SUN_DIR = new THREE.Vector3(0.5, 0.15, 0.85).normalize();
const EQUI = /* glsl */`
vec2 equi(vec3 p){ return vec2(atan(p.x,p.z)/6.2831853+0.5, asin(clamp(p.y,-1.0,1.0))/3.14159265+0.5); }
vec4 sampleEq(sampler2D t, vec3 p){
  vec2 uv=equi(p); vec2 uv2=vec2(fract(uv.x+0.5)-0.5, uv.y);
  vec2 dx=dFdx(uv), dy=dFdy(uv), dx2=dFdx(uv2), dy2=dFdy(uv2);
  if(abs(dx2.x)+abs(dy2.x) < abs(dx.x)+abs(dy.x)){ dx=dx2; dy=dy2; }
  return textureGrad(t, uv, dx, dy);
}
vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z, p.y, -s*p.x+c*p.z); }
`;
function bakeEarth(renderer, W = 4096) {
  const H = W / 2;   // [2026-12-09] 画質「低」では 2048×1024（js/quality.js）
  const mk = () => new THREE.WebGLRenderTarget(W, H, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false });
  const rtA = mk(), rtB = mk();
  rtA.texture.anisotropy = rtB.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const mat = new THREE.ShaderMaterial({
    uniforms: { mode: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: GLSL_NOISE + /* glsl */`
      uniform int mode; varying vec2 vUv;
      void main(){
        float lon=(vUv.x-0.5)*6.2831853, lat=(vUv.y-0.5)*3.14159265;
        vec3 p=vec3(cos(lat)*sin(lon), sin(lat), cos(lat)*cos(lon));
        vec3 q=p*1.7;
        vec3 w=vec3(fbm(q+vec3(3.1),4), fbm(q+vec3(7.7,1.1,2.0),4), fbm(q+vec3(1.3,5.5,8.0),4));
        float h=fbm(q+w*0.7, 10);
        float land=smoothstep(0.035,0.06,h);
        float alat=abs(p.y);
        if(mode==0){
          float dry=fbm(p*2.6+vec3(5.0),6)*0.5+0.5;
```

## `js/structures.js`（479行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`、`js/structures_x.js`
- 一番上の段の関数・クラス：getGridTexture、makeMaterial、createWorldBoxGeometry、addBoxMeshAndCollider、computeBoundsFromBoxes、annulusSliceAABB、sliceIntrusion、addAnnulusColliders、buildTrench、buildColony、buildReactor、buildSolar、buildRings、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = ['trench', 'colony', 'reactor', 'solar', 'rings'];
let sharedGridTexture = null;
function getGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 512;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const p = (i / 10) * size;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, size, size);
    sharedGridTexture = new THREE.CanvasTexture(canvas);
  } else {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const isMajor = x < 2 || x >= size - 2 || y < 2 || y >= size - 2;
        const step = size / 10;
        const isMinor = (x % step < 1) || (y % step < 1);
        const val = isMajor ? 107 : isMinor ? 209 : 255;
        const idx = (y * size + x) * 4;
        data[idx] = val;
```

## `js/structures_b.js`（827行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`
- 一番上の段の関数・クラス：mulberry32、randRange、randInt、getGridTexture、createGrayMaterial、createWorldUVBoxGeometry、addAxisAlignedBox、computeBounds、computeMaxInscribedAABB、pushSegmentedInscribedAABBs、pushVoxelInscribedAABBs、buildCarrier、createAsteroidGeometry、buildAsteroids、buildWreck、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = ['carrier', 'asteroids', 'wreck'];
const GRID_TILE_SIZE = 100;
// [Claude追記] 傾いた船体の当たり判定を埋める立方体の一辺(m)
const VOX = 12; // 100m per texture repeat (100m bold, 10m thin)
/**
 * Deterministic PRNG (mulberry32). Fixed-seed PRNG only.
 * @param {number} seed
 * @returns {() => number}
 */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randRange(rng, min, max) {
  return min + (max - min) * rng();
}
function randInt(rng, min, max) {
  return Math.floor(randRange(rng, min, max + 1));
}
let sharedGridTexture = null;
/**
 * Creates a single shared grayscale grid texture (100m bold lines, 10m thin lines).
 * Uses HTMLCanvasElement in browser environments and falls back to DataTexture in Node.js.
 * @returns {THREE.Texture}
 */
function getGridTexture() {
  if (sharedGridTexture) {
    return sharedGridTexture;
  }
  const size = 500; // 5px per meter -> 50px per 10m, 500px per 100m
  const minorStep = 50; // 10m
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
```

## `js/structures_c.js`（301行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`
- 一番上の段の関数・クラス：mulberry32、getSharedGridTexture、createStandardMaterial、addAxisAlignedBox、addAxisAlignedInstancedBoxes、computeBounds、buildStation、buildHangar、buildLattice、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = ['station', 'hangar', 'lattice'];
// 固定シード疑似乱数（mulberry32）。Math.random は使用禁止。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedGridTexture = tex;
  return tex;
}
// 灰色系パレット（#6b7280〜#d1d5db）
```

## `js/structures_d.js`（390行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`
- 一番上の段の関数・クラス：mulberry32、getSharedGridTexture、createStandardMaterial、addAxisAlignedBox、addAxisAlignedInstancedBoxes、computeBounds、buildBuoy、buildDepot、buildCargo、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = ['buoy', 'depot', 'cargo'];
// 固定シード疑似乱数（mulberry32）。Math.random は使用禁止。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedGridTexture = tex;
  return tex;
}
// 灰色系パレット（#6b7280〜#d1d5db）
```

## `js/structures_e.js`（528行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`
- 一番上の段の関数・クラス：mulberry32、getSharedGridTexture、createStandardMaterial、addAxisAlignedBox、addAxisAlignedInstancedBoxes、computeBounds、boxDistance、distanceToCenterLine、buildRockfield、buildShards、buildPanels、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = ['rockfield', 'shards', 'panels'];
// 固定シード疑似乱数（mulberry32）。Math.random は使用禁止。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedGridTexture = tex;
  return tex;
}
// 灰色系パレット（#6b7280〜#d1d5db）
```

## `js/structures_f.js`（832行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：なし
- 一番上の段の関数・クラス：mulberry32、getSharedGridTexture、createStandardMaterial、addAxisAlignedBox、addAxisAlignedInstancedBoxes、computeBounds、boxDistance、distanceToCenterLine、buildDerelictSat、buildCommTower、buildScaffold、buildTankFarm、buildGateLine、buildSmallDock、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = [
  'derelict_sat',
  'comm_tower',
  'scaffold',
  'tank_farm',
  'gate_line',
  'small_dock',
];
// 固定シード疑似乱数（mulberry32）。Math.random は使用禁止。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
```

## `js/structures_g.js`（742行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`
- 一番上の段の関数・クラス：mulberry32、getSharedGridTexture、createStandardMaterial、addAxisAlignedBox、addAxisAlignedInstancedBoxes、computeBounds、boxDistance、distanceToCenterLine、boxesOverlap、padClearanceBox、intersectsAnyClearance、createRockMaterials、buildRockSlab、buildRockCanyon、buildRockTunnel、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = ['rock_slab', 'rock_canyon', 'rock_tunnel'];
// 固定シード疑似乱数（mulberry32）。Math.random は使用禁止。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedGridTexture = tex;
  return tex;
}
// 灰色系パレット（#6b7280〜#d1d5db）
```

## `js/structures_h.js`（1132行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`
- 一番上の段の関数・クラス：mulberry32、getSharedGridTexture、createStandardMaterial、addAxisAlignedBox、addAxisAlignedInstancedBoxes、computeBounds、createPaletteMaterials、buildPlCore、buildPlCity、buildPlTrench、buildPlPort、buildPlSpires、buildPlArray、buildTgtRelay、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = [
  'pl_core',
  'pl_city',
  'pl_trench',
  'pl_port',
  'pl_spires',
  'pl_array',
  'tgt_relay',
];
// 固定シード疑似乱数（mulberry32）。Math.random は使用禁止。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
```

## `js/structures_i.js`（403行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`
- 一番上の段の関数・クラス：mulberry32、getSharedGridTexture、createStandardMaterial、addAxisAlignedBox、addAxisAlignedInstancedBoxes、computeBounds、createCarrierMaterials、buildEnemyCarrier、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = ['enemy_carrier'];
// 固定シード疑似乱数（mulberry32）。Math.random は使用禁止。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedGridTexture = tex;
  return tex;
}
// 灰色系パレット（#6b7280〜#d1d5db）
```

## `js/structures_j.js`（808行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`
- 一番上の段の関数・クラス：mulberry32、getSharedGridTexture、createStandardMaterial、addAxisAlignedBox、addAxisAlignedInstancedBoxes、computeBounds、boxDistance、boxesOverlap、overlapsAny、tryAddBox、createFacilityMaterials、buildRuinOutpost、buildRuinMine、buildRuinFoundry、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = ['ruin_outpost', 'ruin_mine', 'ruin_foundry'];
// 固定シード疑似乱数（mulberry32）。Math.random は使用禁止。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedGridTexture = tex;
  return tex;
}
// 灰色系パレット（#6b7280〜#d1d5db）
```

## `js/structures_k.js`（346行）

- 公開する名前：STRUCTURE_NAMES、buildStructure
- このファイルを読み込んでいる所：`js/course.js`
- 一番上の段の関数・クラス：mulberry32、getSharedGridTexture、createStandardMaterial、addAxisAlignedBox、addAxisAlignedInstancedBoxes、computeBounds、createHullMaterials、buildOrbitalCannon、buildStructure

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const STRUCTURE_NAMES = ['orbital_cannon'];
// 固定シード疑似乱数（mulberry32、シード 3901）。
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 共通グリッドテクスチャ（1枚を共有、外部ファイル不使用・Node環境対応）
let sharedGridTexture = null;
function getSharedGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const isMajor = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const isMinor = x === 32 || y === 32;
      const v = isMajor ? 150 : isMinor ? 195 : 235;
      data[idx] = v;
      data[idx + 1] = v;
      data[idx + 2] = v;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  sharedGridTexture = tex;
  return tex;
}
// 灰色系パレット（#6b7280〜#d1d5db）
```

## `js/textures.js`（175行）

- 公開する名前：setAniso、panelTextures、glowTexture、solarTexture、rockTexture、ほか4
- このファイルを読み込んでいる所：`js/fx.js`、`js/main.js`、`js/models.js`、`js/space.js`
- 一番上の段の関数・クラス：cv、setAniso、tex、panelTextures、glowTexture、solarTexture、rockTexture、containerTexture、windowTexture、textTexture、smudgeTexture

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { rng, makeNoise2D, fbm2 } from './util.js';
function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
let ANISO = 8;
export function setAniso(a) { ANISO = a; }
function tex(c, srgb, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO;
  return t;
}
/**
 * Painted hull panels: color map + bump (grooves) + roughness.
 */
export function panelTextures({ size = 1024, seed = 1, base = [200, 203, 208], tint = 12, minPanel = 40, maxDepth = 7,
  grime = 0.35, decals = true, burn = 0, text = [] } = {}) {
  const r = rng(seed); const noise = makeNoise2D(seed * 7 + 3);
  const col = cv(size), bmp = cv(size), rgh = cv(size);
  const cc = col.getContext('2d'), bc = bmp.getContext('2d'), rc = rgh.getContext('2d');
  cc.fillStyle = `rgb(${base})`; cc.fillRect(0, 0, size, size);
  bc.fillStyle = 'rgb(128,128,128)'; bc.fillRect(0, 0, size, size);
  rc.fillStyle = 'rgb(150,150,150)'; rc.fillRect(0, 0, size, size);
  const rects = [];
  (function split(x, y, w, h, d) {
    if (d >= maxDepth || (w < minPanel * 2 && h < minPanel * 2) || (d > 2 && r() < 0.16)) { rects.push([x, y, w, h]); return; }
    const vertical = w > h ? r() < 0.75 : r() < 0.25;
    if (vertical && w >= minPanel * 2) { const s = Math.round(w * (0.3 + r() * 0.4) / 8) * 8; split(x, y, s, h, d + 1); split(x + s, y, w - s, h, d + 1); }
    else if (h >= minPanel * 2) { const s = Math.round(h * (0.3 + r() * 0.4) / 8) * 8; split(x, y, w, s, d + 1); split(x, y + s, w, h - s, d + 1); }
    else rects.push([x, y, w, h]);
  })(0, 0, size, size, 0);
  for (const [x, y, w, h] of rects) {
    const t = (r() - 0.5) * tint;
    cc.fillStyle = `rgb(${base[0] + t | 0},${base[1] + t | 0},${base[2] + t | 0})`; cc.fillRect(x, y, w, h);
    const rv = 120 + r() * 70 | 0; rc.fillStyle = `rgb(${rv},${rv},${rv})`; rc.fillRect(x, y, w, h);
    const bv = 122 + r() * 10 | 0; bc.fillStyle = `rgb(${bv},${bv},${bv})`; bc.fillRect(x + 2, y + 2, w - 3, h - 3);
    cc.fillStyle = 'rgba(0,0,0,0.5)'; cc.fillRect(x, y, w, 2); cc.fillRect(x, y, 2, h);
    cc.fillStyle = 'rgba(255,255,255,0.10)'; cc.fillRect(x, y + 2, w, 1); cc.fillRect(x + 2, y, 1, h);
    bc.fillStyle = 'rgb(30,30,30)'; bc.fillRect(x, y, w, 2); bc.fillRect(x, y, 2, h);
    if (r() < 0.3 && w > 48 && h > 48) {
```

## `js/util.js`（127行）

- 公開する名前：rng、clamp、lerp、damp、smoothstep、ほか7
- このファイルを読み込んでいる所：`js/cockpit.js`、`js/debris.js`、`js/drones.js`、`js/ember/repair_drones.js`、`js/enemies.js`、`js/flier.js`、`js/fx.js`、`js/headlook.js`、`js/hostiles.js`、`js/input.js`、`js/main.js`、`js/models.js`、`js/ms.js`、`js/player.js`、`js/practice.js`、`js/space.js`、`js/stage/tether/tether_actors.js`、`js/stage/tether/tether_cine.js`、`js/stage/tether/tether_flow.js`、`js/targets.js`、`js/textures.js`、`js/weapons.js`、`js/wingmen.js`
- 一番上の段の関数・クラス：rng、smoothstep、moveTowards、makeNoise2D、fbm2、hash3、makeNoise3D、fbm3、boxUV

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export function rng(seed = 12345) {
  let s = (seed | 0) || 1;
  return function () {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function smoothstep(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
export function moveTowards(a, b, d) { return Math.abs(b - a) <= d ? b : a + Math.sign(b - a) * d; }
// ---- 2D tileable value noise (for canvas textures)
export function makeNoise2D(seed) {
  const r = rng(seed); const N = 256; const P = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) P[i] = r();
  return function (x, y, period = 256) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const px = ((xi % period) + period) % period, py = ((yi % period) + period) % period;
    const px1 = (px + 1) % period, py1 = (py + 1) % period;
    const a = P[(py & 255) * N + (px & 255)], b = P[(py & 255) * N + (px1 & 255)];
    const c = P[(py1 & 255) * N + (px & 255)], d = P[(py1 & 255) * N + (px1 & 255)];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}
export function fbm2(noise, x, y, oct, period) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise(x * f, y * f, period * f); n += a; f *= 2; a *= 0.5; }
  return s / n;
}
// ---- 3D value noise (geometry displacement)
function hash3(x, y, z, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
```

## `js/wingmen.js`（158行）

- 公開する名前：WING、Wingman
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：Wingman

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { Trail } from './fx.js';
import { poseMS } from './ms.js';
import { poseFlier, setShownForm } from './flier.js';   // [G40]
import { RIN } from './rin_sniper.js'; // [G8]
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _a = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3();
const _cp = new THREE.Vector3(), _sl = new THREE.Vector3(), _off = new THREE.Vector3(), _mq = new THREE.Quaternion(), _ax = new THREE.Vector3();
// [2026-12-13] 僚機の性格（main.js で role を付ける）
//   移動中（初回任務のように目的地へ向かうとき＝任務中か、自機が速いとき）：ハルは自機の少し前、リンは後ろに付く
//   ハル：回避が得意。空中を泳ぐように、横転・宙返り・背面のひねりを多用する（見た目と隊形の位置の揺らぎだけ。当たり判定や任務の動きは変えない）
export const WING = {
  travelSpeed: 450,                        // 自機がこれより速い（または任務中）と「移動中」の並びにする
  // [2026-12-15] 本人「ハルもリンも主人公機の視界にいるようにして、リンも遅れ進む設定なし、ハルとリンが左右の視界内にいる感じに。どのミッションでも」：
  //   ふだんの隊形（main.js の slot）も移動中も、自機の前の左（ハル）・右（リン）。後ろに付く並びはやめた
  travelSlot: { haru: [-45, 4, -120], rin: [45, 4, -120] },   // 移動中の位置（自機基準。-Z が前）。元は ハル [-30,6,-85]・リン [28,-8,75]
  acroGap: [3.5, 7.5],                     // ハルが次の曲芸を始めるまでの秒（この範囲でばらつく）
  roll: { T: 1.3, r: 9 },                  // 横転（バレルロール）：時間・ねじれの半径(m)
  loop: { T: 2.4, r: 28 },                 // 小さな宙返り：時間・半径(m)
  swim: { T: 2.8, sway: 16 },              // 背面へひねって戻る（泳ぐような揺れ）：時間・横の揺れ(m)
  swayRoll: 0.22,                          // ハルが普段からゆらゆら揺れる傾き(rad)
};
const ease = (t) => t - Math.sin(2 * Math.PI * t) / (2 * Math.PI);   // 0→1、始めと終わりがゆっくり
export class Wingman {
  constructor(scene, model, slot, name, trailColor) {
    this.model = model; this.slot = slot; this.name = name;
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.quat = new THREE.Quaternion();
    this.state = 'docked'; this.t = 0; this.bank = 0; this.prevVel = new THREE.Vector3();
    this.showForm = 'ms'; this.st = { mode: 'crouch', angVel: null, boost: false, brake: false, throttle: 0, speed: 0 };   // [G40] showForm は main.js が自機の形に合わせて入れる
    scene.add(model);
    this.trails = model.userData.nozzles.main.map(() => new Trail(scene, 20, 0.3, trailColor));
    this.thr = 0.5; this.prevQ = new THREE.Quaternion(); this.av = new THREE.Vector3(); this.accel = 0;
    this.role = null; this.travelK = 0; this.snipeK = 0; this.baseQ = new THREE.Quaternion(); this.acro = null; this.acroT = 4; this.wasDodge = false; // [G8]
  }
  /** [2026-12-13] ハルの曲芸を始める。kind：'roll'・'loop'・'swim'、dir：向き（±1） */
  startAcro(kind, dir = Math.random() < 0.5 ? -1 : 1, why = 'acro') { this.acro = { kind, t: 0, T: WING[kind].T, dir }; if (this.onAcro) this.onAcro(kind, why); }   // [2026-12-13] why：'acro'（気まぐれ）・'d
  /** 曲芸の今の姿勢（自機の向きに対する回転）と位置のずれ（自機基準）。終われば null に戻す */
  _acroStep(dt) {
    const a = this.acro; if (!a) { _mq.identity(); _off.set(0, 0, 0); return; }
    a.t += dt; const u = Math.min(1, a.t / a.T), e = ease(u), th = 2 * Math.PI * e;
```

## `js/cine/cine.js`（771行）

- 公開する名前：CINE、Cine
- このファイルを読み込んでいる所：`js/cine/space_shots.js`、`js/main.js`
- 一番上の段の関数・クラス：clamp、lerp、moveTowards、easeVal、readVec、Cine

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const CINE = {
  fov: 50,                // Default vertical field of view in degrees
  barH: 0.11,             // Letterbox bar height as fraction of window height (PC & phone landscape)
  barHPortrait: 0.06,     // Letterbox bar height as fraction of window height (phone portrait)
  barIn: 0.5,             // Letterbox slide-in duration in seconds
  barOut: 0.6,            // Letterbox slide-out duration in seconds
  barZ: 42,               // CSS z-index for letterbox bars and cut overlay (above HUD, below #subs=45)
  flashSec: 0.35,         // White flash cut duration in seconds
  dipSec: 0.4,            // Black dip cut duration in seconds
  blendSec: 0.45,         // Camera blend transition duration in seconds
  handheld: 0.25,         // Default handheld wobble intensity (0..1)
  handRot: 0.55,          // Max handheld rotation wobble amplitude in degrees (at handheld = 1)
  handFreq: 0.7,          // Primary handheld wobble frequency in Hz
  handLag: 9.0,           // Anchor follow damping rate when handheld > 0 (1/s; lower = more lag)
  slowIn: 0.08,           // Default slow-motion ramp-in duration in seconds
  slowOut: 0.35,          // Default slow-motion ramp-out duration in seconds
  slowFilterThresh: 0.95, // timeScale below which lowpass filter engages on world audio
  filterMaxHz: 20000,     // Normal lowpass filter cutoff frequency in Hz
  filterMinHz: 900,       // Minimum lowpass filter cutoff frequency in Hz during slow motion
  filterExp: 1.5,         // Exponent for slow-motion lowpass cutoff (20000 * s^1.5)
  duckIn: 0.4,            // Default audio duck fade-in duration in seconds
  duckOut: 0.5,           // Default audio duck fade-out duration in seconds
};
const DEG2RAD = Math.PI / 180;
const TAU = Math.PI * 2;
// Module-level scratch objects (zero per-frame allocations)
const _posA = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _lookA = new THREE.Vector3();
const _lookB = new THREE.Vector3();
const _look = new THREE.Vector3();
const _up = new THREE.Vector3();
const _tmp = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _qWob = new THREE.Quaternion();
const _eWob = new THREE.Euler(0, 0, 0, 'YXZ');
const _mat = new THREE.Matrix4();
```

## `js/comfort/comfort_css.js`（63行）

- 公開する名前：applyComfortCss
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：applyComfortCss

頭の40行（空行を除く。長い行は200文字で切った）：
```js
const STYLE_ID = 'cmf-style';
const BODY_CLASS = 'cmf-calm';
const CALM_SELECTORS = [
  '#warn.blink',
  '.mk.threat.close',
  '#modes #mFORM.xf',
  '#kick .d',
  '#prompt:not(:empty)',
  '#lzseq li.now',
  '#lzbig.ready b',
  '#lzframe.full i',
  '#over.ready small',
  '#subs .face img',
  '#subs .face.glitch img',
  '#subs .face .nz',
];
const CALM_CSS = `${CALM_SELECTORS.map((sel) => `body.${BODY_CLASS} ${sel}`).join(',\n')} {\n  animation: none !important;\n}\n`;
export function applyComfortCss(settings, { doc = globalThis.document } = {}) {
  if (!settings || !doc || !doc.body) {
    return () => {};
  }
  if (!doc.getElementById(STYLE_ID)) {
    const styleEl = doc.createElement('style');
    styleEl.id = STYLE_ID;
    styleEl.textContent = CALM_CSS;
    const container = doc.head || doc.body;
    container.appendChild(styleEl);
  }
  function sync(state) {
    if (!doc.body) {
      return;
    }
    const calm = Boolean(state && state.values && state.values.calmBlink);
    doc.body.classList.toggle(BODY_CLASS, calm);
  }
  sync(typeof settings.get === 'function' ? settings.get() : null);
  const unsubscribe =
    typeof settings.subscribe === 'function' ? settings.subscribe(sync) : () => {};
  let disposed = false;
  return function disposeComfortCss() {
```

## `js/comfort/comfort_panel.js`（594行）

- 公開する名前：createComfortPanel
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：createNoopPanel、createComfortPanel

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import { COMFORT } from './comfort_settings.js';
const PANEL_STYLE_ID = 'cmf-panel-style';
const PANEL_CSS = `
.cmf-overlay {
  position: fixed;
  inset: 0;
  z-index: 56;
  display: flex;
  align-items: center;
  justify-content: center;
  padding:
    max(12px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right))
    max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
  background: rgba(4, 8, 14, 0.72);
  box-sizing: border-box;
  font-family: var(--mono, ui-monospace, monospace);
  color: var(--hud, #8dffd6);
}
.cmf-panel {
  width: min(760px, 100%);
  max-height: 90vh;
  max-height: 90dvh;
  display: flex;
  flex-direction: column;
  background: rgba(8, 14, 22, 0.92);
  border: 1px solid var(--hud, #8dffd6);
  border-radius: 8px;
  box-sizing: border-box;
  overflow: hidden;
  color: var(--hud, #8dffd6);
}
.cmf-scroll {
  overflow-y: auto;
  touch-action: pan-y;
  overscroll-behavior: contain;
  padding: 16px;
  display: flex;
  flex-direction: column;
```

## `js/comfort/comfort_settings.js`（341行）

- 公開する名前：COMFORT、createComfortSettings
- このファイルを読み込んでいる所：`js/comfort/comfort_panel.js`、`js/main.js`
- 一番上の段の関数・クラス：isScaleKey、normalizeScale、detectReducedMotion、resolvePreset、cloneValues、createComfortSettings

頭の40行（空行を除く。長い行は200文字で切った）：
```js
export const COMFORT = Object.freeze({
  STORAGE_KEY: 'roman.comfort',
  VERSION: 1,
  STEPS: Object.freeze([0, 0.25, 0.5, 0.75, 1]),
  SCALE_KEYS: Object.freeze([
    'shake',
    'zoom',
    'flash',
    'speedLines',
    'noise',
    'blur',
    'vibration',
  ]),
  KEYS: Object.freeze([
    'shake',
    'zoom',
    'flash',
    'speedLines',
    'noise',
    'blur',
    'vibration',
    'calmBlink',
  ]),
  LABELS: Object.freeze({
    shake: '画面のゆれ',
    zoom: '視野の広がり',
    flash: '閃光',
    speedLines: '速さの線',
    noise: '画面の乱れ',
    blur: '加速のにじみ',
    vibration: '振動',
    calmBlink: '点滅を止める',
  }),
  PRESET_ORDER: Object.freeze(['standard', 'soft', 'minimal']),
  PRESET_LABELS: Object.freeze({
    standard: '標準',
    soft: 'ひかえめ',
    minimal: '最小',
  }),
  PRESETS: Object.freeze({
```

## `js/ember/autoflight.js`（382行）

- 公開する名前：AUTO、AutoFlight
- このファイルを読み込んでいる所：なし
- 一番上の段の関数・クラス：clamp、smoothstep、toVec3、AutoFlight

頭の40行（空行を除く。長い行は200文字で切った）：
```js
import * as THREE from 'three';
export const AUTO = {
  speed: 160,
  maxTurn: 0.6,   // rad/s
  maxBank: 0.45,  // rad
  ease: 1.5,      // s to blend in/out
};
const SAMPLES = 256;
const SEARCH_WINDOW = 48;
const EPS = 1e-6;
const _worldUp = new THREE.Vector3(0, 1, 0);
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _des = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _lvlR = new THREE.Vector3();
const _lvlU = new THREE.Vector3();
const _actR = new THREE.Vector3();
const _actU = new THREE.Vector3();
const _qPrev = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
function smoothstep(u) {
  const t = clamp(u, 0, 1);
  return t * t * (3 - 2 * t);
}
function toVec3(p) {
  if (Array.isArray(p)) return new THREE.Vector3(p[0], p[1], p[2]);
  return new THREE.Vector3(p.x, p.y, p.z);
}
export class AutoFlight {
  constructor() {
    this._player = null;
    this._active = false;
    this._stopping = false;
```

## `js/ember/endcard.js`（207行）

- 公開する名前：EndCard
- このファイルを読み込んでいる所：`js/stage/stage_host.js`
- 一番上の段の関数・クラス：EndCard

頭の40行（空行を除く。長い行は200文字で切った）：
```js
const STYLE_ID = 'emberEndStyle';
const STYLE_CSS = `
.ember-endcard {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 6vh 6vw;
  box-sizing: border-box;
  background: #000;
  color: #fff;
  opacity: 0;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  font-family: "Hiragino Sans", "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif;
  text-align: center;
}
.ember-endcard.show {
  display: flex;
}
.ember-endcard.ready {
  pointer-events: auto;
  cursor: pointer;
}
.ember-endcard .ember-end-title {
  margin: 0;
  font-weight: 200;
  font-size: clamp(22px, min(5.4vw, 7.8vh), 58px);
  line-height: 1.3;
  letter-spacing: 0.36em;
  padding-left: 0.36em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.94);
}
.ember-endcard .ember-end-sub {
  margin: clamp(12px, 2.6vh, 28px) 0 0;
```

## `js/flightlog/flight_log.js`（304行）

- 公開する名前：FLOG、createFlightLog
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：formatMinSec、createInitialData、buildHighlights、buildReport、createFlightLog

頭の40行（空行を除く。長い行は200文字で切った）：
```js
export const FLOG = Object.freeze({
  maxDt: 0.1,
  razorGap: 2.5,
  chainSec: 4,
  hitDebounceSec: 0.25,
  nearChainMin: 3,
  killChainMin: 2,
  cleanSec: 60,
  fastMps: 600,
  maxHighlights: 3,
});
const VALID_REASONS = new Set(['landed', 'down', 'friendly_fire', 'abort']);
const VALID_KILL_KINDS = new Set(['enemy', 'drone', 'swarm', 'warden', 'target']);
const VALID_HIT_SOURCES = new Set(['collision', 'enemy_fire', 'drone', 'stage', 'other']);
const VALID_MOVES = new Set(['xform', 'quickTurn', 'dodge']);
function formatMinSec(sec) {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
function createInitialData() {
  return {
    episodeId: null,
    flightSec: 0,
    distanceM: 0,
    speedValidSec: 0,
    topSpeedMps: 0,
    boostSec: 0,
    formSec: { of: 0, af: 0 },
    xformCount: 0,
    quickTurnCount: 0,
    dodgeCount: 0,
    near: { count: 0, razorCount: 0, closestM: null, bestChain: 0 },
    kills: { total: 0, enemy: 0, drone: 0, swarm: 0, warden: 0, target: 0, bestChain: 0 },
    hits: { total: 0, collision: 0, enemy_fire: 0, drone: 0, stage: 0, other: 0 },
    rejected: 0,
    lastNearSec: null,
    nearChain: 0,
    lastKillSec: null,
```

## `js/flightlog/flight_log_panel.js`（541行）

- 公開する名前：createFlightLogPanel
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：injectStyles、isFiniteNonNeg、formatTime、formatDistance、formatSpeed、formatClosest、formatCount、formatReason、formatKillBreakdown、createNoopPanel、appendRow、createFlightLogPanel

頭の40行（空行を除く。長い行は200文字で切った）：
```js
const STYLE_ID = 'flog-style';
const REASON_LABELS = Object.freeze({
  landed: '帰艦',
  down: '撃墜された',
  friendly_fire: '味方への誤射',
  abort: '中断',
});
const KILL_KINDS = ['enemy', 'drone', 'swarm', 'warden', 'target'];
const PANEL_CSS = `
.flog-overlay {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(3, 10, 8, 0.72);
  color: var(--hud, #8dffd6);
  font-family: var(--mono, ui-monospace, monospace);
  box-sizing: border-box;
  padding:
    max(12px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right))
    max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
}
.flog-overlay[hidden] {
  display: none;
}
.flog-panel {
  width: min(760px, 100%);
  max-height: 90vh;
  max-height: 90dvh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  background: rgba(6, 18, 15, 0.94);
  border: 1px solid var(--hud-dim, rgba(141, 255, 214, .45));
  border-radius: 6px;
  padding: 12px 16px;
  box-sizing: border-box;
```

## `js/radiolog/radio_log.js`（105行）

- 公開する名前：RLOG、createRadioLog
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：toValidCapacity、clampText、copyEntry、createRadioLog

頭の40行（空行を除く。長い行は200文字で切った）：
```js
export const RLOG = Object.freeze({
  capacity: 50,
  dupSec: 1.0,
  maxText: 300,
});
function toValidCapacity(value) {
  return Number.isInteger(value) && value >= 1 ? value : RLOG.capacity;
}
function clampText(value) {
  if (typeof value !== 'string') return '';
  return value.length > RLOG.maxText ? value.slice(0, RLOG.maxText) : value;
}
function copyEntry(entry) {
  return {
    id: entry.id,
    atSec: entry.atSec,
    speaker: entry.speaker,
    who: entry.who,
    color: entry.color,
    ja: entry.ja,
    en: entry.en,
    voiceUrl: entry.voiceUrl,
  };
}
export function createRadioLog(options = {}) {
  const rawCapacity = options && typeof options === 'object' ? options.capacity : undefined;
  const capacity = toValidCapacity(rawCapacity);
  const items = [];
  let nextId = 1;
  function add(line, atSec) {
    try {
      if (!line || typeof line !== 'object') return null;
      if (typeof atSec !== 'number' || !Number.isFinite(atSec) || atSec < 0) return null;
      const speaker = typeof line.speaker === 'string' ? line.speaker : '';
      const who = typeof line.who === 'string' && line.who.length > 0 ? line.who : speaker;
      const color =
        typeof line.color === 'string' && line.color.trim().length > 0
          ? line.color
          : '#8dffd6';
      const ja = clampText(line.ja);
```

## `js/radiolog/radio_log_panel.js`（654行）

- 公開する名前：RLOG_PANEL、createRadioLogPanel
- このファイルを読み込んでいる所：`js/main.js`
- 一番上の段の関数・クラス：createNoopPanel、ensureStyle、formatElapsed、isValidEntry、safeNotify、createRadioLogPanel

頭の40行（空行を除く。長い行は200文字で切った）：
```js
export const RLOG_PANEL = Object.freeze({
  playTimeoutSec: 30,
});
const STYLE_ID = 'rlog-style';
const STOP_EVENTS = ['click', 'mousedown', 'pointerdown', 'touchstart', 'keydown'];
const PANEL_CSS = `
.rlog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 55;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding:
    max(12px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right))
    max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
  background: rgba(0, 4, 10, 0.62);
  color: var(--hud, #8dffd6);
  font-family: var(--mono, ui-monospace, monospace);
}
.rlog-backdrop[hidden] {
  display: none;
}
.rlog-dialog {
  display: flex;
  flex-direction: column;
  width: min(760px, 100%);
  max-height: 90vh;
  max-height: 90dvh;
  box-sizing: border-box;
  border: 1px solid rgba(141, 255, 214, 0.45);
  border-radius: 8px;
  background: rgba(6, 14, 22, 0.92);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6);
  overflow: hidden;
}
.rlog-header {
```
