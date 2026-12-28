// [2026-12-11] ワープの輪と行き先（本人の依頼）
// ・自由飛行に、行き先ごとのワープの輪を置く。くぐれるのは操縦中の自機だけ（僚機・敵ドローン・ミサイルは調べない）。
// ・くぐると、その行き先へ自機だけが移る。僚機はワープの輪の手前で待つ（動かない）。
// ・行き先は本編の空域から十分離れた場所（DEST_BASE）に、その行き先の構造物だけを出す。宇宙の背景は本編と同じ（space.js の位置は行き先の原点からの相対で渡す）。
// ・行き先の中だけ、弱い重力（下向き、GRAVITY m/s²）を足す。
// ・戻る手段：行き先の航路の出口にある「帰りの輪」をくぐる／一時停止画面の「ワープ元へ戻る」。戻ると、くぐった輪の向こう側に出て、待っていた僚機と合流する。
// ・行き先の中身は js/dest/*.js（比較試作三案。原本の HTML から、飛ぶのに要る形・当たり判定だけを移した）。
// ・別の公開URL：index.html?dest=<id> で、スタートからその行き先へ直接入る（戻ると、自由飛行のその行き先の輪の向こう側）。
import * as THREE from 'three';

export const GRAVITY = 3.0;    // 行き先の中の弱い重力（m/s²、下向き）
export const DEST_R = 5000;    // 行き先の空域の広さ（行き先の原点から。これより外は押し戻す）

/** 行き先の一覧。gate：自由飛行での輪の中心（m）。base：行き先の原点（本編の空域・カメラの遠景 40km より十分外） */
export const DESTS = [
  { id: 'arcgate04', label: 'アークゲート04', credit: 'Gemini', color: 0x40e0ff, load: () => import('./dest/arcgate04.js'),
    gate: [1600, 650, -2300], base: [120000, 0, 0] },
  { id: 'thirddock', label: '段丘式軌道港・第三ドック', credit: 'ChatGPT設計＋Codex', color: 0xffb040, load: () => import('./dest/thirddock.js'),
    gate: [2200, 650, -2300], base: [0, 0, 120000] },
  { id: 'hakuro', label: 'ハクロ氷精製港', credit: 'ノラ（Opus）', color: 0x90ffb0, load: () => import('./dest/hakuro.js'),
    gate: [2800, 650, -2300], base: [-120000, 0, 0] },
  // [2026-12-13] イカロスの舞台（icarus/ の夕暮れの崩れた街）。僚機も一緒にワープする。名所をお蔵入りにしている間も、この輪だけは置く（always）
  { id: 'icarus', label: 'イカロスの街', credit: '僚機と一緒に', color: 0xffa060, load: () => import('./dest/icarus.js'),
    gate: [700, 250, -2200], base: [0, 0, -120000], wingFollow: true, episode: true },   // [2026-12-13] 本人「イカロスは第二話。だからワープなくして」：輪は置かず、各話選択の「第二話」から直接入る
  // [STAGE G14] 地上ステージ共通基盤の検証用ステージ（?dest=stagetest で直接入場）
  { id: 'stagetest', label: 'ステージ検証場', credit: 'G14', color: 0x80d8ff, load: () => import('./stage/stage_test.js'),
    gate: [700, 250, -2200], base: [0, 0, -240000], wingFollow: true, episode: true },
  { id: 'spacetest', label: '宇宙ステージ検証場', credit: 'G18', color: 0x90ffb0, load: () => import('./stage/stage_test.js').then(m => ({ build: m.buildSpace })), gate: [700, 250, -2200], base: [0, 0, -720000], wingFollow: true, episode: true }, // [STAGE G18]（統合時：峡谷と重ならないよう -360000 から移動）
  // [STAGE G14] G15〜G17の地上ステージ（統合時に有効化。各話選択から入る）
  { id: 'canyon', label: '氷の渓谷', credit: 'G15', color: 0xa0e4ff, load: () => import('./stage/canyon/canyon_dest.js'), gate: [700, 250, -2200], base: [0, 0, -360000], wingFollow: true, episode: true },
  { id: 'landship', label: '陸上戦艦', credit: 'G16', color: 0xffc070, load: () => import('./stage/landship/landship_dest.js'), gate: [700, 250, -2200], base: [0, 0, -480000], wingFollow: true, episode: true },
  { id: 'ocean', label: '洋上空戦', credit: 'G17', color: 0x60c8ff, load: () => import('./stage/ocean/ocean_dest.js'), gate: [700, 250, -2200], base: [0, 0, -600000], wingFollow: true, episode: true },
  // [STAGE G19][STAGE G20] 宇宙ステージ（各話選択から入る。?dest=millring / ?dest=tether でも直接入れる）
  { id: 'millring', label: '回る採掘環', credit: 'G19', color: 0xffb040, load: () => import('./stage/millring/millring_dest.js'), gate: [700, 250, -2200], base: [360000, 0, 0], wingFollow: true, episode: true },
  { id: 'tether', label: '軌道エレベーター', credit: 'G20', color: 0xbfefff, load: () => import('./stage/tether/tether_dest.js'), gate: [700, 250, -2200], base: [0, 0, 360000], wingFollow: true, episode: true },
  { id: 'comet', label: '彗星の尾', credit: 'G28', color: 0x8ce8ff, load: () => import('./stage/comet/comet_dest.js'), gate: [700, 250, -2200], base: [-360000, 0, 0], wingFollow: true, episode: true },
  { id: 'drydock', label: '建造ドック', credit: 'G29', color: 0xffd23c, load: () => import('./stage/drydock/drydock_dest.js'), gate: [700, 250, -2200], base: [-360000, 0, 360000], wingFollow: true, episode: true },
  { id: 'starmine', label: 'スターマイン', credit: '花火の祭り', color: 0xffd070, load: () => import('./stage/starmine/starmine_dest.js'), gate: [700, 250, -2200], base: [360000, 0, -360000], wingFollow: true, episode: true },   // [2026-12-27] 舞台は millring を借りる
  { id: 'perihelion', label: '彗星の目覚め', credit: '光の尾', color: 0x8ce8ff, load: () => import('./stage/perihelion/perihelion_dest.js'), gate: [700, 250, -2200], base: [-360000, 0, -360000], wingFollow: true, episode: true },   // [2026-12-27] 舞台は comet を借りる
  { id: 'fullsail', label: '満帆', credit: '月への帆船', color: 0xffd9a0, load: () => import('./stage/fullsail/fullsail_dest.js'), gate: [700, 250, -2200], base: [360000, 0, 360000], wingFollow: true, episode: true },   // [2026-12-28] 舞台は drydock を借りる
];
const GATE_R = 140;       // 輪の半径（太さの中心）
const GATE_TUBE = 9;      // 輪の太さ（半径）
const GATE_IN = GATE_R - GATE_TUBE - 8;   // くぐったとみなす半径

