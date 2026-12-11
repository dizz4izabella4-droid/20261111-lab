// [2026-12-10] 敵ドローン（体当たり型）。昔の戦い（戦場跡）の生き残りの無人機で、採掘区・工業区の外れにも流れてきている。
// 近づいた自機に向かって加速し、ぶつかると自爆する。母艦のまわり（SAFE_R 以内）には入ってこない（泊地の防空圏）。
// ミサイル・レーザーで落とせる（weapons.js からは標的と同じ形 { pos, r, alive } に見える）。落とすと少しして巣へ戻る。
import * as THREE from 'three';
import { rng } from './util.js';
import { SPREAD } from './hakoniwa.js';   // [2026-12-11] 名所の間隔を広げたので、巣も同じ倍率で区画に合わせる

export const DRONE_R = 8;            // 当たり判定の半径(m)
const SIGHT = 1600;                  // これより近いと気づいて向かってくる(m)
const SPEED = 330, TURN = 1.8;   // 巡航（約250m/s）より速い。ブーストなら振り切れる
const SAFE_R = 1500;                 // 母艦からこの距離の内側には入らない
const RESPAWN = 45;                  // 落とされてから巣に戻るまでの秒

// 巣（docs/world_layout.md の区画に合わせる）：戦場跡に多く、採掘区・工業区の外れに少し
export const NESTS = [
  { c: [2700, 200, 2600], n: 5, label: '戦場跡' },
  { c: [3600, -200, 5200], n: 4, label: '戦場跡（奥）' },
  { c: [-3300, 600, 6400], n: 3, label: '採掘区の外れ' },
  { c: [6200, 400, -3200], n: 3, label: '工業区の外れ' },
];

// 角ばった機体（この世界の決まり：箱でできている）。暗い胴と赤い目
const bodyGeo = new THREE.BoxGeometry(9, 4, 12), finGeo = new THREE.BoxGeometry(18, 1.2, 4), eyeGeo = new THREE.BoxGeometry(3, 1.6, 1);
const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.6, metalness: 0.5 });
const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.5, 0.3) });
// [2026-12-11] 見つけやすくする赤い光（見た目だけ。当たり判定 DRONE_R は変えない）。遠くても画面上で一定の大きさに見える
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,220,200,1)'); gr.addColorStop(0.25, 'rgba(255,70,40,0.9)'); gr.addColorStop(1, 'rgba(255,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false });

export class Drones {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group); this.list = []; this.active = false;
    const r = rng(9091);
    for (const nest of NESTS) for (let i = 0; i < nest.n; i++) {
      const obj = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, bodyMat), fin = new THREE.Mesh(finGeo, bodyMat), eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0, 0.4, -6.2); obj.add(body, fin, eye); this.group.add(obj);
      const glow = new THREE.Sprite(glowMat); glow.scale.setScalar(0.022); glow.renderOrder = 5; obj.add(glow);
      const home = new THREE.Vector3(...nest.c).multiplyScalar(SPREAD).add(new THREE.Vector3((r() - 0.5) * 500, (r() - 0.5) * 300, (r() - 0.5) * 500));
      this.list.push({ drone: true, obj, pos: obj.position, r: DRONE_R, alive: true, t: 0, home, vel: new THREE.Vector3(), chase: false, ph: r() * 6.28 });
    }
    this.reset();
  }
  /** 全部を巣に戻す（出撃のたび） */
  reset() { for (const d of this.list) { d.alive = true; d.t = 0; d.chase = false; d.pos.copy(d.home); d.vel.set(0, 0, 0); d.obj.visible = this.active; } }
  setActive(on) { this.active = on; this.group.visible = on; if (!on) for (const d of this.list) d.chase = false; }
  kill(d) { d.alive = false; d.t = RESPAWN; d.obj.visible = false; d.chase = false; }
  /**
   * player：自機（pos）、onRam(d)：ぶつかった（自機の半径 pr を足した距離）、flying：自機が飛行中か
   * 戻り値：いま向かってきている数
   */
  update(dt, player, pr, flying, onRam) {
    if (!this.active) return 0;
    const pp = player.pos, safe = pp.length() < SAFE_R;
    let n = 0;
    for (const d of this.list) {
      if (!d.alive) { d.t -= dt; if (d.t <= 0) { d.alive = true; d.pos.copy(d.home); d.vel.set(0, 0, 0); d.obj.visible = true; } continue; }
      const dist = d.pos.distanceTo(pp);
      d.chase = flying && !safe && (d.chase ? dist < SIGHT * 1.6 : dist < SIGHT);
      const want = _w;
      if (d.chase) { want.copy(pp).sub(d.pos).normalize().multiplyScalar(SPEED); n++; }
      else { // 巣のまわりをゆっくり漂う
        d.ph += dt * 0.4;
        want.set(Math.cos(d.ph) * 40, Math.sin(d.ph * 0.7) * 20, Math.sin(d.ph) * 40).add(d.home).sub(d.pos).multiplyScalar(0.4).clampLength(0, 60);
      }
      // 速度を目標へ寄せる（向きは TURN、速さは ACCEL）
      d.vel.lerp(want, 1 - Math.exp(-TURN * dt));
      const sp = d.vel.length(); if (sp > SPEED) d.vel.multiplyScalar(SPEED / sp);
      d.pos.addScaledVector(d.vel, dt);
      // 母艦のまわりに入らない
      const L = d.pos.length(); if (L < SAFE_R) d.pos.multiplyScalar(SAFE_R / L);
      if (d.vel.lengthSq() > 1) d.obj.lookAt(_l.copy(d.pos).sub(d.vel));
      if (d.chase && dist < d.r + pr + 2) { onRam && onRam(d); }
    }
    return n;
  }
}
const _w = new THREE.Vector3(), _l = new THREE.Vector3();
