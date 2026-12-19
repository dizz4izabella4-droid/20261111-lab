// 武器：極太レーザー（押し続けてチャージ→離して発射。撃っている間は機首に追従して薙ぎ払える）
//       ホーミング小型ミサイル（前方60度・3km以内の的を最大8つ自動ロック、8発を一斉発射）
// 当たり判定の世界（構造物・デブリ・母艦）は main.js から obstacle(o, d, L) で受け取る。
//   obstacle: 点oから単位方向dへ距離Lまでに当たる障害物までの距離（無ければ L 以上を返す）
import * as THREE from 'three';
import { Trail } from './fx.js';
import { clamp } from './util.js';
import { AMMO, LASER_NORMAL, LASER, MISSILE, WEAPONS_OLD, LASER_V2 } from './tuning.js'; export { AMMO, LASER_NORMAL, LASER, MISSILE };   // [2026-12-16] 数値は js/tuning.js（調整値の表）に移した
import { loadShared } from './tex_shared.js';   // [2026-12-17]

const _mv = new THREE.Vector3();   // [2026-12-15] ミサイルの飛び出しの計算用
// [2026-12-19] 本人「ミサイルも長押ししてロックオンして、ロックオンした数発射する仕様に変更」：
//   ミサイルのボタンを押している間、前方の円すい（MISSILE.cone・range）に入った敵を LOCK_STEP 秒ごとに1つずつロック（最大 MISSILE.lockMax）。
//   硬い敵（hp がミサイル1発の威力より多い）は、新しい敵がいないときに同じ敵へ重ねてロック（1つの敵に最大 LOCK_PER_MAX）。
//   離すとロックの数だけ発射（1ロック＝1発）。ロック0で離したら撃たない（NO LOCK）。押した瞬間に1つ目をすぐロックするので、短く押すと1発。
//   ロックした敵が倒れた・遠くへ離れたら外す。撃ったあとの冷却は発射数に比例（1.4〜4秒）。?missile=old で前の撃ち方（押した瞬間に 32 発）。
export const MISSILE_OLD = typeof location !== 'undefined' && /[?&]missile=old(&|$)/.test(location.search || '');
export const LOCK_STEP = 0.1, LOCK_PER_MAX = 4;
// [2026-12-13] ロックオンの手応え（見た目と音だけ。どの的を狙うかは従来どおり _lockList）。
//   照準（機首）から枠が的へ吸い付きながら縮み、段階ごとに音程が上がる。締まりきると「LOCK」の音と閃き。
//   2つ目以降の的は少し遅れて締まり、締まったときは短い音だけ（8つ同時でもうるさくしない）。音はミサイル（Bセット）を選んでいるときだけ
export const LOCKFX = {
  time: 0.42, stagger: 0.07,     // 1つ目が締まるまでの秒・2つ目以降の遅れ（1つごと）
  big: 64, small: 22,            // 枠の大きさ（始め・締まったとき, px）
  steps: [880, 1050, 1250],      // 締まっていく途中の音（1/4・2/4・3/4）
  done: [1760, 2350], tick: 2200, gap: 0.05,   // 締まった音（1つ目）・2つ目以降・音の最短間隔(秒)
};

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q = new THREE.Quaternion();
const C_FULL = new THREE.Color(3, 2.6, 3), C_CHG = new THREE.Color();
const _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3(), _v6 = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
const FWD = new THREE.Vector3(0, 0, -1);

/** 線分と軸平行の箱の交差。当たれば距離、外れれば Infinity */
export function rayAABB(o, d, L, b) {
  let t0 = 0, t1 = L;
  for (let i = 0; i < 3; i++) {
    const oi = i === 0 ? o.x : i === 1 ? o.y : o.z, di = i === 0 ? d.x : i === 1 ? d.y : d.z;
    const lo = b[i], hi = b[i + 3];
    if (Math.abs(di) < 1e-9) { if (oi < lo || oi > hi) return Infinity; continue; }
    let a = (lo - oi) / di, c = (hi - oi) / di; if (a > c) { const t = a; a = c; c = t; }
    if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return Infinity;
  }
  return t0;
}

function glowTex(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [o, col] of stops) gr.addColorStop(o, col);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t;
}
// 画像を読み込めたら材質の map だけ差し替える。zoom<1 は画像の中心を拡大（輪の見かけの大きさを従来に合わせるため）
function swapMap(mat, file, zoom = 1) {
  loadShared(`textures/${file}.webp`, (tx) => {   // [2026-12-17] 溜めの輪の内と外で同じ画像を 2 回読んでいた → 1 回にして共有
    tx.colorSpace = THREE.SRGBColorSpace; if (zoom !== 1) { tx.repeat.set(zoom, zoom); tx.offset.set(0.5 - zoom / 2, 0.5 - zoom / 2); }
    mat.map = tx; mat.needsUpdate = true;
  });
}
function ringTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(32 + Math.cos(a) * 18, 32 + Math.sin(a) * 18); g.lineTo(32 + Math.cos(a) * 31, 32 + Math.sin(a) * 31); g.stroke(); }
  return new THREE.CanvasTexture(c);
}

