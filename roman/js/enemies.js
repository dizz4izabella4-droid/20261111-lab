// [2026-12-12] 敵の編隊（艦隊から3機ずつ発艦する人型機）。この世界のオリジナル設計。
// 敵機の見た目：僚機と同じ骨組み（ms.js）に、敵専用の装甲（平たい頭覆い・横一文字の赤い目・後ろへ流れる肩板・背中の双尾翼）を足す。
import * as THREE from 'three';
import { buildMobileSuit, MS_SCHEMES, poseMS } from './ms.js';
import { clamp, damp } from './util.js';

// 配色：くすんだ鉄色の装甲に、錆びた赤と鈍い真鍮。目は赤
MS_SCHEMES.enemy = { main: 0x4a4f57, sub: 0x1c1f24, accent: 0x7e2b22, trim: 0xa88f4c, visor: [3.4, 0.45, 0.25] };

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function add(j, mat, geo, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = mat.type !== 'MeshBasicMaterial'; j.add(m); return m;
}

// [2026-12-13] 軽い画質（低・最軽量）の見やすさ：敵機に画面上で一定の大きさの赤い角括弧を重ねて、背景に埋もれないようにする。
//   on は main.js が画質に合わせて切り替える。画像は 64px の小さな canvas 1枚を全機で使い回す
export const ENEMY_MARK = { on: false, size: 0.075 };
let _markMat = null;
function markMat() {
  if (_markMat) return _markMat;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const corners = () => { g.beginPath();
    for (const [x, y, sx, sy] of [[6, 6, 1, 1], [58, 6, -1, 1], [6, 58, 1, -1], [58, 58, -1, -1]]) { g.moveTo(x + sx * 16, y); g.lineTo(x, y); g.lineTo(x, y + sy * 16); }
    g.stroke(); };
  g.lineCap = 'square'; g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 9; corners();   // 暗い縁取り（明るい背景でも見える）
  g.strokeStyle = '#ff4a3a'; g.lineWidth = 4.5; corners();
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  _markMat = new THREE.SpriteMaterial({ map: tx, sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true, toneMapped: false, fog: false });
  return _markMat;
}

/** 敵機の模型（約16m、原点は腰、前は -Z）。ms.js の poseMS でそのまま動かせる */
export function buildEnemySuit(T) {
  const ms = buildMobileSuit(T, 'enemy');
  const { J, M } = ms.userData;
  // 頭：上から被さる平たい覆いと、横一文字の目
  add(J.head, M.sub, B(2.6, 0.55, 2.4), 0, 0.95, -0.05, 0.08);
  add(J.head, M.main, B(2.2, 0.35, 0.5), 0, 0.62, -1.15);
  add(J.head, M.visor, B(1.9, 0.18, 0.12), 0, 0.3, -1.25);
  add(J.head, M.accent, B(0.25, 0.5, 1.6), 0, 1.3, 0.2, -0.25);            // 頭頂の低い背びれ
  // 肩：後ろへ流れる板（左右）
  for (const [k, s] of [['sL', -1], ['sR', 1]]) {
    if (!J[k]) continue;
    add(J[k], M.main, B(0.35, 1.6, 3.4), s * 1.35, 0.9, 0.6, 0.35, 0, s * -0.25);
    add(J[k], M.trim, B(0.4, 0.2, 2.6), s * 1.5, 1.65, 0.75, 0.35, 0, s * -0.25);
  }
  // 背中：双尾翼
  if (J.pack) for (const s of [-1, 1]) add(J.pack, M.accent, B(0.3, 3.2, 1.6), s * 1.1, 1.6, 0.9, -0.45, 0, s * 0.18);
  ms.userData.enemy = true;
  return ms;
}

