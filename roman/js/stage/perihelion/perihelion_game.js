// perihelion_game.js — PERIHELION の遊び。StageHost の上で動く（飛行・視点・武器・照準・HUD・僚機は本体のまま）。
// 流れ：0 彗星へ → 1 目覚め（低く飛んだ所・撃った所から、氷の結晶と光の脈が広がる。凍った噴き口を撃つと氷の柱が噴き上がる）
//       → 2 目覚めが核を走り抜け、尾が生まれる → 3 尾の中を下流へ → 4 ふり返ると、彗星に光の暈がかかる
// 起こした場所の色が、そのまま尾の色と明るさになる。失敗は無く、何もしなくても時間で先へ進む。
import { CONFIG } from '../comet/comet_config.js';
import { Ice, ASLEEP, surf, fib, crystalGeometry } from './perihelion_ice.js';
import { Tail } from './perihelion_tail.js';
import { PH } from './perihelion_config.js';

const EMPTY = Object.freeze([]), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

export class PerihelionGame {
  constructor(ctx, { group, world }) {
    this.ctx = ctx; this.group = group; this.world = world; const T = this.THREE = ctx.THREE, v = () => new T.Vector3();
    this.base = ctx.base || v(); this.phase = 0; this.t = 0; this.time = 0; this.done = false; this._started = false;
    this._p = v(); this._vel = v(); this._a = v(); this._b = v(); this._n = v(); this._s = v(); this._push = v(); this._ls = v(); this._lcam = { position: v() }; this._cam = { position: v(), quaternion: new T.Quaternion() };
    this.tail = world.tailDir; this.side = v().crossVectors(new T.Vector3(0, 1, 0), this.tail).normalize(); if (this.side.x < 0) this.side.negate(); this.up = v().crossVectors(this.side, this.tail).normalize(); if (this.up.y < 0) this.up.negate();
    this.hueAt = (p) => clamp((p.x * this.side.x + p.y * this.side.y + p.z * this.side.z) / (2300 * PH.scale) + 0.5, 0, 1);
    this.ice = new Ice(T, world, { phone: !ctx.pc, hueAt: this.hueAt }); this._buildVents();
    this.fx = new Tail(T, { phone: !ctx.pc, tailDir: this.tail, side: this.side, up: this.up, vents: this.vents });
    this.wakeT = 0; this.beamT = 0; this.noteT = 0; this.alt = 9999; this.opened = 0; this.front = -9999;
  }
  get foes() { return this.live; }
  get rinFoes() { return EMPTY; }
  get props() { return null; }

  _buildVents() {
    const T = this.THREE, V = PH.vents; this.vents = []; this.live = [];
    for (let i = 0; i < V.n; i++) {
      const at = new T.Vector3(), n = new T.Vector3(); surf(at.set(...fib(i, V.n)), at, n);
      const localPos = at.clone().addScaledVector(n, V.lift);
      const s = { i, at, n, hue: this.hueAt(at), localPos, pos: localPos.clone().add(this.base), vel: new T.Vector3(), r: V.r, alive: true, stage: true, notFoe: true, rin: false, kind: 'vent' };
      this.vents.push(s); this.live.push(s);
    }
    // 凍った噴き口：大きな結晶のつぼみ。中で光が脈打つ
    this.capGeo = crystalGeometry(T, 9, 12); this.capMat = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
    this.caps = new T.InstancedMesh(this.capGeo, this.capMat, V.n); this.caps.frustumCulled = false; this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._col = new T.Color(); this._c2 = new T.Color(); this._up = new T.Vector3(0, 1, 0);
    this._syncCaps();
  }
  _syncCaps() {
    this.vents.forEach((s, i) => {
      this._q.setFromUnitVectors(this._up, s.n); this._s.setScalar(s.alive ? PH.vents.look * 2.3 : 0); this._m.compose(s.at, this._q, this._s); this.caps.setMatrixAt(i, this._m);
      const k = s.hue * 6, a = Math.min(5, k | 0), b = 0.5 + 0.5 * Math.sin(this.time * 2.6 + i); this._col.setHex(PH.palette[a]).lerp(this._c2.setHex(PH.palette[a + 1]), k - a).multiplyScalar(0.25 + 0.95 * b * b); this.caps.setColorAt(i, this._col);
    });
    this.caps.instanceMatrix.needsUpdate = true; if (this.caps.instanceColor) this.caps.instanceColor.needsUpdate = true;
  }

