// [2026-12-13] EMBER LINE：宇宙から街へ途切れずに降りていく話の最初の形（話・敵の配置はこれから本人が決める）。
// [EMBER G7] 映画的な降下シーケンス（自動操縦・演出カメラ・プラズマシース/トレイル/雲層突破FX・burnHold/readyホールド対応）
import * as THREE from 'three';
import { M1Nav } from './m1_nav.js';
import { createDescentFx } from './ember/descent_fx.js';   // [EMBER G7]
import { createDescentCam } from './ember/descent_cam.js'; // [EMBER G7]

const _dir = new THREE.Vector3();      // [EMBER G7]
const _fwd = new THREE.Vector3();      // [EMBER G7]
const _up = new THREE.Vector3(0, 1, 0); // [EMBER G7]
const _qT = new THREE.Quaternion();    // [EMBER G7]
const _m4 = new THREE.Matrix4();       // [EMBER G7]
const _zero = new THREE.Vector3();     // [EMBER G7]
const _diveDir = new THREE.Vector3(0, -0.42, -0.907).normalize(); // [EMBER G7]
const _sunCol = new THREE.Color(0xfff5e4);   // [EMBER G7] Icarus stage daylight sun tint
const _shadeCol = new THREE.Color(0x8fa8c4); // [EMBER G7] Icarus stage cloud shadow tint

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; } // [EMBER G7]

export const DSC = {
  pts: [[0, -450, -3400], [0, -1400, -6200], [0, -2500, -8800]],   // 降下の航路点（母艦は原点）。下へ、前へ
  shift: 700,        // 航路が構造物にふさがれていたら横へずらす幅（m）
  burn: 3.4,         // 突入の炎が強まる秒数（opts なしの既定時間）
  ramp: 3.0,         // [EMBER G7] burnHold 指定時の立ち上がり秒数
  peak: 2.0,         // [EMBER G7] burnHold 指定時のピーク上昇秒数（3 + 20 + 2 = 25s）
  peakWhite: 0.97,   // 一番明るいときの白さ（1 にはしない：暗転・白転の「切れ目」にしない）
  reveal: 8.6,       // [EMBER G7] 雲海→雲層ダイブ→街のお披露目→操縦復帰の秒数
  revealStart: [-50, 960, 3550],  // [EMBER G7] 雲海の上空（W.CLOUD_Y=300 より十分高くダイブ可能）
  arrive: [-50, 200, 2200],       // 街での出る位置（互換維持）［2026-12-15 雲の下へ：700→200］
  arriveEnd: [-50, 200, 2000],    // [EMBER G7] 操縦返却時の目標位置。［2026-12-15 雲の下へ：650→200。雲の層 300..348 の下、街の上］
  arriveSpeed: 230,               // 街へ出たときの速さの上限（m/s）
  arriveEndSpeed: 195,            // [EMBER G7] 操縦返却時の水平飛行速度（<= 230 m/s）
  // [2026-12-16] 本人「真正面に進むとリングがあるのもダメ　スタート地点の向きを調整」：操縦を返すときの向きを −Z から右（+X 寄り）へ 65° 回す（正で左、負で右）。
  //   リング（大きな雲の中）は左手 65° に見える。雲海から入ってくる向きも同じだけ回す（revealStart は arriveEnd から見た位置を回して使う）。
  //   この向きは、街に出てから 2km 先まで・雲海からのダイブの間とも、高い棟に当たらないことを確かめた（右 65° のほか、左 60° は 200m 先に高い棟がある）
  arriveYaw: -65,
  cloudY: 300,                    // [EMBER G7] イカロス雲層の基準高度（W.CLOUD_Y）
};
/** [2026-12-16] 向きを回した雲海の上空の位置と、操縦を返すときの向き（世界の原点ではなく舞台の中の座標） */
const _yawQ = new THREE.Quaternion();
export function dscYawQ(out) { return (out || _yawQ).setFromAxisAngle(new THREE.Vector3(0, 1, 0), DSC.arriveYaw * Math.PI / 180); }
export function dscRevealStart() {
  const s = DSC.revealStart, e = DSC.arriveEnd, a = DSC.arriveYaw * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
  const ox = s[0] - e[0], oz = s[2] - e[2];
  return [e[0] + ox * c + oz * sn, s[1], e[2] - ox * sn + oz * c];
}