// ---------------------------------------------------------------- 編隊の動きと射撃（2026-12-12）
// 動き：発艦 → 三角隊形で自機へ向かう（隊長が先頭、2機が斜め後ろ）→ 約1400mで散開し、自機のまわりを回り込みながら撃つ。
// 弾：目で見て避けられる速さ（自機の巡航約250m/s・ブースト800m/s に対して 700m/s、狙いは自機の動きを半分だけ先読み）。
// 当たると onHit が呼ばれる（main 側は hitPlayer＝揺れと画面の乱れだけ。損傷・撃墜はなし：2026-12-12 決定）。
export const ENEMY_R = 10;                 // 当たり判定の半径(m)。ミサイル・レーザーからは { pos, r, alive } に見える
export const E = {
  approach: 420, engage: 520, accel: 650,  // 速さ(m/s)・加速の上限
  breakDist: 1400,                          // ここまで近づいたら散開
  orbitR: [450, 800],                       // 回り込む半径
  hp: 4,                                    // 僚機の弾なら4発で落ちる（自機のミサイル・レーザーは1発）
  fireRange: 1600, burst: 3, burstGap: 0.18, reload: [2.6, 4.2],
  boltSpeed: 700, boltLife: 3.2, lead: 0.5, boltHitR: 6, passR: 70, spread: 0.03,   // spread：狙いのぶれ(rad)。止まっていても毎回は当たらない
  slots: [[0, 0, 0], [-45, -6, 40], [45, -6, 40]],
};
// [2026-12-12] ロックオンなしで戦いを楽しくする仕掛けの数値（ここだけ直せば調整できる）
export const CB = {
  warn: 0.7,                 // 1. 攻撃の予告：連射の1発目より何秒前から赤く光って射線を出すか
  warnLineLen: 1800,         //    射線の長さの上限(m)
  arrowNear: 900, arrowFar: 2600,   // 2. 画面端の矢印：近い(赤)／中(橙)／遠い(水色)の境目(m)
  arrowMax: 8,               //    同時に出す矢印の数
  runEvery: [7, 12],         // 3. すれ違い攻撃：編隊から1機が突っ込む間隔(秒)
  runSpeed: 950, runPast: 700, runSide: [45, 90], runMax: 5,   //    速さ(m/s)・自機の何m先まで抜けるか・横へずらす幅(m)・最長時間(秒)
  runFire: 0.9,              //    突っ込み始めてから最初の予告までの秒数
  dodgeChance: 0.35,         // 4. 回避：こちらの弾（追尾しないもの）が迫ったときに避ける確率
  dodgeLook: 0.5, dodgeMiss: 40,   //    何秒後に何m以内を通る弾に反応するか
  dodgeDelay: 0.15, dodgeDist: 35, dodgeTime: 0.3, dodgeCool: 2.5,   //    反応の遅れ・横へ滑る距離・かかる時間・次に避けられるまで(秒)
};
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _a = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
const _pd = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 0), _j = new THREE.Vector3();
/** 向き d を、最大 a ラジアンほどランダムにぶらす */
const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
function jitter(d, a) { _j.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * a); return d.add(_j).normalize(); }

/** 敵の弾（使い回し）。赤橙の細長い光 */
export class Bolts {
  constructor(scene, n = 60, color = new THREE.Color(5, 1.4, 0.4), speed = E.boltSpeed) {
    this.speed = speed;
    const geo = new THREE.BoxGeometry(0.9, 0.9, 16);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    this.list = [];
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; scene.add(m); this.list.push({ m, p: m.position, v: new THREE.Vector3(), life: 0, on: false }); }
  }
  fire(from, dir) {
    const b = this.list.find(x => !x.on); if (!b) return null;
    b.on = true; b.passed = false; b.m.visible = true; b.life = E.boltLife; b.p.copy(from); b.v.copy(dir).multiplyScalar(this.speed);
    b.m.quaternion.setFromUnitVectors(_v.set(0, 0, 1), dir); // [G8] 弾の向きを進行方向へ合わせる（return の前に移動）
    return b; // [G8]
  }
  clear() { for (const b of this.list) { b.on = false; b.m.visible = false; } }
  /** 自機に当たったら onHit(位置) */
  update(dt, pp, pr, onHit) {
    for (const b of this.list) {
      if (!b.on) continue;
      b.life -= dt; b.p.addScaledVector(b.v, dt);
      if (b.life <= 0) { b.on = false; b.m.visible = false; continue; }
      if (b.p.distanceToSquared(pp) < (pr + E.boltHitR) ** 2) { b.on = false; b.m.visible = false; onHit(b.p.clone()); continue; }
      // [2026-12-12] 近くをかすめて離れていく瞬間に一度だけ onPass(位置, 近さ0〜1)（通過音）
      if (this.onPass && !b.passed) { const d2 = b.p.distanceToSquared(pp); if (d2 < E.passR * E.passR && _pd.copy(pp).sub(b.p).dot(b.v) < 0) { b.passed = true; this.onPass(b.p, 1 - Math.sqrt(d2) / E.passR); } }
    }
  }
}