  start() {
    if (this._started) return; this._started = true; this.group.add(this.ice.group, this.fx.group, this.caps);
    const sp = this.ctx.space; if (sp && sp.tint) sp.tint(0x9ab8ff, 0.12);
  }
  /** 開発用：?stagephase=N で途中から（起こした量は8割として見せる） */
  jump(n) { const k = clamp(n | 0, 0, 4); if (!k) return; if (k > 1) { for (const s of this.vents) if (s.i % 5) this._open(s, false); } this._go(k); }
  _go(k) {
    this.phase = k; this.t = 0;
    if (k >= 2) {
      if (!this.result) { this.result = { ratio: this.ice.ratio, opened: this.opened, rank: PH.ranks.find(r => this.ice.ratio >= r[0])[1] };   // ここで成績が決まる
        this.fx.u.uAmt.value = PH.palette.map((_, i) => PH.tail.minAmt + (1 - PH.tail.minAmt) * Math.sqrt(this.ice.zoneRatio(i))); this.live.length = 0; this.surge = 0; }
      if (k === 2) { this._boom(1.4); if (this.ctx.shake) this.ctx.shake(0.4); }
    }
    if (k === 4) { this._boom(0.7); const s = this.ctx.sfx; if (s && s.success) s.success(1040); }
  }

  // ---- 起こす
  _boom(k) { const s = this.ctx.sfx; if (s && s.explosion) s.explosion(k); }
  _note(p, vol = 0.035) {   // 起きた場所の色で高さが変わる、小さな音
    if (this.time - this.noteT < 0.15) return; this.noteT = this.time; const s = this.ctx.sfx, N = PH.notes; if (!s || !s.beep) return;
    this._k = ((this._k || 0) + 1) % 4; s.beep(N[Math.round(this.hueAt(p) * (N.length - 1))] * (this._k === 3 ? 2 : 1), 0.32, vol);
  }
  _wake(p, r) { const k = this.ice.wake(p, r, this.time, PH.wake.speed); if (k) this._note(p); return k; }
  _open(s, sound = true) {
    if (!s.alive) return false; s.alive = false; const i = this.live.indexOf(s); if (i >= 0) this.live.splice(i, 1);
    this.opened++; this.fx.open(s.i, this.time); this.ice.wake(s.at, PH.wake.vent, this.time, PH.wake.speed);
    if (sound) { this._boom(0.8); const a = this.ctx.sfx; if (a && a.success) a.success(1000); }
    return true;
  }
  /** 本体の武器が当たったとき（レーザー・ミサイル・拡散・光弾・光刃とも、ここへ来る） */
  kill(s) { return s ? this._open(s) : false; }
  beamClip(P, D, L) {
    const K = PH.scale;
    for (const [x, y, z, r0] of CONFIG.nucleus.spheres) { const r = r0 * K - 60, ox = P.x - x * K, oy = P.y - y * K, oz = P.z - z * K, b = ox * D.x + oy * D.y + oz * D.z, c = ox * ox + oy * oy + oz * oz - r * r, q = b * b - c; if (c < 0 || b > 0 || q < 0) continue; const t = -b - Math.sqrt(q); if (t >= 0 && t < L) L = t; }
    return L;
  }
  /** レーザーが核に当たった所も目を覚ます（離れた所から光の線を引ける） */
  beam(P, D, L, R, thin) {
    const l = this.beamClip(P, D, L + 60);
    if (l < L + 59 && this.phase === 1 && this.time - this.beamT >= PH.wake.beamEvery) { this.beamT = this.time; surf(this._a.copy(P).addScaledVector(D, l), this._b); this._wake(this._b, thin ? PH.wake.beamThin : PH.wake.beamThick); }
    return thin ? 0 : this.world.splitBigChunkBeam(this._ls.copy(P).divideScalar(PH.scale), D, l / PH.scale, R / PH.scale);   // 氷塊は拡大前の座標で持っている
  }
  _flyWake(p, vel, r1) {   // 機体の下と、その先
    const W = PH.wake; surf(p, this._b, this._n); const alt = p.length() - this._b.length(); if (alt > W.altMax) return alt;
    const r = r1 || W.rNear + (W.rFar - W.rNear) * clamp((alt - W.altMin) / (W.altMax - W.altMin), 0, 1); this._wake(this._b, r);
    if (vel && vel.lengthSq() > 900) { this._a.copy(vel).normalize().multiplyScalar(W.ahead).add(p); surf(this._a, this._b); if (this._b.distanceTo(p) < W.ahead + alt + 400) this._wake(this._b, r * 0.8); }
    return alt;
  }

