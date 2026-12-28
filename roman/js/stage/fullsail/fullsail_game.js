// fullsail_game.js — FULL SAIL の遊び。StageHost の上で動く（飛行・視点・武器・照準・HUD・僚機は本体のまま）。
// 流れ：0 係留中の帆船へ → 1 帆を引く（帆の端が機体について来る。艦のまわりを飛ぶと直径12kmの帆が1枚ずつ開き、先の帆柱が立ち上がる。
//       帆柱の金具を撃つと、帆がそこまで一気に走る） → 2 太陽の光が帆に満ち、ドックが開く → 3 船首の先で待つと、艦が帆ごと通りすぎていく
//       → 4 月へ向かう帆船を見送る。失敗は無く、何もしなくても時間で先へ進む。
import { FS } from './fullsail_config.js';
import { Rig, mastPoint } from './fullsail_rig.js';

const EMPTY = Object.freeze([]), N = FS.n, STEP = Math.PI * 2 / N, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const wrap = (x) => x - Math.PI * 2 * Math.round(x / (Math.PI * 2));
const swing = (x) => { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3) * (1 - 0.9 * x * Math.sin(x * 5)); };   // 立ち上がりの最後に少しゆれる

export class FullsailGame {
  constructor(ctx, { group, frame, ship, docks, world }) {
    this.ctx = ctx; this.group = group; this.frame = frame; this.ship = ship; this.docks = docks; this.world = world; const T = this.THREE = ctx.THREE, v = () => new T.Vector3();
    this.base = ctx.base || v(); this.phase = 0; this.t = 0; this.time = 0; this.done = false; this._started = false;
    this._w = v(); this._p = v(); this._vel = v(); this._a = v(); this._b = v(); this._c = v(); this._cl = v(); this._out = v(); this._ro = { normal: v(), point: v() };
    this.qi = frame.quaternion.clone().invert(); const sun = new T.Vector3(0.5, 0.15, 0.85).normalize().applyQuaternion(this.qi);   // space.js の太陽の向き
    this.rig = new Rig(T, { phone: !ctx.pc, sun }); this.front = 0; this.dash = 0; this.byHand = 0; this.shots = 0; this.raise = new Array(N).fill(-1); this.travel = 0; this.v = 0; this.live = [];
    this.grip = { k: 0, pos: v(), localPos: v(), vel: v(), r: FS.shotR, alive: false, stage: true, notFoe: true, rin: false, kind: 'grip' };
    ship.position.set(0, 0, 0); docks.forEach(d => d.position.set(0, 0, 0));
  }
  get foes() { return this.live; }
  get rinFoes() { return EMPTY; }
  get props() { return null; }
  /** 広がった帆の面積（平方km） */
  get area() { const R = (FS.r0 + FS.mast) / 1000, r = FS.r0 / 1000; return (0.5 * Math.sin(STEP) * (R * R - r * r) + FS.cloth.petal / 1000 * R * Math.sin(STEP / 2) * 2 / 3 * 2) * Math.min(N, this.front); }

  start() {
    if (this._started) return; this._started = true; this.ship.add(this.rig.group);
    const sp = this.ctx.space; if (sp && sp.tint) sp.tint(0xb8c4e8, 0.18);
  }
  /** 開発用：?stagephase=N で途中から（帆は7枚開いたことにする） */
  jump(n) { const k = clamp(n | 0, 0, 4); if (!k) return; if (k > 1) { this.byHand = N; this._openAll(); this._go(2); } if (k !== 2) this._go(k); if (k > 2) { this.t = 0; this.rig.u.uFill.value = 1; this.fillT = 99; } if (k === 4) this.travel = 9000; }
  _openAll() { for (let i = 0; i < N; i++) { this.raise[i] = 1; this.rig.setMast(i, FS.raised); this.rig.u.uLat.value[i] = Math.min(this.rig.u.uLat.value[i], this.time - 5); } this.front = N; }
  _go(k) {
    this.phase = k; this.t = 0; const s = this.ctx.sfx;
    if (k === 1) { this._raise(0); this._raise(1); }
    if (k === 2) { this.fillT = 0; this._drop(); this.result = { sails: this.byHand, shots: this.shots, rank: FS.ranks.find(r => this.byHand >= r[0])[1] }; for (let i = 0; i < N; i++) this._raise(i, false); }
    if (k === 3) { if (s && s.catapult) s.catapult(); this._boom(1.3); if (this.ctx.shake) this.ctx.shake(0.4); this._dx = null; }
    if (k === 4 && s && s.success) s.success(880);
  }

