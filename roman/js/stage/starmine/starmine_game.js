// starmine_game.js — STARMINE の遊び。StageHost の上で動く（飛行・視点・武器・照準・HUD は本体のまま）。
// 流れ：0 導火線（輪をくぐって火を運ぶ。浮かぶ花火玉を撃つと開く）→ 1 環の尺玉（回る環の内側の12発）→ 2 観覧の位置へ
//       → 3 大玉（採掘環の砲身から打ち上がる5発を撃つ）→ 4 スターマイン（灯した数だけ増える連発）→ 5 結果
// 失敗は無い。輪を外しても先へ進む。環の回転・当たり・岩は MillringActors をそのまま使い、砲台・群れは眠らせて出さない。
import { MillringActors } from '../millring/millring_actors.js';
import { CONFIG } from '../millring/millring_config.js';
import { Fireworks } from './starmine_fireworks.js';
import { SM } from './starmine_config.js';

export function makePath(THREE) { return new THREE.CatmullRomCurve3(SM.path.map(p => new THREE.Vector3(...p)), false, 'centripetal'); }

export class StarmineGame {
  constructor(ctx, plant, belt) {
    this.ctx = ctx; this.plant = plant; this.belt = belt; const T = this.THREE = ctx.THREE;
    this.base = ctx.base || new T.Vector3(); this.phase = 0; this.t = 0; this.time = 0; this.done = false; this._started = false;
    const bind = (k) => (ctx[k] ? (...a) => ctx[k](...a) : null);
    this.actors = new MillringActors(T, plant, belt, { pc: ctx.pc, base: this.base, explode: bind('explode'), shake: bind('shake'), hitPlayer: bind('hitPlayer') });
    this._sleepFoes();
    this.fw = new Fireworks(T, { phone: !ctx.pc, life: SM.bloom.life });
    this.path = makePath(T); this.pathPts = this.path.getSpacedPoints(240);
    this.lit = 0; this.chain = 0; this.bestChain = 0; this.chainT = -99; this.next = 0; this.links = []; this.boomT = 0;
    this._p = new T.Vector3(); this._prev = new T.Vector3(); this._vel = new T.Vector3(); this._a = new T.Vector3(); this._b = new T.Vector3(); this._hasPrev = false;
    this._m = new T.Matrix4(); this._q = new T.Quaternion(); this._s = new T.Vector3(); this._col = new T.Color(); this._z = new T.Vector3(0, 0, 1);
    this._buildGates(); this._buildShells(); this.total = this.gates.length + this.shells.length;
  }
  get foes() { return this.live; }
  get rinFoes() { return EMPTY; }
  get props() { return null; }
  get collider() { return this.actors.collider; }

