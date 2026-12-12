// [2026-12-12] 初回任務の往路（P1）の道案内（本人の試遊：「キャノンを正面に捉えようとするとマークが飛び退く」「どっちに向かえばいいかわからない」
// 「はっきり対象が見えるのも変なので、ある程度のルートを示す親切なUI」）。
// ・航路：母艦の先 → 人工惑星の上を越える → 岩の帯（11枚）それぞれの「抜け道」（岩から十分離れた点）→ 砲の手前。航路点（NAV）を順に追う。
// ・空間に航路のリング（低ポリの光る輪）を、自機の先へ一定間隔で並べる。くぐって進めば抜け道を通れる。
// ・画面：次の航路点の印（NAV n/N と距離）と、大きく外れているときだけ「右へ 40°」のような向きの案内。
// ・砲そのものの印は、航路を終えてから（砲まで NAV.showTarget 以内）だけ出す。
import * as THREE from 'three';

export const NAV = {
  ringGap: 600,       // リングの間隔（m）
  ringN: 9,           // 先に並べるリングの数
  ringR: 42,          // リングの半径（m）
  clear: 200,         // 抜け道の、岩の表面からの最低の余裕（m）。[2026-12-12] 岩を大きくしたので 260→200
  search: 2400,       // 抜け道を探す、道筋の中心からの範囲（m）
  pass: 350,          // この距離まで近づくか、追い越したら次の航路点へ
  offDeg: 14,         // 機首からこの角度より外れたら、向きの案内を出す
  showTarget: 9000,   // 航路を終え、砲までこの距離になったら砲の印を出す
};

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);