export class Descent {
  /** d：{ scene, hud, audio?, phone?, pc? } */
  constructor(d = {}) {
    // [EMBER G7] Node テスト等のヘッドレス環境では M1Nav と DOM を安全にスタブ化
    const hasDom = typeof document !== 'undefined';
    if (hasDom && d && d.scene && d.hud) {
      this.nav = new M1Nav(d);
      this.nav.cue.id = 'dsccue';
    } else {
      this.nav = {
        pts: [], i: 0,
        get done() { return this.pts.length > 0 && this.i >= this.pts.length; },
        hide() {},
        update(player) {
          if (!this.pts || this.i >= this.pts.length || !player || !player.pos) return;
          if (player.pos.distanceTo(this.pts[this.i]) < 150) this.i++;
        },
      };
    }
    this.phase = 'off'; this.t = 0; this.pts = null;
    // [EMBER G7] 自動操縦・ホールド・演出状態
    this.autoOn = false;
    this.hold = false;
    this.rampT = 1.6; this.holdT = 0.85; this.peakT = 0.95;
    this.fxClock = 0;
    this.lastBurn = 0; this.lastPeak = 0; this.lastCool = 0;
    this.lastFlicker = 0; this.lastShake = 0; this.lastCloud = 0;
    this.arriveBase = new THREE.Vector3();
    this.phone = d && typeof d.phone === 'boolean' ? d.phone : (d && d.pc === false);
    this.audio = d ? d.audio : null;
    this.cam = createDescentCam();
    this.fx = (d && d.scene && typeof d.scene.add === 'function')
      ? createDescentFx({ scene: d.scene, audio: this.audio, phone: this.phone })
      : null;

    if (hasDom) {
      const g = document.createElement('div');
      g.id = 'entryGlow';
      g.innerHTML = '<div class="e"></div><div class="shimmer"></div><div class="w"></div>'; // [EMBER G7]
      const hud = document.getElementById('hud');
      (hud && hud.parentNode ? hud.parentNode : document.body).insertBefore(g, hud || null);
      this.el = g; this.w = g.querySelector('.w'); this.shEl = g.querySelector('.shimmer'); // [EMBER G7]
    } else {
      this.el = null; this.w = null; this.shEl = null;
    }
  }
  get active() { return this.phase !== 'off'; }

  /** 甲板から：航路を作り直して、道案内を始める。free(a,b)：その間が空いているか。opts：{ burnHold? } */
  begin(free, opts) {   // [EMBER G7] opts.burnHold を追加
    const pts = DSC.pts.map(p => new THREE.Vector3(...p));
    if (free) {   // ふさがれていたら、左右へずらして空いている所を探す
      let prev = new THREE.Vector3(0, 0, -400);
      for (const p of pts) {
        for (const dx of [0, DSC.shift, -DSC.shift, 2 * DSC.shift, -2 * DSC.shift]) {
          const q = p.clone().setX(p.x + dx);
          if (free(prev, q)) { p.copy(q); break; }
        }
        prev = p;
      }
    }
    this.pts = pts; this.nav.pts = pts; this.nav.i = 0;
    this.phase = 'nav'; this.t = 0;
    // [EMBER G7] burnHold の有無で炎フェーズの尺を切り替える（未指定時は既存の 3.4s を厳密維持）
    if (opts && typeof opts.burnHold === 'number') {
      this.rampT = DSC.ramp;
      this.holdT = Math.max(0, opts.burnHold);
      this.peakT = DSC.peak;
    } else {
      this.rampT = 1.6;
      this.holdT = 0.85;
      this.peakT = 0.95; // 1.6 + 0.85 + 0.95 = 3.4s (= DSC.burn)
    }
    this.autoOn = false; this.hold = false;
    this.fxClock = 0;
    this.lastBurn = 0; this.lastPeak = 0; this.lastCool = 0;
    this.lastFlicker = 0; this.lastShake = 0; this.lastCloud = 0;
    this.arriveBase.set(0, 0, 0);
    this.cam.reset();
    if (this.fx) { this.fx.resetTrails(); this.fx.setActive(false); if (this.fx.armLight) this.fx.armLight(true); }
    this.glow(0, 0, 0);
  }
  /** [2026-12-14] 話の始まり（暗転中）に、炎の材質を前もって作る */
  prewarm(renderer, camera, scene) { if (this.fx && this.fx.prewarm) this.fx.prewarm(renderer, camera, scene); }
  /** [2026-12-14] 降下の無い話へ移るとき：炎の光を数から外す */
  disarm() { if (this.fx && this.fx.armLight) this.fx.armLight(false); }