  /** 借りた舞台の敵を全部眠らせる（描かない・撃たない・ロックに出ない） */
  _sleepFoes() {
    const a = this.actors;
    for (const g of [a._turrets, a._flakPods]) { for (const u of g.units) { u.alive = false; u.hp = 0; } g.group.visible = false; }
    for (const s of a._swarms) s.group.visible = false;
  }
  _buildGates() {
    const T = this.THREE, n = SM.gates; this.gates = [];
    this.gateMesh = new T.InstancedMesh(new T.TorusGeometry(SM.gateR, SM.gateTube, 8, 56), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), n);
    this.gateMesh.frustumCulled = false; this._s.set(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), pos = this.path.getPointAt(u), dir = this.path.getTangentAt(u).normalize();
      this._q.setFromUnitVectors(this._z, dir); this._m.compose(pos, this._q, this._s); this.gateMesh.setMatrixAt(i, this._m);
      this.gates.push({ pos, dir, state: 'wait' }); this._gateColor(i, i === 0 ? 'next' : 'wait');
    }
  }
  _gateColor(i, st) {
    const g = this.gates[i]; if (!g) return; g.state = st;
    this._col.setHex(SM.gateColor[st]); if (st === 'next') this._col.multiplyScalar(1.2);
    this.gateMesh.setColorAt(i, this._col); if (this.gateMesh.instanceColor) this.gateMesh.instanceColor.needsUpdate = true;
  }
  _buildShells() {
    const T = this.THREE, C = SM.shell; this.shells = [];
    const add = (kind, r, look) => {
      const s = { pos: new T.Vector3(), localPos: new T.Vector3(), vel: new T.Vector3(), r, look, alive: false, stage: true, notFoe: true, rin: false, kind, col: SM.colors[this.shells.length % SM.colors.length], shape: this.shells.length % 3, a: 0 };
      this.shells.push(s); return s;
    };
    const up = new T.Vector3(0, 1, 0), side = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i < this.gates.length - 1; i++) {       // 輪と輪の間に2つ一組（1つ撃つと、もう1つにも火が移る）
      const u = (i + 0.5) / (this.gates.length - 1), p = this.path.getPointAt(u), d = this.path.getTangentAt(u);
      side.crossVectors(d, up).normalize(); v.crossVectors(side, d).normalize();
      if (i % 2) continue;
      const ang = i * 1.9, off = C.off[0] + (C.off[1] - C.off[0]) * ((i * 0.37) % 1);
      for (let k = 0; k < C.cluster; k++) {
        const s = add('shell', C.r, C.look), a2 = ang + k * 0.75;
        s.localPos.copy(p).addScaledVector(side, Math.cos(a2) * off).addScaledVector(v, Math.sin(a2) * off).addScaledVector(d, k * 70); s.alive = true;
      }
    }
    for (let i = 0; i < SM.ringShells; i++) { const s = add('ring', C.r * 1.25, C.look * 1.5); s.a = (i + 0.5) / SM.ringShells * Math.PI * 2; s.z = (i % 2 ? 1 : -1) * SM.ringShellZ; }
    for (let i = 0; i < SM.big.n; i++) { const s = add('big', SM.big.r, SM.big.look); s.shape = i % 3; s.t = -1; }
    const n = this.shells.length;
    this.ballMesh = new T.InstancedMesh(new T.SphereGeometry(1, 18, 12), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: 0.05 }), n);
    this.bandMesh = new T.InstancedMesh(new T.TorusGeometry(1.04, 0.13, 6, 28), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), n);
    this.ballMesh.frustumCulled = this.bandMesh.frustumCulled = false;
    this.shells.forEach((s, i) => { this.ballMesh.setColorAt(i, this._col.setHex(s.col[0]).lerp(new T.Color(0x201810), 0.45)); this.bandMesh.setColorAt(i, this._col.setHex(s.col[1]).multiplyScalar(1.7)); });
    this.live = []; this._syncShells(0);
  }
  _syncShells(dt) {
    const a = this.actors; this.live.length = 0;
    for (let i = 0; i < this.shells.length; i++) {
      const s = this.shells[i];
      if (s.alive && s.kind === 'ring') { const w = a.theta + s.a; s.localPos.set(Math.cos(w) * SM.ringShellR, Math.sin(w) * SM.ringShellR, s.z); s.vel.set(-Math.sin(w), Math.cos(w), 0).multiplyScalar(a.omega * SM.ringShellR); }
      if (s.alive && s.kind === 'big') { s.t += dt; s.localPos.set(0, 0, SM.big.z0 + SM.big.speed * s.t); if (s.t >= SM.big.life) this._bloomShell(s, false); }
      s.pos.copy(s.localPos).add(this.base); if (s.alive) this.live.push(s);
      this._q.setFromAxisAngle(this._a.set(0.35, 0.9, 0.25).normalize(), this.time * 0.7 + i);
      this._s.setScalar(s.alive ? s.look : 0); this._m.compose(s.localPos, this._q, this._s);
      this.ballMesh.setMatrixAt(i, this._m); this.bandMesh.setMatrixAt(i, this._m);
    }
    this.ballMesh.instanceMatrix.needsUpdate = this.bandMesh.instanceMatrix.needsUpdate = true;
  }

  start() {
    if (this._started) return; this._started = true;
    const host = this.plant.ringFrame.parent || this.ctx.scene; this.host = host;
    this.actors.attachTo(host); host.add(this.fw.group, this.gateMesh, this.ballMesh, this.bandMesh);
    const D = CONFIG.dest, sp = this.ctx.space; if (sp) { sp.tint && sp.tint(D.spaceTintColor, D.spaceTintAmount); sp.altitude && sp.altitude(D.spaceAltitude); }
    this.actors.initFrame(); this._syncShells(0);
  }
  /** 開発用：?stagephase=N で途中から */
  jump(n) { const k = Math.max(0, Math.min(5, n | 0)); if (k > 0) { while (this.next < this.gates.length) this._gateColor(this.next++, 'miss'); this._go(k); } }
  _go(k) {
    this.phase = k; this.t = 0;
    if (k >= 1) for (const s of this.shells) if (s.kind === 'ring') s.alive = k === 1;
    if (k === 3) this.bigN = 0;
    if (k === 4) { this.starT = 0; this.starI = 0; this.actors.omegaTarget = CONFIG.ring.omega0 * SM.star.spin; }
    if (k === 5) this.actors.omegaTarget = CONFIG.ring.omega0;
  }

  // ---- 火を灯す
  _light() {
    this.lit++; this.chain = this.time - this.chainT < SM.chainSec ? this.chain + 1 : 1; this.chainT = this.time; this.bestChain = Math.max(this.bestChain, this.chain);
    return 1 + Math.min(this.chain, SM.bloom.chainMax) * SM.bloom.chainGain;
  }
  _boom(size) { const s = this.ctx.sfx; if (this.time - this.boomT < 0.16 || !s || !s.explosion) return; this.boomT = this.time; s.explosion(size); }
  _bloomShell(s, byPlayer) {
    s.alive = false; const B = SM.bloom, big = s.kind === 'big';
    const k = byPlayer ? this._light() : 1, R = (big ? (byPlayer ? B.big : B.bigSelf) : s.kind === 'ring' ? B.ring : B.shell) * k;
    this.fw.bloom(s.localPos, R, s.col, s.shape);
    if (big) { this.fw.bloom(s.localPos, R * 0.55, SM.colors[(this.lit + 3) % SM.colors.length], 1, 0.18); this._boom(1.3); if (this.ctx.shake) this.ctx.shake(byPlayer ? 0.35 : 0.15); }
    if (byPlayer && !big) for (const o of this.shells) if (o.alive && !o.link && o.kind === s.kind && o.localPos.distanceTo(s.localPos) < SM.shell.linkR) { o.link = true; this.links.push({ s: o, t: SM.shell.linkDelay }); }
  }
  /** 本体の武器が当たったとき（レーザー・ミサイル・拡散・光弾・光刃とも、ここへ来る） */
  kill(s) { if (!s || !s.alive) return false; this._bloomShell(s, true); return true; }
  /** 極太・細いレーザーの、岩への当たり（花火玉は本体の標的として当たる） */
  beam(P, D, L, R, thin) { return this.actors.beam(P, D, L, R, thin, false); }

  _updateGates() {
    const p = this._p, q = this._prev;
    for (let i = this.next; i < Math.min(this.next + 3, this.gates.length); i++) {
      const g = this.gates[i], a = this._a.copy(q).sub(g.pos).dot(g.dir), b = this._b.copy(p).sub(g.pos).dot(g.dir);
      if (a > 0 || b <= 0) continue;
      const s = a === b ? 0 : a / (a - b), d = this._a.copy(q).lerp(p, s).distanceTo(g.pos);
      if (d > SM.gateMiss) continue;
      const hit = d <= SM.gateIn; if (!hit && i > this.next) continue;
      for (let k = this.next; k < i; k++) this._gateColor(k, 'miss');
      this._gateColor(i, hit ? 'lit' : 'miss'); this.next = i + 1; this._gateColor(this.next, 'next');
      if (hit) {
        const k = this._light(), j = Math.min(i + 2, this.gates.length - 1), o = this.gates[j], up = i % 2 ? 1 : -1;   // 少し先の、道の脇で開く
        this._a.set(-o.dir.z, 0.55 * up, o.dir.x).normalize(); this._b.copy(o.pos).addScaledVector(this._a, 420 * up).addScaledVector(o.dir, 260);
        this.fw.bloom(this._b, SM.bloom.gate * k, SM.colors[i % SM.colors.length], i % 3, 0.12);
        if (this.ctx.sfx && this.ctx.sfx.success) this.ctx.sfx.success(900 + 30 * Math.min(this.chain, 20)); this._boom(0.4);
      }
      return;
    }
  }
  _starmine(dt) {
    const S = SM.star, k = this.total ? this.lit / this.total : 0, every = S.everyMax + (S.everyMin - S.everyMax) * k;
    this.starT += dt;
    while (this.starT >= every && this.t < S.sec) {
      this.starT -= every; const i = this.starI++, a = i * 0.52, r = 620 + 300 * (i % 3);
      this._a.set(Math.cos(a) * r, Math.sin(a) * r, 1000 + (i % 4) * 300);
      this.fw.bloom(this._a, 340 + 200 * k + (i % 5 === 0 ? 180 : 0), SM.colors[i % SM.colors.length], i % 3);
      if (i % 2 === 0) { this._a.x *= -1; this._a.y *= -1; this.fw.bloom(this._a, 300 + 180 * k, SM.colors[(i + 3) % SM.colors.length], (i + 1) % 3, 0.06); }
      this._boom(0.45);
    }
    if (this.t >= S.sec && !this.lastBloom) {
      this.lastBloom = true;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; this._a.set(Math.cos(a) * 950, Math.sin(a) * 950, 1500); this.fw.bloom(this._a, 560, SM.colors[6], 0, 0.1 * i); }
      this.fw.bloom(this._a.set(0, 0, 1700), 1150, SM.colors[1], 0, 0.7); this._boom(1.6); if (this.ctx.shake) this.ctx.shake(0.5);
    }
    if (this.t >= S.sec + 4) this._go(5);
  }

  update(dt) {
    if (this.done) return 'done'; if (!(dt > 0)) return 'run';
    const ctx = this.ctx, pl = ctx.player, a = this.actors; this.time += dt; this.t += dt;
    if (pl && pl.pos) this._p.copy(pl.pos).sub(this.base); else this._p.set(...CONFIG.spawn.pos);
    if (pl && pl.vel) this._vel.copy(pl.vel); else this._vel.set(0, 0, 0);
    if (!this._hasPrev) { this._prev.copy(this._p); this._hasPrev = true; }
    const isMS = !!(pl && pl.form === 'ms' && !pl.xf);
    // 舞台（環の回転・当たり・遠心力・岩・塵）は MILLSTONE と同じ順番
    a.stepSpin(dt); a.updatePlayerRingFrame(this._p); a.resolveCollision(this._p, pl, isMS, ctx); a.updateSpinPhysics(this._p, this._vel, pl, isMS, ctx); a.updateSlugs(dt, this._p, false, ctx);
    for (let i = this.links.length - 1; i >= 0; i--) { const l = this.links[i]; if ((l.t -= dt) <= 0) { this.links.splice(i, 1); if (l.s.alive) { this._bloomShell(l.s, true); this._boom(0.5); } } }
    this._updatePhase(dt); this._syncShells(dt);
    a.easeOmega(dt); a.updateFoesAndBelt(dt, this._p, this._vel, ctx.camera);
    this.fw.update(dt); this._hud(); this._prev.copy(this._p);
    return this.done ? 'done' : 'run';
  }
  _updatePhase(dt) {
    const left = (k) => this.shells.some(s => s.alive && s.kind === k);
    if (this.phase === 0) { this._updateGates(); if (this.next >= this.gates.length) this._go(1); }
    else if (this.phase === 1) { if (!left('ring') || this.t > SM.ringSec) this._go(2); }
    else if (this.phase === 2) { if (this._p.distanceTo(this._a.set(...SM.view)) < SM.viewR || this.t > SM.viewSec) this._go(3); }
    else if (this.phase === 3) {
      const B = SM.big, bigs = this.shells.filter(s => s.kind === 'big');
      if (this.bigN < B.n && this.t >= this.bigN * B.every) { const s = bigs[this.bigN++]; s.alive = true; s.t = 0; if (this.ctx.sfx && this.ctx.sfx.catapult) this.ctx.sfx.catapult(); }
      if (this.bigN >= B.n && !left('big')) this._go(4);
    } else if (this.phase === 4) this._starmine(dt);
    else if (this.phase === 5 && this.t > SM.resultSec) { this.done = true; this.ctx.end('clear'); }
  }
  rank() { const k = this.total ? this.lit / this.total : 0; return SM.ranks.find(r => k >= r[0])[1]; }
  _hud() {
    const { marker: mk, bar } = this.ctx; if (!mk || !bar || this.done) return;
    if (!this._barAt && typeof document !== 'undefined') { const el = document.querySelector('#hud .stage-bar'); if (el) { el.style.top = '17%'; el.style.whiteSpace = 'nowrap'; this._barAt = true; } }   // 方位の目盛りと重ならない高さへ（この話の間だけ。要素は話ごとに作り直される）
    const ch = this.time - this.chainT < SM.chainSec && this.chain > 1 ? `　連なり ×${this.chain}` : '', n = `点火 ${this.lit}/${this.total}`, P = this.phase;
    if (P === 0) { const g = this.gates[this.next]; mk.set(g.pos, '火の輪'); bar.set(this.next / this.gates.length, n + ch); }
    else if (P === 1) { let b = null, bd = 1e12; for (const s of this.live) if (s.kind === 'ring') { const d = s.localPos.distanceToSquared(this._p); if (d < bd) { bd = d; b = s; } } if (b) mk.set(b.localPos, '環の尺玉'); else mk.clear(); bar.set(1 - this.t / SM.ringSec, `${n}　環の尺玉を撃つ　残り${Math.max(0, Math.ceil(SM.ringSec - this.t))}秒${ch}`); }
    else if (P === 2) { mk.set(this._a.set(...SM.view), '観覧の位置'); bar.set(this.lit / this.total, `${n}　観覧の位置へ`); }
    else if (P === 3) { const s = this.live.find(x => x.kind === 'big'); if (s) mk.set(s.localPos, '大玉'); else mk.clear(); bar.set(this.bigN / SM.big.n, `${n}　大玉 ${this.bigN}/${SM.big.n}　撃つと大きく開く${ch}`); }
    else if (P === 4) { mk.clear(); bar.set(this.lit / this.total, 'スターマイン'); }
    else { mk.clear(); bar.set(this.lit / this.total, `${n}　最長の連なり ×${this.bestChain}　${this.rank()}`); }
  }
  /** 自動操縦（撮影モード）の道しるべ：道のいちばん近い点から ahead m 先 */
  aiRoute(x, y, z, ahead, out) {
    if (this.phase !== 0) return null; const P = this.pathPts, p = this._a.set(x, y, z); let k = 0, bd = 1e12;
    for (let i = 0; i < P.length; i++) { const d = P[i].distanceToSquared(p); if (d < bd) { bd = d; k = i; } }
    out.copy(P[Math.min(P.length - 1, k + Math.max(1, Math.round(ahead / (this.path.getLength() / (P.length - 1)))))]); return out;
  }
  dispose() {
    if (this._disposed) return; this._disposed = true;
    this.fw.dispose(); for (const m of [this.gateMesh, this.ballMesh, this.bandMesh]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); }
    this.actors.omega = this.actors.omegaTarget = CONFIG.ring.omega0; this.actors.dispose();
  }
}
const EMPTY = Object.freeze([]);