/** 敵機1機 */
export class EnemyUnit {
  constructor(scene, T, seed) {
    this.model = buildEnemySuit(T); this.model.visible = false; scene.add(this.model);
    this.enemy = true; this.pos = this.model.position; this.r = ENEMY_R; this.alive = false;
    this.vel = new THREE.Vector3(); this.quat = new THREE.Quaternion(); this.prevQ = new THREE.Quaternion(); this.av = new THREE.Vector3();
    this.state = 'off'; this.t = 0; this.thr = 0.5; this.seed = seed;
    this.orbit = { r: 600, ph: 0, rate: 0.35, tilt: 0 }; this.fireT = 2; this.shots = 0;
    // [2026-12-12] 攻撃の予告：機体を包む赤い光と、射線の細い線
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(9, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.4, 0.3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.glow.visible = false; this.model.add(this.glow);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage));
    this.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(3, 0.35, 0.3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.line.visible = false; this.line.frustumCulled = false; scene.add(this.line);
    this.warnT = 0; this.dodge = null; this.dodgeCool = 0;
    // [2026-12-13] 軽い画質の目印（模型の子なので、模型が消えれば一緒に消える）
    this.mk = new THREE.Sprite(markMat()); this.mk.scale.setScalar(ENEMY_MARK.size); this.mk.renderOrder = 999; this.mk.frustumCulled = false;
    this.mk.visible = false; this.model.add(this.mk);
  }
  /** 予告の見た目。k：0〜1（0で消す）、aim：狙う点 */
  setWarn(k, aim) {
    const on = k > 0; this.glow.visible = on; this.line.visible = on && !!aim;
    if (!on) return;
    const pulse = 0.6 + 0.4 * Math.sin(performance.now() * 0.03);
    this.glow.material.opacity = 0.55 * k * pulse; this.glow.scale.setScalar(0.8 + 0.5 * k);
    if (aim) {
      _v.copy(aim).sub(this.pos); const L = Math.min(_v.length() + 200, CB.warnLineLen); _v.setLength(L).add(this.pos);
      const a = this.line.geometry.attributes.position.array; this.pos.toArray(a, 0); _v.toArray(a, 3); this.line.geometry.attributes.position.needsUpdate = true;
      this.line.material.opacity = 0.75 * k * pulse;
    }
  }
  spawn(pos, dir) {
    this.alive = true; this.hp = E.hp; this.state = 'launch'; this.t = 0; this.model.visible = true;
    this.pos.copy(pos); this.vel.copy(dir).multiplyScalar(260);
    this.quat.setFromRotationMatrix(_m.lookAt(_z, dir, _up)); this.prevQ.copy(this.quat);
  }
  despawn() { this.alive = false; this.state = 'off'; this.model.visible = false; this.setWarn(0); this.warnT = 0; this.shots = 0; this.dodge = null; }
  /** dest：向かう点、face：向く点（null なら進む向き）、vmax：速さの上限 */
  steer(dt, dest, refVel, vmax, face) {
    const d = dest.distanceTo(this.pos);
    const k = 1.6 + clamp(d / 200, 0, 5), c = 2 * Math.sqrt(k) * 0.9;
    _a.copy(dest).sub(this.pos).multiplyScalar(k).addScaledVector(_v2.copy(this.vel).sub(refVel), -c);
    const al = _a.length(); if (al > E.accel) _a.multiplyScalar(E.accel / al);
    this.vel.addScaledVector(_a, dt);
    const s = this.vel.length(); if (s > vmax) this.vel.multiplyScalar(vmax / s);
    this.pos.addScaledVector(this.vel, dt);
    const fwd = face ? _v.copy(face).sub(this.pos).normalize() : _v.copy(this.vel).normalize();
    if (fwd.lengthSq() > 0.5) { _q.setFromRotationMatrix(_m.lookAt(_z, fwd, _up)); this.quat.slerp(_q, 1 - Math.exp(-4 * dt)); }
    this.thr = damp(this.thr, clamp(0.35 + _a.length() / 500, 0.2, 1.3), 4, dt);
  }
  /** 毎フレームの見た目（向き・手足・噴射） */
  pose(dt) {
    this.model.quaternion.copy(this.quat);
    if (dt > 0) {
      _q.copy(this.prevQ).invert().multiply(this.quat);
      const ang = 2 * Math.acos(clamp(_q.w, -1, 1));
      if (ang > 1e-5) this.av.set(_q.x, _q.y, _q.z).normalize().multiplyScalar((_q.w < 0 ? -ang : ang) / dt); else this.av.set(0, 0, 0);
      this.prevQ.copy(this.quat);
    }
    poseMS(this.model, dt || 0.016, { mode: this.state === 'launch' ? 'launch' : 'fly', angVel: this.av, boost: this.thr > 1.05, brake: this.thr < 0.25, throttle: clamp(this.thr, 0, 1), speed: this.vel.length() });
  }
}