  // ---- 音と動き
  _boom(k) { const s = this.ctx.sfx; if (s && s.explosion) s.explosion(k); }
  _chord(k) { const s = this.ctx.sfx, n = FS.notes; if (s && s.beep) { s.beep(n[k % 7], 1.1, 0.06); s.beep(n[k % 7] * 1.5, 1.4, 0.04); s.beep(n[k % 7] / 2, 1.2, 0.06); } }
  _raise(k, sound = true) { k %= N; if (this.raise[k] >= 0) return; this.raise[k] = 0; const s = this.ctx.sfx; if (sound && s && s.clunk) s.clunk(); }
  _drop() { this.grip.alive = false; this.live.length = 0; }
  /** 本体の武器が金具に当たったとき（どの武器でもここへ来る）：帆がそこまで一気に走る */
  kill(g) {
    if (!g || !g.alive || this.phase !== 1) return false; this._drop(); this.shots++; this.dash = g.k; const s = this.ctx.sfx; if (s) { if (s.whoosh) s.whoosh(0, 1); if (s.boostKick) s.boostKick(); }
    this._raise(g.k + 1); return true;
  }
  _toHull(p, out) { return out.copy(p).sub(this.ship.position).divideScalar(FS.scale); }
  beamClip(P, D, L) {
    if (this.phase >= 2) return L; const S = FS.scale; this._a.copy(P).applyQuaternion(this.qi).divideScalar(S); this._b.copy(D).applyQuaternion(this.qi);
    const l = this.world.collider.ray(this._a, this._b, L / S, this._ro); return typeof l === 'number' && l * S < L ? l * S : L;
  }
  beam() { return 0; }

  update(dt) {
    if (this.done) return 'done'; if (!(dt > 0)) return 'run';
    const ctx = this.ctx, pl = ctx.player, cam = ctx.camera, u = this.rig.u; this.time += dt; this.t += dt;
    if (pl && pl.pos) this._w.copy(pl.pos).sub(this.base).applyQuaternion(this.qi); else this._w.set(...FS.spawn);
    if (pl && pl.vel) this._vel.copy(pl.vel).applyQuaternion(this.qi); else this._vel.set(0, 0, 0);
    if (ctx.fogRange) ctx.fogRange(FS.fog.near, FS.fog.far, FS.fog.color);
    for (let i = 0; i < N; i++) if (this.raise[i] >= 0 && this.raise[i] < 1) { this.raise[i] = Math.min(1, this.raise[i] + dt / FS.raiseSec); this.rig.setMast(i, FS.fold + (FS.raised - FS.fold) * swing(this.raise[i])); }
    this._p.copy(this._w).sub(this.ship.position); this._phase(dt); this.ship.position.x = this.travel; this._p.copy(this._w).sub(this.ship.position);   // _p：艦から見た機体
    this._collide(pl, dt);
    if (cam && cam.position) this._cl.copy(cam.position).sub(this.base).applyQuaternion(this.qi).sub(this.ship.position); else this._cl.copy(this._p);
    u.uT.value = this.time; u.uFront.value = this.front; u.uShip.value.copy(this._p); u.uEye.value.copy(this._cl); u.uGold.value = clamp(this.front / N * 0.6 + u.uFill.value * 0.4, 0, 1);
    if (cam && cam.projectionMatrix && typeof innerHeight !== 'undefined') u.uPx.value = innerHeight * 0.5 * cam.projectionMatrix.elements[5];
    this._draw(cam); this._hud(); return this.done ? 'done' : 'run';
  }