  stop() {
    this.phase = 'off'; this.autoOn = false; this.hold = false; // [EMBER G7]
    this.lastBurn = 0; this.lastPeak = 0; this.lastCool = 0; this.lastCloud = 0; this.lastShake = 0; // [EMBER G7]
    this.nav.hide(); this.glow(0, 0, 0);
    this.cam.reset(); // [EMBER G7]
    if (this.fx) this.fx.setActive(false); // [EMBER G7]
  }

  glow(edge, white, shimmer = 0) {   // [EMBER G7] ヘッドレス安全化＋ヒートシマー層
    if (!this.el) return;
    this.el.style.opacity = edge.toFixed(3);
    if (this.w) this.w.style.opacity = white.toFixed(3);
    if (this.shEl) this.shEl.style.opacity = Math.min(1, shimmer * 0.85).toFixed(3);
    this.el.style.display = edge > 0.002 ? '' : 'none';
  }

  /** [EMBER G7] イカロス街への到着配置（main.js の descentArrive から呼ぶ） */
  onArrive(info, player, wing) {
    if (info && info.base) this.arriveBase.copy(info.base);
    else this.arriveBase.set(0, 0, 0);
    if (player && player.pos) {
      player.pos.set(...dscRevealStart()).add(this.arriveBase);
      // 雲海の上空から -Z 方向へ軽く機首を下げて進入（[2026-12-16] arriveYaw だけ左へ回した向き）
      _dir.set(0, -0.34, -0.94).normalize().applyQuaternion(dscYawQ());
      _m4.lookAt(_zero, _dir, _up);
      player.quat.setFromRotationMatrix(_m4);
      if (player.angVel) player.angVel.set(0, 0, 0);
      if (player.vel) player.vel.copy(_dir).multiplyScalar(260);
      if (player.prevVel) player.prevVel.copy(player.vel);
      player.form = 'cruise'; player.xf = null; player.drift = false;
    }
    if (this.fx) this.fx.resetTrails();
    if (Array.isArray(wing) && player) {
      for (const w of wing) {
        if (!w || !w.pos) continue;
        w.state = 'formation';
        if (w.slot) w.pos.copy(w.slot).applyQuaternion(player.quat).add(player.pos);
        if (w.vel && player.vel) w.vel.copy(player.vel);
        if (w.quat) w.quat.copy(player.quat);
        if (w.trails) w.trails.forEach(tr => tr.reset());
      }
    }
  }

  /** 毎フレームの最後（カメラが決まったあと）：航路のリングと印。航路点を越えたかもここで進む */
  marker(player, cam) { if (this.phase === 'nav') this.nav.update(player, cam); }