const SOLO_COLOR = new THREE.Color(2.6, 0.55, 1.9), LINK_COLOR = new THREE.Color(0.7, 1.9, 2.8);   // [2026-12-11] 単独（ふだん）／リンと接続（初回任務）
let _narrow = false; // [EMBER G3]
/** [2026-12-11] 極太のビームの、銃口から s(m) の所の見た目の半径（シェーダーと同じ式）。当たりもこの太さにする */
export function visR(s) { const k = Math.min(1, Math.max(0, s / LASER.taperLen)); const sm = k * k * (3 - 2 * k); return LASER.width * LASER.visScale * (LASER.tipRatio + (1 - LASER.tipRatio) * sm) * (_narrow ? LASER.narrowScale : 1); } // [EMBER G3]
// 太いビーム：円柱を機首方向(-Z)に伸ばし、根元を細く絞る。中心が明るく縁が淡い。
function beamMat(color, core) {
  return new THREE.ShaderMaterial({
    uniforms: { len: { value: 100 }, k: { value: 0 }, time: { value: 0 }, color: { value: color }, core: { value: core } },
    vertexShader: `uniform float len; varying vec3 vN; varying vec3 vV; varying float vD;
      void main(){ vec3 p=position; vD=-p.z*len; p.xy*=mix(${LASER.tipRatio.toFixed(4)},1.0,smoothstep(0.0,${LASER.taperLen.toFixed(1)},vD));
        vec4 mv=modelViewMatrix*vec4(p,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float k; uniform float time; uniform vec3 color; uniform float core; varying vec3 vN; varying vec3 vV; varying float vD;
      void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float a=pow(f,core);
        float band=0.82+0.18*sin(vD*0.045-time*70.0);
        vec3 c=mix(color, vec3(3.2,3.0,3.4), pow(f,6.0));
        gl_FragColor=vec4(c*a*band*k,1.0); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

// 発射シークエンスの段階（画面の右に並べる）
export const SEQ_STEPS = [['THRUSTER LOCK', '姿勢固定'], ['MAIN GENERATOR', '主動力直結'], ['SAFETY RELEASE', '安全装置解除'], ['CAPACITOR CHARGE', '充填'],
  ['BEAM CONVERGENCE', '収束演算'], ['FIRING SOLUTION', '射撃諸元'], ['TARGET LOCK', '照準固定']];
// よくわからない計算式（それらしい式に、それらしい数字を入れる）
const rn = (a, b, d = 2) => (a + Math.random() * (b - a)).toFixed(d), ri = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const hex = (n) => Array.from({ length: n }, () => '0123456789ABCDEF'[ri(0, 15)]).join('');
const CALC = [
  () => `Φc = ∮ E·dA = ${rn(1, 9.99)}e${ri(11, 15)} Wb`,
  () => `∇×B − μ0ε0 ∂E/∂t = ${rn(-0.01, 0.01, 4)}`,
  () => `λ = h/√(2mE) → ${rn(1, 9.99)}e-${ri(10, 13)} m`,
  () => `ψ(r,t) = A·exp[i(k·r − ωt)]  ω=${rn(1, 9.9)}e${ri(14, 16)}`,
  () => `Σ Ik²Rk = ${rn(120, 980, 1)} MW   η=0.${ri(910, 998)}`,
  () => `∫₀^τ P(t)dt = ${rn(1, 99, 3)} GJ   τ=${rn(0.1, 2.4, 3)}s`,
  () => `det|M${ri(1, 8)}${ri(1, 8)}| = ${rn(-9, 9, 5)}  → ${Math.random() < 0.85 ? 'STABLE' : 'RECALC'}`,
  () => `Δφsync = ${rn(0, 0.009, 5)} rad   [${hex(4)}]`,
  () => `Tcore = ${ri(2800, 12000)} K   dT/dt = +${rn(10, 400, 1)}`,
  () => `G(s) = ${rn(1, 9)}/(s² + ${rn(0.1, 3)}s + ${rn(1, 50)})`,
  () => `CRC ${hex(8)} / ${hex(8)}  OK`,
  () => `θfoc = arctan(${rn(0.001, 0.05, 4)}) = ${rn(0.01, 2.9, 3)}°`,
  () => `Q = ${rn(1, 9.9)}e${ri(3, 6)}   Γ = ${rn(0.1, 0.9, 3)}`,
  () => `F(${ri(1, 64)},${ri(1, 64)}) ← λ${ri(1, 9)}·${rn(0.1, 9.9)} + ε`,
];
const CALC_LATE = [() => `CONVERGE ${'█'.repeat(ri(4, 18))} ${rn(97, 99.99, 2)}%`, () => `LOCK VECTOR ${rn(-1, 1, 4)}, ${rn(-1, 1, 4)}, ${rn(-1, 1, 4)}`, () => `RESIDUAL ${rn(0, 0.0009, 6)}  → 0`];
function calcLine(ph) { const pool = ph >= 4 && Math.random() < 0.5 ? CALC_LATE : CALC; return pool[ri(0, pool.length - 1)](); }

export class Weapons {
  /**
   * deps: { scene, particles, explosions, shake, input, targets, obstacle, onKill(t), onLaser(), log(text,kind), msMuzzle(out), destroy(P,D,L), audio, onChargeStart() }
   * msMuzzle(out): MS形態の銃口のワールド位置を out に入れて true を返す（無ければ false）
   * destroy(P,D,L): 照射中に毎フレーム呼ぶ。射線上の物を壊す（母艦・僚機ならゲームオーバー）[2026-12-09]
   * onChargeStart(): チャージを始めた瞬間（僚機の退避の合図）
   */
  constructor(deps) {
    Object.assign(this, deps);
    const scene = this.scene;
    // ---- レーザー
    this.lz = { state: 'ready', charge: 0, t: 0, cool: 0, power: 1, hitD: 0 };
    const geo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); geo.translate(0, 0.5, 0); geo.rotateX(-Math.PI / 2); // 0..-1 へ伸びる
    this.beamOuter = new THREE.Mesh(geo, beamMat(SOLO_COLOR.clone(), 1.4));
    this.beamCore = new THREE.Mesh(geo, beamMat(new THREE.Color(3.0, 2.2, 3.2), 3.0));
    for (const m of [this.beamOuter, this.beamCore]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scene.add(m); }
    // 到達想定ライン（チャージ中・照射中）と、届く先の印
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
    this.guide = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(2.0, 0.6, 1.6), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.guide.frustumCulled = false; this.guide.visible = false; scene.add(this.guide);
    this.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex(), color: new THREE.Color(2.2, 0.8, 1.8), sizeAttenuation: false, depthTest: false, transparent: true, blending: THREE.AdditiveBlending }));
    this.mark.scale.setScalar(0.05); this.mark.visible = false; this.mark.renderOrder = 9; scene.add(this.mark);
    const glow = glowTex([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,150,230,0.6)'], [1, 'rgba(255,60,200,0)']]);
    this.muzzle = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(3, 1.6, 2.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.muzzle.visible = false; scene.add(this.muzzle);
    this.impact = new THREE.Sprite(this.muzzle.material.clone()); this.impact.visible = false; scene.add(this.impact);
    // エネルギー充填の演出：銃口へ縮んでいく光の輪（3枚）[2026-12-09]
    const rg = glowTex([[0, 'rgba(255,255,255,0)'], [0.78, 'rgba(255,255,255,0)'], [0.88, 'rgba(255,200,255,1)'], [1, 'rgba(255,120,230,0)']]);
    this.chgRings = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: rg, color: new THREE.Color(2.4, 0.9, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.visible = false; scene.add(s); return s; });
    this.lzP = new THREE.Vector3(); this.lzD = new THREE.Vector3(0, 0, -1);
    // [2026-12-10] 武器の光の実写画像（Gemini 指示書23）。表示用の画像を差し替えるだけ（大きさ・色の掛け方・出し方は従来のまま）。読めなければ従来の手続き画像のまま
    swapMap(this.mark.material, 'wpn_lock_ring');
    swapMap(this.muzzle.material, 'wpn_muzzle_flash');
    swapMap(this.impact.material, 'wpn_beam_head');
    swapMap(this.chgRings[0].material, 'wpn_charge_ring_soft', 0.88); swapMap(this.chgRings[1].material, 'wpn_charge_ring_sharp', 0.79); swapMap(this.chgRings[2].material, 'wpn_charge_ring_soft', 0.88);
    // ---- ミサイル
    this.ms = []; this.mslCool = 0; this.pending = []; this.locks = [];
    this.lockN = new Map(); this.lockTotal = 0; this.lockHold = false; this._lockAcq = 0;   // [2026-12-19] 長押しのロック（的→重ねた数）
    this.lzAmmo = LASER.shots; this.mslAmmo = MISSILE.salvos; this.unlimited = false; this.lzHold = 0;
    this.noThin = false;   // [2026-12-13] 細いレーザーを戻す：押して1秒未満は細いレーザー、1秒以上押し続けて初めて極太の溜めに入る（2026-12-11 に一度 true にしていた）
    this.lzLock = false; this.lzThinOnly = false; this.lzThickOnly = false; this.linkShot = false; this.sel = 'msl'; this.lzState = '';
    const head = glowTex([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,220,160,0.7)'], [1, 'rgba(255,140,60,0)']]);
    for (let i = 0; i < MISSILE.count * 2; i++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: head, color: new THREE.Color(4, 3.2, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      spr.scale.setScalar(4); spr.visible = false; scene.add(spr);
      const trail = new Trail(scene, 40, 0.5, new THREE.Color(0.5, 0.52, 0.6)); trail.intensity = 0;
      this.ms.push({ on: false, fade: 0, spr, trail, pos: new THREE.Vector3(), vel: new THREE.Vector3(), tgt: null, t: 0, seed: i });
    }
    // ---- 画面表示（ロック印・武器の状態）
    const hud = document.getElementById('hud');
    this.lockEls = []; this.lockFx = new Map(); this._lockBeepT = 0; this._lockedAny = false;   // [2026-12-13] ロックの締まり具合（LOCKFX）
    for (let i = 0; i < MISSILE.lockMax; i++) { const e = document.createElement('div'); e.className = 'lockmk'; hud.appendChild(e); this.lockEls.push(e); }
    // [2026-12-19] 極太の当たり予告の印・貫通の記録・拡散で当てた敵（ミサイルの自動ロック用）
    this.bmEls = []; this._bmList = []; this._lineSet = new Set(); this._beamKills = 0; this.ndTags = new Map(); this._clock = 0; this._thickOk = false;
    if (!WEAPONS_OLD) for (let i = 0; i < LASER_V2.markMax; i++) { const e = document.createElement('div'); e.className = 'beammk'; hud.appendChild(e); this.bmEls.push(e); }
    // レーザーのカウントダウン（画面中央の下）[2026-12-09]
    // 発射シークエンスの画面（右：段階とゲージ、左：計算式、中央：撃てます／中止、画面の枠）[2026-12-09 夜]
    const mk = (id, html) => { const e = document.createElement('div'); e.id = id; e.innerHTML = html; hud.appendChild(e); return e; };
    this.sq = mk('lzseq', '<div class="hd"><b>FIRING SEQUENCE</b><span>発射シークエンス</span></div><ol>' +
      SEQ_STEPS.map(([en, ja]) => `<li><i></i><b>${en}</b><span>${ja}</span><em></em></li>`).join('') +
      '</ol><div class="bar"><u></u></div><div class="num"></div><div class="say"></div>');
    this.sqCalc = mk('lzcalc', '<div class="hd">CONVERGENCE SOLVER</div><pre></pre>');
    this.sqBig = mk('lzbig', '<b></b><small></small>');
    this.sqFrame = mk('lzframe', '<i></i><i></i><i></i><i></i>');
    this.sqLines = []; this.sqT = 0; this.sqAbort = 0;
    this.stat = document.createElement('div'); this.stat.id = 'wpn';
    // [2026-12-12 試遊] 武装はセットで表示：A＝拡散レーザー・ホーミングレーザー／B＝ミサイル・極太レーザー。使っているセットを明るく、もう一方を暗く。
    //   残りの回数（ミサイル・極太）は ■ の数で出す。切り替えた瞬間は画面中央に大きく出す（flashSet）
    const row = (id, n, name) => `<div class="w" id="${id}"><span><u>${n}</u>${name}</span><i><b></b></i><em></em><s></s></div>`;
    this.stat.innerHTML = '<div class="ws" id="wsA"><div class="wt"><b>A</b>SET</div>' + row('wNd', '①', '拡散レーザー') + row('wOrb', '②', 'ホーミング') + '</div>'
      + '<div class="ws" id="wsB"><div class="wt"><b>B</b>SET</div>' + row('wMs', '①', 'ミサイル') + row('wLz', '②', '極太レーザー') + '</div>';
    hud.appendChild(this.stat);
    this.wLz = this.stat.querySelector('#wLz'); this.wMs = this.stat.querySelector('#wMs');
    this.wsA = this.stat.querySelector('#wsA'); this.wsB = this.stat.querySelector('#wsB');
    this.setFlash = mk('wsetFlash', '<b></b><small></small>'); this.setFlashT = 0; this.wset = 'A';
    this.kills = 0;
    this._narrow = _narrow = false; // [EMBER G3]
    this.onBeam = null; // [EMBER G3]
    this._beamOrigin = new THREE.Vector3(); // [EMBER G3]
    this._beamDir = new THREE.Vector3(); // [EMBER G3]
    this._extraProps = []; // [EMBER G3]
  }
  setNarrow(on) { this._narrow = _narrow = !!on; } // [EMBER G3]
  get narrow() { return this._narrow; } // [EMBER G3]
  addProps(set) { if (set && !this._extraProps.includes(set)) this._extraProps.push(set); } // [EMBER G3]
  removeProps(set) { const i = this._extraProps.indexOf(set); if (i >= 0) this._extraProps.splice(i, 1); } // [EMBER G3]

  reset() {
    Object.assign(this.lz, { state: 'ready', charge: 0, t: 0, cool: 0, full: false, ph: 0, energy: 0, eTo: 0, eFrom: 0, eDur: 0 });
    this.sqAbort = 0;
    if (this.audio && this.audio.charge) this.audio.charge(0);
    this.mslCool = 0; this.pending.length = 0; this._lockClear();
    this.lzThickOnly = false; this.linkShot = false;   // [2026-12-11] 初回任務の制限を外す（lzLock は main.js が解放の有無で決める）
    this.lzAmmo = LASER.shots; this.mslAmmo = MISSILE.salvos;   // [2026-12-10] 補給（出撃のたび・母艦に戻ったとき）
    for (const m of this.ms) { m.on = false; m.fade = 0; m.spr.visible = false; m.trail.intensity = 0; m.trail.reset(); }
    this._hideLaser();
  }
  /** [2026-12-11] ワープの前後：飛んでいるミサイルと照射・溜めだけを消す（弾数・冷却は残す） */
  clearFlying() {
    if (this.lz.state !== 'ready') Object.assign(this.lz, { state: 'ready', charge: 0, t: 0, full: false, ph: 0, energy: 0, eTo: 0, eFrom: 0, eDur: 0 });
    this.sqAbort = 0; if (this.audio && this.audio.charge) this.audio.charge(0); this.pending.length = 0; this._lockClear(); this.ndTags.clear(); this._bmList.length = 0;
    for (const m of this.ms) { m.on = false; m.fade = 0; m.spr.visible = false; m.trail.intensity = 0; m.trail.reset(); }
    this._hideLaser();
  }
  _hideLaser() { this.beamOuter.visible = this.beamCore.visible = this.guide.visible = this.mark.visible = this.muzzle.visible = this.impact.visible = false; for (const r of this.chgRings) r.visible = false; }
  /** 発射シークエンスを1段進める（main.js が台詞に合わせて呼ぶ）。ph：画面の段階、eTo：出力%の目標、dur：そこまでの秒 */
  seqStep(ph, eTo, dur) {
    const L = this.lz; if (L.state !== 'charge' || L.full) return;
    if (ph !== L.ph) { if (this.audio) this.audio.beep(660 + ph * 110, 0.09, 0.05); this.input.rumble(0.25 + ph * 0.06, 0.3, 160); this.shake.add(0.04); }
    L.ph = ph; L.eFrom = L.energy || 0; L.eTo = eTo; L.eT = 0; L.eDur = dur || 0;
  }
  /** 「撃てます」：ここから離すと発射 */
  setReady() {
    const L = this.lz; if (L.state !== 'charge' || L.full) return;
    L.full = true; L.ph = SEQ_STEPS.length; L.eFrom = L.eTo = L.energy = 100;
    if (this.audio) this.audio.lockTone();
    this.onReady && this.onReady(); this.input.rumble(0.6, 0.8, 400); this.shake.add(0.2);
  }
  /** 発射シークエンスの画面に、機体AIの今の台詞を出す */
  seqSay(text) { const e = this.sq.querySelector('.say'); e.textContent = text ? 'MIO ▸ ' + text : ''; e.classList.remove('pop'); void e.offsetWidth; if (text) e.classList.add('pop'); }
  /** 照射体制（チャージ中・照射中）か。機体を止めるのに使う */
  locked() { return this.lz.state === 'charge' || (this.lz.state === 'fire' && !this.lz.thin); }
  /** 射線（チャージ中・照射中）。僚機の退避に使う。無ければ null */
  laserLine() { const s = this.lz.state; return s === 'charge' || s === 'fire' ? { P: this.lzP, D: this.lzD, R: LASER.width * LASER.visScale, firing: s === 'fire' } : null; }

  /** 発射位置・向き（ワールド）。MS形態：右手の銃の先／飛行形態：機体の中央（真ん中）から [2026-12-09] */
  _nose(player, outP, outD) {
    outD.copy(FWD).applyQuaternion(player.quat);
    if (player.form === 'ms' && this.msMuzzle && this.msMuzzle(outP)) return;
    outP.set(0, -2.6, -9).applyQuaternion(player.quat).add(player.pos);
  }

  _kill(t, at) {
    if (this.lz.state === 'fire' && !this.lz.thin) this._beamKills++;   // [2026-12-19] 極太の撃破数
    this.targets.kill(t); this.kills++;
    this.explosions.spawn(at || t.pos.clone(), 7);
    this.onKill && this.onKill(t);
  }

  /**
   * dt: 秒（一時停止中は0）  ctl: { laser:押している, msl:押した瞬間 } / null（操作不可の場面）
   */
  update(dt, player, ctl, camPos) {
    if (dt <= 0) return;
    this._clock += dt;
    this._laser(dt, player, ctl);
    this._missiles(dt, player, ctl, camPos);
  }

  _laser(dt, player, ctl) {
    const L = this.lz, P = _v, D = _v2;
    // [2026-12-11] 初回任務：lzLock＝レーザーを撃てない（給電中・強化の一撃のあと）。lzThickOnly＝押したらすぐ極太の溜めに入る（強化の一撃）
    const held = !!(ctl && ctl.laser) && !this.lzLock;
    if (L.cool > 0) L.cool -= dt;
    // [2026-12-11] 押し続けて1秒で極太の準備（溜め）に入る。1秒未満で離せば細いレーザーだけ。極太を撃ったあとは、一度離すまで再び入らない
    if (held) { if (this.lzHold >= 0) this.lzHold += dt; } else this.lzHold = 0;
    // [2026-12-13] lzThinOnly＝極太だけ未解放（初回任務のクリア前）。細いレーザーは撃てて、押し続けても溜めに入らず細いのを撃ち続ける
    if (this.lzThinOnly && held && this.lzHold >= LASER_NORMAL.holdThick && !this._thinOnlySaid) {
      this._thinOnlySaid = true; this.log && this.log('THICK LOCKED ― 初回任務のクリアで解放', 'w'); if (this.audio) { if (this.audio.denied) this.audio.denied(); else this.audio.beep(300, 0.15); }   // [2026-12-16] エラー音
    }
    if (!held) this._thinOnlySaid = false;
    this._thickOk = held && !this.lzThinOnly && this.lzHold >= (this.lzThickOnly || this.noThin ? 0 : LASER_NORMAL.holdThick) && (this.unlimited || this.linkShot || this.lzAmmo > 0);
    // [2026-12-19] 長押しでも細いビームは出しきってから溜めに入る（?weapons=old は今までどおり途中で切る）
    this._thickNow = this._thickOk && (L.state === 'ready' || (L.state === 'fire' && L.thin && WEAPONS_OLD));
    if (this._thickNow) { L.state = 'ready'; L.cool = 0; this.lzHold = -1; }
    if (L.state === 'ready' && held && L.cool <= 0 && !this.lzThinOnly && !this.unlimited && !this.linkShot && this.lzAmmo <= 0 && (this.noThin || this.lzHold >= LASER_NORMAL.holdThick)) {   // [2026-12-10] 弾切れ（[2026-12-13] 極太の分だけ。細いレーザーは弾数を使わない）
      if (!this._lzEmptyT || this._lzEmptyT < performance.now()) { this._lzEmptyT = performance.now() + 2500; this.log && this.log('LASER EMPTY ― 母艦で補給', 'w'); if (this.audio) { if (this.audio.denied) this.audio.denied(); else this.audio.beep(300, 0.15); } }   // [2026-12-16] エラー音　[2026-12-16 夕] 閉じかっこがコメントに入って読み込みが止まっていたのを直す
    } else if (L.state === 'ready' && held && L.cool <= 0 && !this._thickNow) {
      // 通常：押している間、溜めなしで撃ち続ける（照射0.5秒＋冷却0.5秒）。機体は止めない・反動なし
      L.state = 'fire'; L.thin = true; L.power = 1; L.t = LASER_NORMAL.fire; L.dur = L.t; L.coolMax = LASER_NORMAL.cool; this._lineSet.clear();
      // [2026-12-13] 細いレーザーは極太の弾数を減らさない
      this.shake.add(0.12); this.input.rumble(0.3, 0.3, 120); this.onLaser && this.onLaser(0.3);
      if (this.audio) this.audio.laserFire(false);
      this.log && this.log('LASER', 'w');
    } else if (L.state === 'ready' && held && L.cool <= 0) {
      L.thin = false; L.coolMax = LASER.cool;
      L.state = 'charge'; L.charge = 0; L.full = false; L.ph = 0; L.energy = 0; L.eFrom = 0; L.eTo = 0; L.eT = 0; L.eDur = 0; this.sqLines.length = 0; this.sqAbort = 0;
      this.onChargeStart && this.onChargeStart(); this.log && this.log('FIRING SEQUENCE', 'w');
    }
    if (L.state === 'charge') {
      L.charge += dt;
      if (!this.seqDriven) { // 台詞が無いとき：chargeFull 秒で同じ段階を進める
        const k = Math.min(1, L.charge / (WEAPONS_OLD ? LASER.chargeFull : LASER_V2.chargeFull)), ph = Math.min(SEQ_STEPS.length - 1, Math.floor(k * SEQ_STEPS.length));
        if (ph !== L.ph) this.seqStep(ph, k * 100, 0); else L.eTo = k * 100;
        if (k >= 1 && !L.full) this.setReady();
      }
      // 出力の数字：台詞の長さをかけて目標へ
      L.eT += dt; L.energy = L.eDur > 0 ? L.eFrom + (L.eTo - L.eFrom) * Math.min(1, L.eT / L.eDur) : L.eTo;
      if (!held || (this.autoFire && L.full)) {   // [2026-12-15] autoFire：初回任務の強化の一撃は、溜まりきったら離さなくても撃つ
        if (L.full) {
          L.state = 'fire'; L.power = 1; L.link = !!this.linkShot; if (!this.unlimited && !this.linkShot) this.lzAmmo = Math.max(0, this.lzAmmo - 1);
          this.beamOuter.material.uniforms.color.value.copy(L.link ? LINK_COLOR : SOLO_COLOR);   // リンと接続した一撃は色を変えて、単独発射と見分ける
          L.t = LASER.fireTime * L.power; L.dur = L.t; this._beamKills = 0;
          this._nose(player, P, D);
          player.vel.addScaledVector(D, -LASER.recoil * L.power);
          this.shake.add(0.45); this.input.rumble(0.9, 0.6, 500); this.onLaser && this.onLaser(L.power);
          this.log && this.log('LASER FIRE', 'w'); this.onFire && this.onFire(); if (this.audio) this.audio.laserFire(true);
        } else { // 途中で離した：中止。最初からやり直し（冷却なし）
          L.state = 'ready'; L.charge = 0; this.sqAbort = 1.6; this.onAbort && this.onAbort();
          if (this.audio) this.audio.laserCancel();
          this.log && this.log('SEQUENCE ABORTED', 'w');
        }
      }
    }
    // チャージ音
    if (this.audio && this.audio.charge) this.audio.charge(L.state === 'charge' ? (L.full ? 1 : 0.08 + 0.85 * L.energy / 100) : 0);
    if (this.audio && this.audio.beam) this.audio.beam(L.state === 'fire' && !L.thin ? 1 : 0);   // [2026-12-12] 極太レーザーの照射中の音
    if (this.sqAbort > 0) this.sqAbort -= dt;
    // 計算式を流す（チャージ中。段階が進むほど速く）
    if (L.state === 'charge' && !L.full && L.ph >= 1) {
      this.sqT -= dt * (6 + 16 * L.ph / SEQ_STEPS.length);
      while (this.sqT <= 0) { this.sqT += 1; this.sqLines.push(calcLine(L.ph)); if (this.sqLines.length > 16) this.sqLines.shift(); this._calcDirty = true; }
    }
    if (L.state === 'fire') {
      L.t -= dt;
      if (L.t <= 0) {
        L.state = 'ready'; L.cool = L.thin ? (!WEAPONS_OLD && this._thickOk ? 0 : LASER_NORMAL.cool) : LASER.cool;   // [2026-12-19] 長押し中なら細いビームのあとすぐ溜めへ
        if (!L.thin) { this.onFireEnd && this.onFireEnd(); if (!WEAPONS_OLD && this._beamKills > 0) { this.log && this.log('BEAM ×' + this._beamKills, 'w'); this.onBeamTally && this.onBeamTally(this._beamKills); } }
      }
      else if (!L.thin) { this.shake.add(dt * 1.2); if (Math.random() < dt * 8) this.input.rumble(0.35, 0.5, 120); }
    }
    const aiming = L.state === 'charge' || L.state === 'fire';
    this._bmList.length = 0;
    if (!aiming) { this._hideLaser(); return; }
    // 届く先：障害物まで（無ければ最大距離）
    this._nose(player, P, D);
    this.lzP.copy(P); this.lzD.copy(D);
    // 照射中は射線上の物を壊す（一撃必殺）。壊れた後の残りで届く先を決める
    // [2026-12-11] 極太：見えているビームの長さ・太さのまま壊す（手前の物で止めない）
    const thick = !L.thin, bLen = thick ? LASER.thickRange : LASER_NORMAL.range;
    if (L.state === 'fire' && this.destroy) this.destroy(P, D, bLen);
    if (L.state === 'fire' && thick && this.onBeam) { // [EMBER G3]
      this._beamOrigin.copy(P); // [EMBER G3]
      this._beamDir.copy(D).normalize(); // [EMBER G3]
      this.onBeam(this._beamOrigin, this._beamDir, this._narrow ? LASER.narrowPower : 1); // [EMBER G3]
    } // [EMBER G3]
    const hitD = thick ? bLen : Math.min(bLen, this.obstacle(P, D, bLen));
    L.hitD = hitD;
    const end = _v3.copy(P).addScaledVector(D, hitD);
    // 到達想定ライン
    const g = this.guide.geometry.attributes.position; g.setXYZ(0, P.x, P.y, P.z); g.setXYZ(1, end.x, end.y, end.z); g.needsUpdate = true;
    this.guide.visible = true; this.guide.material.opacity = L.state === 'charge' ? 0.35 + 0.5 * (L.energy / 100) : 0.15;
    // 狙いの先にある的を探す（ビームの太さ込み）
    let aimT = null, aimD = hitD;
    for (const t of this.targets.list) {
      if (!t.alive) continue;
      const s = (t.pos.x - P.x) * D.x + (t.pos.y - P.y) * D.y + (t.pos.z - P.z) * D.z;
      if (s < 0 || s > hitD) continue;
      const px = P.x + D.x * s - t.pos.x, py = P.y + D.y * s - t.pos.y, pz = P.z + D.z * s - t.pos.z;
      if (px * px + py * py + pz * pz < (t.r + (thick ? visR(s) : LASER.radius)) ** 2) {
        if (L.state === 'fire') {
          if (L.thin && !WEAPONS_OLD) this._lineHit(t);   // [2026-12-19] 1本で何体貫いたか
          // [2026-12-13] 細いレーザー：耐久のある相手は当てている間だけ削る。極太は今までどおり一撃
          if (L.thin && t.hp != null) { t.hp -= this._thinDps(s) * dt; if (t.hp <= 0) this._kill(t, t.pos.clone()); else if (Math.random() < dt * 10) this.explosions.sprite('spark', t.pos.clone(), 14, 0.4); }
          else this._kill(t, t.pos.clone());
        } else {
          if (thick && !WEAPONS_OLD && this._bmList.length < LASER_V2.markMax) this._bmList.push(t);   // [2026-12-19] 極太の当たり予告
          if (s < aimD) { aimD = s; aimT = t; }
        }
      }
    }
    // [2026-12-13] 浮遊物（コンテナ・燃料タンク）：ロックはできないが、照射に入れば壊れる
    if (L.state === 'fire' && this.props) for (const p of this.props.list) {
      if (!p.alive) continue;
      const s = (p.pos.x - P.x) * D.x + (p.pos.y - P.y) * D.y + (p.pos.z - P.z) * D.z;
      if (s < 0 || s > hitD) continue;
      const px = P.x + D.x * s - p.pos.x, py = P.y + D.y * s - p.pos.y, pz = P.z + D.z * s - p.pos.z;
      if (px * px + py * py + pz * pz < (p.r + (thick ? visR(s) : LASER.radius * 0.5)) ** 2) this.props.hit(p, 99, p.pos);
    }
    if (L.state === 'fire' && this._extraProps.length) { // [EMBER G3]
      for (let ei = 0; ei < this._extraProps.length; ei++) { // [EMBER G3]
        const ps = this._extraProps[ei]; // [EMBER G3]
        for (const p of ps.list) { // [EMBER G3]
          if (!p.alive) continue; // [EMBER G3]
          const s = (p.pos.x - P.x) * D.x + (p.pos.y - P.y) * D.y + (p.pos.z - P.z) * D.z; // [EMBER G3]
          if (s < 0 || s > hitD) continue; // [EMBER G3]
          const px = P.x + D.x * s - p.pos.x, py = P.y + D.y * s - p.pos.y, pz = P.z + D.z * s - p.pos.z; // [EMBER G3]
          if (px * px + py * py + pz * pz < (p.r + (thick ? visR(s) : LASER.radius * 0.5)) ** 2) ps.hit(p, 99, p.pos); // [EMBER G3]
        } // [EMBER G3]
      } // [EMBER G3]
    } // [EMBER G3]
    // 印：的を捉えていれば的の上、そうでなければ届く先
    this.mark.visible = true;
    if (aimT) this.mark.position.copy(aimT.pos); else this.mark.position.copy(end);
    this.mark.material.color.setRGB(aimT ? 3 : 2.2, aimT ? 2.4 : 0.8, aimT ? 0.6 : 1.8);
    // 銃口の光（チャージで大きく）
    this.muzzle.visible = true; this.muzzle.position.copy(P);
    const ck = L.state === 'charge' ? (L.full ? 1 : Math.max(L.energy / 100, 0.12 * L.ph)) : 1;
    this.muzzle.scale.setScalar(1.2 + ck * 2.6 + (L.state === 'fire' ? Math.random() * 1.2 : 0));
    // エネルギー充填：光の粒が銃口へ吸い込まれ、光の輪が縮む。満タンに近いほど多く、速く、画面も揺れる
    if (L.state === 'charge') {
      this.muzzle.scale.multiplyScalar(1 + 0.25 * Math.sin(L.charge * (8 + ck * 22)) * ck);
      const right = _u.set(1, 0, 0).applyQuaternion(player.quat), up = _w.set(0, 1, 0).applyQuaternion(player.quat);
      const n = Math.min(12, (40 + 260 * ck) * dt + Math.random()) | 0;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, r = 5 + Math.random() * 11, f = (Math.random() - 0.2) * 10;
        _v5.copy(P).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).addScaledVector(D, f);
        const life = 0.28 + Math.random() * 0.12;
        _v6.copy(P).sub(_v5).divideScalar(life);
        this.particles.emit(_v5, _v6, 0, 1, ck > 0.98 ? C_FULL : C_CHG.setRGB(2.6, 0.8 + ck, 2.4), 0.25 + ck * 0.35, life);
      }
      const per = 0.9 - 0.55 * ck;
      this.chgRings.forEach((s, i) => {
        const ph = ((L.charge / per) + i / 3) % 1;
        s.visible = true; s.position.copy(P); s.scale.setScalar((1 - ph) * (4 + 5 * ck) + 0.5);
        s.material.opacity = ph * (0.35 + 0.65 * ck);
      });
      this.shake.add(dt * 0.25 * ck * ck);
    } else if (!WEAPONS_OLD && L.state === 'fire' && L.thin && ctl && ctl.laser && !this.lzLock && !this.lzThinOnly && this.lzHold >= LASER_V2.ringAt && (this.unlimited || this.linkShot || this.lzAmmo > 0)) {
      // [2026-12-19] 細いビームの長押し：溜めに入る前から輪をうっすら出して、極太へ移るのを知らせる
      const k = Math.min(1, (this.lzHold - LASER_V2.ringAt) / Math.max(0.05, LASER_NORMAL.holdThick - LASER_V2.ringAt));
      this.chgRings.forEach((s, i) => { const ph = ((this.lzHold / 0.9) + i / 3) % 1; s.visible = true; s.position.copy(P); s.scale.setScalar((1 - ph) * 4 + 0.5); s.material.opacity = ph * 0.3 * k; });
    } else for (const s of this.chgRings) s.visible = false;
    // ビーム本体
    const on = L.state === 'fire';
    this.beamOuter.visible = this.beamCore.visible = on;
    if (on) {
      const fade = clamp(L.t / 0.25, 0, 1) * clamp((L.dur - L.t) / 0.06, 0, 1);
      const w = LASER.width * LASER.visScale * L.power * (L.thin ? LASER_NORMAL.vis : (this._narrow ? LASER.narrowScale : 1)); // [EMBER G3]
      for (const [m, r] of [[this.beamOuter, w], [this.beamCore, w * 0.38]]) {
        m.position.copy(P); m.quaternion.copy(player.quat); m.scale.set(r, r, hitD);
        m.material.uniforms.len.value = hitD; m.material.uniforms.k.value = fade; m.material.uniforms.time.value += dt;
      }
      // 当たった所：火花と光
      if (hitD < bLen - 1 && !thick) {
        this.impact.visible = true; this.impact.position.copy(end); this.impact.scale.setScalar(30 + Math.random() * 20);
        this.particles.emit(end, _v.copy(D).multiplyScalar(-120), 160, 6, new THREE.Color(3, 1.4, 2.4), 1.6, 0.6);
        this._lhT = (this._lhT || 0) - dt; if (this._lhT <= 0) { this._lhT = 0.12; this.explosions.sprite('laserhit', end, 26, 0.45, 0.9); } // [指示書19] 見た目のみ
      } else this.impact.visible = false;
    } else this.impact.visible = false;
  }

  /** 前方の円錐に入っている的（近い順・角度の小さい順）を最大 lockMax 個 */
  _lockList(player) {
    const P = player.pos, D = _v.copy(FWD).applyQuaternion(player.quat), out = [];
    const cosC = Math.cos(MISSILE.cone);
    for (const t of this.targets.list) {
      if (!t.alive) continue;
      _v2.copy(t.pos).sub(P); const d = _v2.length(); if (d > MISSILE.range || d < 30) continue;
      const c = _v2.dot(D) / d; if (c < cosC) continue;
      out.push({ t, score: (1 - c) * 4 + d / MISSILE.range });
    }
    out.sort((a, b) => a.score - b.score);
    return out.slice(0, MISSILE.lockMax).map((o) => o.t);
  }

  /** [2026-12-14] 機体のまわりの空き（上下左右と斜め8方向、160mまで）から、ミサイルの広がりの倍率 0.12〜1 を返す */
  _mslWide(pos, right, up) {
    const L = MISSILE.wideProbe; let sum = 0, mn = L;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, d = _v5.copy(right).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)).normalize();
      const r = Math.min(L, this.obstacle(pos, d, L)); sum += r; if (r < mn) mn = r;
    }
    const room = Math.min(sum / 8, mn * 2);   // 片側だけ壁でも少し絞る
    return clamp((room - 15) / (L - 15), MISSILE.wideMin, 1);
  }

  /** [2026-12-19] 細いレーザーの毎秒の削り：遠いほど強い（?weapons=old は一定） */
  _thinDps(s) {
    if (WEAPONS_OLD) return LASER_NORMAL.dps;
    const V = LASER_V2; return V.dpsNear + (V.dpsFar - V.dpsNear) * clamp((s - V.near) / (V.far - V.near), 0, 1);
  }
  /** [2026-12-19] 細いレーザー1本で当てた相手を数え、2体目から LINE ×n */
  _lineHit(t) {
    if (this._lineSet.has(t)) return;
    this._lineSet.add(t); const n = this._lineSet.size;
    if (n >= 2) { this.log && this.log('LINE ×' + n, 'w'); this.onLine && this.onLine(n); }
  }
  /** [2026-12-19] 照準（機首の線）の先にいる一番近い相手までの距離（いなければ Infinity）。照準の下の距離表示 */
  aimDist(player) {
    const P = player.pos, D = _v.copy(FWD).applyQuaternion(player.quat); let best = Infinity;
    for (const t of this.targets.list) {
      if (!t.alive) continue;
      const dx = t.pos.x - P.x, dy = t.pos.y - P.y, dz = t.pos.z - P.z, s = dx * D.x + dy * D.y + dz * D.z;
      if (s < 30 || s > LASER_NORMAL.range || s >= best) continue;
      const px = dx - D.x * s, py = dy - D.y * s, pz = dz - D.z * s, R = (t.r || 0) + LASER.radius;
      if (px * px + py * py + pz * pz < R * R) best = s;
    }
    return best;
  }
  /** [2026-12-19] 拡散で当てた敵：ミサイルの長押しを始めたとき1つずつ自動でロック（tag 秒以内に当てたもの） */
  _tagLocks(player, tagSec) {
    for (const [t, at] of this.ndTags) {
      if (!t.alive || this._clock - at > tagSec || this.lockTotal >= MISSILE.lockMax) { this.ndTags.delete(t); continue; }
      if (t.pos.distanceTo(player.pos) > MISSILE.range) continue;
      const n = this.lockN.get(t) || 0; if (n >= this._lockNeed(t)) continue;
      this.lockN.set(t, n + 1); this.lockTotal++; if (!n) this.locks.push(t);
      this.ndTags.delete(t);
    }
  }
  /** [2026-12-19] 1つの敵に重ねるロックの数（hp が多い敵ほど多く、最大 LOCK_PER_MAX） */
  _lockNeed(t) { return t.hp != null && t.hp > MISSILE.dmg ? Math.min(LOCK_PER_MAX, Math.ceil(t.hp / MISSILE.dmg)) : 1; }
  /** [2026-12-19] 長押しのロックを1つ足す。円すいの中で、まだロックしていない敵を優先（角度・距離の近い順）、いなければ重ねる */
  _lockAdd(player) {
    if (this.lockTotal >= MISSILE.lockMax) return false;
    const P = player.pos, D = _v.copy(FWD).applyQuaternion(player.quat), cosC = Math.cos(MISSILE.cone);
    let best = null, bs = 1e9, more = null, ms = 1e9;
    for (const t of this.targets.list) {
      if (!t.alive) continue;
      _v2.copy(t.pos).sub(P); const d = _v2.length(); if (d > MISSILE.range || d < 30) continue;
      const c = _v2.dot(D) / d; if (c < cosC) continue;
      const sc = (1 - c) * 4 + d / MISSILE.range, n = this.lockN.get(t) || 0;
      if (!n) { if (sc < bs) { bs = sc; best = t; } }
      else if (n < this._lockNeed(t) && sc < ms) { ms = sc; more = t; }
    }
    const t = best || more; if (!t) return false;
    const n = this.lockN.get(t) || 0; this.lockN.set(t, n + 1); this.lockTotal++;
    if (!n) this.locks.push(t);
    else if (this.audio && this.wset === 'B') this.audio.beep(LOCKFX.tick * 1.2, 0.03, 0.03);   // 重ねた音（新しい的は _lockFx の音）
    return true;
  }
  _lockClear() { this.lockN.clear(); this.lockTotal = 0; this.locks.length = 0; this.lockHold = false; }
  /** [2026-12-19] 長押しでロック・離して発射。発射したら true */
  _missilesHold(dt, player, ctl) {
    const held = !!(ctl && (ctl.mslHeld || ctl.msl));
    // 倒れた・遠くへ離れた敵のロックを外す
    if (this.locks.length) for (let i = this.locks.length - 1; i >= 0; i--) {
      const t = this.locks[i];
      if (!t.alive || t.pos.distanceTo(player.pos) > MISSILE.range * 1.3) { this.lockTotal -= this.lockN.get(t) || 0; this.lockN.delete(t); this.locks.splice(i, 1); }
    }
    const ready = this.mslCool <= 0 && (this.unlimited || this.mslAmmo > 0);
    if (held && !this.lockHold) {
      if (this.mslCool <= 0 && !this.unlimited && this.mslAmmo <= 0) {
        if (ctl.msl) { this.log && this.log('MISSILE EMPTY ― 母艦で補給', 'w'); if (this.audio) { if (this.audio.denied) this.audio.denied(); else this.audio.beep(300, 0.15); } this.mslCool = 0.6; }
        return null;
      }
      if (!ready) return null;   // 冷却中：冷却が終わったところで押していればロックを始める
      this.lockHold = true; this._lockAcq = LOCK_STEP; this._lockAdd(player);   // 押した瞬間に1つ目
      if (!WEAPONS_OLD && this.ndTags.size) this._tagLocks(player, this.ndTagSec || 4);   // [2026-12-19] 拡散で当てた敵も
      return null;
    }
    if (held && this.lockHold) {
      this._lockAcq -= dt;
      while (this._lockAcq <= 0) { this._lockAcq += LOCK_STEP; if (!this._lockAdd(player)) break; }
      return null;
    }
    if (!held && this.lockHold) {   // 離した：ロックの数だけ撃つ
      const list = []; for (const t of this.locks) { const n = this.lockN.get(t) || 0; for (let k = 0; k < n; k++) list.push(t); }
      this._lockClear();
      if (!list.length) { this.log && this.log('NO LOCK', 'w'); this.audio && this.audio.beep(420, 0.08, 0.03); return null; }
      // 重ねた分が続けて同じ的へ行かないよう、的ごとに順番に並べ替える（a,b,c,a,b,a…）
      const byT = new Map(); for (const t of list) byT.set(t, (byT.get(t) || 0) + 1);
      const order = []; let left = list.length; while (left > 0) for (const [t, n] of byT) { if (n > 0) { order.push(t); byT.set(t, n - 1); left--; } }
      return order;
    }
    return null;
  }

  _missiles(dt, player, ctl, camPos) {
    if (this.mslCool > 0) this.mslCool -= dt;
    if (!MISSILE_OLD) {
      const order = this._missilesHold(dt, player, ctl);
      this._lockFx(dt);
      if (order) this._fireVolley(player, order, order.length);
      this._missileStep(dt, player, camPos);
      return;
    }
    this.locks = this.mslCool <= 0 && (this.unlimited || this.mslAmmo > 0) ? this._lockList(player) : [];
    this._lockFx(dt);
    if (ctl && ctl.msl && this.mslCool <= 0 && !this.unlimited && this.mslAmmo <= 0) {   // [2026-12-10] 弾切れ
      this.log && this.log('MISSILE EMPTY ― 母艦で補給', 'w'); if (this.audio) { if (this.audio.denied) this.audio.denied(); else this.audio.beep(300, 0.15); } this.mslCool = 0.6;   // [2026-12-16] エラー音　[2026-12-16 夕] コメントに入っていた mslCool を戻す
    } else if (ctl && ctl.msl && this.mslCool <= 0) {
      this._fireVolley(player, this.locks, MISSILE.count);
    }
    this._missileStep(dt, player, camPos);
  }
  /** 一斉発射。tg：的の並び（N 発を順に割り当てる）。新しい撃ち方では tg の長さ＝発射数 */
  _fireVolley(player, tg, N) {
    {
      if (!this.unlimited) this.mslAmmo--;
      const right = _v.set(1, 0, 0).applyQuaternion(player.quat), up = _v2.set(0, 1, 0).applyQuaternion(player.quat), back = _v3.set(0, 0, 1).applyQuaternion(player.quat);
      // [2026-12-09] 24発を、機体のまわりへ花が開くように散らす（黄金角で方向をばらけさせ、少し後ろ向きにも出す）
      // [2026-12-14] 狭い所（筒・通路）では花の開き方を小さくする。機体の上下左右の空きを測り、wide＝0.12（狭い）〜1（広い）
      const wide = this._mslWide(player.pos, right, up);
      const fwdL = _v4.set(0, 0, -1).applyQuaternion(player.quat);
      for (let i = 0; i < N; i++) {
        const a = i * 2.39996 + 0.4, ring = 0.55 + 0.45 * ((i * 7) % N) / N;
        const side = new THREE.Vector3().addScaledVector(right, Math.cos(a) * ring).addScaledVector(up, Math.sin(a) * ring * 0.85)
          .addScaledVector(back, (0.15 + 0.45 * ((i * 5) % 7) / 7) * wide).multiplyScalar(wide).addScaledVector(fwdL, 1 - wide).normalize();
        this.pending.push({ at: i * MISSILE.interval, side, tgt: tg.length ? tg[i % tg.length] : null, from: i % 2 ? 1 : -1, k: i, wide });
      }
      this.pending.sort((a, b) => a.at - b.at);
      this.mslCool = MISSILE_OLD ? MISSILE.reload : MISSILE.reload * clamp(N / MISSILE.lockMax, 0.35, 1);   // [2026-12-19] 新しい撃ち方は発射数に比例
      this.mslCoolMax = this.mslCool;
      this.input.rumble(0.35, 0.6, 700); this.audio && this.audio.missileLaunch && this.audio.missileLaunch();
      this.log && this.log(MISSILE_OLD ? (tg.length ? `MISSILE x${N}  LOCK ${tg.length}` : `MISSILE x${N}  NO LOCK`) : `MISSILE x${N}`, 'i');
    }
  }
  _missileStep(dt, player, camPos) {
    // 少しずつずらして発射（パラパラと出ていく）
    for (const p of this.pending) p.at -= dt;
    while (this.pending.length && this.pending[0].at <= 0) {
      const p = this.pending.shift(); const m = this.ms.find((x) => !x.on && x.fade <= 0) || this.ms.find((x) => !x.on); if (!m) break;
      const fwd = _v3.copy(FWD).applyQuaternion(player.quat);
      m.on = true; m.t = 0; m.tgt = p.tgt; m.fade = 1; m.trail.reset(); m.trail.intensity = 1; m.spr.visible = true;
      m.pos.set(p.from * 4, 1.5, -2).applyQuaternion(player.quat).add(player.pos);
      // 横の空きが少ない所（通路など）では、横に散る勢いを弱めて壁に当たらないようにする
      const room = this.obstacle(m.pos, p.side, 90);
      const k = clamp((room - 8) / 70, 0.12, 1) * (p.wide ?? 1);
      m.wide = p.wide ?? 1;
      m.v0 = (m.v0 || new THREE.Vector3()).copy(player.vel);   // [2026-12-15] 本人「ミサイルは機体のスピードに合わせて初速を調整。早く移動してると追い抜いてしまう」：撃った時の機体の速さを足して飛ぶ
      m.vel.copy(player.vel).addScaledVector(p.side, MISSILE.ejectSpeed * (0.75 + 0.5 * Math.random()) * k).addScaledVector(fwd, 30);
      // 曲がり方：最初に飛び出した向きへ弧をふくらませる＋1発ずつ違う回転のねじれ
      m.curveV = (m.curveV || new THREE.Vector3()).copy(p.side).multiplyScalar(k);
      m.ph = Math.random() * Math.PI * 2; m.spin = (p.k % 2 ? 1 : -1) * (3 + Math.random() * 4);
      // ロックが無いときの行き先：前方1.8km、散った向きに少しずらした点
      m.aim = (m.aim || new THREE.Vector3()).copy(player.pos).addScaledVector(fwd, 1800).addScaledVector(p.side, 260 * m.wide);
      this.audio && (p.k % 4 === 0) && this.audio.missileFly(p.from * 0.5);
    }
    for (const m of this.ms) {
      if (!m.on) {
        if (m.fade > 0) { m.fade -= dt * 1.6; m.trail.intensity = Math.max(0, m.fade); m.trail.update(dt, m.pos, camPos); if (m.fade <= 0) m.trail.reset(); }
        continue;
      }
      m.t += dt;
      // 狙いが消えたら、前方の生きている的へ付け替える
      if (m.tgt && !m.tgt.alive) {
        let best = null, bd = 2500; const dir = _v.copy(m.vel).normalize();
        for (const t of this.targets.list) { if (!t.alive) continue; _v2.copy(t.pos).sub(m.pos); const d = _v2.length(); if (d < bd && _v2.dot(dir) > 0) { bd = d; best = t; } }
        m.tgt = best;
      }
      let spd = m.vel.length();
      if (m.t > MISSILE.eject) {
        const dir = _v.copy(m.vel).divideScalar(spd || 1);
        const c = clamp(1 - (m.t - MISSILE.eject) / MISSILE.curveTime, 0, 1); // 1→0：曲げの強さ
        const goal = m.tgt ? m.tgt.pos : m.aim;
        const want = _v2.copy(goal).sub(m.pos).normalize();
        // 弧：飛び出した向きへふくらむ（最初は強く、だんだん素直に）
        want.addScaledVector(m.curveV, MISSILE.curve * c * c);
        // ねじれ：進む向きのまわりを回る横向きの力
        m.ph += m.spin * dt;
        _u.crossVectors(dir, Math.abs(dir.y) < 0.9 ? _w.set(0, 1, 0) : _w.set(1, 0, 0)).normalize(); _w.crossVectors(dir, _u);
        const sp = MISSILE.spiral * (0.25 + c) * (m.wide ?? 1);
        want.addScaledVector(_u, Math.cos(m.ph) * sp).addScaledVector(_w, Math.sin(m.ph) * sp).normalize();
        const ang = Math.acos(clamp(dir.dot(want), -1, 1)), mx = MISSILE.turn * (0.45 + 0.55 * (1 - c)) * dt;
        if (ang > 1e-4) { _v3.crossVectors(dir, want); if (_v3.lengthSq() > 1e-10) dir.applyAxisAngle(_v3.normalize(), Math.min(ang, mx)); else dir.copy(want); }
        spd = Math.min(MISSILE.speed + (m.v0 ? m.v0.length() : 0), spd + MISSILE.accel * (0.55 + 0.45 * (1 - c)) * dt);
        m.vel.copy(dir).multiplyScalar(spd);
      } else if (m.v0) { _mv.copy(m.vel).sub(m.v0).multiplyScalar(Math.exp(-dt * 1.2)); m.vel.copy(m.v0).add(_mv); }   // 飛び出す勢いだけ弱める（機体の速さは保つ）
      else m.vel.multiplyScalar(Math.exp(-dt * 1.2));
      const step = spd * dt, dir = _v.copy(m.vel).divideScalar(spd || 1);
      // 的に当たったか（今回の移動の線分と的の球）
      let hit = null;
      for (const t of this.targets.list) {
        if (!t.alive) continue;
        const s = clamp((t.pos.x - m.pos.x) * dir.x + (t.pos.y - m.pos.y) * dir.y + (t.pos.z - m.pos.z) * dir.z, 0, step);
        const dx = m.pos.x + dir.x * s - t.pos.x, dy = m.pos.y + dir.y * s - t.pos.y, dz = m.pos.z + dir.z * s - t.pos.z;
        if (dx * dx + dy * dy + dz * dz < (t.r + MISSILE.fuse) ** 2) { hit = t; break; }
      }
      if (hit) {   // [2026-12-13] 耐久のある相手（番機）は削るだけ。耐久が威力以下なら落とす
        if (hit.hp != null && hit.hp > MISSILE.dmg) { hit.hp -= MISSILE.dmg; this._end(m, true); continue; }
        this._kill(hit, hit.pos.clone()); this._end(m, false); continue;
      }
      if (this.props) {   // 浮遊物に当たったら、そこで爆発して壊す
        let pHit = null;
        for (const p of this.props.list) {
          if (!p.alive) continue;
          const s = clamp((p.pos.x - m.pos.x) * dir.x + (p.pos.y - m.pos.y) * dir.y + (p.pos.z - m.pos.z) * dir.z, 0, step);
          const dx = m.pos.x + dir.x * s - p.pos.x, dy = m.pos.y + dir.y * s - p.pos.y, dz = m.pos.z + dir.z * s - p.pos.z;
          if (dx * dx + dy * dy + dz * dz < (p.r + 2) ** 2) { pHit = p; break; }
        }
        if (pHit) { this.props.hit(pHit, MISSILE.dmg, m.pos); this._end(m, true); continue; }
      }
      if (this._extraProps.length) { // [EMBER G3]
        let pHit = null, pSet = null; // [EMBER G3]
        for (let ei = 0; ei < this._extraProps.length && !pHit; ei++) { // [EMBER G3]
          const ps = this._extraProps[ei]; // [EMBER G3]
          for (const p of ps.list) { // [EMBER G3]
            if (!p.alive) continue; // [EMBER G3]
            const s = clamp((p.pos.x - m.pos.x) * dir.x + (p.pos.y - m.pos.y) * dir.y + (p.pos.z - m.pos.z) * dir.z, 0, step); // [EMBER G3]
            const dx = m.pos.x + dir.x * s - p.pos.x, dy = m.pos.y + dir.y * s - p.pos.y, dz = m.pos.z + dir.z * s - p.pos.z; // [EMBER G3]
            if (dx * dx + dy * dy + dz * dz < (p.r + 2) ** 2) { pHit = p; pSet = ps; break; } // [EMBER G3]
          } // [EMBER G3]
        } // [EMBER G3]
        if (pHit) { pSet.hit(pHit, MISSILE.dmg, m.pos); this._end(m, true); continue; } // [EMBER G3]
      } // [EMBER G3]
      const od = step > 0 ? this.obstacle(m.pos, dir, step) : Infinity;
      if (od < step) { m.pos.addScaledVector(dir, od); this._end(m, true); continue; }
      m.pos.addScaledVector(m.vel, dt);
      if (m.t > MISSILE.life) { this._end(m, true); continue; }
      m.spr.position.copy(m.pos); m.trail.update(dt, m.pos, camPos);
    }
  }
  _end(m, boom) {
    m.on = false; m.spr.visible = false; m.fade = 1;
    if (boom) this.explosions.spawn(m.pos.clone(), 2.5);
  }

  /** [2026-12-13] ロックの締まり具合を進め、段階の音を鳴らす */
  _lockFx(dt) {
    const F = LOCKFX, fx = this.lockFx, sound = this.audio && this.wset === 'B';
    this._lockBeepT -= dt;
    for (const t of fx.keys()) if (!this.locks.includes(t)) fx.delete(t);
    if (!this.locks.length) this._lockedAny = false;
    let stepped = false;
    this.locks.forEach((t, i) => {
      let f = fx.get(t); if (!f) { f = { k: 0, st: 0, flash: 0 }; fx.set(t, f); }
      f.flash = Math.max(0, f.flash - dt * 4);
      if (f.k >= 1) return;
      f.k = Math.min(1, f.k + dt / (F.time + i * F.stagger));
      const st = f.k >= 1 ? 4 : Math.floor(f.k * 4);
      if (st === f.st) return;
      f.st = st;
      const canBeep = sound && this._lockBeepT <= 0 && !stepped;
      if (st === 4) {
        f.flash = 1;
        if (canBeep) {
          if (!this._lockedAny) { if (!(this.audio.sfx && this.audio.sfx('ui_lock_01', 0.35))) { this.audio.beep(F.done[0], 0.06, 0.05); this.audio.beep(F.done[1], 0.11, 0.045); }   // [2026-12-15] 最初のロック完了は素材の音（読めなければ今までのピピ）
            this.input && this.input.rumble && this.input.rumble(0.15, 0.25, 90); }
          else this.audio.beep(F.tick, 0.03, 0.03);
          this._lockBeepT = F.gap; stepped = true;
        }
        this._lockedAny = true;
      } else if (st > 0 && i === 0 && canBeep) { this.audio.beep(F.steps[st - 1], 0.045, 0.04); this._lockBeepT = F.gap; stepped = true; }
    });
  }

  /** 画面表示（毎フレーム。一時停止中も）。nose：照準（機首）の画面位置 {x,y}（px）。枠はここから的へ吸い付く */
  hud(camera, show, nose) {
    const W = innerWidth, H = innerHeight, F = LOCKFX;
    const nx = nose ? nose.x : W / 2, ny = nose ? nose.y : H / 2;
    for (let i = 0; i < this.bmEls.length; i++) {   // [2026-12-19] 極太の溜めの間、当たる敵に印
      const e = this.bmEls[i], t = show ? this._bmList[i] : null;
      if (t && t.alive) { _v.copy(t.pos).project(camera); if (_v.z <= 1) { if (!e._on) { e._on = true; e.style.display = 'block'; } e.style.transform = `translate(${((_v.x * 0.5 + 0.5) * W).toFixed(1)}px,${((-_v.y * 0.5 + 0.5) * H).toFixed(1)}px)`; continue; } }
      if (e._on) { e._on = false; e.style.display = 'none'; }
    }
    for (let i = 0; i < this.lockEls.length; i++) {
      const e = this.lockEls[i], t = show ? this.locks[i] : null;
      if (!t) { if (e._on) { e._on = false; e.style.display = 'none'; } continue; }
      _v.copy(t.pos).project(camera);
      if (_v.z > 1) { if (e._on) { e._on = false; e.style.display = 'none'; } continue; }
      const f = this.lockFx.get(t) || { k: 1, flash: 0 };
      const tx = (_v.x * 0.5 + 0.5) * W, ty = (-_v.y * 0.5 + 0.5) * H;
      const a = 1 - (1 - f.k) ** 3;   // 吸い付く（最初は速く、最後は締まる）
      const x = nx + (tx - nx) * a, y = ny + (ty - ny) * a;
      const sz = (F.big + (F.small - F.big) * a) / F.small;
      if (!e._on) { e._on = true; e.style.display = 'block'; }
      e.style.transform = `translate(${x}px,${y}px) rotate(${45 + (1 - a) * 90}deg) scale(${sz.toFixed(3)})`;
      const lk = f.k >= 1;
      if (e._lk !== lk) { e._lk = lk; e.classList.toggle('lk', lk); }
      e.style.setProperty('--f', f.flash.toFixed(2));
    }
    const L = this.lz;
    this._seqHud(show);
    const lzK = L.state === 'charge' ? L.energy / 100 : L.state === 'fire' ? L.t / L.dur : L.cool > 0 ? 1 - L.cool / (L.coolMax || LASER.cool) : 1;
    const lzN = '';   // [2026-12-12] 残りは ■ で出す
    // [2026-12-11] 選んでいる兵装に印（sel）。極太は 未解放（LOCKED）・接続（LINK：初回任務のリンとの一撃）・単独の残り回数（×n）を出す
    const lzTxt = this.lzLock ? (this.lzState || 'LOCKED') : this.lzThinOnly && L.state === 'ready' && L.cool <= 0 ? 'THIN ONLY' : this.linkShot && L.state === 'ready' ? 'LINK READY' : L.state === 'charge' ? (L.full ? 'RELEASE' : 'SEQUENCE') : L.state === 'fire' ? 'FIRE' : (!this.unlimited && isFinite(this.lzAmmo) && this.lzAmmo <= 0) ? 'EMPTY' : L.cool > 0 ? L.cool.toFixed(1) + 's' + lzN : 'READY' + lzN;
    const sl = () => '';   // [2026-12-12] 選択の印は行ではなくセット（.ws.on）で出す
    const on = this.wset === 'B';
    if (this._wsOn !== on) { this._wsOn = on; this.wsA.classList.toggle('on', !on); this.wsB.classList.toggle('on', on); }
    const pips = (el, n, max) => { const t = (this.unlimited || !isFinite(n)) ? '∞' : '■'.repeat(Math.max(0, n)) + '□'.repeat(Math.max(0, max - n)); if (el._p !== t) { el._p = t; el.children[3].textContent = t; el._empty = t !== '∞' && n <= 0; el._c = null; } };
    pips(this.wMs, this.mslAmmo, MISSILE.salvos); pips(this.wLz, this.lzLock || this.lzThinOnly ? 0 : this.linkShot ? 1 : this.lzAmmo, this.linkShot ? 1 : LASER.shots);
    if (this.setFlashT > 0) { this.setFlashT -= 1 / 60; if (this.setFlashT <= 0) this.setFlash.className = ''; }
    this._bar(this.wLz, this.lzLock ? 0 : lzK, lzTxt, (L.state === 'fire' ? 'fire' : L.cool > 0 ? 'cool' : L.state === 'charge' ? 'chg' : '') + (this.lzLock ? ' off' : '') + sl('lz'));
    const mK = this.mslCool > 0 ? 1 - this.mslCool / (this.mslCoolMax || MISSILE.reload) : 1;
    const msN = '';
    this._bar(this.wMs, mK, (!this.unlimited && this.mslAmmo <= 0) ? 'EMPTY' : this.mslCool > 0 ? this.mslCool.toFixed(1) + 's' + msN : `LOCK ${MISSILE_OLD ? this.locks.length : this.lockTotal}` + msN, (this.mslCool > 0 ? 'cool' : this.locks.length ? 'lock' : '') + sl('msl'));
  }
  /** 発射シークエンスの画面 */
  _seqHud(show) {
    const L = this.lz, on = show && L.state === 'charge', ab = show && this.sqAbort > 0;
    const k = on ? (L.full ? 1 : (L.ph + L.energy / 100) / (SEQ_STEPS.length + 1)) : 0;
    if (on !== this._sqOn) { this._sqOn = on; for (const e of [this.sq, this.sqCalc, this.sqFrame]) e.classList.toggle('on', on); }
    this.sqFrame.style.setProperty('--k', k.toFixed(3));
    if (on) {
      const ph = L.full ? SEQ_STEPS.length : Math.max(0, L.ph);
      const lis = this.sq.querySelectorAll('li');
      lis.forEach((li, i) => {
        const st = i < ph ? 'done' : i === ph ? 'now' : '';
        if (li._st !== st) { li._st = st; li.className = st; li.lastChild.textContent = st === 'done' ? 'OK' : st === 'now' ? '...' : ''; }
      });
      const e = L.full ? 100 : L.energy, ce = 3; // 充填の段で%を出す
      if (lis[ce] && (ph === ce || (ph > ce && !L.full))) lis[ce].lastChild.textContent = `${Math.floor(e)}%`;
      this.sq.querySelector('.bar u').style.width = `${e}%`;
      const num = `OUTPUT ${e.toFixed(1).padStart(5, '0')}%   CORE ${Math.round(2800 + 9400 * (e / 100) ** 2)} K`;
      if (this.sq._n !== num) { this.sq._n = num; this.sq.querySelector('.num').textContent = num; }
      if (this._calcDirty) { this._calcDirty = false; this.sqCalc.querySelector('pre').textContent = this.sqLines.join('\n'); }
      this.sq.classList.toggle('full', L.full); this.sqFrame.classList.toggle('full', L.full);
    }
    const big = on && L.full ? ['撃てます', 'READY TO FIRE ― RELEASE'] : ab ? ['中止', 'SEQUENCE ABORTED ― 最初からやり直し'] : null;
    const cls = big ? (L.full && on ? 'on ready' : 'on abort') : '';
    if (this.sqBig.className !== cls) { this.sqBig.className = cls; if (big) { this.sqBig.children[0].textContent = big[0]; this.sqBig.children[1].textContent = big[1]; } }
  }
  /** [2026-12-12] 武装セットを切り替えた瞬間、画面中央に大きく出す */
  flashSet(set) {
    this.wset = set;
    const t = set === 'B' ? ['SET B', '① ミサイル　② 極太レーザー'] : ['SET A', '① 拡散レーザー　② ホーミングレーザー'];
    this.setFlash.children[0].textContent = t[0]; this.setFlash.children[1].textContent = t[1];
    this.setFlash.className = ''; void this.setFlash.offsetWidth; this.setFlash.className = 'on ' + (set === 'B' ? 'b' : 'a'); this.setFlashT = 1.4;
  }
  _bar(el, k, txt, cls) {
    el.children[1].firstChild.style.width = `${clamp(k, 0, 1) * 100}%`;
    if (el._t !== txt) { el._t = txt; el.children[2].textContent = txt; }
    if (el._empty) cls += ' empty';
    if (el._c !== cls) { el._c = cls; el.className = 'w ' + cls; }
  }
}