/** 3機の編隊 */
export class Squad {
  constructor(units) { this.units = units; this.state = 'off'; this.t = 0; }
  get alive() { return this.units.some(u => u.alive); }
  /** 艦の発進口 port（位置）から dir の向きへ、0.8秒おきに1機ずつ出す */
  launch(port, dir) {
    this.state = 'launch'; this.t = 0; this.port = port.clone(); this.dir = dir.clone().normalize();
    this.units.forEach((u, i) => { u.despawn(); u.launchAt = i * 0.8; u.slot = new THREE.Vector3(...E.slots[i]); });
  }
  update(dt, player, bolts, onFire) {
    if (this.state === 'off') return;
    this.t += dt;
    const lead = this.units.find(u => u.alive);
    for (const u of this.units) {
      u.mk.visible = ENEMY_MARK.on;
      if (u.state === 'off' && this.state === 'launch' && u.launchAt !== undefined && this.t >= u.launchAt) { u.spawn(this.port, this.dir); u.launchAt = undefined; }
      if (!u.alive) continue;
      u.t += dt;
      const dist = u.pos.distanceTo(player.pos);
      if (u.state === 'launch') {
        u.pos.addScaledVector(u.vel, dt); u.vel.addScaledVector(this.dir, 300 * dt);
        if (u.t > 1.6) u.state = 'form';
      } else if (u.state === 'form') {
        // 隊長は自機へまっすぐ、僚機は隊長の後ろの持ち場へ
        if (u === lead) { _v.copy(player.pos).sub(u.pos).setLength(Math.min(dist, 900)).add(u.pos); u.steer(dt, _v.clone(), _z, E.approach, null); }
        else { _v.copy(u.slot).applyQuaternion(lead.quat).add(lead.pos); u.steer(dt, _v.clone(), lead.vel, E.approach * 1.25, null); }
        if (dist < E.breakDist || (lead && lead.state === 'engage')) this._breakOut(u, player);
      } else if (u.state === 'engage') {
        // 自機のまわりの傾いた輪を回る点を追いかけ、顔は自機へ向ける
        const o = u.orbit; o.ph += o.rate * dt;
        _v.set(Math.cos(o.ph) * o.r, Math.sin(o.ph * 0.7) * o.r * 0.35, Math.sin(o.ph) * o.r).applyAxisAngle(_v2.set(1, 0, 0), o.tilt).add(player.pos);
        u.steer(dt, _v.clone(), player.vel, E.engage, player.pos);
        this._gun(u, dt, player, bolts, onFire, dist);
      } else if (u.state === 'run') {
        // [2026-12-12] すれ違い攻撃：自機の横をかすめて抜け、撃ちながら通り過ぎてから輪に戻る（旋回）
        u.t2 += dt;
        _v.copy(player.pos).addScaledVector(u.runDir, CB.runPast).add(u.runSide);
        u.steer(dt, _v.clone(), _z, CB.runSpeed, null);
        const ahead = _v2.copy(player.pos).sub(u.pos).dot(u.runDir) > 0;
        if (ahead) this._gun(u, dt, player, bolts, onFire, dist); else { u.setWarn(0); u.warnT = 0; u.shots = 0; }
        if (u.t2 > CB.runMax || (!ahead && u.pos.distanceTo(_v) < 150)) { this._breakOut(u, player); }
      }
      if (u.state === 'engage' || u.state === 'run') this._dodge(u, dt);
      u.pose(dt);
    }
    // すれ違い攻撃の順番：ときどき1機だけ輪を抜けて突っ込む
    if (this.runT === undefined) this.runT = rnd(CB.runEvery);
    const eng = this.units.filter(u => u.alive && u.state === 'engage');
    if (eng.length && !this.units.some(u => u.alive && u.state === 'run')) {
      this.runT -= dt;
      if (this.runT <= 0) {
        this.runT = rnd(CB.runEvery);
        const u = eng[Math.floor(Math.random() * eng.length)];
        u.state = 'run'; u.t2 = 0; u.runDir = player.pos.clone().sub(u.pos).normalize();
        u.runSide = new THREE.Vector3().crossVectors(u.runDir, _up); if (u.runSide.lengthSq() < 0.01) u.runSide.set(1, 0, 0);
        u.runSide.normalize().applyAxisAngle(u.runDir, Math.random() * Math.PI * 2).multiplyScalar(rnd(CB.runSide));
        u.fireT = CB.runFire + CB.warn; u.shots = 0; u.warnT = 0;
      }
    }
    if (this.state === 'launch' && this.units.every(u => u.launchAt === undefined)) this.state = 'flying';
    if (this.state === 'flying' && !this.alive) this.state = 'off';
  }
  /** 射撃：3発の連射を2.6〜4.2秒おき。1発目の前に CB.warn 秒の予告（赤い光と射線）を必ず出す */
  _gun(u, dt, player, bolts, onFire, dist) {
    u.fireT -= dt;
    const inRange = dist < E.fireRange;
    const aim = _a.copy(player.pos).addScaledVector(player.vel, (dist / E.boltSpeed) * E.lead);
    if (u.shots === 0) {
      if (inRange && u.fireT <= CB.warn) u.warnT += dt; else u.warnT = Math.max(0, u.warnT - dt * 2);
      u.setWarn(clamp(u.warnT / CB.warn, 0, 1), aim);
      if (u.warnT < CB.warn) { if (u.fireT < 0) u.fireT = 0; return; }
    } else u.setWarn(1, aim);
    if (u.fireT <= 0 && inRange) {
      _v.copy(aim).sub(u.pos).normalize();
      jitter(_v, E.spread);
      _v2.set(0, 0, -1).applyQuaternion(u.quat);
      if (_v.dot(_v2) > 0.8) {
        bolts.fire(_v2.copy(u.pos).addScaledVector(_v, 12), _v); if (onFire) onFire(u);
        u.shots++;
        if (u.shots < E.burst) u.fireT = E.burstGap; else { u.shots = 0; u.warnT = 0; u.setWarn(0); u.fireT = rnd(E.reload); }
      } else u.fireT = 0.1;
    }
  }
  /** [2026-12-12] 回避：追尾しない自機の弾が当たりそうなら、たまに少し遅れて横へ滑る */
  _dodge(u, dt) {
    u.dodgeCool = Math.max(0, u.dodgeCool - dt);
    if (u.dodge) {
      const d = u.dodge;
      if (d.wait > 0) { d.wait -= dt; return; }
      const step = Math.min(dt, d.left); d.left -= step;
      u.pos.addScaledVector(d.dir, (CB.dodgeDist / CB.dodgeTime) * step);
      if (d.left <= 0) u.dodge = null;
      return;
    }
    if (u.dodgeCool > 0 || !this.threats) return;
    for (const n of this.threats) {
      if (!n.on) continue;
      _v.copy(u.pos).sub(n.p); const vv = n.v.lengthSq(); if (vv < 1) continue;
      const tc = _v.dot(n.v) / vv; if (tc <= 0 || tc > CB.dodgeLook) continue;
      _v2.copy(n.p).addScaledVector(n.v, tc).sub(u.pos); if (_v2.length() > CB.dodgeMiss) continue;
      u.dodgeCool = CB.dodgeCool;   // 当たりそうな弾1回につき1度だけ判定
      if (Math.random() < CB.dodgeChance) {
        const dir = new THREE.Vector3().crossVectors(n.v, _up); if (dir.lengthSq() < 1) dir.set(1, 0, 0);
        dir.normalize().applyAxisAngle(_pd.copy(n.v).normalize(), Math.random() * Math.PI * 2);
        u.dodge = { wait: CB.dodgeDelay, left: CB.dodgeTime, dir };
      }
      return;
    }
  }
  _breakOut(u, player) {
    u.state = 'engage';
    const i = this.units.indexOf(u), o = u.orbit;
    _v.copy(u.pos).sub(player.pos);
    o.ph = Math.atan2(_v.z, _v.x); o.r = E.orbitR[0] + (E.orbitR[1] - E.orbitR[0]) * ((i * 0.37 + u.seed * 0.13) % 1);
    o.rate = (i % 2 ? -1 : 1) * (0.28 + 0.08 * i); o.tilt = (i - 1) * 0.5; u.fireT = 1.2 + i * 0.7 + CB.warn; u.shots = 0; u.warnT = 0;
  }
}

