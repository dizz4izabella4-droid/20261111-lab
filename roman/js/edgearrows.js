// [2026-12-12] 画面端の矢印：画面の外にいる敵機の方向を、画面のふちに三角で示す。
// 色は距離で変わる（近い＝赤、中＝橙、遠い＝水色）。境目と数は enemies.js の CB にある。
import * as THREE from 'three';
import { CB } from './enemies.js';

const _p = new THREE.Vector3();
const COL = { near: '#ff3b30', mid: '#ff9f2e', far: '#7fd8ff' };

export class EdgeArrows {
  /** opt.marks：画面の中にいる敵にも付ける小さな四角の数（0＝付けない。[2026-12-15] 街のドローン用） */
  constructor(opt = {}) {
    this.root = document.createElement('div');
    this.root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;overflow:hidden';
    document.body.appendChild(this.root);
    this.els = [];
    for (let i = 0; i < CB.arrowMax; i++) {
      const e = document.createElement('div');
      e.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;border-top:9px solid transparent;border-bottom:9px solid transparent;border-left:18px solid #f00;display:none;filter:drop-shadow(0 0 4px rgba(0,0,0,.8))';
      this.root.appendChild(e); this.els.push(e);
    }
    this.marks = [];
    for (let i = 0; i < (opt.marks || 0); i++) {
      const e = document.createElement('div');
      e.style.cssText = 'position:absolute;left:0;top:0;width:18px;height:18px;border:2px solid #ff3b30;transform:rotate(45deg);display:none;filter:drop-shadow(0 0 3px #000)';
      this.root.appendChild(e); this.marks.push(e);
    }
  }
  hide() { for (const e of this.els) e.style.display = 'none'; for (const e of this.marks) e.style.display = 'none'; }
  /** camera：描画カメラ、list：敵機（{pos, alive}）、from：自機の位置（距離の色分け用） */
  update(camera, list, from) {
    const W = innerWidth, H = innerHeight, hw = W / 2, hh = H / 2, m = 34;
    camera.updateMatrixWorld();
    let k = 0, mk = 0;
    for (const u of list) {
      if (k >= this.els.length && mk >= this.marks.length) break;
      if (!u.alive) continue;
      _p.copy(u.pos).applyMatrix4(camera.matrixWorldInverse);   // カメラから見た位置（−Z が前）
      let x, y;
      if (_p.z < 0) {
        const q = _p.clone().applyMatrix4(camera.projectionMatrix);
        if (Math.abs(q.x) <= 1 && Math.abs(q.y) <= 1) {   // 画面内なら矢印は出さない（目印の四角があれば付ける）
          if (mk < this.marks.length) { const e = this.marks[mk++]; e.style.display = 'block'; e.style.transform = `translate(${(q.x * 0.5 + 0.5) * W - 9}px,${(-q.y * 0.5 + 0.5) * H - 9}px) rotate(45deg)`; }
          continue;
        }
        x = q.x * hw; y = q.y * hh;
      } else { x = _p.x; y = _p.y; if (Math.abs(x) + Math.abs(y) < 1e-3) y = -1; }   // 背後：横・上下の向きだけ使う
      if (k >= this.els.length) continue;
      const s = Math.min((hw - m) / Math.abs(x || 1e-6), (hh - m) / Math.abs(y || 1e-6));
      const sx = hw + x * s, sy = hh - y * s;
      const d = u.pos.distanceTo(from);
      const e = this.els[k++];
      e.style.display = 'block';
      e.style.borderLeftColor = d < CB.arrowNear ? COL.near : d < CB.arrowFar ? COL.mid : COL.far;
      const sc = d < CB.arrowNear ? 1.25 : d < CB.arrowFar ? 1 : 0.8;
      e.style.transform = `translate(${sx}px,${sy}px) rotate(${Math.atan2(-y, x)}rad) scale(${sc}) translate(-9px,-9px)`;
    }
    for (; k < this.els.length; k++) this.els[k].style.display = 'none';
    for (; mk < this.marks.length; mk++) this.marks[mk].style.display = 'none';
  }
}