export class M1Nav {
  /** d：{ scene, hud }、rocks：mission の岩 [{p,r}]、slabs：岩の帯の中心 [Vector3]、cannonC：砲の中心 */
  constructor(d) {
    this.d = d; this.pts = null; this.i = 0; this.rings = [];
    const mat = new THREE.MeshBasicMaterial({ color: 0x6ff3ff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    const geo = new THREE.TorusGeometry(NAV.ringR, 2.6, 4, 18);
    for (let k = 0; k < NAV.ringN; k++) { const m = new THREE.Mesh(geo, mat.clone()); m.visible = false; m.frustumCulled = false; d.scene.add(m); this.rings.push(m); }
    // 画面の印と向きの案内
    const host = document.getElementById('home'), par = host && host.parentNode ? host.parentNode : document.body;
    this.mk = document.createElement('div'); this.mk.className = 'mk nav'; this.mk.innerHTML = '<div class="d"></div><span>NAV</span><em></em>'; this.mk.style.display = 'none'; par.appendChild(this.mk);
    this.cue = document.createElement('div'); this.cue.id = 'm1cue';
    this.cue.style.cssText = 'position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:13;pointer-events:none;color:#6ff3ff;font:bold 20px/1.3 sans-serif;letter-spacing:.12em;text-shadow:0 0 8px #0af,0 0 2px #000;text-align:center;display:none';
    document.body.appendChild(this.cue);
    if (!document.getElementById('m1navcss')) {
      const st = document.createElement('style'); st.id = 'm1navcss';
      st.textContent = '.mk.nav{color:#6ff3ff;font-weight:bold}.mk.nav .d{width:22px;height:22px;margin:-11px 0 0 -11px;border:2px solid #6ff3ff;border-radius:50%;transform:none;box-shadow:0 0 8px #0af}'
        + '.mk.nav.edge .d{width:0;height:0;margin:-12px 0 0 -12px;border:none;border-radius:0;box-shadow:none;border-left:12px solid transparent;border-right:12px solid transparent;border-bottom:22px solid #6ff3ff;transform:rotate(var(--a))}';
      document.head.appendChild(st);
    }
  }
  /** 航路を作る（岩の帯ができてから1回） */
  build(rocks, slabs, cannonC) {
    const pts = [new THREE.Vector3(0, 1600, -5000), new THREE.Vector3(0, 2000, -11000)];   // 母艦の先 → 人工惑星（あるとき）の上を越える
    for (const c of slabs) {
      const near = rocks.filter(o => Math.abs(o.p.z - c.z) < 1200);
      const pv = pts[pts.length - 1];   // [2026-12-12] 帯を2層にしたので、前の航路点から横に近い抜け道を選ぶ（ジグザグを小さく）
      let best = null, bs = -Infinity;
      for (let gx = -NAV.search; gx <= NAV.search; gx += 100) for (let gy = -NAV.search; gy <= NAV.search; gy += 100) {
        if (Math.hypot(gx, gy) > NAV.search) continue;
        const off = Math.hypot(c.x + gx - pv.x, c.y + gy - pv.y);
        _v.set(c.x + gx, c.y + gy, c.z);
        let cl = Infinity; for (const o of near) cl = Math.min(cl, o.p.distanceTo(_v) - o.r);
        if (cl < NAV.clear) continue;
        const s = Math.min(cl, 600) - off * 0.25;   // 余裕があって、道筋の中心に近い所
        if (s > bs) { bs = s; best = _v.clone(); }
      }
      pts.push(best || new THREE.Vector3(c.x + NAV.search, c.y, c.z));
    }
    this.pts = pts; this.cannonC = cannonC.clone(); this.i = 0;
    return pts;
  }
  reset() { this.i = 0; }
  hide() { this.mk.style.display = 'none'; this.cue.style.display = 'none'; for (const r of this.rings) r.visible = false; }
  get done() { return !this.pts || this.i >= this.pts.length; }
  /** 毎フレーム（カメラが決まったあと）。player：{ pos, quat } */
  update(player, cam) {
    if (!this.pts) return this.hide();
    const P = player.pos;
    // 次の航路点：近づいたか、追い越した（航路は −Z へ進む）ら次へ
    while (this.i < this.pts.length) { const w = this.pts[this.i]; if (P.distanceTo(w) < NAV.pass || P.z < w.z - 50) this.i++; else break; }
    if (this.done) { this.hide(); return; }
    const w = this.pts[this.i], dist = P.distanceTo(w);
    this.d.hud.marker(this.mk, w, cam, `${this.i + 1}/${this.pts.length}  ${dist < 1000 ? Math.round(dist) + 'm' : (dist / 1000).toFixed(1) + 'km'}`);
    // リング：自機から次の航路点へ、その先は航路どおりに並べる
    let a = P.clone(), j = this.i, along = NAV.ringGap * 0.8, k = 0;
    while (k < this.rings.length && j < this.pts.length) {
      const b = this.pts[j], seg = b.distanceTo(a);
      if (along <= seg) {
        const r = this.rings[k++], dir = _v2.copy(b).sub(a).normalize();
        r.position.copy(a).addScaledVector(dir, along); r.quaternion.setFromUnitVectors(_z, dir);
        const dd = r.position.distanceTo(P); r.material.opacity = Math.min(0.85, Math.max(0, (dd - 60) / 300)) * (1 - 0.06 * k);
        r.visible = true; along += NAV.ringGap;
      } else { along -= seg; a = b.clone(); j++; }
    }
    for (; k < this.rings.length; k++) this.rings[k].visible = false;
    // 向きの案内：機首（−Z）から外れている角度と方向
    _q.copy(player.quat).invert(); _v.copy(w).sub(P).applyQuaternion(_q).normalize();   // 機体から見た向き（x 右・y 上・−z 前）
    const deg = Math.acos(Math.max(-1, Math.min(1, -_v.z))) * 180 / Math.PI;
    if (deg > NAV.offDeg) {
      const h = Math.abs(_v.x) > 0.25 * Math.hypot(_v.x, _v.y) ? (_v.x > 0 ? '右' : '左') : '', v = Math.abs(_v.y) > 0.25 * Math.hypot(_v.x, _v.y) ? (_v.y > 0 ? '上' : '下') : '';
      const arrow = { '右': '▶', '左': '◀', '上': '▲', '下': '▼', '右上': '◥', '右下': '◢', '左上': '◤', '左下': '◣' }[h + v] || '▶';
      this.cue.textContent = deg > 120 ? `${arrow} 航路は後ろ ― ${h}${v || (h ? '' : '右')}へ大きく旋回` : `${arrow} ${h}${v}へ ${Math.round(deg)}°`;
      this.cue.style.display = '';
    } else this.cue.style.display = 'none';
  }
}