  /** [EMBER G7] nav 自動操縦：リング1通過後に残りの航路点へ滑らかに加速降下 */
  _autoNav(dt, player) {
    if (!player || !player.pos || !this.pts || this.nav.i >= this.pts.length) return;
    const tgt = this.pts[this.nav.i];
    _dir.copy(tgt).sub(player.pos);
    const dist = _dir.length();
    if (dist < 150 || player.pos.z <= tgt.z) {
      this.nav.i++;
      if (this.nav.i >= this.pts.length) return;
      _dir.copy(this.pts[this.nav.i]).sub(player.pos);
    }
    if (_dir.lengthSq() > 1e-4) _dir.normalize();
    else _dir.copy(_diveDir);

    _m4.lookAt(_zero, _dir, _up);
    _qT.setFromRotationMatrix(_m4);
    player.quat.slerp(_qT, 1 - Math.exp(-3.4 * dt));

    const prog = clamp((this.nav.i - 1 + clamp(1 - dist / 3000, 0, 1)) / Math.max(1, this.pts.length - 1), 0, 1);
    const targetSpd = 320 + prog * 420; // 320 -> 740 m/s へ滑らかに加速
    const curSpd = player.vel ? player.vel.length() : targetSpd;
    const spd = curSpd + (targetSpd - curSpd) * (1 - Math.exp(-2.2 * dt));

    _fwd.set(0, 0, -1).applyQuaternion(player.quat);
    if (player.vel) {
      player.vel.copy(_fwd).multiplyScalar(spd);
      player.pos.addScaledVector(player.vel, dt);
    }
    if (player.angVel) player.angVel.set(0, 0, 0);
    player.form = 'cruise'; player.xf = null; player.drift = false;
  }

  /** [EMBER G7] burn 自動操縦：大気圏へ滑らかに加速降下 */
  _autoBurn(dt, player, burnK) {
    if (!player || !player.pos) return;
    _m4.lookAt(_zero, _diveDir, _up);
    _qT.setFromRotationMatrix(_m4);
    player.quat.slerp(_qT, 1 - Math.exp(-2.2 * dt));

    const targetSpd = 740 + burnK * 420; // 740 -> 1160 m/s
    const curSpd = player.vel ? player.vel.length() : targetSpd;
    const spd = curSpd + (targetSpd - curSpd) * (1 - Math.exp(-1.8 * dt));

    _fwd.set(0, 0, -1).applyQuaternion(player.quat);
    if (player.vel) {
      player.vel.copy(_fwd).multiplyScalar(spd);
      player.pos.addScaledVector(player.vel, dt);
    }
    if (player.angVel) player.angVel.set(0, 0, 0);
    player.form = 'cruise'; player.xf = null; player.drift = false;
  }

  /** [EMBER G7] reveal 自動操縦：雲海→雲層を突き抜けて雲の下へ→(-50,200,2000) 水平 -Z 195m/s で操縦を返す［2026-12-15］ */
  _autoReveal(dt, player, u) {
    if (!player || !player.pos) return;
    const s = dscRevealStart(), e = DSC.arriveEnd;   // [2026-12-16] 向きを回した入口

    const evalPos = (uu, out) => {
      const k = clamp(uu, 0, 1);
      const x = s[0] + (e[0] - s[0]) * k;
      const z = s[2] + (e[2] - s[2]) * k;
      // [雲の下へ 2026-12-15] 雲の上から雲の層（300..348）を突き抜けて、雲の下で水平に戻る（もう雲の上へ上がり直さない）
      const sm = 1 - (1 - k) * (1 - k);
      const y = s[1] + (e[1] - s[1]) * sm;
      return out.set(x, y, z).add(this.arriveBase);
    };

    const pNow = evalPos(u, new THREE.Vector3());
    const pNext = evalPos(Math.min(1, u + 0.01), new THREE.Vector3());
    player.pos.copy(pNow);

    _dir.copy(pNext).sub(pNow);
    if (_dir.lengthSq() > 1e-6 && u < 0.995) {
      _dir.normalize();
      _m4.lookAt(_zero, _dir, _up);
      _qT.setFromRotationMatrix(_m4);
      // 終盤で厳密に水平・進む向き（[2026-12-16] −Z から arriveYaw 回した向き）へ収束
      const levelBlend = clamp((u - 0.85) / 0.15, 0, 1);
      _qT.slerp(dscYawQ(), levelBlend * levelBlend);
      player.quat.copy(_qT);
    } else {
      player.quat.copy(dscYawQ());
      _dir.set(0, 0, -1).applyQuaternion(player.quat);
    }

    const spd = u >= 0.995 ? DSC.arriveEndSpeed : (260 + (DSC.arriveEndSpeed - 260) * u);
    if (player.vel) {
      _fwd.set(0, 0, -1).applyQuaternion(player.quat);
      player.vel.copy(_fwd).multiplyScalar(spd);
    }
    if (player.angVel) player.angVel.set(0, 0, 0);
    player.form = 'cruise'; player.xf = null; player.drift = false;
  }

