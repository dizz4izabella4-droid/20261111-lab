// [2026-12-10] レーザーで壊した構造物の「崩れ」（見た目だけ）。当たり判定の箱を外す処理は destruct.js のまま。
// 1) shatter：壊れて隠れる部品を、その場で破片（同じ形の板・箱）として飛ばし、回しながら数秒で小さくして消す。
// 2) cascade：1つの構造物がある程度壊れたら、壊れた点から外へ向かって残りの箱を順に壊していく（連鎖崩壊）。
//    最後に、隠せない大きな部品（コロニーの円筒など）も隠して、その構造物を丸ごと消す。restoreAll で元に戻る。
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _v = new THREE.Vector3(), _dq = new THREE.Quaternion();
const MAX_ALIVE = 180;      // 同時に飛んでいる破片の上限（描画の重さ対策）
const MAX_PER_CALL = 20;    // 1回の破壊で出す破片の上限
const MAX_SIZE = 3000;      // これより大きい部品は破片にしない（m）。長い柱も、ゆっくり回りながら離れていく
const CASC_SPEED = 220;     // 連鎖崩壊が広がる速さ（m/秒）
const CASC_PER_FRAME = 14;  // 連鎖崩壊で1フレームに壊す箱の上限

export class Collapse {
  constructor(scene) {
    this.scene = scene; this.pieces = []; this.casc = [];
    this.from = new THREE.Vector3(); this.dir = null;   // 次の shatter の「壊れた点」と射線の向き（呼ぶ側が設定）
  }

  /** 隠れる直前の部品（destruct.js の rec の配列）を破片として飛ばす */
  shatter(recs) {
    let n = 0;
    for (const r of recs) {
      if (this.pieces.length >= MAX_ALIVE || n >= MAX_PER_CALL) break;
      const o = r.o; if (!o || !o.geometry || !o.material) continue;
      if (r.i < 0) { if (!o.visible) continue; o.updateWorldMatrix(true, false); _m.copy(o.matrixWorld); }
      else { o.updateWorldMatrix(true, false); _m.multiplyMatrices(o.matrixWorld, r.m); }
      _m.decompose(_p, _q, _s);
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const size = o.geometry.boundingSphere.radius * Math.max(_s.x, _s.y, _s.z);
      if (!(size > 0.05) || size > MAX_SIZE) continue;
      const mesh = new THREE.Mesh(o.geometry, o.material);
      mesh.position.copy(_p); mesh.quaternion.copy(_q); mesh.scale.copy(_s);
      // 壊れた点から外へ。射線の向きの成分は少し残す（押し出される感じ）
      _v.copy(_p).sub(this.from);
      if (this.dir) _v.addScaledVector(this.dir, -0.6 * _v.dot(this.dir));
      if (_v.lengthSq() < 1e-4) _v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
      _v.normalize();
      const k = Math.min(1, Math.max(0.12, 30 / size));        // 大きい部品ほどゆっくり
      const vel = _v.clone().multiplyScalar((10 + Math.random() * 24) * k)
        .add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(8 * k));
      if (this.dir) vel.addScaledVector(this.dir, (4 + Math.random() * 10) * k);
      const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const spin = (0.4 + Math.random() * 1.8) * Math.min(1, Math.max(0.15, 20 / size));
      this.scene.add(mesh);
      this.pieces.push({ mesh, vel, axis, spin, s0: _s.clone(), t: 0, life: 4 + Math.random() * 2.5 });
      n++;
    }
    return n;
  }

  /** 連鎖崩壊を始める。own：壊す構造物（boxes・destroyed・group を持つ）、at：起点、destroy(bx)：箱を壊して壊れた箱の配列を返す、boom(p,size)：爆発 */
  cascade(own, at, destroy, boom) {
    if (own._casc) return false;
    own._casc = true;
    this.casc.push({ own, at: at.clone(), r: 0, t: 0, destroy, boom, bt: 0 });
    return true;
  }

  update(dt) {
    // 破片
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i]; p.t += dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      _dq.setFromAxisAngle(p.axis, p.spin * dt); p.mesh.quaternion.premultiply(_dq);
      const fade = Math.min(1, Math.max(0, (p.life - p.t) / 1.2));
      p.mesh.scale.copy(p.s0).multiplyScalar(fade);
      if (p.t >= p.life) { this.scene.remove(p.mesh); this.pieces.splice(i, 1); }
    }
    // 連鎖崩壊
    for (let i = this.casc.length - 1; i >= 0; i--) {
      const c = this.casc[i];
      if (!c.own._casc) { this.casc.splice(i, 1); continue; }   // 復元された
      c.t += dt; c.r += CASC_SPEED * dt; c.bt -= dt;
      let k = 0;
      const list = c.own.boxes.slice();
      for (const bx of list) {
        if (k >= CASC_PER_FRAME) break;
        const b = bx.b;
        _p.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
        if (_p.distanceTo(c.at) > c.r) continue;
        this.from.copy(c.at); this.dir = null;
        const gone = c.destroy(bx); if (!gone.length) continue;
        k++;
        if (c.bt <= 0) { c.bt = 0.09; c.boom(_p.clone(), Math.min(28, Math.max(4, Math.cbrt((b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2])) / 3)), false); }
      }
      if (!c.own.boxes.length || c.t > 25) {
        // 隠せない大きな部品（円筒など）と、穴の印も隠して、構造物を丸ごと消す
        const hid = c.own._cHidden || (c.own._cHidden = []);
        c.own.group.traverse((o) => { if ((o.isMesh || o.isLineSegments) && o.visible) { o.visible = false; hid.push(o); } });
        c.boom(c.at.clone(), 40, true);
        this.casc.splice(i, 1);
      }
    }
  }

  /** 破片と連鎖を全部やめる（出撃し直し・コース切替のとき） */
  clear() {
    for (const p of this.pieces) this.scene.remove(p.mesh);
    this.pieces.length = 0; this.casc.length = 0;
  }
}
