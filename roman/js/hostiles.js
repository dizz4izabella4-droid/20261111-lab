// [2026-12-13] 攻撃できる相手を増やす（このゲームのオリジナル。名前・形・色はこの世界の決まり「箱でできている」に合わせた）
//   群れ（SWARM）  ：小さな特攻自爆ドローン。6〜8機で漂い、近づくと一斉に突っ込んできて、当たると自爆する。耐久1。ロックできる（ミサイル向き）
//   番機（WARDEN） ：硬い見張りの機械。耐久30。巣のまわりをゆっくり回り、近づくと赤い光弾を撃つ。ロックできる（近くの拡散・ホーミング・極太向き）
//   浮遊物（PROP）  ：貨物コンテナと燃料タンク。ロックはできないが、どの武器でも壊れる。燃料タンクは誘爆して、まわりの敵と物を巻き込む
// 武器からは標的と同じ形 { pos, r, alive, hp } に見える（list）。浮遊物は別の一覧（props）で、武器の当たり判定だけが見る。
// 母艦のまわり（SAFE_R 以内）には入らない。置き場所は区画の外れ（docs/world_layout.md の「⑪ 攻撃できる相手」）
import * as THREE from 'three';
import { rng } from './util.js';
import { SPREAD } from './hakoniwa.js';