// ---- 見た目
const portalMat = (color) => new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, col: { value: new THREE.Color(color) }, on: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float t; uniform vec3 col; uniform float on; varying vec2 vUv;
    void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
      float sw = 0.5 + 0.5 * sin(r * 26.0 - t * 5.0 + atan(p.y, p.x) * 3.0);
      float a = (0.10 + 0.22 * sw * smoothstep(0.0, 1.0, r)) * on + 0.04;
      gl_FragColor = vec4(col * (0.6 + sw) * (0.25 + 0.75 * on), a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
function labelSprite(text, sub, color) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, 1024, 256);
  g.textAlign = 'center'; g.fillStyle = '#' + new THREE.Color(color).getHexString();
  g.font = 'bold 84px sans-serif'; g.fillText(text, 512, 110);
  g.font = '52px sans-serif'; g.fillStyle = '#d8e4f0'; g.fillText(sub, 512, 200);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
  sp.scale.set(320, 80, 1); return sp;
}
/** 輪（見た目と当たり判定の箱）。axis：'z'＝Z方向にくぐる／'x' */
export function makeRing(R, tube, color, axis, label, sub) {
  const own = { boxes: [], group: new THREE.Group(), label: label || 'ワープの輪', spawn: new THREE.Vector3(0, 0, 0), yaw: 0 };
  const mat = new THREE.MeshStandardMaterial({ color: 0x18202c, emissive: new THREE.Color(color), emissiveIntensity: 2.0, roughness: 0.5, metalness: 0.3 });
  const torus = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 8, 64), mat);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R - tube, 48), portalMat(color));
  const g = new THREE.Group(); g.add(torus, disc); if (axis === 'x') g.rotation.y = Math.PI / 2;
  own.group.add(g); own.portal = disc.material; own.ringMat = mat;
  // [2026-12-13] 本人「ワープポイントの案内がうざすぎるので消していい」：輪の上の文字（行き先名・説明）は出さない
  const N = 32, t = tube + 1;
  for (let k = 0; k < N; k++) {
    const a0 = k / N * Math.PI * 2, a1 = (k + 1) / N * Math.PI * 2;
    const u0 = Math.cos(a0) * R, v0 = Math.sin(a0) * R, u1 = Math.cos(a1) * R, v1 = Math.sin(a1) * R;
    const ulo = Math.min(u0, u1) - t, uhi = Math.max(u0, u1) + t, vlo = Math.min(v0, v1) - t, vhi = Math.max(v0, v1) + t;
    own.boxes.push({ b: axis === 'z' ? [ulo, vlo, -t, uhi, vhi, t] : [-t, vlo, ulo, t, vhi, uhi], graze: true });
  }
  return own;
}
/** prev→cur の線分が、中心 c・向き axis・半径 rin の輪の面を、穴の中で横切ったか。横切った向き（+1/−1）か 0 */
export function crossed(prev, cur, c, axis, rin) {
  const k = axis === 'z' ? 'z' : 'x', u = axis === 'z' ? 'x' : 'z';
  const a = prev[k] - c[k], b = cur[k] - c[k];
  if (a === b || a * b > 0) return 0;
  const s = a / (a - b), pu = prev[u] + (cur[u] - prev[u]) * s - c[u], py = prev.y + (cur.y - prev.y) * s - c.y;
  return pu * pu + py * py < rin * rin ? (b < a ? -1 : 1) : 0;
}

