// 標的ドローン（動かない的）。壊すと約10秒後に同じ場所へ戻る。
// 置き場所は「出発点から前方の進路沿い」。構造物（箱）やデブリから一定距離を離して置く。
import * as THREE from 'three';
import { rng } from './util.js';

export const TARGET_R = 9;          // 当たり判定の半径(m)
const RESPAWN = 10;                 // 復活までの秒数
const CLEAR = 25;                   // 障害物から最低これだけ離す(m)

const coreGeo = new THREE.IcosahedronGeometry(4.5, 0);
const ringGeo = new THREE.TorusGeometry(8, 0.55, 6, 32);
const coreMat = new THREE.MeshStandardMaterial({ color: 0x331a10, emissive: new THREE.Color(3.2, 1.3, 0.35), roughness: 0.4, metalness: 0.3 });
const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.9, 0.3) });

// [2026-12-10] 標的の輪の帯の実写画像（Gemini 指示書23）。表示用の画像を差し替えるだけ。読めなければ従来の単色のまま
new THREE.TextureLoader().load('textures/tex_target_ring.webp', (tx) => {
  tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.MirroredRepeatWrapping; tx.repeat.set(1, 2);
  ringMat.map = tx; ringMat.color.setRGB(1.8, 1.8, 1.8); ringMat.needsUpdate = true;
});

export class Targets {
  constructor(scene) {
    this.scene = scene; this.list = []; this.group = new THREE.Group(); scene.add(this.group);
  }
  clear() { for (const t of this.list) this.group.remove(t.obj); this.list.length = 0; }
  _add(pos) {
    const obj = new THREE.Group(); obj.position.copy(pos);
    const core = new THREE.Mesh(coreGeo, coreMat); const ring = new THREE.Mesh(ringGeo, ringMat);
    const ring2 = new THREE.Mesh(ringGeo, ringMat); ring2.rotation.y = Math.PI / 2;
    obj.add(core, ring, ring2); this.group.add(obj);
    this.list.push({ pos: obj.position, r: TARGET_R, alive: true, t: 0, obj, spin: 0.6 + this.list.length % 5 * 0.15 });
  }
  /**
   * 進路沿いに count 個置く。
   * spawn: 出発点 / fwd: 前方向(単位) / gap(p): 点pから最寄りの障害物表面までの距離 / n: 個数
   * los(a,b): aからbまで障害物が無いか。進路の中心線から見通せる所にだけ置く（壁の外側に置かないため）
   */
  place(spawn, fwd, gap, n = 14, seed = 7, los = null, keep = false) {
    if (!keep) this.clear();   // [2026-12-19] keep：今ある的を残したまま足す（フリーフライトの追加の訓練空域）
    const r = rng(seed), up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(fwd, up); if (right.lengthSq() < 1e-6) right.set(1, 0, 0); right.normalize();
    const up2 = new THREE.Vector3().crossVectors(right, fwd).normalize();
    const p = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const d = 450 + (i + r()) * (3000 / n);              // 前方 450〜3450m に散らす
      for (let k = 0; k < 40; k++) {                       // 置けなければ横のずれを小さくしながら引き直す
        const s = 1 - k / 40;
        c.copy(spawn).addScaledVector(fwd, d);
        p.copy(c).addScaledVector(right, (r() * 2 - 1) * 220 * s).addScaledVector(up2, (r() * 2 - 1) * 120 * s);
        if (gap(p) > TARGET_R + CLEAR && (!los || (gap(c) > 5 && los(c, p)))) { this._add(p); break; }
      }
    }
    return this.list.length;
  }
  kill(t) { t.alive = false; t.t = RESPAWN; t.obj.visible = false; }
  update(dt) {
    for (const t of this.list) {
      if (!t.alive) { t.t -= dt; if (t.t <= 0) { t.alive = true; t.obj.visible = true; t.obj.scale.setScalar(0.01); } continue; }
      t.obj.rotation.y += dt * t.spin; t.obj.rotation.x += dt * t.spin * 0.4;
      if (t.obj.scale.x < 1) t.obj.scale.setScalar(Math.min(1, t.obj.scale.x + dt * 2));
    }
  }
}