// ---------------------------------------------------------------- 待機する敵艦隊と発艦（2026-12-12）
// 戦場跡のさらに奥（泊地から約11.5km、右後ろ）に、敵艦3隻が泊地のほうを向いて止まっている（待機型）。
// 自機が艦隊から FLEET.wake 以内に入ると、近い艦から3機編隊が発艦。同時に出る編隊は2つまで。
// 全滅させた艦は FLEET.cool 秒たつとまた出せる。自機が FLEET.recall より遠くへ離れたら、残った敵は艦へ帰る（消える）。
// 艦は壊れない構造物として箱庭に置く（当たり判定あり、keep）。艦の向きは −Z（泊地の方）。
export const FLEET = {
  center: [5200, 200, 10500],
  ships: [[-750, 0, 0], [0, 140, -450], [750, -90, 120]],
  wake: 4500, recall: 9500, maxSquads: 2, cool: 30,
};
const L = 360;   // 艦の長さ(m)
function shipMats() {
  return {
    hull: new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.55, metalness: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.7, metalness: 0.4 }),
    rust: new THREE.MeshStandardMaterial({ color: 0x6a2a20, roughness: 0.6, metalness: 0.3 }),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.5, 0.25) }),
    bay: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.55, 0.3) }),
  };
}
let _shipM = null;
/** 敵艦1隻（箱だけでできた角ばった艦。原点は艦の中心、前は −Z）。boxes は当たり判定（向きは軸にそろえたまま） */
export function buildEnemyShip(label) {
  const M = _shipM || (_shipM = shipMats());
  const group = new THREE.Group(), boxes = [];
  const lamps = []; // [CINE G23]
  const box = (mat, w, h, d, x, y, z, solid = true) => {
    const useMat = mat === M.lamp ? mat.clone() : mat; // [CINE G23]
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), useMat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = useMat.type !== 'MeshBasicMaterial'; group.add(m);
    if (mat === M.lamp) lamps.push({ m, mat: useMat, z }); // [CINE G23]
    if (solid) boxes.push({ b: [x - w / 2, y - h / 2, z - d / 2, x + w / 2, y + h / 2, z + d / 2] });
    return m;
  };
  box(M.hull, 70, 46, L * 0.72, 0, 0, 30);                 // 背骨の胴
  box(M.hull, 50, 34, 90, 0, -4, -L * 0.36 - 20);          // 前の胴（発進口が開く）
  box(M.dark, 34, 22, 6, 0, -6, -L / 2 - 18, false);       // 発進口の暗い穴
  box(M.bay, 30, 2, 4, 0, -17, -L / 2 - 20, false);        // 発進口の誘導灯
  box(M.bay, 30, 2, 4, 0, 5, -L / 2 - 20, false);
  for (const s of [-1, 1]) {
    box(M.hull, 34, 30, 200, s * 62, -10, 60);              // 横の張り出し（機関）
    box(M.rust, 6, 32, 140, s * 80, -10, 40);               // 錆色の帯
    box(M.dark, 26, 22, 20, s * 62, -10, 170, false);       // 噴射口
    box(M.lamp, 3, 3, 3, s * 82, 8, -40, false);            // 赤い航行灯
  }
  box(M.hull, 26, 60, 70, 0, 52, 70);                      // 艦橋の塔
  box(M.lamp, 22, 3, 2, 0, 70, 34, false);                 // 艦橋の窓（赤）
  box(M.rust, 6, 40, 50, 0, 100, 90);                      // 背びれ
  box(M.dark, 90, 10, 40, 0, -30, 120);                    // 腹の板
  lamps.sort((a, b) => b.z - a.z); // [CINE G23] stern (+Z) to bow (-Z)
  return { group, boxes, lamps, label, port: new THREE.Vector3(0, -6, -L / 2 - 24) }; // [CINE G23]
}

