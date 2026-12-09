// [Claude追記 2026-12-09] 箱庭（試作）：全部の構造物を1つの空間に座標で並べる。
// 並びは試作（ユーザーが遊んでから決める）。母艦アルバトロスを原点近くに置き、機体は -Z が前。
// ・空間の下に大きな光るグリッド（100m・1km）を敷く（テスト場の距離感）。
// ・F4 で全部の構造物をテスト場のグリッド柄に切り替える（setGridSkin）。
// ・当たり判定は、自機から ACTIVE_R 以内の構造物の箱だけを boxes に入れる（update で入れ替え）。
import * as THREE from 'three';
import { StructureCourse } from './course.js';
import { gridMaterial } from './range.js';
import { indexVisuals, destroyBox, restoreAll } from './destruct.js';

// 名前：[中心x, 中心y, 中心z]（m）。構造物の外形の中心をこの点に合わせる
export const LAYOUT = {
  carrier:   [0, 0, 0],             // 母艦アルバトロス（原点）
  rings:     [0, 0, -4200],         // 正面：リング群
  station:   [2600, 250, -3000],    // 右前：宇宙ステーション
  lattice:   [-2600, 0, -3000],     // 左前：立体格子の檻
  wheel:     [1500, 1900, -2600],   // 右上：車輪ステーション（パネル畑の代わり）
  reactor:   [2600, 0, -6800],      // ステーションの裏：反応炉通路
  colony_wings: [-6400, 0, -8200],  // 左奥：コロニー（太陽電池翼つき）
  trench:    [5600, -400, -8600],   // 右奥：トレンチ
  asteroids: [-2400, 0, 6200],      // 母艦の後ろ：小惑星帯
  wreck:     [2400, 0, 6200],       // 母艦の後ろ：艦隊の残骸
  // 小物（名所の間）
  buoy:      [-700, 260, -1500],
  cargo:     [-1400, -150, -1900],
  rockfield: [1300, 350, -1700],
  depot:     [1500, -250, 1600],
  shards:    [-1600, 200, 1900],
  panels:    [4600, 300, -1500],
  // [Claude 2026-12-09] 着陸できる巨大隕石（structures_g.js）。外形どうし60m以上を確認済み
  rock_slab:   [0, -1000, -2600],    // 母艦とリング群の間の下：平たい巨岩（下をくぐれる）
  rock_canyon: [-5400, 400, -4400],  // 左、格子の檻とコロニーの間：割れ目の巨岩
  rock_tunnel: [0, 1700, 3600],      // 母艦の後ろの上：トンネルの巨岩
};
const ACTIVE_R = 3500;   // これより遠い構造物の箱は調べない（レーザーの届く距離3000mより少し長く）
const MOTHER = 'carrier';