  _phase(dt) {
    const P = this.phase, u = this.rig.u, H = FS.haul;
    if (P === 0) { this._startPoint(this._a); if (this._a.distanceTo(this._p) < FS.startDist || this.t > FS.approachSec) this._go(1); }
    else if (P === 1) this._haul(dt);
    if (this.phase >= 2) {
      this.fillT += dt; if (this.front < N) this._advance(H.auto * dt, false);
      if (this.front >= N) this._fill = (this._fill || 0) + dt; const f = this._fill || 0;
      if (this.phase === 2 && f > 0 && !this._waved) { this._waved = true; this._boom(0.9); this._chord(4); if (this.ctx.sfx && this.ctx.sfx.success) this.ctx.sfx.success(1040); }
      u.uWave.value = f > 0 ? 300 + f * 1500 : 0; u.uFill.value = Math.max(u.uFill.value, ease(f / FS.fillSec));
      this.docks.forEach((d, i) => { d.position.z = (i ? 1 : -1) * FS.dockOpen * ease((f - 1) / 9); });
    }
    if (P === 2) { this._meet(this._a); if (this._fill > FS.fillSec && (this._a.distanceTo(this._w) < FS.meetDist || this.t > FS.fillMax)) this._go(3); }
    else if (P === 3) {
      const S = FS.sail; this.v = Math.min(S.v + clamp(this._vel.x, 0, 300) * 0.7, this.v + S.acc * dt); this.travel += this.v * dt;
      const dx = this._w.x - this.travel - FS.hubX; if (this._dx != null && this._dx > 250 && dx <= 250 && !this._passed) { this._passed = true; this._boom(1.5); if (this.ctx.shake) this.ctx.shake(0.55); if (this.ctx.sfx && this.ctx.sfx.whoosh) this.ctx.sfx.whoosh(0, 1); } this._dx = dx;
      if (this._w.x < this.travel - 2000 - FS.sail.pass || this.t > S.maxSec) this._go(4);
    } else if (P === 4) {
      const S = FS.sail; this.v = Math.min(S.farV, this.v + S.farAcc * dt); this.travel = Math.min(Math.max(this.travel, this._w.x + S.farMax), this.travel + this.v * dt);
      if (this.t > FS.byeSec) { this.done = true; this.ctx.end('clear'); }
    }
  }
  _startPoint(o) { return o.set(FS.hubX + FS.planeX, Math.cos(FS.theta0) * FS.gripR, Math.sin(FS.theta0) * FS.gripR); }
  _meet(o) { const r = Math.hypot(this._w.y, this._w.z) || 1; return o.set(FS.meet[0], this._w.y / r * FS.meet[1], this._w.z / r * FS.meet[1]); }

  /** 帆の端を d 枚ぶん進める。先の帆柱が立っていなければ、その手前で待つ */
  _advance(d, hand) {
    const k = Math.min(N - 1, Math.floor(this.front + 1e-6)), up = this.raise[(k + 1) % N], lim = up >= 0.8 ? k + 1 : k + Math.max(0, Math.min(0.75, up)); this.front = Math.max(this.front, Math.min(lim, this.front + d));
    if (this.front >= k + 1 - 1e-6 && this.rig.u.uLat.value[k] > this.time) {   // 張った
      this.front = k + 1; this.rig.u.uLat.value[k] = this.time; if (hand) this.byHand++; const s = this.ctx.sfx; this._chord(k); if (s && s.impact) s.impact(0.55); if (this.ctx.shake) this.ctx.shake(0.18);
      if (this.phase === 1 && k + 2 <= N) this._raise(k + 2);
    }
  }
  _haul(dt) {
    const H = FS.haul, p = this._p, r = Math.hypot(p.y, p.z), th = Math.atan2(p.z, p.y), d = wrap(FS.theta0 - this.front * STEP - th) / STEP;   // d：機体が帆の端より何枚先にいるか
    this.pull = r > H.rMin && r < H.rMax && Math.abs(p.x - FS.hubX) < H.xMax && d > -H.behind && d < H.ahead; this.lag = d;
    let go = 0; if (this.pull) go = clamp((d * STEP + H.lead) / STEP, 0, H.rate * dt);
    if (this.dash > this.front) go = Math.max(go, H.dash * dt); if (go > 0) this._advance(go, true);
    // 先の金具：機体から近い1つだけ
    const k = Math.floor(this.front + 1e-6) + 1, g = this.grip;
    if (!g.alive && k <= N && this.dash < k && this.raise[k % N] >= 0.85 && this.pull) { g.alive = true; g.k = k; this.live[0] = g; }
    if (g.alive) { if (g.k <= this.front + 0.02) this._drop(); else { mastPoint(g.localPos, g.k, FS.gripR - FS.r0, this.rig.u.uA.value[g.k % N]); g.localPos.x -= 80; g.pos.copy(g.localPos).applyQuaternion(this.frame.quaternion).add(this.base); } }
    if (this.front >= N || this.t > FS.haulSec) this._go(2);
  }

  /** 艦とドックは DRYDOCK の当たりをそのまま使う（傷つかない）。動き出した後は、艦だけを太い棒として押し出す */
  _collide(pl, dt) {
    if (!pl || !pl.pos || !pl.vel) return; const S = FS.scale, W = this.world;
    if (this.phase < 2) {
      this._toHull(this._w, this._a); W.updateColliderCulling(this._a); W.collider.update(dt); if (!W.collider.push(this._a, 6.5 / S, this._out)) return;
      const g = S / Math.max(dt, 1 / 120); this._out.applyQuaternion(this.frame.quaternion); if (this.ctx.push) this.ctx.push(this._out.x * g, this._out.y * g, this._out.z * g); return;
    }
    const p = this._p, r = Math.hypot(p.y, p.z), R = 300; if (p.x < -2050 || p.x > 2050 || r >= R) return;
    this._out.set(0, r > 1 ? p.y / r : 1, r > 1 ? p.z / r : 0).multiplyScalar(Math.min(R - r, 260 * dt)); this._w.add(this._out); this._p.add(this._out); pl.pos.add(this._out.applyQuaternion(this.frame.quaternion));
  }