/** 艦隊（艦3隻と、それぞれの編隊） */
export class EnemyFleet {
  /** world：Hakoniwa（艦を壊れない構造物として置く）、scene・T：敵機の模型用 */
  constructor(scene, T, world) {
    this.active = false; this.ships = []; this.squads = []; this.bolts = new Bolts(scene); this.c = new THREE.Vector3(...FLEET.center);
    this.hold = false; this._lampShipIdx = 0; this._lampOffCol = new THREE.Color(0.06, 0.01, 0.01); this._lampOnCol = new THREE.Color(4, 0.5, 0.25); // [CINE G23]
    FLEET.ships.forEach((o, i) => {
      const own = buildEnemyShip(`敵艦隊 ${i + 1}番艦`);
      const c = [FLEET.center[0] + o[0], FLEET.center[1] + o[1], FLEET.center[2] + o[2]];
      if (world) world.addPart('enemy_ship_' + i, own, c, { free: true, nowarp: true });   // [2026-12-13] 極太レーザーで壊せる（keep を外した）
      else { own.group.position.set(...c); scene.add(own.group); }
      const port = own.port.clone().add(own.group.position);   // 艦は回さないので、位置を足すだけ
      const squad = new Squad([0, 1, 2].map(k => new EnemyUnit(scene, T, i * 3 + k + 1)));
      squad.ship = i; squad.cool = 0;
      this.ships.push({ own, port, dir: new THREE.Vector3(0, 0, -1), n0: own.boxes.length, sunk: false }); this.squads.push(squad);
    });
  }
  /** 撃てる相手（ミサイル・レーザーからは { pos, r, alive } に見える） */
  get list() { return this.squads.flatMap(s => s.units); }
  get flying() { return this.squads.filter(s => s.state !== 'off').length; }
  kill(u) { u.despawn(); }
  setActive(on) { this.active = on; if (!on) this.reset(); }
  reset() { for (const s of this.squads) { s.state = 'off'; s.cool = 0; s.units.forEach(u => u.despawn()); } this.bolts.clear(); this.hold = false; this.lampsReset(); } // [CINE G23]
  lampsOff(shipIdx) { // [CINE G23]
    if (shipIdx !== undefined) this._lampShipIdx = shipIdx; // [CINE G23]
    for (let i = 0; i < this.ships.length; i++) { const ls = this.ships[i].own.lamps; if (!ls) continue; for (let j = 0; j < ls.length; j++) ls[j].mat.color.copy(this._lampOffCol); } // [CINE G23]
  } // [CINE G23]
  lampOn(k, shipIdx) { // [CINE G23]
    const sh = this.ships[shipIdx !== undefined ? shipIdx : this._lampShipIdx]; // [CINE G23]
    if (!sh || !sh.own || !sh.own.lamps) return 0; // [CINE G23]
    const ls = sh.own.lamps, n = ls.length, lit = Math.floor(clamp(k, 0, 1) * n + 1e-6); // [CINE G23]
    for (let i = 0; i < n; i++) ls[i].mat.color.copy(i < lit ? this._lampOnCol : this._lampOffCol); // [CINE G23]
    return lit; // [CINE G23]
  } // [CINE G23]
  lampsReset() { // [CINE G23]
    for (let i = 0; i < this.ships.length; i++) { const ls = this.ships[i].own.lamps; if (!ls) continue; for (let j = 0; j < ls.length; j++) ls[j].mat.color.copy(this._lampOnCol); } // [CINE G23]
  } // [CINE G23]
  /**
   * player：自機、pr：自機の半径、onHit(点)：敵の弾が当たった、onLaunch(艦の番号)：発艦した
   * 戻り値：いま飛んでいる敵機の数
   */
  update(dt, player, pr, onHit, onLaunch) {
    if (!this.active) { return 0; }
    // [2026-12-13] 艦の箱が4割を切ったら撃沈：その艦からは発艦しない（onSunk(艦の番号, 艦の中心) を1回呼ぶ）。出撃し直すと艦は戻る（world.restoreAll）
    this.ships.forEach((sh, i) => {
      const sunk = sh.own.boxes.length < sh.n0 * 0.4;
      if (sunk && !sh.sunk && this.onSunk) this.onSunk(i, sh.port);
      sh.sunk = sunk;
    });
    const dFleet = player.pos.distanceTo(this.c);
    for (const s of this.squads) {
      if (s.state === 'off' && s.cool > 0) s.cool -= dt;
      if (s.state !== 'off' && dFleet > FLEET.recall) { s.state = 'off'; s.units.forEach(u => u.despawn()); }
    }
    if (!this.hold && dFleet < FLEET.wake && this.flying < FLEET.maxSquads) { // [CINE G23]
      const ready = this.squads.filter(s => s.state === 'off' && s.cool <= 0 && !this.ships[s.ship].sunk)
        .sort((a, b) => this.ships[a.ship].port.distanceTo(player.pos) - this.ships[b.ship].port.distanceTo(player.pos));
      const s = ready[0];
      if (s) { const sh = this.ships[s.ship]; s.launch(sh.port, sh.dir); s.cool = FLEET.cool; s.launched = true; if (onLaunch) onLaunch(s.ship); }
    }
    let n = 0;
    for (const s of this.squads) {
      const was = s.state;
      s.threats = this.threats; s.update(dt, player, this.bolts);
      if (was !== 'off' && s.state === 'off') s.cool = FLEET.cool;   // 全滅したら、しばらく出さない
      n += s.units.filter(u => u.alive).length;
    }
    this.bolts.update(dt, player.pos, pr, onHit);
    return n;
  }
}

