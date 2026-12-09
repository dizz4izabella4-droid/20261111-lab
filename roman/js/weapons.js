// 武器：極太レーザー（押し続けてチャージ→離して発射。撃っている間は機首に追従して薙ぎ払える）
//       ホーミング小型ミサイル（前方60度・3km以内の的を最大8つ自動ロック、8発を一斉発射）
// 当たり判定の世界（構造物・デブリ・母艦）は main.js から obstacle(o, d, L) で受け取る。
//   obstacle: 点oから単位方向dへ距離Lまでに当たる障害物までの距離（無ければ L 以上を返す）
import * as THREE from 'three';
import { Trail } from './fx.js';
import { clamp } from './util.js';

export const LASER = {
  chargeMin: 2.0,   // これ未満で離したら不発（ゲージも使わない）[2026-12-09 0.5→1.0→2.0]
  chargeFull: 4.0,  // 満タンまで [2026-12-09 1.0→2.0→4.0。カウントダウンは この秒数から]
  fireTime: 2.4,    // 照射時間（満タン時。チャージ量で 0.7〜1.0倍）[倍に: 1.2→2.4]
  cool: 6.0,        // 照射後の冷却 [倍に: 3.0→6.0]
  range: 3000,      // 届く距離(m)
  radius: 30,       // 的への当たり幅(m) [5倍に: 6→30]
  width: 45,        // 見た目の太さ（外側の半径, 満タン時, 先端側）(m) [5倍に: 9→45]
  tipRatio: 0.036,  // 銃口での太さ ＝ width×この比（約1.6m。以前の根元の太さのまま）
  taperLen: 100,    // 銃口から、この距離(m)かけて全幅へ広がる
  recoil: 45,       // 撃ち始めの反動（m/s を後ろへ）
  // 一撃必殺 [2026-12-09]：的・敵機は耐久力を無視して1発で落とす。構造物（箱）・デブリも当たれば壊れる。
  // 母艦・僚機に当てたらゲームオーバー（判定は main.js の laserDestroy）。敵機を作るときもこの値を使う。
  kill: Infinity,
};
export const MISSILE = {
  // [2026-12-09] 8→24発の一斉射。ロックは最大8つ（1つの的に3発ずつ）。
  count: 24, lockMax: 8, interval: 0.022, cone: 30 * Math.PI / 180, range: 3000, reload: 4.0,
  life: 7.0, eject: 0.3, speed: 950, accel: 1500, turn: 7.0, fuse: 6,
  // 曲げて放出（マクロスプラス風）：外へ大きく散ってから、1発ずつ違う弧とねじれで的へ集まる
  ejectSpeed: 190, curveTime: 1.5, curve: 1.3, spiral: 0.45,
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
function ringTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.moveTo(32 + Math.cos(a) * 18, 32 + Math.sin(a) * 18); g.lineTo(32 + Math.cos(a) * 31, 32 + Math.sin(a) * 31); g.stroke(); }
  return new THREE.CanvasTexture(c);
}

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
    this.beamOuter = new THREE.Mesh(geo, beamMat(new THREE.Color(2.6, 0.55, 1.9), 1.4));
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
    // ---- ミサイル
    this.ms = []; this.mslCool = 0; this.pending = []; this.locks = [];
    const head = glowTex([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,220,160,0.7)'], [1, 'rgba(255,140,60,0)']]);
    for (let i = 0; i < MISSILE.count * 2; i++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: head, color: new THREE.Color(4, 3.2, 2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      spr.scale.setScalar(4); spr.visible = false; scene.add(spr);
      const trail = new Trail(scene, 40, 0.5, new THREE.Color(0.5, 0.52, 0.6)); trail.intensity = 0;
      this.ms.push({ on: false, fade: 0, spr, trail, pos: new THREE.Vector3(), vel: new THREE.Vector3(), tgt: null, t: 0, seed: i });
    }
    // ---- 画面表示（ロック印・武器の状態）
    const hud = document.getElementById('hud');
    this.lockEls = [];
    for (let i = 0; i < MISSILE.lockMax; i++) { const e = document.createElement('div'); e.className = 'lockmk'; hud.appendChild(e); this.lockEls.push(e); }
    // レーザーのカウントダウン（画面中央の下）[2026-12-09]
    this.cd = document.createElement('div'); this.cd.id = 'lzcd'; this.cd.innerHTML = '<b></b><i><u></u></i><small></small>'; hud.appendChild(this.cd);
    this.stat = document.createElement('div'); this.stat.id = 'wpn';
    this.stat.innerHTML = '<div class="w" id="wLz"><span>LASER</span><i><b></b></i><em></em></div><div class="w" id="wMs"><span>MISSILE</span><i><b></b></i><em></em></div>';
    hud.appendChild(this.stat);
    this.wLz = this.stat.querySelector('#wLz'); this.wMs = this.stat.querySelector('#wMs');
    this.kills = 0;
  }

  reset() {
    Object.assign(this.lz, { state: 'ready', charge: 0, t: 0, cool: 0, cdN: 0 });
    if (this.audio && this.audio.charge) this.audio.charge(0);
    this.mslCool = 0; this.pending.length = 0;
    for (const m of this.ms) { m.on = false; m.fade = 0; m.spr.visible = false; m.trail.intensity = 0; m.trail.reset(); }
    this._hideLaser();
  }
  _hideLaser() { this.beamOuter.visible = this.beamCore.visible = this.guide.visible = this.mark.visible = this.muzzle.visible = this.impact.visible = false; for (const r of this.chgRings) r.visible = false; }
  /** 射線（チャージ中・照射中）。僚機の退避に使う。無ければ null */
  laserLine() { const s = this.lz.state; return s === 'charge' || s === 'fire' ? { P: this.lzP, D: this.lzD, R: LASER.width, firing: s === 'fire' } : null; }

  /** 発射位置・向き（ワールド）。MS形態：右手の銃の先／飛行形態：機体の中央（真ん中）から [2026-12-09] */
  _nose(player, outP, outD) {
    outD.copy(FWD).applyQuaternion(player.quat);
    if (player.form === 'ms' && this.msMuzzle && this.msMuzzle(outP)) return;
    outP.set(0, -2.6, -9).applyQuaternion(player.quat).add(player.pos);
  }

  _kill(t, at) {
    this.targets.kill(t); this.kills++;
    this.explosions.spawn(at || t.pos.clone(), 7);
    this.onKill && this.onKill(t);
  }

  /**
   * dt: 秒（一時停止中は0）  ctl: { laser:押している, msl:押した瞬間 } / null（操作不可の場面）
   */
  update(dt, player, ctl, camPos) {
    if (dt <= 0) return;
    this._laser(dt, player, ctl);
    this._missiles(dt, player, ctl, camPos);
  }

  _laser(dt, player, ctl) {
    const L = this.lz, P = _v, D = _v2;
    const held = !!(ctl && ctl.laser);
    if (L.cool > 0) L.cool -= dt;
    if (L.state === 'ready' && held && L.cool <= 0) { L.state = 'charge'; L.charge = 0; L.cdN = 0; this.onChargeStart && this.onChargeStart(); }
    if (L.state === 'charge') {
      L.charge = Math.min(LASER.chargeFull, L.charge + dt);
      if (!held) {
        if (L.charge >= LASER.chargeMin) {
          L.state = 'fire'; L.power = 0.7 + 0.3 * (L.charge - LASER.chargeMin) / (LASER.chargeFull - LASER.chargeMin);
          L.t = LASER.fireTime * L.power; L.dur = L.t;
          this._nose(player, P, D);
          player.vel.addScaledVector(D, -LASER.recoil * L.power);
          this.shake.add(0.45); this.input.rumble(0.9, 0.6, 500); this.onLaser && this.onLaser(L.power);
          this.log && this.log('LASER FIRE', 'w');
        } else L.state = 'ready';
      }
    }
    // チャージ音とカウントダウンの音
    if (this.audio && this.audio.charge) this.audio.charge(L.state === 'charge' ? L.charge / LASER.chargeFull : 0);
    if (L.state === 'charge') {
      const n = Math.ceil(LASER.chargeFull - L.charge - 1e-6);
      if (n !== L.cdN) { L.cdN = n; if (this.audio) this.audio.beep(n <= 0 ? 1800 : 900 + (4 - n) * 120, n <= 0 ? 0.25 : 0.08, 0.06); this.input.rumble(0.2 + (n <= 0 ? 0.4 : 0), 0.3, 120); }
    }
    if (L.state === 'fire') {
      L.t -= dt;
      if (L.t <= 0) { L.state = 'ready'; L.cool = LASER.cool; }
      else { this.shake.add(dt * 1.2); if (Math.random() < dt * 8) this.input.rumble(0.35, 0.5, 120); }
    }
    const aiming = L.state === 'charge' || L.state === 'fire';
    if (!aiming) { this._hideLaser(); return; }
    // 届く先：障害物まで（無ければ最大距離）
    this._nose(player, P, D);
    this.lzP.copy(P); this.lzD.copy(D);
    // 照射中は射線上の物を壊す（一撃必殺）。壊れた後の残りで届く先を決める
    if (L.state === 'fire' && this.destroy) this.destroy(P, D, LASER.range);
    const hitD = Math.min(LASER.range, this.obstacle(P, D, LASER.range));
    L.hitD = hitD;
    const end = _v3.copy(P).addScaledVector(D, hitD);
    // 到達想定ライン
    const g = this.guide.geometry.attributes.position; g.setXYZ(0, P.x, P.y, P.z); g.setXYZ(1, end.x, end.y, end.z); g.needsUpdate = true;
    this.guide.visible = true; this.guide.material.opacity = L.state === 'charge' ? 0.35 + 0.5 * (L.charge / LASER.chargeFull) : 0.15;
    // 狙いの先にある的を探す（ビームの太さ込み）
    let aimT = null, aimD = hitD;
    for (const t of this.targets.list) {
      if (!t.alive) continue;
      const s = (t.pos.x - P.x) * D.x + (t.pos.y - P.y) * D.y + (t.pos.z - P.z) * D.z;
      if (s < 0 || s > hitD) continue;
      const px = P.x + D.x * s - t.pos.x, py = P.y + D.y * s - t.pos.y, pz = P.z + D.z * s - t.pos.z;
      if (px * px + py * py + pz * pz < (t.r + LASER.radius) ** 2) {
        if (L.state === 'fire') this._kill(t, t.pos.clone());
        else if (s < aimD) { aimD = s; aimT = t; }
      }
    }
    // 印：的を捉えていれば的の上、そうでなければ届く先
    this.mark.visible = true;
    if (aimT) this.mark.position.copy(aimT.pos); else this.mark.position.copy(end);
    this.mark.material.color.setRGB(aimT ? 3 : 2.2, aimT ? 2.4 : 0.8, aimT ? 0.6 : 1.8);
    // 銃口の光（チャージで大きく）
    this.muzzle.visible = true; this.muzzle.position.copy(P);
    const ck = L.state === 'charge' ? L.charge / LASER.chargeFull : 1;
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
    } else for (const s of this.chgRings) s.visible = false;
    // ビーム本体
    const on = L.state === 'fire';
    this.beamOuter.visible = this.beamCore.visible = on;
    if (on) {
      const fade = clamp(L.t / 0.25, 0, 1) * clamp((L.dur - L.t) / 0.06, 0, 1);
      const w = LASER.width * L.power;
      for (const [m, r] of [[this.beamOuter, w], [this.beamCore, w * 0.38]]) {
        m.position.copy(P); m.quaternion.copy(player.quat); m.scale.set(r, r, hitD);
        m.material.uniforms.len.value = hitD; m.material.uniforms.k.value = fade; m.material.uniforms.time.value += dt;
      }
      // 当たった所：火花と光
      if (hitD < LASER.range - 1) {
        this.impact.visible = true; this.impact.position.copy(end); this.impact.scale.setScalar(30 + Math.random() * 20);
        this.particles.emit(end, _v.copy(D).multiplyScalar(-120), 160, 6, new THREE.Color(3, 1.4, 2.4), 1.6, 0.6);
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

  _missiles(dt, player, ctl, camPos) {
    if (this.mslCool > 0) this.mslCool -= dt;
    this.locks = this.mslCool <= 0 ? this._lockList(player) : [];
    if (ctl && ctl.msl && this.mslCool <= 0) {
      const tg = this.locks;
      const right = _v.set(1, 0, 0).applyQuaternion(player.quat), up = _v2.set(0, 1, 0).applyQuaternion(player.quat), back = _v3.set(0, 0, 1).applyQuaternion(player.quat);
      // [2026-12-09] 24発を、機体のまわりへ花が開くように散らす（黄金角で方向をばらけさせ、少し後ろ向きにも出す）
      const N = MISSILE.count;
      for (let i = 0; i < N; i++) {
        const a = i * 2.39996 + 0.4, ring = 0.55 + 0.45 * ((i * 7) % N) / N;
        const side = new THREE.Vector3().addScaledVector(right, Math.cos(a) * ring).addScaledVector(up, Math.sin(a) * ring * 0.85)
          .addScaledVector(back, 0.15 + 0.45 * ((i * 5) % 7) / 7).normalize();
        this.pending.push({ at: i * MISSILE.interval, side, tgt: tg.length ? tg[i % tg.length] : null, from: i % 2 ? 1 : -1, k: i });
      }
      this.pending.sort((a, b) => a.at - b.at);
      this.mslCool = MISSILE.reload; this.input.rumble(0.35, 0.6, 700);
      this.log && this.log(tg.length ? `MISSILE x${N}  LOCK ${tg.length}` : `MISSILE x${N}  NO LOCK`, 'i');
    }
    // 少しずつずらして発射（パラパラと出ていく）
    for (const p of this.pending) p.at -= dt;
    while (this.pending.length && this.pending[0].at <= 0) {
      const p = this.pending.shift(); const m = this.ms.find((x) => !x.on && x.fade <= 0) || this.ms.find((x) => !x.on); if (!m) break;
      const fwd = _v3.copy(FWD).applyQuaternion(player.quat);
      m.on = true; m.t = 0; m.tgt = p.tgt; m.fade = 1; m.trail.reset(); m.trail.intensity = 1; m.spr.visible = true;
      m.pos.set(p.from * 4, 1.5, -2).applyQuaternion(player.quat).add(player.pos);
      // 横の空きが少ない所（通路など）では、横に散る勢いを弱めて壁に当たらないようにする
      const room = this.obstacle(m.pos, p.side, 90);
      const k = clamp((room - 8) / 70, 0.12, 1);
      m.vel.copy(player.vel).addScaledVector(p.side, MISSILE.ejectSpeed * (0.75 + 0.5 * Math.random()) * k).addScaledVector(fwd, 30);
      // 曲がり方：最初に飛び出した向きへ弧をふくらませる＋1発ずつ違う回転のねじれ
      m.curveV = (m.curveV || new THREE.Vector3()).copy(p.side).multiplyScalar(k);
      m.ph = Math.random() * Math.PI * 2; m.spin = (p.k % 2 ? 1 : -1) * (3 + Math.random() * 4);
      // ロックが無いときの行き先：前方1.8km、散った向きに少しずらした点
      m.aim = (m.aim || new THREE.Vector3()).copy(player.pos).addScaledVector(fwd, 1800).addScaledVector(p.side, 260);
      this.audio && (p.k % 4 === 0) && this.audio.whoosh(p.from * 0.5, 0.25);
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
        want.addScaledVector(_u, Math.cos(m.ph) * MISSILE.spiral * (0.25 + c)).addScaledVector(_w, Math.sin(m.ph) * MISSILE.spiral * (0.25 + c)).normalize();
        const ang = Math.acos(clamp(dir.dot(want), -1, 1)), mx = MISSILE.turn * (0.45 + 0.55 * (1 - c)) * dt;
        if (ang > 1e-4) { _v3.crossVectors(dir, want); if (_v3.lengthSq() > 1e-10) dir.applyAxisAngle(_v3.normalize(), Math.min(ang, mx)); else dir.copy(want); }
        spd = Math.min(MISSILE.speed, spd + MISSILE.accel * (0.55 + 0.45 * (1 - c)) * dt);
        m.vel.copy(dir).multiplyScalar(spd);
      } else m.vel.multiplyScalar(Math.exp(-dt * 1.2));
      const step = spd * dt, dir = _v.copy(m.vel).divideScalar(spd || 1);
      // 的に当たったか（今回の移動の線分と的の球）
      let hit = null;
      for (const t of this.targets.list) {
        if (!t.alive) continue;
        const s = clamp((t.pos.x - m.pos.x) * dir.x + (t.pos.y - m.pos.y) * dir.y + (t.pos.z - m.pos.z) * dir.z, 0, step);
        const dx = m.pos.x + dir.x * s - t.pos.x, dy = m.pos.y + dir.y * s - t.pos.y, dz = m.pos.z + dir.z * s - t.pos.z;
        if (dx * dx + dy * dy + dz * dz < (t.r + MISSILE.fuse) ** 2) { hit = t; break; }
      }
      if (hit) { this._kill(hit, hit.pos.clone()); this._end(m, false); continue; }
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

  /** 画面表示（毎フレーム。一時停止中も） */
  hud(camera, show) {
    const W = innerWidth, H = innerHeight;
    for (let i = 0; i < this.lockEls.length; i++) {
      const e = this.lockEls[i], t = show ? this.locks[i] : null;
      if (!t) { e.style.display = 'none'; continue; }
      _v.copy(t.pos).project(camera);
      if (_v.z > 1) { e.style.display = 'none'; continue; }
      e.style.display = 'block'; e.style.transform = `translate(${(_v.x * 0.5 + 0.5) * W}px,${(-_v.y * 0.5 + 0.5) * H}px) rotate(45deg)`;
    }
    const L = this.lz;
    // カウントダウン：満タンまでの残り秒。2秒（chargeMin）を過ぎたら離して撃てる
    const cdOn = show && L.state === 'charge';
    if (cdOn !== this._cdOn) { this._cdOn = cdOn; this.cd.style.display = cdOn ? 'block' : 'none'; }
    if (cdOn) {
      const n = Math.ceil(LASER.chargeFull - L.charge - 1e-6), k = L.charge / LASER.chargeFull, ok = L.charge >= LASER.chargeMin;
      const big = n > 0 ? String(n) : 'MAX', sub = n > 0 ? (ok ? `ENERGY ${Math.floor(k * 100)}%  ― RELEASE TO FIRE` : `ENERGY ${Math.floor(k * 100)}%  ― CHARGING`) : 'FULL POWER ― RELEASE TO FIRE';
      if (this.cd._b !== big) { this.cd._b = big; this.cd.children[0].textContent = big; this.cd.children[0].style.animation = 'none'; void this.cd.offsetWidth; this.cd.children[0].style.animation = ''; }
      if (this.cd._s !== sub) { this.cd._s = sub; this.cd.children[2].textContent = sub; }
      this.cd.children[1].firstChild.style.width = `${k * 100}%`;
      this.cd.className = n <= 0 ? 'full' : ok ? 'ok' : '';
    }
    const lzK = L.state === 'charge' ? L.charge / LASER.chargeFull : L.state === 'fire' ? L.t / L.dur : L.cool > 0 ? 1 - L.cool / LASER.cool : 1;
    const lzTxt = L.state === 'charge' ? (L.charge >= LASER.chargeMin ? 'RELEASE' : 'CHARGE') : L.state === 'fire' ? 'FIRE' : L.cool > 0 ? L.cool.toFixed(1) + 's' : 'READY';
    this._bar(this.wLz, lzK, lzTxt, L.state === 'fire' ? 'fire' : L.cool > 0 ? 'cool' : L.state === 'charge' ? 'chg' : '');
    const mK = this.mslCool > 0 ? 1 - this.mslCool / MISSILE.reload : 1;
    this._bar(this.wMs, mK, this.mslCool > 0 ? this.mslCool.toFixed(1) + 's' : `LOCK ${this.locks.length}`, this.mslCool > 0 ? 'cool' : this.locks.length ? 'lock' : '');
  }
  _bar(el, k, txt, cls) {
    el.children[1].firstChild.style.width = `${clamp(k, 0, 1) * 100}%`;
    if (el._t !== txt) { el._t = txt; el.children[2].textContent = txt; }
    if (el._c !== cls) { el._c = cls; el.className = 'w ' + cls; }
  }
}