  _draw(cam) {
    const R = this.rig, g = this.grip, on = this.phase === 1; R.clasp.visible = on && g.alive;
    if (g.alive) { R.clasp.position.copy(g.localPos); R.clasp.lookAt(this._a.copy(this._w).applyQuaternion(this.frame.quaternion).add(this.group.getWorldPosition(this._b))); const b = 0.5 + 0.5 * Math.sin(this.time * 6); R.claspMat.color.setRGB(1.2 + 1.6 * b, 0.95 + 0.9 * b, 0.45 + 0.35 * b); R.clasp.scale.setScalar(1 + 0.12 * b); }
    if (on && this.pull && this.front < N) {   // 引き綱：機体の下から帆の端へ
      this._a.set(0, -5, -8); if (cam && cam.quaternion) this._a.applyQuaternion(cam.quaternion); this._a.applyQuaternion(this.qi).add(this._cl); R.frontPoint(this._b, Math.hypot(this._p.y, this._p.z)); R.setTow(this._a, this._b);
    } else R.tow.visible = false;
  }

  _hud() {
    const { marker: mk, bar } = this.ctx; if (!mk || !bar || this.done) return;
    if (!this._barAt && typeof document !== 'undefined') { const el = document.querySelector('#hud .stage-bar'); if (el) { el.style.top = '19%'; el.style.whiteSpace = 'nowrap'; this._barAt = true; } }   // 方位の目盛りと重ならない高さへ（PERIHELION と同じ方法）
    const P = this.phase, mark = (o, l) => mk.set(this._c.copy(o).applyQuaternion(this.frame.quaternion), l), km = Math.round(this.area);
    if (P === 0) { mark(this._startPoint(this._a), '帆の端'); bar.set(0, '月へ発つ帆船　帆の端をつかみに行く'); }
    else if (P === 1) {
      if (this.grip.alive) mark(this.grip.localPos, '帆柱の金具'); else mark(mastPoint(this._a, Math.min(N, Math.floor(this.front) + 1), FS.gripR - FS.r0, FS.raised).setX(FS.hubX + FS.planeX), '次の帆柱');
      const left = Math.max(0, Math.ceil(FS.haulSec - this.t));
      bar.set(this.front / N, !this.pull ? '帆の端へ戻る' : this.t < 9 ? '船のまわりを飛ぶと、帆がついて来る' : this.t < 17 ? '先の金具を撃つと、帆が一気に走る' : `帆 ${Math.floor(this.front)}/${N}　${km}km²　残り${left}秒`);
    } else if (P === 2) { mark(this._meet(this._a), '船首の先'); bar.set(clamp((this._fill || 0) / FS.fillSec, 0, 1), this.t < 6 ? `帆に光が満ちる　${km}km²` : '船首の先へ出る'); }
    else if (P === 3) { mark(this._a.set(this.travel + FS.hubX, 0, 0), '帆船'); bar.set(clamp(this.t / 24, 0, 1), this._passed ? '出航' : 'ふり返って、帆船を迎える'); }
    else { mark(this._a.set(this.travel + FS.hubX, 0, 0), '帆船'); bar.set(this.result.sails / N, this.t < 5 ? '月へ向かう帆船を見送る' : `引いた帆 ${this.result.sails}/${N}　金具 ${this.result.shots}　${this.result.rank}`); }
  }

  /** 自動操縦（撮影モード）の道しるべ：帆の端の少し先を、同じ高さで回る → 船首の先へ */
  aiRoute(x, y, z, ahead, out) {
    const p = this._a.set(x, y, z).applyQuaternion(this.qi), g = this._b;
    if (this.phase === 0) this._startPoint(g);
    else if (this.phase === 1) { const a = Math.atan2(p.z, p.y) - 0.35; g.set(FS.hubX + FS.planeX, Math.cos(a) * FS.gripR, Math.sin(a) * FS.gripR); }
    else if (this.phase === 2) this._meet(g); else g.set(this.travel + FS.hubX, p.y, p.z);
    g.sub(p); if (g.length() > ahead) g.setLength(ahead); out.copy(g.add(p)).applyQuaternion(this.frame.quaternion); return out;
  }
  particleCount() { return this.rig.motes.geometry.attributes.position.count; }
  dispose() { if (this._disposed) return; this._disposed = true; this._drop(); this.rig.dispose(); this.ship.position.set(0, 0, 0); this.docks.forEach(d => d.position.set(0, 0, 0)); }
}