// ---------------------------------------------------------------- 僚機の武器（2026-12-12）
// 僚機（ハル＝青、リン＝赤）は隊形を保ったまま、手持ちのライフルで近くの敵機を撃つ（1.8〜2.6秒おき、先読みつき）。
// 当たると敵の hp を1減らし、0で撃墜（onKill(敵, 撃った僚機)）。自機の弾と違い、4発で1機。
const _s = new THREE.Vector3();
function segDist2(p, a, b) { _s.copy(b).sub(a); const l2 = _s.lengthSq() || 1; const t = clamp(_v.copy(p).sub(a).dot(_s) / l2, 0, 1); return _v.copy(a).addScaledVector(_s, t).distanceToSquared(p); }
export const WG = { range: 1800, reload: [2.4, 3.4], spread: 0.012, speed: 1500, hitR: ENEMY_R + 4, colors: { L2: new THREE.Color(0.6, 1.4, 4.5) } }; // [G8] L3（リン）は狙撃ビームへ移行
export class WingGuns {
  constructor(scene) {
    this.pools = {}; for (const k in WG.colors) this.pools[k] = new Bolts(scene, 16, WG.colors[k], WG.speed);
    this.t = {};
  }
  clear() { for (const k in this.pools) this.pools[k].clear(); }
  /** wing：Wingman の配列、foes：敵機（alive のもの）、onKill(敵, 僚機) */
  update(dt, wing, foes, onKill) {
    for (const w of wing) {
      if (w.role === 'rin') continue; // [G8] リンは RinSniper が担当
      const pool = this.pools[w.name]; if (!pool) continue;
      this.t[w.name] = (this.t[w.name] ?? 1) - dt;
      if (w.state !== 'formation' || w.avoid || this.t[w.name] > 0) continue;
      let best = null, bd = WG.range;
      for (const f of foes) { if (!f.alive || f.state === 'launch') continue; const d = f.pos.distanceTo(w.pos); if (d < bd) { bd = d; best = f; } }
      if (!best) { this.t[w.name] = 0.3; continue; }
      const muzzle = (w.model.userData.J.rifle || w.model).getWorldPosition(_v2);
      _v.copy(best.pos).addScaledVector(best.vel, bd / WG.speed).sub(muzzle).normalize(); jitter(_v, WG.spread);
      const b = pool.fire(muzzle, _v); if (b) b.from = w;
      this.t[w.name] = WG.reload[0] + Math.random() * (WG.reload[1] - WG.reload[0]);
    }
    for (const k in this.pools) for (const b of this.pools[k].list) {
      if (!b.on) continue;
      b.life -= dt; _a.copy(b.p); b.p.addScaledVector(b.v, dt);   // _a：動く前の位置（速い弾のすり抜け防止に線分で判定）
      if (b.life <= 0) { b.on = false; b.m.visible = false; continue; }
      for (const f of foes) {
        if (!f.alive || segDist2(f.pos, _a, b.p) > WG.hitR * WG.hitR) continue;
        b.on = false; b.m.visible = false; f.hp--; if (f.hp <= 0) onKill(f, b.from); break;
      }
    }
  }
}
