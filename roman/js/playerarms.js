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
    this.ndMesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 3.2, 3.0), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ndMesh.frustumCulled = false; o.scene.add(this.ndMesh);
    this.ndCool = 0;
    // ---- 追尾光弾
    const orbTex = glowTex([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,236,150,0.85)'], [1, 'rgba(255,190,40,0)']]);
    this.orbs = [];
    for (let i = 0; i < 6; i++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: orbTex, color: new THREE.Color(3, 2.6, 1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      spr.scale.setScalar(ORB.size); spr.visible = false; o.scene.add(spr);
      const trail = new Trail(o.scene, 24, ORB.trailW, new THREE.Color(1.2, 1.0, 0.35)); trail.intensity = 0;
      this.orbs.push({ on: false, spr, trail, pos: new THREE.Vector3(), vel: new THREE.Vector3(), tgt: null, t: 0 });
    }
    this.orbCool = 0;
    // ---- 光刃（踏み込みの間だけ出る三日月の光）
    const arc = new THREE.RingGeometry(16, 22, 32, 1, -1.2, 2.4);
    this.arc = new THREE.Mesh(arc, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 3.4, 3.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.arc.visible = false; o.scene.add(this.arc);
    this.bl = null; this.blCool = 0; this.bladeNear = false;
    // ---- 武器の欄（weapons の欄の下に2行足す）
    const st = this.weapons.stat;
    // [2026-12-12] 行は weapons の欄（セットA）にある
    this.wNd = st.querySelector('#wNd'); this.wOrb = st.querySelector('#wOrb');
    this._extraProps = []; // [EMBER G3]
  }
  addProps(set) { if (set && !this._extraProps.includes(set)) this._extraProps.push(set); } // [EMBER G3]
  removeProps(set) { const i = this._extraProps.indexOf(set); if (i >= 0) this._extraProps.splice(i, 1); } // [EMBER G3]

  reset() {
    for (const n of this.nd) n.on = false; this.ndPos.fill(0); this.ndMesh.geometry.attributes.position.needsUpdate = true;
    for (const b of this.orbs) { b.on = false; b.spr.visible = false; b.trail.intensity = 0; b.trail.reset(); }
    this.ndCool = this.orbCool = this.blCool = 0; this.bl = null; this.arc.visible = false;
  }
  clearFlying() { const c = [this.ndCool, this.orbCool, this.blCool]; this.reset(); [this.ndCool, this.orbCool, this.blCool] = c; }

  _nose(player, P, D) {
    D.copy(FWD).applyQuaternion(player.quat);
    if (!(player.form === 'ms' && this.muzzle && this.muzzle(P))) P.set(0, -2.6, -9).applyQuaternion(player.quat).add(player.pos);
  }
  /** [2026-12-13] 爆発：半径 R の相手（耐久を dmg 削る）と浮遊物を巻き込む。燃料タンクの誘爆もここを通る */
  blast(at, R, dmg) {
    for (const t of this.targets.list) { if (t.alive && t.pos.distanceTo(at) < R + (t.r || 0)) this._hit(t, dmg, t.pos); }
    if (this.props) for (const p of this.props.list) { if (p.alive && p.pos.distanceTo(at) < R + p.r) this.props.hit(p, dmg, p.pos); }
    for (let ei = 0; ei < this._extraProps.length; ei++) { // [EMBER G3]
      const ps = this._extraProps[ei]; // [EMBER G3]
      for (const p of ps.list) { if (p.alive && p.pos.distanceTo(at) < R + p.r) ps.hit(p, dmg, p.pos); } // [EMBER G3]
    } // [EMBER G3]
  }
  _hit(t, dmg, at) {
    if (!t.alive) return;
    if (t.hp != null && dmg < 99) { t.hp -= dmg; if (t.hp > 0) { this.weapons.explosions.spawn(at.clone(), 3); return; } }
    this.weapons._kill(t, at.clone());
  }
  /** 前方の近くにいる一番近い標的（光刃用） */
  _bladeTarget(player) {
    _d.copy(FWD).applyQuaternion(player.quat);
    let best = null, bd = BLADE.reach + 1;
    for (const t of this.targets.list) {
      if (!t.alive) continue;
      _v.subVectors(t.pos, player.pos); const dist = _v.length() - (t.r || 0);
      if (dist < bd && _v.normalize().dot(_d) > BLADE.cone) { bd = dist; best = t; }
    }
    return best;
  }

  /**
   * ctl: { ndl:拡散を撃ち続ける, orb:ホーミングを撃つ（押した瞬間）, hit:攻撃①を押した瞬間（光刃）} / null（操作不可）  [2026-12-12 武装セット]
   * 戻り値：光刃が攻撃①を使った（このフレームはミサイルを撃たない）なら true
   */
  update(dt, player, ctl, camPos) {
    if (dt <= 0) return false;
    this.ndCool = Math.max(0, this.ndCool - dt); this.orbCool = Math.max(0, this.orbCool - dt); this.blCool = Math.max(0, this.blCool - dt);
    let used = false;
    const ms = player.form === 'ms';
    this.bladeNear = !!(ctl && ms && !this.bl && this._bladeTarget(player));
    if (ctl && ctl.hit && this.bladeNear && this.blCool <= 0) { this._bladeStart(player); used = true; }
    else if (ctl && ctl.ndl && this.ndCool <= 0 && !this.bl) this._fireNeedles(player);
    if (ctl && ctl.orb && this.orbCool <= 0 && !this.bl) this._fireOrbs(player);
    this._needles(dt);
    this._orbs(dt, camPos);
    this._blade(dt, player);
    return used;
  }

  _fireNeedles(player) {
    const P = new THREE.Vector3(), D = new THREE.Vector3(); this._nose(player, P, D);
    _q.copy(player.quat);
    // 照準補正：前方の近い標的があれば、着くまでの間に動く分を先回りして円すいの中心を向ける
    let best = null, bs = NEEDLE.assist;
    for (const t of this.targets.list) {
      if (!t.alive) continue; _v.subVectors(t.pos, P); const dist = _v.length(); if (dist > NEEDLE.assistRange) continue;
      const dot = _v.divideScalar(dist || 1).dot(D); if (dot > bs) { bs = dot; best = t; }
    }
    if (best) {
      const tt = best.pos.distanceTo(P) / NEEDLE.speed;
      _v.copy(best.pos); if (best.vel) _v.addScaledVector(best.vel, tt); _v.addScaledVector(player.vel, -tt);
      _v.sub(P).normalize(); _q.setFromUnitVectors(FWD, _v);
    }
    let k = 0;
    for (const n of this.nd) {
      if (n.on) continue;
      // 円すいの中にばらす（中心を少し濃く）
      const a = Math.random() * Math.PI * 2, r = NEEDLE.cone * Math.sqrt(Math.random()) * (k === 0 ? 0 : 1);
      _v.set(Math.cos(a) * r, Math.sin(a) * r, -1).normalize().applyQuaternion(_q);
      n.on = true; n.t = NEEDLE.life * (0.85 + Math.random() * 0.15);
      n.p.copy(P).addScaledVector(_v, Math.random() * 6); n.q.copy(n.p); n.o.copy(n.p);
      n.v.copy(_v).multiplyScalar(NEEDLE.speed * (0.94 + Math.random() * 0.12)).add(player.vel);
      if (++k >= NEEDLE.count) break;
    }
    this.ndCool = NEEDLE.cool;
    if (this.audio) this.audio.needle();
    this.input && this.input.rumble && this.input.rumble(0.25, 0.2, 90); this.shake && this.shake.add(0.03);
  }
  _needles(dt) {
    const list = this.targets.list, pos = this.ndPos;
    for (let i = 0; i < this.nd.length; i++) {
      const n = this.nd[i];
      if (n.on) {
        n.q.copy(n.p); n.p.addScaledVector(n.v, dt); n.t -= dt;
        // [2026-12-13] 散弾：飛んだ距離で威力と当たりの幅が変わる
        const k = Math.max(0, Math.min(1, (n.p.distanceTo(n.o) - NEEDLE.near) / (NEEDLE.far - NEEDLE.near)));
        const hr = NEEDLE.hitR + (NEEDLE.hitRFar - NEEDLE.hitR) * k, dmg = NEEDLE.dmgNear + (NEEDLE.dmgFar - NEEDLE.dmgNear) * k;
        for (const t of list) {
          if (!t.alive) continue; const R = (t.r || 0) + hr;
          if (segD2(n.q, n.p, t.pos) < R * R) { this._hit(t, dmg, n.p); n.on = false; break; }
        }
        if (n.on && this.props) for (const p of this.props.list) {
          if (!p.alive) continue; const R = p.r + hr * 0.5;
          if (segD2(n.q, n.p, p.pos) < R * R) { this.props.hit(p, dmg, n.p); n.on = false; break; }
        }
        if (n.on && this._extraProps.length) { // [EMBER G3]
          for (let ei = 0; ei < this._extraProps.length && n.on; ei++) { // [EMBER G3]
            const ps = this._extraProps[ei]; // [EMBER G3]
            for (const p of ps.list) { // [EMBER G3]
              if (!p.alive) continue; const R = p.r + hr * 0.5; // [EMBER G3]
              if (segD2(n.q, n.p, p.pos) < R * R) { ps.hit(p, dmg, n.p); n.on = false; break; } // [EMBER G3]
            } // [EMBER G3]
          } // [EMBER G3]
        } // [EMBER G3]
        if (n.t <= 0) n.on = false;
      }
      if (n.on) {
        _v.copy(n.v).normalize();
        pos[i * 6] = n.p.x; pos[i * 6 + 1] = n.p.y; pos[i * 6 + 2] = n.p.z;
        pos[i * 6 + 3] = n.p.x - _v.x * NEEDLE.len; pos[i * 6 + 4] = n.p.y - _v.y * NEEDLE.len; pos[i * 6 + 5] = n.p.z - _v.z * NEEDLE.len;
      } else pos.fill(0, i * 6, i * 6 + 6);
    }
    this.ndMesh.geometry.attributes.position.needsUpdate = true;
  }

  _pickOrbTarget(P, D, taken) {
    let best = null, bs = -1;
    for (const t of this.targets.list) {
      if (!t.alive) continue;
      _v.subVectors(t.pos, P); const dist = _v.length(); if (dist > ORB.range) continue;
      const dot = _v.divideScalar(dist || 1).dot(D); if (dot < ORB.aim) continue;
      const s = dot * 2 - dist / ORB.range - (taken === t ? 0.6 : 0);   // 2発目は別の標的を少し優先
      if (s > bs) { bs = s; best = t; }
    }
    return best;
  }
  _fireOrbs(player) {
    const P = new THREE.Vector3(), D = new THREE.Vector3(); this._nose(player, P, D);
    const twin = player.boosting || !!player.qb, n = twin ? 2 : 1;
    let first = null;
    for (let i = 0; i < n; i++) {
      const b = this.orbs.find((o) => !o.on); if (!b) break;
      const side = n === 2 ? (i ? 1 : -1) : 0;
      _v.copy(RIGHT).applyQuaternion(player.quat).multiplyScalar(side * ORB.twinGap);
      b.on = true; b.t = ORB.life; b.pos.copy(P).add(_v);
      // 撃ち出しは少し外へ開き、そこから曲がって向かう
      b.vel.copy(D).multiplyScalar(ORB.speed0).addScaledVector(_v.normalize(), side * 90).add(player.vel);
      b.tgt = this._pickOrbTarget(P, D, first); if (!first) first = b.tgt;
      b.spr.visible = true; b.trail.reset(); b.trail.intensity = 1;
    }
    this.orbCool = ORB.cool;
    if (this.audio) this.audio.orb();
    this.input && this.input.rumble && this.input.rumble(0.35, 0.3, 140); this.shake && this.shake.add(0.05);
  }
  _orbs(dt, camPos) {
    for (const b of this.orbs) {
      if (!b.on) { if (b.trail.intensity > 0) { b.trail.intensity = Math.max(0, b.trail.intensity - dt * 3); b.trail.update(dt, b.pos, camPos); } continue; }
      b.t -= dt;
      if (b.tgt && !b.tgt.alive) b.tgt = null;
      const sp = Math.min(ORB.speedMax, b.vel.length() + ORB.accel * dt);
      if (b.tgt) {
        // 向きを標的へ回す（1秒に turn ラジアンまで）
        _d.copy(b.vel).normalize(); _v.subVectors(b.tgt.pos, b.pos).normalize();
        const ang = Math.acos(Math.max(-1, Math.min(1, _d.dot(_v))));
        if (ang > 1e-4) { const k = Math.min(1, (ORB.turn * dt) / ang); _d.lerp(_v, k).normalize(); }
        b.vel.copy(_d).multiplyScalar(sp);
      } else b.vel.setLength(sp);
      _pv.copy(b.pos); b.pos.addScaledVector(b.vel, dt);
      let boom = false;
      for (const t of this.targets.list) {
        if (!t.alive) continue; const R = (t.r || 0) + ORB.hitR;
        if (segD2(_pv, b.pos, t.pos) < R * R) { this._hit(t, 99, b.pos); b.on = false; boom = true; this.audio && this.audio.orbHit && this.audio.orbHit(); break; }
      }
      if (b.on && this.props) for (const p of this.props.list) {
        if (!p.alive) continue; const R = p.r + ORB.hitR;
        if (segD2(_pv, b.pos, p.pos) < R * R) { this.props.hit(p, 99, b.pos); b.on = false; boom = true; break; }
      }
      if (b.on && this._extraProps.length) { // [EMBER G3]
        for (let ei = 0; ei < this._extraProps.length && b.on; ei++) { // [EMBER G3]
          const ps = this._extraProps[ei]; // [EMBER G3]
          for (const p of ps.list) { // [EMBER G3]
            if (!p.alive) continue; const R = p.r + ORB.hitR; // [EMBER G3]
            if (segD2(_pv, b.pos, p.pos) < R * R) { ps.hit(p, 99, b.pos); b.on = false; boom = true; break; } // [EMBER G3]
          } // [EMBER G3]
        } // [EMBER G3]
      } // [EMBER G3]
      if (b.t <= 0) b.on = false;
      if (!b.on) {
        b.spr.visible = false;
        if (boom) {   // [2026-12-13] 当たると爆発：まわりを巻き込む
          const at = b.pos.clone(); this.weapons.explosions.spawn(at, 9); this.audio && this.audio.explosion && this.audio.explosion(0.45);
          this.shake && this.shake.add(0.08); this.blast(at, ORB.blast, ORB.splash);
        } else this.weapons.explosions.spawn(b.pos.clone(), 2);
      }
      b.spr.position.copy(b.pos); b.spr.scale.setScalar(ORB.size * (1 + Math.sin(b.t * 40) * 0.15));
      b.trail.update(dt, b.pos, camPos);
    }
  }

  _bladeStart(player) {
    const t = this._bladeTarget(player); if (!t) return;
    this.bl = { t: 0, tgt: t, side: Math.random() < 0.5 ? 1 : -1, v0: player.vel.clone() };
    this.blCool = BLADE.cool;
    if (this.audio) this.audio.bladeSwing();
    this.input && this.input.rumble && this.input.rumble(0.5, 0.4, 160);
  }
  _blade(dt, player) {
    const B = this.bl;
    if (!B) { this.arc.visible = false; return; }
    B.t += dt;
    const k = B.t / BLADE.swing, t = B.tgt;
    // 踏み込み：標的へ向かって一気に寄る（標的の速さに合わせ、残りの距離を残り時間で詰める）。止まらない
    if (!B.done && t && t.alive) {
      _v.subVectors(t.pos, player.pos); const dist = _v.length() - (t.r || 0);
      const left = Math.max(0.05, BLADE.swing - B.t);
      const want = Math.min(BLADE.lunge, dist / left);
      player.vel.copy(_v.normalize().multiplyScalar(want));
      if (t.vel) player.vel.add(t.vel);
      if (dist < BLADE.cutR) {
        B.done = true; B.cutT = B.t;
        this._hit(t, 99, t.pos);
        this.shake && this.shake.add(0.25); this.audio && this.audio.bladeHit();
        this.input && this.input.rumble && this.input.rumble(0.9, 0.9, 220);
        player.vel.multiplyScalar(0.35);   // 斬り抜けたら勢いを少し落とす（止めない）
      }
    } else if (!B.done) B.done = true;
    // 三日月の光：斬った瞬間に機体の前で振り抜く
    const sk = B.cutT != null ? (B.t - B.cutT) / 0.18 : -1;
    this.arc.visible = sk >= 0 || k < 1;
    this.arc.position.copy(player.pos).addScaledVector(_d.copy(FWD).applyQuaternion(player.quat), 12);
    this.arc.quaternion.copy(player.quat).multiply(_q.setFromAxisAngle(RIGHT, -Math.PI / 2)).multiply(_q2.setFromAxisAngle(UP, B.side * ((sk >= 0 ? sk : 0) - 0.5) * 2.2));
    this.arc.scale.setScalar(sk >= 0 ? 0.8 + 0.5 * Math.min(1, sk) : 0.5);
    this.arc.material.opacity = sk >= 0 ? Math.max(0, 1 - sk) : 0.35;
    if ((sk >= 1) || (B.cutT == null && k >= 1)) { this.bl = null; this.arc.visible = false; }
  }

  hud(sel) {
    const _bar = (el, k, txt, cls) => this.weapons._bar(el, k, txt, cls);
    const s = () => '';   // [2026-12-12] 選択の印はセット（weapons の .ws.on）で出す
    const near = this.bladeNear && this.blCool <= 0 ? 'BLADE' : '';
    _bar(this.wNd, this.ndCool > 0 ? 1 - this.ndCool / NEEDLE.cool : 1, near && sel === 'ndl' ? near : this.ndCool > 0 ? this.ndCool.toFixed(1) + 's' : 'READY', (this.ndCool > 0 ? 'cool' : '') + s('ndl'));
    _bar(this.wOrb, this.orbCool > 0 ? 1 - this.orbCool / ORB.cool : 1, near && sel === 'orb' ? near : this.orbCool > 0 ? this.orbCool.toFixed(1) + 's' : 'READY', (this.orbCool > 0 ? 'cool' : '') + s('orb'));
  }
}