  /** 毎フレーム。ready：街の読み込み＋炎の会話が済んだか。返す { prompt, burn, go, phaseT, hold, shake } */
  update(dt, player, ready) {   // [EMBER G7]
    this.fxClock += dt;
    const out = { prompt: '', burn: 0, go: false, phaseT: this.t, hold: false, shake: 0 };

    if (this.phase === 'nav') {
      // ヘッドレス呼び出しでもリング通過を検出
      if (player && player.pos && this.pts && this.nav.i < this.pts.length) {
        if (player.pos.distanceTo(this.pts[this.nav.i]) < 150) this.nav.i++;
      }
      // リング1を通過した瞬間から自動操縦に切り替え、入力要求を一切出さない
      if (this.nav.i >= 1) this.autoOn = true;
      if (this.autoOn) this._autoNav(dt, player);

      if (this.nav.done) {
        this.phase = 'burn'; this.t = 0; this.nav.hide();
        this.autoOn = true;
      } else if (!this.autoOn) {
        const w = this.pts[this.nav.i], d = player.pos.distanceTo(w);
        out.prompt = `降下点まで ${(d / 1000).toFixed(1)} km　リングをくぐって地球の方へ`;
      } else {
        // リング1通過後：熱がじわじわ上がり始める予兆
        const preHeat = clamp((this.nav.i - 1) * 0.14, 0, 0.25);
        this.lastBurn = preHeat;
        this.lastPeak = 0;
        this.lastCool = 0;
        this.lastCloud = 0;
        this.lastShake = preHeat * 0.18;
        out.shake = this.lastShake;
      }
      out.phaseT = this.t;
    }

    if (this.phase === 'burn') {
      this.autoOn = true;
      const rampEnd = this.rampT;
      const holdEnd = rampEnd + this.holdT;
      const totalEnd = holdEnd + this.peakT;

      this.t += dt;
      if (this.t >= holdEnd && !ready) {
        // ホールド終端で ready=false ならホールドを維持（弱くならない・揺らぎ続ける）
        this.t = holdEnd;
        this.hold = true;
      } else {
        this.hold = false;
      }

      const flicker = 0.5 + 0.3 * Math.sin(this.fxClock * 17.3) + 0.2 * Math.cos(this.fxClock * 29.7);
      let burn = 0, peak = 0;
      if (this.t < rampEnd) {
        const u = clamp(this.t / Math.max(1e-4, rampEnd), 0, 1);
        const e = u * u * (3 - 2 * u);
        burn = e * 0.80;
        peak = 0;
      } else if (this.t <= holdEnd || this.hold) {
        // ホールド帯：常に 0.80 以上を保ちながら激しく揺らぐ
        burn = 0.80 + 0.08 * flicker;
        peak = 0.08 * flicker;
      } else {
        const p = clamp((this.t - holdEnd) / Math.max(1e-4, this.peakT), 0, 1);
        const pe = p * p * (3 - 2 * p);
        burn = 0.84 + 0.16 * pe;
        peak = pe;
      }

      this._autoBurn(dt, player, burn);

      const white = DSC.peakWhite * Math.pow(peak, 1.45);
      this.glow(Math.min(1, burn * 1.15), white, burn);

      const shakeAmt = burn * (0.28 + 0.52 * peak + 0.18 * flicker);
      this.lastBurn = burn;
      this.lastPeak = peak;
      this.lastCool = 0;
      this.lastFlicker = flicker;
      this.lastShake = shakeAmt;
      this.lastCloud = 0;

      out.burn = burn;
      out.hold = this.hold;
      out.shake = shakeAmt;
      out.phaseT = this.t;
      out.prompt = ''; // 自動操縦中は入力を促す表示を出さない

      if (this.t >= totalEnd && ready) {
        out.go = true;
        this.phase = 'reveal';
        this.t = 0;
        this.hold = false;
      }
    } else if (this.phase === 'reveal') {
      this.autoOn = true;
      this.t += dt;
      const u = clamp(this.t / DSC.reveal, 0, 1);

      this._autoReveal(dt, player, u);

      const flameFade = Math.max(0, 1 - u / 0.28);
      const burn = flameFade * flameFade;
      const white = DSC.peakWhite * Math.max(0, 1 - u * 5.2);
      const cool = clamp((u - 0.04) / 0.2, 0, 1) * (1 - clamp((u - 0.36) / 0.32, 0, 1));

      // 雲層貫通（W.CLOUD_Y ≈ 300..350 付近で最大）
      const yLocal = player && player.pos ? (player.pos.y - this.arriveBase.y) : 650;
      const cloudDensity = Math.exp(-Math.pow((yLocal - (DSC.cloudY + 32)) / 54, 2)) * (u < 0.72 ? 1 : 0);
      const shakeAmt = burn * 0.45 + cloudDensity * 0.32;

      this.glow(Math.min(1, burn * 1.3), white, burn);

      this.lastBurn = burn;
      this.lastPeak = 0;
      this.lastCool = cool;
      this.lastFlicker = 0.5 + 0.5 * Math.sin(this.fxClock * 15);
      this.lastShake = shakeAmt;
      this.lastCloud = cloudDensity;

      out.burn = burn;
      out.hold = false;
      out.shake = shakeAmt;
      out.phaseT = this.t;
      out.prompt = '';

      if (u >= 1) {
        this.stop();
      }
    }

    return out;
  }