export const HOSTILE = {
  swarm: { r: 5, hp: 1, sight: 1800, speed: 380, turn: 2.2, respawn: 40, ram: 10 },
  warden: { r: 16, hp: 30, sight: 1400, drift: 90, respawn: 60, fireEvery: 1.6, boltSpeed: 520, boltLife: 4, bolt: 10, hitR: 6 },
  prop: { crate: { r: 8, hp: 2 }, tank: { r: 7, hp: 1, blast: 130, dmg: 12 } },
  safeR: 1500,
};
// 置き場所（SPREAD を掛ける前の座標。hakoniwa の LAYOUT と同じ倍率で離す）
const SWARMS = [
  { c: [-2700, 150, -3300], n: 6 },    // 訓練空域の奥（標的を撃ったあとに出会う）
  { c: [1700, 450, 3600], n: 8 },      // 戦場跡の破片群のそば
  { c: [5100, 400, -3600], n: 6 },     // 工業区の外れ
  { c: [1700, 900, -5700], n: 6 },     // 航路の先、人工惑星の手前の脇
];
const WARDENS = [
  { c: [-3000, -150, -3700] },         // 訓練空域の奥
  { c: [2900, 450, 4500] },            // 戦場跡の艦隊の残骸の上
  { c: [4300, 750, -4500] },           // 工業区の反応炉の上
];
const PROPS = [
  { c: [-1700, -250, -1800], n: 10, sig: 260 },   // 訓練空域：捨てられた貨物
  { c: [2000, 250, 3000], n: 10, sig: 320 },      // 戦場跡：沈んだ艦から流れてきた貨物
  { c: [-1600, 550, 2200], n: 8, sig: 280 },      // 採掘区：岩を運ぶ前の資材
  { c: [5300, 650, -1600], n: 8, sig: 280 },      // 工業区：古いパネル群のそばの資材
];

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
function glowTex(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [k, s] of stops) gr.addColorStop(k, s);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Hostiles {
  constructor(scene, cfg) { // [EMBER G6]
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group); this.active = false; this.placed = false;
    this.swarm = []; this.wardens = []; this.propList = []; this._list = [];
    const swarms = (cfg && cfg.swarms !== undefined) ? cfg.swarms : SWARMS; // [EMBER G6]
    const wardens = (cfg && cfg.wardens !== undefined) ? cfg.wardens : WARDENS; // [EMBER G6]
    const props = (cfg && cfg.props !== undefined) ? cfg.props : PROPS; // [EMBER G6]
    const spread = (cfg && cfg.spread !== undefined) ? cfg.spread : SPREAD; // [EMBER G6]
    this.safeR = (cfg && cfg.safeR !== undefined) ? cfg.safeR : HOSTILE.safeR; // [EMBER G6]
    this.respawn = (cfg && cfg.respawn !== undefined) ? !!cfg.respawn : true; // [EMBER G6]
    const seed = (cfg && cfg.seed !== undefined) ? cfg.seed : 1213; // [EMBER G6]
    this._lights = true; this._wakeSwarm = false; this._wakeWarden = false; // [EMBER G6]
    const S = HOSTILE.swarm, W = HOSTILE.warden;
    // ---- 群れ：胴（細い箱）と翼（平たい箱）を1つのまとまりで描く（InstancedMesh）。赤い目は点（Points）で、遠くでも見える
    const nS = swarms.reduce((a, g) => a + g.n, 0); // [EMBER G6]
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x30353d, roughness: 0.55, metalness: 0.55 });
    this.swBody = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 1.6, 7), darkMat, nS);
    this.swWing = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 0.6, 2.4), darkMat, nS);
    for (const im of [this.swBody, this.swWing]) { im.frustumCulled = false; this.group.add(im); }
    this.swEyePos = new Float32Array(nS * 3);
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(this.swEyePos, 3).setUsage(THREE.DynamicDrawUsage));
    this.swEyes = new THREE.Points(eg, new THREE.PointsMaterial({ map: glowTex([[0, 'rgba(255,230,200,1)'], [0.25, 'rgba(255,120,40,0.9)'], [1, 'rgba(255,40,0,0)']]), size: 13, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff }));
    this.swEyes.frustumCulled = false; this.group.add(this.swEyes);
    const r = rng(seed); // [EMBER G6]
    let k = 0;
    swarms.forEach((g, gi) => { // [EMBER G6]
      const home = new THREE.Vector3(...g.c).multiplyScalar(spread); // [EMBER G6]
      for (let i = 0; i < g.n; i++) {
        const off = new THREE.Vector3((r() - 0.5) * 160, (r() - 0.5) * 80, (r() - 0.5) * 160);
        this.swarm.push({ swarm: true, group: gi, idx: k++, pos: new THREE.Vector3(), r: S.r, alive: true, hp: S.hp, t: 0, vel: new THREE.Vector3(), home, off, chase: false, ph: r() * 6.28, quat: new THREE.Quaternion() });
      }
    });
    this.swGroups = swarms.map(() => ({ chase: false })); // [EMBER G6]
    // ---- 番機：角ばった胴・張り出した装甲・回る橙の輪・赤い目
    const wMat = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.5, metalness: 0.6 });
    const wDark = new THREE.MeshStandardMaterial({ color: 0x1d2126, roughness: 0.6, metalness: 0.5 });
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.0, 0.25) });
    const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.45, 0.25) });
    const flashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const wGlow = new THREE.SpriteMaterial({ map: glowTex([[0, 'rgba(255,220,180,1)'], [0.3, 'rgba(255,90,30,0.8)'], [1, 'rgba(255,30,0,0)']]), sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const o of wardens) { // [EMBER G6]
      const obj = new THREE.Group();
      const core = new THREE.Mesh(new THREE.BoxGeometry(14, 14, 14), wMat); core.rotation.set(0.6, 0.78, 0); obj.add(core);
      for (const [x, y, z] of [[11, 0, 0], [-11, 0, 0], [0, 11, 0], [0, -11, 0]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(x ? 4 : 10, y ? 4 : 10, 10), wDark); p.position.set(x, y, z); obj.add(p); }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(21, 1.1, 6, 40), ringMat); obj.add(ring);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(6, 1.6, 1), eyeMat); eye.position.set(0, 1, -7.6); obj.add(eye);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(17, 17, 17), flashMat.clone()); fl.rotation.copy(core.rotation); obj.add(fl);
      const glow = new THREE.Sprite(wGlow); glow.scale.setScalar(0.03); glow.renderOrder = 5; obj.add(glow);
      this.group.add(obj);
      const home = new THREE.Vector3(...o.c).multiplyScalar(spread); // [EMBER G6]
      this.wardens.push({ warden: true, obj, ring, fl, eye, glow, pos: obj.position, r: W.r, alive: true, hp: W.hp, hpMax: W.hp, lastHp: W.hp, t: 0, home, ph: r() * 6.28, fire: 1, flash: 0, aware: false }); // [EMBER G6]
    }
    // 番機の光弾
    const bTex = glowTex([[0, 'rgba(255,240,220,1)'], [0.3, 'rgba(255,70,40,0.9)'], [1, 'rgba(255,0,0,0)']]);
    this.bolts = [];
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bTex, color: new THREE.Color(4, 1.2, 0.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.setScalar(9); s.visible = false; this.group.add(s);
      this.bolts.push({ on: false, s, pos: s.position, vel: new THREE.Vector3(), t: 0 });
    }
    // ---- 浮遊物：コンテナ（箱）と燃料タンク（筒）。色は1つずつ少し変える
    const nC = props.reduce((a, g) => a + g.n, 0); // [EMBER G6]
    this.crates = new THREE.InstancedMesh(new THREE.BoxGeometry(14, 7, 7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.35 }), nC);
    this.tanks = new THREE.InstancedMesh(new THREE.CylinderGeometry(4, 4, 12, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb8b0a0, roughness: 0.4, metalness: 0.6, emissive: new THREE.Color(0.5, 0.12, 0.02) }), nC);
    for (const im of [this.crates, this.tanks]) { im.frustumCulled = false; this.group.add(im); }
    const CR = [0x7a5a3a, 0x4f6470, 0x6d7046, 0x8a4a33, 0x5c5c62];
    let ci = 0, ti = 0;
    props.forEach((g) => { // [EMBER G6]
      const c = new THREE.Vector3(...g.c).multiplyScalar(spread); // [EMBER G6]
      for (let i = 0; i < g.n; i++) {
        const tank = i % 3 === 2;
        const P = tank ? HOSTILE.prop.tank : HOSTILE.prop.crate;
        const pr = { prop: true, kind: tank ? 'tank' : 'crate', idx: tank ? ti++ : ci++, c, sig: g.sig ?? 260, pos: new THREE.Vector3(), r: P.r, alive: true, hp: P.hp, rot: new THREE.Euler(r() * 6, r() * 6, r() * 6), spin: (r() - 0.5) * 0.3, home: null }; // [EMBER G6]
        if (!tank) this.crates.setColorAt(pr.idx, new THREE.Color(CR[(r() * CR.length) | 0]));
        this.propList.push(pr);
      }
    });
    this.crates.count = ci; this.tanks.count = ti;
    if (this.crates.instanceColor) this.crates.instanceColor.needsUpdate = true;
    this.props = { list: this.propList, hit: (p, dmg, at) => this.hitProp(p, dmg, at) };
    this.onBlast = null;   // (位置, 半径, 威力)：燃料タンクの誘爆（main.js が arms.blast をつなぐ）
    this.explosions = null; this.audio = null;
    this.reset();
  }

  /** 置き場所を決める（世界の構造物ができてから1回）。gap(p)：点pから最寄りの障害物の表面までの距離 */
  place(gap) {
    const r = rng(77);
    const free = (p, need) => !gap || gap(p) > need;
    for (const d of this.swarm) { for (let k = 0; k < 30; k++) { _v.copy(d.home).add(d.off); if (free(_v, 40)) break; d.off.multiplyScalar(0.7).add(_v2.set(0, 60, 0)); } }
    for (const w of this.wardens) { for (let k = 0; k < 30 && !free(w.home, 80); k++) w.home.y += 60; }
    for (const p of this.propList) {
      for (let k = 0; k < 40; k++) {
        const s = p.sig * (1 - k / 50);
        _v.set((r() - 0.5) * 2 * s, (r() - 0.5) * s, (r() - 0.5) * 2 * s).add(p.c);
        if (free(_v, 30)) break;
        if (k === 39) _v.y += 400;
      }
      p.home = _v.clone();
    }
    this.placed = true; this.reset();
  }
  /** 撃てる相手（群れ・番機）。浮遊物は入らない（ロックできない） */
  get list() { const L = this._list; L.length = 0; if (!this.active) return L; for (const d of this.swarm) L.push(d); for (const w of this.wardens) L.push(w); return L; }
  setActive(on) { this.active = on; this.group.visible = on; if (!on) { for (const d of this.swarm) d.chase = false; for (const b of this.bolts) { b.on = false; b.s.visible = false; } } }
  /** 全部を巣に戻し、浮遊物も直す（出撃のたび） */
  reset() {
    const S = HOSTILE.swarm, W = HOSTILE.warden;
    this._wakeSwarm = false; this._wakeWarden = false; // [EMBER G6]
    this.lightsOn(true); // [EMBER G6]
    for (const d of this.swarm) { d.alive = true; d.hp = S.hp; d.t = 0; d.chase = false; d.pos.copy(d.home).add(d.off); d.vel.set(0, 0, 0); }
    for (const g of this.swGroups) g.chase = false;
    for (const w of this.wardens) { w.alive = true; w.hp = w.lastHp = W.hp; w.t = 0; w.obj.visible = true; w.pos.copy(w.home); w.fire = 1; w.flash = 0; w.aware = false; }
    for (const b of this.bolts) { b.on = false; b.s.visible = false; }
    for (const p of this.propList) { p.alive = true; p.hp = (p.kind === 'tank' ? HOSTILE.prop.tank : HOSTILE.prop.crate).hp; if (p.home) p.pos.copy(p.home); else p.pos.copy(p.c); }
    this._drawProps(0); this._drawSwarm();
  }
  wake(kind = 'all') { // [EMBER G6]
    if (kind === 'swarm' || kind === 'all') { this._wakeSwarm = true; for (const g of this.swGroups) g.chase = true; for (const d of this.swarm) if (d.alive) d.chase = true; } // [EMBER G6]
    if (kind === 'warden' || kind === 'all') { this._wakeWarden = true; for (const w of this.wardens) if (w.alive) w.aware = true; } // [EMBER G6]
  } // [EMBER G6]
  countAlive() { // [EMBER G6]
    let swarm = 0, warden = 0; // [EMBER G6]
    for (const d of this.swarm) if (d.alive) swarm++; // [EMBER G6]
    for (const w of this.wardens) if (w.alive) warden++; // [EMBER G6]
    return { swarm, warden }; // [EMBER G6]
  } // [EMBER G6]
  allDown() { const c = this.countAlive(); return c.swarm === 0 && c.warden === 0; } // [EMBER G6]
  lightsOn(on) { // [EMBER G6]
    this._lights = !!on; // [EMBER G6]
    this.swEyes.visible = this._lights; // [EMBER G6]
    for (const w of this.wardens) { w.eye.visible = this._lights; w.glow.visible = this._lights; } // [EMBER G6]
  } // [EMBER G6]
  kill(t) {
    if (t.swarm) { t.alive = false; t.t = this.respawn ? HOSTILE.swarm.respawn : Infinity; t.chase = false; } // [EMBER G6]
    else if (t.warden) { t.alive = false; t.t = this.respawn ? HOSTILE.warden.respawn : Infinity; t.obj.visible = false; } // [EMBER G6]
  }
  /** 浮遊物に当てた。dmg：威力（耐久を削る）。壊れたら true */
  hitProp(p, dmg, at) {
    if (!p.alive) return false;
    p.hp -= dmg;
    if (p.hp > 0) { this.explosions && this.explosions.spawn((at || p.pos).clone(), 2); return false; }
    p.alive = false;
    const tank = p.kind === 'tank';
    if (this.explosions) this.explosions.spawn(p.pos.clone(), tank ? 16 : 6);
    if (this.audio) this.audio.explosion(tank ? 0.7 : 0.35);
    this._propDirty = true;
    if (tank && this.onBlast) { const T = HOSTILE.prop.tank; this.onBlast(p.pos.clone(), T.blast, T.dmg); }
    return true;
  }

  /**
   * player：自機、pr：自機の半径、flying：飛行中か、cb：{ ram(d)：群れが体当たりした, bolt(点)：光弾が当たった }
   */
  update(dt, player, pr, flying, cb) {
    if (!this.active || dt <= 0) return;
    if (!this._lights) { this._drawSwarm(); this._drawProps(dt); return; } // [EMBER G6]
    const pp = player.pos, safe = this.safeR > 0 && pp.length() < this.safeR, S = HOSTILE.swarm, W = HOSTILE.warden; // [EMBER G6]
    // ---- 群れ：群れの誰か1機が気づいたら全員で向かう
    this.swGroups.forEach((g, gi) => {
      let near = false, far = true;
      for (const d of this.swarm) { if (d.group !== gi || !d.alive) continue; const dist = d.pos.distanceTo(pp); if (dist < S.sight) near = true; if (dist < S.sight * 2.4) far = false; }
      g.chase = flying && !safe && (this._wakeSwarm || (g.chase ? !far : near)); // [EMBER G6]
    });
    for (const d of this.swarm) {
      if (!d.alive) { if (this.respawn) { d.t -= dt; if (d.t <= 0) { d.alive = true; d.hp = S.hp; d.pos.copy(d.home).add(d.off); d.vel.set(0, 0, 0); } } continue; } // [EMBER G6]
      d.chase = this.swGroups[d.group].chase;
      const want = _v;
      d.ph += dt * (d.chase ? 3.1 : 0.5);
      if (d.chase) {   // 少し蛇行しながら一直線に突っ込む
        want.copy(pp).sub(d.pos); const dist = want.length(); want.divideScalar(dist || 1);
        _v2.set(Math.sin(d.ph), Math.cos(d.ph * 1.3), 0).multiplyScalar(Math.min(1, dist / 600) * 0.35);
        want.add(_v2).normalize().multiplyScalar(S.speed);
        if (dist < d.r + pr + 3) { cb && cb.ram && cb.ram(d); continue; }
      } else want.set(Math.cos(d.ph) * 30, Math.sin(d.ph * 0.7) * 14, Math.sin(d.ph) * 30).add(d.home).add(d.off).sub(d.pos).multiplyScalar(0.5).clampLength(0, 70);
      d.vel.lerp(want, 1 - Math.exp(-S.turn * dt));
      d.pos.addScaledVector(d.vel, dt);
      const L = d.pos.length(); if (this.safeR > 0 && L < this.safeR) d.pos.multiplyScalar(this.safeR / (L || 1)); // [EMBER G6]
      if (d.vel.lengthSq() > 4) { _m.lookAt(d.pos, _v2.copy(d.pos).add(d.vel), THREE.Object3D.DEFAULT_UP); d.quat.setFromRotationMatrix(_m); }
    }
    this._drawSwarm();
    // ---- 番機：ゆっくり回り、近づいた自機へ光弾
    for (const w of this.wardens) {
      if (!w.alive) { if (this.respawn) { w.t -= dt; if (w.t <= 0) { w.alive = true; w.hp = w.lastHp = W.hp; w.obj.visible = true; w.pos.copy(w.home); } } continue; } // [EMBER G6]
      w.ph += dt * 0.18;
      w.pos.set(Math.cos(w.ph) * W.drift, Math.sin(w.ph * 1.7) * 25, Math.sin(w.ph) * W.drift).add(w.home);
      w.ring.rotation.x += dt * 0.8; w.ring.rotation.y += dt * 1.3;
      if (w.hp < w.lastHp) { w.flash = 0.18; w.lastHp = w.hp; }
      w.flash = Math.max(0, w.flash - dt); w.fl.material.opacity = w.flash > 0 ? 0.6 * w.flash / 0.18 : 0;
      const dist = w.pos.distanceTo(pp);
      w.aware = flying && !safe && (this._wakeWarden || dist < W.sight); // [EMBER G6]
      if (w.aware) {
        w.obj.lookAt(pp);
        w.fire -= dt;
        if (w.fire <= 0) {
          w.fire = W.fireEvery;
          const b = this.bolts.find(x => !x.on);
          if (b) {   // 自機が今の速さで進む先を少しだけ見越して撃つ（よければ当たらない速さ）
            const tt = dist / W.boltSpeed * 0.6;
            _v.copy(pp).addScaledVector(player.vel, tt).sub(w.pos).normalize();
            b.on = true; b.t = W.boltLife; b.pos.copy(w.pos).addScaledVector(_v, 20); b.vel.copy(_v).multiplyScalar(W.boltSpeed); b.s.visible = true;
            this.audio && this.audio.beep && this.audio.beep(240, 0.06, 0.025);
          }
        }
      } else w.obj.rotation.y += dt * 0.2;
    }
    for (const b of this.bolts) {
      if (!b.on) continue;
      b.t -= dt; b.pos.addScaledVector(b.vel, dt);
      if (b.pos.distanceTo(pp) < pr + W.hitR) { b.on = false; b.s.visible = false; cb && cb.bolt && cb.bolt(b.pos.clone()); continue; }
      if (b.t <= 0) { b.on = false; b.s.visible = false; }
    }
    this._drawProps(dt);
  }
  _drawSwarm() {
    const e = this.swEyePos;
    for (const d of this.swarm) {
      const i = d.idx;
      if (!d.alive || !this.active) { this.swBody.setMatrixAt(i, ZERO); this.swWing.setMatrixAt(i, ZERO); e[i * 3] = e[i * 3 + 1] = e[i * 3 + 2] = 1e7; continue; }
      _m.compose(d.pos, d.quat, _s.set(1, 1, 1)); this.swBody.setMatrixAt(i, _m); this.swWing.setMatrixAt(i, _m);
      _v.set(0, 0.3, -3.8).applyQuaternion(d.quat).add(d.pos); e[i * 3] = _v.x; e[i * 3 + 1] = _v.y; e[i * 3 + 2] = _v.z;
    }
    this.swBody.instanceMatrix.needsUpdate = this.swWing.instanceMatrix.needsUpdate = true;
    this.swEyes.geometry.attributes.position.needsUpdate = true;
  }
  _drawProps(dt) {
    let moved = false;
    for (const p of this.propList) {
      const im = p.kind === 'tank' ? this.tanks : this.crates;
      if (!p.alive) { im.setMatrixAt(p.idx, ZERO); continue; }
      if (dt > 0) { p.rot.x += p.spin * dt; p.rot.y += p.spin * 0.6 * dt; moved = true; }
      _m.compose(p.pos, _q.setFromEuler(p.rot), _s.set(1, 1, 1)); im.setMatrixAt(p.idx, _m);
    }
    if (moved || dt === 0 || this._propDirty) { this.crates.instanceMatrix.needsUpdate = this.tanks.instanceMatrix.needsUpdate = true; this._propDirty = false; }
  }
}