export class Hakoniwa {
  /** opts.exclude：置かない構造物の名前（本編では見た目だけの母艦 'carrier' を外し、本物の母艦を使う） */
  constructor(scene, opts = {}) {
    const ex = new Set(opts.exclude || []);
    this.name = 'hakoniwa'; this.label = '箱庭（試作）';
    this.group = new THREE.Group(); scene.add(this.group);
    this.parts = []; this.partOf = new Map(); this.boxes = []; this.gates = []; this.passed = 0;
    for (const [name, c] of Object.entries(LAYOUT)) {
      if (ex.has(name)) continue;
      const sc = new StructureCourse(this.group, name);
      // 外形の中心を c に合わせる（箱も同じだけずらす。回転はしない＝軸平行のまま）
      const bb = bounds(sc.boxes), off = new THREE.Vector3(c[0] - (bb[0] + bb[3]) / 2, c[1] - (bb[1] + bb[4]) / 2, c[2] - (bb[2] + bb[5]) / 2);
      sc.group.position.add(off);
      for (const bx of sc.boxes) { const b = bx.b; b[0] += off.x; b[1] += off.y; b[2] += off.z; b[3] += off.x; b[4] += off.y; b[5] += off.z; }
      // ワープ先：その構造物のコースの出撃点（同じだけずらす）と向き
      const part = { name, label: sc.label, own: sc, bb: bounds(sc.boxes), active: false, spawn: sc.spawn.clone().add(off), yaw: sc.yaw };
      indexVisuals(sc);
      for (const bx of sc.boxes) this.partOf.set(bx, part);
      this.parts.push(part);
      // 着陸面（structures_g の pads）も同じだけずらして集める [2026-12-09]
      if (sc.pads) for (const pd of sc.pads) (this.pads || (this.pads = [])).push({ ...pd, c: [pd.c[0] + off.x, pd.c[1] + off.y, pd.c[2] + off.z] });
    }
    this.vis = true; // main.js の indexVisuals を飛ばす（部品ごとに済ませた）
    this.visStat = { parts: this.parts.length, boxes: this.parts.reduce((n, p) => n + p.own.boxes.length, 0) };
    // 出撃点：母艦の艦首の少し先、前（-Z）向き
    const mp = this.parts.find(p => p.name === MOTHER), m = mp ? mp.bb : [-200, -107, -900, 200, 107, 900];
    this.spawn = new THREE.Vector3(0, m[4] + 40, m[2] - 220); this.yaw = 0;
    this.bounds = bounds(this.parts.flatMap(p => p.own.boxes));
    // [2026-12-09] 下の光るグリッド（地平のように続く床）は、宇宙感がなくなるのでやめた（利用者の希望）。_floor() は残してある
    this._skin = false;
    this.update(this.spawn, true);
  }
  /** 自機の近くの構造物だけ当たり判定に入れる */
  update(p, force) {
    let changed = !!force;
    for (const part of this.parts) {
      const b = part.bb;
      const dx = Math.max(b[0] - p.x, 0, p.x - b[3]), dy = Math.max(b[1] - p.y, 0, p.y - b[4]), dz = Math.max(b[2] - p.z, 0, p.z - b[5]);
      const on = dx * dx + dy * dy + dz * dz < ACTIVE_R * ACTIVE_R;
      if (on !== part.active) { part.active = on; changed = true; }
    }
    if (changed) { this.boxes.length = 0; for (const part of this.parts) if (part.active) for (const bx of part.own.boxes) this.boxes.push(bx); }
    return changed;
  }
  activeNames() { return this.parts.filter(p => p.active).map(p => p.name); }
  isMother(bx) { const p = this.partOf.get(bx); return !!p && p.name === MOTHER; }
  destroyBox(bx) {
    const part = this.partOf.get(bx); if (!part) return [];
    const gone = destroyBox(part.own, bx);
    if (gone.length) { const s = new Set(gone); for (let i = this.boxes.length - 1; i >= 0; i--) if (s.has(this.boxes[i])) this.boxes.splice(i, 1); }
    return gone;
  }
  restoreAll() { for (const part of this.parts) restoreAll(part.own); this.update(this.spawn, true); }
  resetGates() {}
  checkGates() { return false; }

  /** F4：全部の構造物をテスト場のグリッド柄に切り替える／戻す */
  setGridSkin(on) {
    if (on === this._skin) return; this._skin = on;
    const gm = gridMaterial();
    for (const part of this.parts) part.own.group.traverse(o => {
      if (!o.isMesh || o === this.floor) return;
      if (on) { if (!o.userData.skin0) o.userData.skin0 = o.material; o.material = gm; } else if (o.userData.skin0) o.material = o.userData.skin0;
    });
  }
  toggleGridSkin() { this.setGridSkin(!this._skin); return this._skin; }

  // 空間の下の光るグリッド（当たり判定なし）。100m の細い線と 1km の太い線。遠くは薄く消える
  _floor() {
    const b = this.bounds, y = b[1] - 350, W = 40000;
    const mat = new THREE.ShaderMaterial({
      uniforms: { cam: { value: new THREE.Vector3() } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform vec3 cam; varying vec3 vW;
        float ln(vec2 p, float s, float w){ vec2 q=abs(fract(p/s-0.5)-0.5)*s; vec2 f=fwidth(p)*w; vec2 a=1.0-smoothstep(vec2(0.0),f,q); return max(a.x,a.y); }
        void main(){ vec2 p=vW.xz; float d=length(vW-cam);
          float fine=ln(p,100.0,1.2)*(1.0-smoothstep(1500.0,6000.0,d));
          float big=ln(p,1000.0,2.2);
          float axis=ln(p,40000.0,3.0);
          vec3 c=vec3(0.25,0.85,0.75)*fine*0.35+vec3(0.35,1.0,0.9)*big*0.9+vec3(1.0,0.55,0.25)*axis*1.2;
          float fade=1.0-smoothstep(9000.0,19000.0,d);
          gl_FragColor=vec4(c*fade,1.0); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const g = new THREE.PlaneGeometry(W, W); g.rotateX(-Math.PI / 2);
    this.floor = new THREE.Mesh(g, mat); this.floor.position.set(0, y, 0); this.floor.frustumCulled = false; this.floor.renderOrder = -1;
    this.floor.onBeforeRender = (r, s, cam) => mat.uniforms.cam.value.copy(cam.position);
    this.group.add(this.floor);
  }
}

function bounds(boxes) {
  const o = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const { b } of boxes) for (let i = 0; i < 3; i++) { if (b[i] < o[i]) o[i] = b[i]; if (b[i + 3] > o[i + 3]) o[i + 3] = b[i + 3]; }
  return o;
}