  /** [EMBER G7] 演出カメラを適用（autoOn 中のみ true を返し通常カメラを差し替える） */
  applyCamera(dt, camera, player, wing, sh, cockpit, ctx) {
    if (!this.active || !this.autoOn) return false;
    return this.cam.apply(dt, camera, player, wing, sh, cockpit, ctx, {
      phase: this.phase,
      t: this.t,
      rampT: this.rampT,
      holdT: this.holdT,
      hold: this.hold,
      revealT: DSC.reveal,
      burn: this.lastBurn,
      heat: this.lastBurn,
      shake: this.lastShake,
    });
  }

  /** [EMBER G7] 3D エフェクト（プラズマシース・衝撃波・炎トレイル・火花・雲ウィスプ・合成音）を更新 */
  updateFx(dt, player, wing, camera, dest) {
    if (!this.fx) return;
    if (!this.active || (!this.autoOn && this.phase === 'nav')) {
      this.fx.setActive(false);
      return;
    }
    const inFlamesMuted = this.phase === 'burn' && !!(this.audio && this.audio.muteWorld);
    this.fx.update(dt, {
      player,
      wing,
      heat: this.lastBurn,
      peak: this.lastPeak,
      cool: this.lastCool,
      flicker: this.lastFlicker,
      cloudDensity: this.lastCloud,
      inCockpit: this.cam.inCockpit,
      inFlamesMuted,
      sunColor: _sunCol,
      shadeColor: _shadeCol,
      camera,
    });
  }

  /** [EMBER G7] ポストプロセス（ヒートシマー・プラズマ縁光・雲ホワイトアウト・ブルーム・宇宙大気発光）を適用 */
  applyPost(u, bloom, space) {
    const active = this.active && this.autoOn;
    const heat = active ? this.lastBurn : 0;
    const peak = active ? this.lastPeak : 0;
    const cloud = active ? this.lastCloud : 0;
    if (u) {
      if (u.heatShimmer) u.heatShimmer.value = heat * (0.65 + 0.35 * peak);
      if (u.heatGlow) u.heatGlow.value = heat * (0.75 + 0.45 * peak);
      if (u.cloudWhite) u.cloudWhite.value = cloud * 0.78;
    }
    if (bloom && typeof bloom.strength === 'number') {
      if (this._baseBloom === undefined) this._baseBloom = bloom.strength;
      bloom.strength = active ? (this._baseBloom + heat * 0.55 + peak * 0.35) : this._baseBloom;
    }
    if (space && typeof space.setReentry === 'function') {
      space.setReentry(active && this.phase !== 'reveal' ? heat : 0);
    }
  }
}
