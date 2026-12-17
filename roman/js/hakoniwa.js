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
export const PLANET = [0, 0, -10500];   // [2026-12-10] 人工惑星の中心（docs/world_layout.md ⑦）
export const LAYOUT = {
  // [2026-12-10] 配置に意味を持たせて組み直した（docs/world_layout.md）。軸：−Z＝航路の先（前）、＋Z＝後ろ、＋X＝右、＋Y＝上（地球は下）
  // ① 母艦泊地（原点）：母艦と、補給・荷揚げ・出港の目印
  carrier:   [0, 0, 0],             // 母艦アルバトロス
  depot:     [700, -60, 300],       // 補給基地：母艦の右舷に横付けして燃料・弾薬を渡す
  cargo:     [700, 260, 950],       // 漂う貨物：補給基地から荷揚げを待つコンテナ
  buoy:      [-150, 220, -1600],    // 中継ブイ：出港航路の入口の目印
  // ② 出港航路（前方）：加速リングの列と、航路を見張る管制・乗員の住まい
  rings:     [0, 0, -3900],         // リング群：航路の加速ゲート（中をくぐって出港する）
  station:   [1550, 0, -3900],      // 宇宙ステーション：航路の管制・中継港
  wheel:     [1550, 1750, -3900],   // 車輪ステーション：管制の乗員が暮らす回転居住区
  rock_slab: [0, -1000, -2600],     // 平たい巨岩：航路の下に係留した、着地・蹴り出しの訓練岩
  // ③ 工業区（右）：艦を造る骨組み、そこへ電気を送る炉、資材を運ぶ溝、外した太陽電池の置き場
  lattice:   [4000, 0, -1500],      // 立体格子の檻：建造ドックの骨組み
  reactor:   [4000, 0, -5400],      // 反応炉通路：ドックへ送電する動力炉
  trench:    [5450, -400, -5300],   // トレンチ：資材を運ぶ搬送溝
  panels:    [5250, 300, -1500],    // 古いパネル群：交換で外した太陽電池の置き場
  // ④ 居住区（左）：泊地の人々のコロニー（翼で発電）
  colony_wings: [-5300, 0, -4600],
  // ⑤ 採掘区（左後ろ）：小惑星帯から岩を掘り、運び出す
  asteroids:   [-3300, 0, 4300],    // 小惑星帯：資源の採掘場
  rock_canyon: [-3300, -1000, 1200],// 割れ目の巨岩：掘り進めてできた割れ目
  rock_tunnel: [-1500, -700, 4300], // トンネルの巨岩：運び出し用に掘り抜いたトンネル
  rockfield:   [-1500, 300, 2100],  // 隕石群：泊地へ運ぶ前に集めた岩
  // ⑥ 戦場跡（右後ろ）：昔の戦いで沈んだ艦隊と、泊地へ流れてくる破片
  wreck:     [2700, 0, 4300],       // 艦隊の残骸
  shards:    [1300, 300, 3000],     // 破片群：残骸から泊地のほうへ流れてきた破片
  // ⑦ 人工惑星（航路の先）：一辺2kmの本体に、街・溝・港・尖塔・アンテナ林。origin＝惑星の中心（6つを同じ座標で重ねる）。ワープは溝（正面）だけ
  pl_core:   { origin: PLANET, nowarp: true },
  pl_trench: { origin: PLANET },   // 正面（泊地側）の溝
  pl_city:   { origin: PLANET, nowarp: true },   // 上の面の街
  pl_port:   { origin: PLANET, nowarp: true },   // 右の面の港
  pl_spires: { origin: PLANET, nowarp: true },   // 下の面の尖塔
  pl_array:  { origin: PLANET, nowarp: true },   // 奥の面のアンテナ林
};
// [2026-12-11] ⑧ 敵の照射砲陣地（左の奥。docs/world_layout.md）：初回任務のときだけ出す（setMission）。ふだんの自由飛行には出ない
export const MISSION_LAYOUT = {
  // [2026-12-11 試遊の手直し] 母艦の艦首の先（−Z）約100km へ移した。発艦からブーストで2〜3分（実測：ブーストを押し続けて平均約700m/s）。
  // 砲は Y 軸まわりに −90° 回して、砲口を ＋Z（母艦・コロニーの方）へ向ける（90°なので箱は軸平行のまま）
  // [2026-12-15] 本人「デブリ群を抜けてすぐ砲台があるのは変だから、少し進んだところにおいて」：砲と敵基地を 10km 奥へ（岩の帯の出口から砲の手前 4km まで 約10km の空き）
  orbital_cannon: [0, 1500, -110000],
  enemy_carrier:  [0, 1500, -111900],      // 敵基地（砲の後ろに停泊）
};
const MISSION_ROT = { orbital_cannon: -1 };   // -1：Y軸まわりに −90°（局所の ＋X → 世界の ＋Z）
/** 構造物を Y 軸まわりに ±90° 回す（箱・見た目・砲口・防衛射撃の点）。外形の中心合わせの前に呼ぶ */
function rotY90(sc, sgn) {
  const r = (x, z) => (sgn < 0 ? [-z, x] : [z, -x]);   // −90°：(x,z)→(−z,x)
  for (const bx of sc.boxes) { const b = bx.b; const [ax, az] = r(b[0], b[2]), [cx, cz] = r(b[3], b[5]); b[0] = Math.min(ax, cx); b[3] = Math.max(ax, cx); b[2] = Math.min(az, cz); b[5] = Math.max(az, cz); }
  const rp = (p) => { const [x, z] = r(p[0], p[2]); return [x, p[1], z]; };
  if (sc.muzzle) sc.muzzle = { c: rp(sc.muzzle.c), n: rp(sc.muzzle.n) };
  if (sc.emitters) sc.emitters = sc.emitters.map(rp);
  if (sc.spawn) { const [x, z] = r(sc.spawn.x, sc.spawn.z); sc.spawn.set(x, sc.spawn.y, z); }
  sc.group.rotation.y = sgn * Math.PI / 2;
}
// [2026-12-11] 自由飛行の構造物どうしの間隔を広げる（本人の依頼）：LAYOUT の座標を原点（母艦）から SPREAD 倍に離して置く。
// 区画の並び・向きは変えない。初回任務に関わるコロニー（砲の狙い）と、母艦・人工惑星（origin 指定）は動かさない
export const SPREAD = 1.6;
const KEEP_POS = new Set(['carrier', 'colony_wings']);
/** LAYOUT の名前の、実際に置く中心座標（SPREAD を掛けた後） */
export const placed = (name) => { const c = LAYOUT[name]; return !Array.isArray(c) || KEEP_POS.has(name) ? c : c.map(v => v * SPREAD); };
// [2026-12-12] 本人の依頼（スマホで途中で落ちる・最軽量でもだめ）：自由飛行の名所（LAYOUT）を置かない「お蔵入り」。
// データ（座標・構造物のファイル）は残す。URL に ?full を付けたときだけ今までどおり全部置く（テスト用）。
// コロニー（太陽電池翼）は初回任務の砲の狙い・誤射の判定に使うので、初回任務のときだけ出す（mission と同じ扱い）。
export const SHELVE_LANDMARKS = !new URLSearchParams(typeof location === 'undefined' ? '' : location.search).has('full');
const SHELVE_KEEP = new Set(['carrier']), SHELVE_MISSION = new Set(['colony_wings']);
const ACTIVE_R = 3500;   // これより遠い構造物の箱は調べない（レーザーの届く距離3000mより少し長く）
const MOTHER = 'carrier';