export class Warp {
  /** world：Hakoniwa。輪を自由飛行の部品として足す（初回任務の間は隠れる。壊れない） */
  constructor(world, opts = {}) {
    this.world = world; this.gates = []; this.dests = new Map(); this.t = 0;
    // [2026-12-12] ワープはお蔵入り（輪を置かない。?full のときだけ置く）。コードと行き先のデータは残す。[2026-12-13] always の輪（イカロスの街）だけは置く
    for (const d of DESTS) {
      if (d.episode) { const c = new THREE.Vector3(...d.gate); this.gates.push({ d, part: null, own: null, c, axis: 'z', bb: [c.x - GATE_R, c.y - GATE_R, c.z - 20, c.x + GATE_R, c.y + GATE_R, c.z + 20] }); continue; }   // [2026-12-13] 輪なし（各話から入る）。練習構造物の配置が変わらないよう、避ける外形だけ残す
      if (opts.off && !d.always) continue;
      const own = makeRing(GATE_R, GATE_TUBE, d.color, 'z', d.label, `ワープ（${d.credit}）`);
      const part = world.addPart('warp_' + d.id, own, d.gate, { free: true, keep: true, nowarp: true });
      this.gates.push({ d, part, own, c: new THREE.Vector3(...d.gate), axis: 'z' });
    }
  }
  /** 避けたい外形（練習構造物の配置用）：輪のまわり */
  avoidBoxes() { return this.gates.map(g => g.part ? g.part.bb : g.bb); }
  get(id) { return DESTS.find(d => d.id === id) || null; }
  /** 行き先を組み立てる（初回だけ。読み込みに時間がかかるので Promise） */
  async ensure(id, opts = {}) {
    if (this.dests.has(id)) return this.dests.get(id);
    const d = this.get(id); if (!d) throw new Error('unknown dest ' + id);
    const mod = await d.load();
    const r = await mod.build(THREE, opts);
    const own = { boxes: r.boxes.map(b => ({ b: b.slice(), graze: Math.min(b[3] - b[0], b[4] - b[1], b[5] - b[2]) <= 30 })), group: r.group, label: d.label, spawn: new THREE.Vector3(...r.spawn), yaw: r.yaw || 0 };
    const part = this.world.addPart('dest_' + id, own, { origin: d.base }, { dest: id, nowarp: true, keep: !!r.keep });   // [2026-12-13] keep：壊れない（イカロスの街は原本の描き方なので、箱を消しても見た目が消えない）
    // 帰りの輪（航路の出口）。壊れない。[2026-12-13] 各話から入る行き先（イカロス）は置かない（戻るのは一時停止の「各話選択へ」）
    const base = new THREE.Vector3(...d.base);
    let ret = null;
    if (!d.episode) {
      const ex = r.exit, ro = makeRing(r.exitR || 120, 8, d.color, ex.axis, '帰りの輪', 'くぐると自由飛行へ戻る');
      const rp = this.world.addPart('dest_' + id + '_ret', ro, { origin: [d.base[0] + ex.c[0], d.base[1] + ex.c[1], d.base[2] + ex.c[2]] }, { dest: id, keep: true, nowarp: true });
      ret = { part: rp, own: ro, c: new THREE.Vector3(...ex.c).add(base), axis: ex.axis, rin: (r.exitR || 120) - 16 };
    }
    const info = { id, d, part, ret, base, spawn: own.spawn.clone().add(base), yaw: own.yaw,
      ground: r.ground || null, gravity: r.gravity != null ? r.gravity : GRAVITY, stats: r.stats || null, label: d.label,
      fog: r.fog || null, wingFollow: !!(d.wingFollow || r.wingFollow),
      stage: r.stage || null, boxesAt: r.boxesAt || null,
      radius: r.radius || null, game: r.game || null, space: r.space != null ? r.space : true };   // [STAGE G14] id / radius / game / space を引き渡す
    this.dests.set(id, info);
    return info;
  }
  /** 自由飛行：自機がくぐった輪 { g, dir }（dir：くぐった向き −1＝−Z へ／+1＝+Z へ）。無ければ null */
  check(prev, cur) {
    for (const g of this.gates) { if (!g.part) continue; const dir = crossed(prev, cur, g.c, g.axis, GATE_IN); if (dir) return { g, dir }; }
    return null;
  }
  /** 行き先：帰りの輪をくぐったか */
  checkReturn(info, prev, cur) { return !!info.ret && !!crossed(prev, cur, info.ret.c, info.ret.axis, info.ret.rin); }
  update(dt) {
    this.t += dt;
    for (const g of this.gates) if (g.own) g.own.portal.uniforms.t.value = this.t;
    for (const v of this.dests.values()) if (v.ret) v.ret.own.portal.uniforms.t.value = this.t;
  }
}