  update(dt) {
    if (this.done) return 'done'; if (!(dt > 0)) return 'run';
    const ctx = this.ctx, pl = ctx.player, cam = ctx.camera, W = this.world; this.time += dt; this.t += dt;
    if (pl && pl.pos) this._p.copy(pl.pos).sub(this.base); else this._p.set(...PH.spawn); if (pl && pl.vel) this._vel.copy(pl.vel); else this._vel.set(0, 0, 0);
    if (cam && cam.position) { this._cam.position.copy(cam.position).sub(this.base); if (cam.quaternion) this._cam.quaternion.copy(cam.quaternion); } else this._cam.position.copy(this._p);
    if (ctx.fogRange) ctx.fogRange(PH.fog.near, PH.fog.far, PH.fog.color);
    W.dust.mesh.visible = true; W.dust.update(dt, this._cam, W.sunDir); W.chunks.update(dt, this._ls.copy(this._cam.position).divideScalar(PH.scale));
    this._collide(pl); this._phase(dt);
    this._syncCaps(); const u = this.ice.u; u.uT.value = this.time; this.fx.update(this.time); this._hud();
    return this.done ? 'done' : 'run';
  }
  /** 地表は壁ではなく、すべらせる（中へ入らない・傷つかない）。氷塊と人型の着地は COLD WAKE と同じ */
  _collide(pl) {
    const ctx = this.ctx; surf(this._p, this._b, this._n); this.alt = this._p.length() - this._b.length();
    if (!pl || !pl.pos) return;
    if (this.alt < PH.floor) {
      this._a.copy(this._p).normalize(); const k = PH.floor - this.alt; pl.pos.addScaledVector(this._a, k); this._p.addScaledVector(this._a, k); this.alt = PH.floor;
      if (pl.vel) { const d = pl.vel.dot(this._n); if (d < 0) { pl.vel.addScaledVector(this._n, -d); if (d < -60 && ctx.shake) ctx.shake(0.12); } }
    }
    if (pl.form === 'ms' && !pl.boosting && ctx.surface && this.alt < PH.floor + 6 && this._vel.length() < CONFIG.collide.standMaxRelSpeed) ctx.surface(this._b, this._n, null);
    if (this.world.chunks.push(this._ls.copy(this._p).divideScalar(PH.scale), CONFIG.collide.playerRadius / PH.scale, this._push) && ctx.push) { const g = CONFIG.collide.pushGain * PH.scale; ctx.push(this._push.x * g, this._push.y * g, this._push.z * g); }
  }
  _phase(dt) {
    const P = this.phase, F = this.fx.u;
    if (P === 0) { if (this.alt < PH.approachAlt || this.t > PH.approachSec) this._go(1); }
    else if (P === 1) {
      this.wakeT -= dt;
      if (this.wakeT <= 0) { this.wakeT = PH.wake.every; this._flyWake(this._p, this._vel); const w = this.ctx.wing, us = Array.isArray(w) ? w : w && w.units; if (us) for (const x of us) if (x && x.pos) this._flyWake(this._s.copy(x.pos).sub(this.base), null, PH.wake.wingR); }
      for (const s of this.vents) if (!s.alive && this.ctx.push) {   // 噴き上がる柱の中は、機体が押し上げられる
        this._a.copy(this._p).sub(s.at); const h = this._a.dot(s.n); if (h > 0 && h < 1300 && this._a.addScaledVector(s.n, -h).length() < PH.vents.pushR) this.ctx.push(s.n.x * PH.vents.push, s.n.y * PH.vents.push, s.n.z * PH.vents.push); }
      if (this.t > PH.awakenSec || this.ice.ratio >= PH.goal) this._go(2);
    }
    if (this.phase >= 2) {
      this.surge += dt; const g = this.surge;
      this.front = -3900 + 1250 * g; this.ice.u.uFront.value = this.front; this.ice.u.uPhase.value = 1 - ease((g - 6) / 2);
      if (this.front < 4400) { this._wavT = (this._wavT || 0) - dt; if (this._wavT <= 0) { this._wavT = 0.12; this._wakeFront(); } }   // 残りも目を覚ます
      for (const s of this.vents) if (s.alive && s.at.dot(this.tail) < this.front) { s.alive = false; this.fx.open(s.i, this.time); }
      F.uGrow.value = 1.12 * ease((g - 2.2) / PH.tail.growSec); if (this.phase === 4) F.uK.value = ease(this.t / 3.5);
    }
    if (P === 2) { if (this.t > PH.surgeSec) this._go(3); }
    else if (P === 3) { const al = this._p.dot(this.tail); if (this.t > PH.rideSec || al > PH.rideGoal) this._go(4); }
    else if (P === 4 && this.t > PH.haloSec) { this.done = true; this.ctx.end('clear'); }
  }
  _wakeFront() {
    const I = this.ice, f = this.front, a = this.tail, now = this.time; let k = 0;
    for (let i = 0; i < I.n; i++) if (I.t[i] === ASLEEP && I.pos[i * 3] * a.x + I.pos[i * 3 + 1] * a.y + I.pos[i * 3 + 2] * a.z < f) { I.t[i] = now; k++; }
    const p = I.sp.array; for (let i = 0; i < I.st.length; i++) if (I.st[i] > now && p[i * 3] * a.x + p[i * 3 + 1] * a.y + p[i * 3 + 2] * a.z < f) { I.st[i] = now; k++; }
    if (k) { I.aT.needsUpdate = I.sT.needsUpdate = true; this._note(this._s.copy(this.side).multiplyScalar(Math.sin(this.surge * 3) * 2600)); }
  }
  _hud() {
    const { marker: mk, bar } = this.ctx; if (!mk || !bar || this.done) return;
    if (!this._barAt && typeof document !== 'undefined') { const el = document.querySelector('#hud .stage-bar'); if (el) { el.style.top = '19%'; el.style.whiteSpace = 'nowrap'; this._barAt = true; } }   // 方位の目盛りと重ならない高さへ（STARMINE と同じ方法）
    const P = this.phase, pct = Math.round((this.result ? this.result.ratio : this.ice.ratio) * 100);
    if (P === 0) { surf(this._p, this._b); mk.set(this._b, '眠る彗星'); bar.set(0, '彗星の地表へ　低く飛ぶと、氷が目を覚ます'); }
    else if (P === 1) {
      let b = null, bd = 1e12; for (const s of this.live) { const d = s.localPos.distanceToSquared(this._p); if (d < bd) { bd = d; b = s; } } if (b) mk.set(b.localPos, '凍った噴き口'); else mk.clear();
      const left = Math.max(0, Math.ceil(PH.awakenSec - this.t)), low = this.alt > PH.wake.altMax ? '　もっと低く' : '';
      bar.set(this.ice.ratio, this.t < 9 ? '低く飛ぶ・撃つと、光が広がる' : `目覚め ${pct}%　噴き口 ${this.opened}/${PH.vents.n}　残り${left}秒${low}`);
    } else if (P === 2) { mk.set(this._a.copy(this.tail).multiplyScalar(PH.rideFrom), '尾の始まり'); bar.set(clamp(this.t / PH.surgeSec, 0, 1), '尾が生まれる'); }
    else if (P === 3) { mk.set(this._a.copy(this.tail).multiplyScalar(PH.rideGoal + 1200), '光の下流'); bar.set(clamp(this._p.dot(this.tail) / PH.rideGoal, 0, 1), '尾の中を、光の下流へ'); }
    else { mk.set(this._a.set(0, 0, 0), '彗星'); bar.set(this.result.ratio, this.t < 5 ? 'ふり返って、彗星を見る' : `目覚め ${pct}%　噴き口 ${this.result.opened}/${PH.vents.n}　${this.result.rank}`); }
  }
  /** 自動操縦（撮影モード）の道しるべ：いちばん近い噴き口へ低く飛ぶ → 核をまわり込んで尾の中を下る */
  aiRoute(x, y, z, ahead, out) {
    const p = this._a.set(x, y, z), g = this._s, al = p.dot(this.tail); let low = 260, b = null, bd = 1e12;
    if (this.phase >= 2) { g.copy(this.tail).multiplyScalar(Math.max(4600, al + 2500)); low = 420; }
    else { for (const s of this.live) { const d = s.localPos.distanceToSquared(p); if (d < bd) { bd = d; b = s; } } if (b) { g.copy(b.localPos); low = 130; } else g.crossVectors(this.up, p).add(p); }
    g.sub(p); if (g.length() > ahead) g.setLength(ahead); g.add(p); out.copy(g); const r = surf(g, this._n) + low, l = out.length(); if (l < r) out.multiplyScalar(r / l); return out;
  }
  particleCount() { return this.world.dust.alive; }
  dispose() {
    if (this._disposed) return; this._disposed = true; this.ice.dispose(); this.fx.dispose(); this.caps.removeFromParent(); this.capGeo.dispose(); this.capMat.dispose(); this.caps.dispose();
    this.live.length = 0;
  }
}