export class Hakoniwa {
  /** opts.exclude：置かない構造物の名前（本編では見た目だけの母艦 'carrier' を外し、本物の母艦を使う） */
  constructor(scene, opts = {}) {
    const ex = new Set(opts.exclude || []);
    this.name = 'hakoniwa'; this.label = '箱庭（試作）';
    this.group = new THREE.Group(); scene.add(this.group);
    this.parts = []; this.partOf = new Map(); this.boxes = []; this.gates = []; this.passed = 0;
    this.missionOn = false; this.destOn = null;
    this.viewDist = opts.viewDist || 0;   // [2026-12-11] 画質「最軽量」：これより遠い構造物は見た目だけ隠す（0＝隠さない。当たり判定は ACTIVE_R のまま）
    for (const [name, c, mission] of [...Object.entries(LAYOUT), ...Object.entries(MISSION_LAYOUT).map(([n, c]) => [n, c, true])]) {
      if (ex.has(name)) continue;
      const shelf = opts.shelve && !mission && !SHELVE_KEEP.has(name), asMission = !!mission || (shelf && SHELVE_MISSION.has(name));   // [2026-12-12] お蔵入り
      if (shelf && !asMission) continue;
      const sc0 = new StructureCourse(this.group, name); if (mission && MISSION_ROT[name]) rotY90(sc0, MISSION_ROT[name]);
      this.addPart(name, sc0, mission || Array.isArray(c) === false || KEEP_POS.has(name) ? c : c.map(v => v * SPREAD), { mission: asMission, nowarp: !!c.nowarp || asMission });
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
  /**
   * [2026-12-11] 構造物を1つ足す（コンストラクタ・練習用の構造物 practice.js・ワープの輪と行き先 warp.js が使う）。
   * own：boxes（{b:[x0,y0,z0,x1,y1,z1]}）と group を持つ物（StructureCourse と同じ形）。c：外形の中心 [x,y,z]、または { origin }（原点をそこへ）。
   * f：mission（初回任務だけ出す）／free（自由飛行だけ。初回任務の間は隠す）／dest（ワープの行き先の id。その行き先にいる間だけ出す）／keep（壊れない）／nowarp／grid（もともとグリッド柄。F4 で変えない）
   */
  addPart(name, own, c, f = {}) {
    const sc = own;
    if (!sc.group) sc.group = new THREE.Group();   // [2026-12-17] ステージが途中で足す当たりの箱（stage_host の addBoxes・mover）は見た目を持たない。group が無いと止まっていた（氷の峡谷のアーチ）
    if (sc.group.parent !== this.group) this.group.add(sc.group);
    const bb = bounds(sc.boxes), off = c.origin ? new THREE.Vector3(...c.origin)
      : new THREE.Vector3(c[0] - (bb[0] + bb[3]) / 2, c[1] - (bb[1] + bb[4]) / 2, c[2] - (bb[2] + bb[5]) / 2);
    sc.group.position.add(off);
    for (const bx of sc.boxes) { const b = bx.b; b[0] += off.x; b[1] += off.y; b[2] += off.z; b[3] += off.x; b[4] += off.y; b[5] += off.z; }
    const part = { name, label: sc.label, own: sc, bb: bounds(sc.boxes), active: false, nowarp: !!f.nowarp, spawn: sc.spawn ? sc.spawn.clone().add(off) : null, yaw: sc.yaw || 0, mission: !!f.mission, free: !!f.free, dest: f.dest || null, keep: !!f.keep, grid: !!f.grid, off };
    if (part.mission || part.dest) sc.group.visible = false;
    if (!part.keep) indexVisuals(sc);
    for (const bx of sc.boxes) this.partOf.set(bx, part);
    this.parts.push(part);
    if (sc.pads) for (const pd of sc.pads) (this.pads || (this.pads = [])).push({ ...pd, c: [pd.c[0] + off.x, pd.c[1] + off.y, pd.c[2] + off.z] });
    return part;
  }
  /** この構造物を、今出してよいか（初回任務・ワープの行き先による） */
  shown(part) {
    if (part.mission) return this.missionOn;
    if (part.dest) return this.destOn === part.dest;
    if (part.free) return !this.missionOn && !this.destOn;
    return true;
  }
  /** [2026-12-11] ワープの行き先に入る（id）／出る（null）。行き先の構造物だけを出し、ほかの当たり判定は外す */
  setDest(id) {
    this.destOn = id || null;
    for (const part of this.parts) if (part.dest || part.free) part.own.group.visible = this.shown(part);
  }
  /** 自機の近くの構造物だけ当たり判定に入れる */
  update(p, force) {
    let changed = !!force;
    for (const part of this.parts) {
      const b = part.bb;
      const dx = Math.max(b[0] - p.x, 0, p.x - b[3]), dy = Math.max(b[1] - p.y, 0, p.y - b[4]), dz = Math.max(b[2] - p.z, 0, p.z - b[5]);
      const ok = this.shown(part), on = ok && dx * dx + dy * dy + dz * dz < ACTIVE_R * ACTIVE_R;
      if (on !== part.active) { part.active = on; changed = true; }
      if (this.viewDist && ok && !part.mission) part.own.group.visible = dx * dx + dy * dy + dz * dz < this.viewDist * this.viewDist;
    }
    if (changed) { this.boxes.length = 0; for (const part of this.parts) if (part.active) for (const bx of part.own.boxes) this.boxes.push(bx); }
    return changed;
  }
  /** [2026-12-11] 初回任務の構造物（砲・敵基地）を出す／隠す */
  setMission(on) {
    this.missionOn = !!on;
    for (const part of this.parts) if (part.mission || part.free) part.own.group.visible = this.shown(part);
    this.update(this.spawn, true);
  }
  part(name) { return this.parts.find(p => p.name === name); }
  /** [2026-12-11] 極太レーザー：射線（P から D へ L、太さ R）に外形が掛かる、今出ている構造物の箱を全部返す（3.5km の当たり判定の範囲に限らない） */
  beamBoxes(P, D, L, R, hits) {
    const out = [];
    for (const part of this.parts) {
      if (!this.shown(part) || !part.own.boxes.length) continue;
      if (hits(part.bb, R) === Infinity) continue;
      for (const bx of part.own.boxes) out.push(bx);
    }
    return out;
  }
  activeNames() { return this.parts.filter(p => p.active).map(p => p.name); }
  isMother(bx) { const p = this.partOf.get(bx); return !!p && p.name === MOTHER; }
  destroyBox(bx) {
    const part = this.partOf.get(bx); if (!part || part.keep) return [];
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
    for (const part of this.parts) if (!part.grid && !part.keep) part.own.group.traverse(o => {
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
