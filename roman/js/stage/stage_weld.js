// [2026-12-17] G47：溶接の火花（G46 のコンセプトアート D1・M2・T1 の、建物の上で散る白い光と火の粉）。
//   置き場所は形から自動で選ぶ：中くらいの高さの部品の上面（一番高い所は航空灯なので避ける）。近い所に 2 つ置かないよう間を空ける。
//   1 か所＝「光」1 つ（Points。G47 S2 の火花の束の絵 8 マスを、明滅に合わせて切り替える）＋「火の粉」数十本（LineSegments の短い線）。
//   火の粉の飛び方は G47 の sparkBurst（js/stage/g47/spark_burst.js：決まった種から +Y 向きの円すいに散る向き・速さ・寿命）。
//   各所は「溶接している時間」と「休み」をくり返す。描く直前（onBeforeRender）に位置と色を書き換えるだけで、新しい物は作らない。
//   土台の部品が消えたら（壊れたら）その場所は止まる。
//   PC とスマホ：スマホは場所も火の粉も約半分、光の絵は 512px。node の試験では置き場所と火の粉の計算だけ動く。
import { collectPartBoxes } from './stage_navlights.js';
import { sparkBurst } from './g47/spark_burst.js';

const SPARK_COL = [1.0, 0.62, 0.22];   // 火の粉（橙）
const ARC_COL = [0.78, 0.88, 1.0];     // 溶接の光（青白）

function hash(i) { let x = (i * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; }
function shown(o) { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }

/** 置き場所を選ぶ（試験からも呼ぶ）。返り値：{ p:[x,y,z], src, phase, period, seed }[] */
export function pickWeldSpots(THREE, boxes, o = {}) {
  const count = o.count ?? 6, gap = o.gap ?? 60, minSize = o.minSize ?? 3;
  if (!boxes.length) return [];
  const all = new THREE.Box3(); for (const b of boxes) all.union(b);
  const H = Math.max(1e-6, all.max.y - all.min.y);
  const cand = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i]; const s = b.getSize(new THREE.Vector3());
    const h = (b.max.y - all.min.y) / H;
    if (h < 0.15 || h > 0.85 || Math.min(s.x, s.z) < minSize) continue;   // 低すぎ・高すぎ・細すぎは避ける
    cand.push({ b, i, k: hash(i + 17) });
  }
  cand.sort((a, c) => a.k - c.k);
  const spots = [];
  for (const c of cand) {
    if (spots.length >= count) break;
    const u = 0.2 + 0.6 * hash(c.i * 3 + 1), w = 0.2 + 0.6 * hash(c.i * 3 + 2);
    const p = [c.b.min.x + (c.b.max.x - c.b.min.x) * u, c.b.max.y, c.b.min.z + (c.b.max.z - c.b.min.z) * w];
    if (!spots.every((s) => (s.p[0] - p[0]) ** 2 + (s.p[1] - p[1]) ** 2 + (s.p[2] - p[2]) ** 2 > gap * gap)) continue;
    const n = spots.length;
    spots.push({ p, src: c.b.src || null, phase: hash(n * 7 + 3) * 10, period: 2.6 + 1.8 * hash(n * 7 + 5), seed: 1000 + n * 97 });
  }
  return spots;
}

/** 1 か所の、時刻 t の状態（試験からも呼ぶ）。返り値：{ on, cyc, local } on＝溶接中、cyc＝何回目、local＝溶接の始まりからの秒 */
export const WELD_ON = 1.1;   // 1 回の溶接の長さ（秒）
export function weldState(spot, t) {
  const x = t + spot.phase; const cyc = Math.floor(x / spot.period); const local = x - cyc * spot.period;
  return { on: local < WELD_ON, cyc, local };
}

/**
 * 火の粉の線と光の色を書く（試験からも呼ぶ）。
 * pos：長さ spots×n×6（線 1 本＝2 点）、col：同じ長さ。glow：長さ spots（光の強さ）、cell：長さ spots（絵のマス 0〜7）
 * o：{ n（1 か所の火の粉の数）, speed, life, g（重力 m/s²）, tail（線の長さ＝何秒前の位置まで） }
 */
export function writeWeld(spots, t, o, pos, col, glow, cell) {
  const n = o.n, life = o.life, g = o.g, tail = o.tail;
  for (let s = 0; s < spots.length; s++) {
    const sp = spots[s]; const st = weldState(sp, t); const alive = !sp.src || shown(sp.src);
    // 光：溶接中はちらつき（0.55〜1）、終わり際に弱まる。休み中は 0
    const fl = 0.55 + 0.45 * hash(Math.floor(t * 24) + s * 131);
    glow[s] = (alive && st.on) ? fl * Math.min(1, (WELD_ON - st.local) / 0.15) : 0;
    cell[s] = Math.floor(t * 12 + s * 3) % 8;
    // 火の粉：溶接中に少しずつ出る（i 本目は i/n×溶接時間 の時刻に出る）。休みに入っても飛んでいる分は残る
    if (sp._cyc !== st.cyc || !sp._burst) { sp._cyc = st.cyc; sp._burst = sparkBurst({ seed: sp.seed + st.cyc, count: n, speed: o.speed, spread: 1.15, life }); }   // 溶接 1 回ごとに 1 度だけ作る
    const burst = alive ? sp._burst : null;
    for (let i = 0; i < n; i++) {
      const j = (s * n + i) * 6;
      const born = (i / n) * WELD_ON * 0.9;
      const age = st.local - born;
      const q = burst && burst[i];
      if (!q || age < 0 || age > q.life) {
        for (let k = 0; k < 6; k += 3) { pos[j + k] = sp.p[0]; pos[j + k + 1] = sp.p[1]; pos[j + k + 2] = sp.p[2]; }
        col.fill(0, j, j + 6);
        continue;
      }
      const a0 = Math.max(0, age - tail);
      const vx = q.dx * q.v, vy = q.dy * q.v, vz = q.dz * q.v;
      pos[j] = sp.p[0] + vx * age; pos[j + 1] = sp.p[1] + vy * age - 0.5 * g * age * age; pos[j + 2] = sp.p[2] + vz * age;
      pos[j + 3] = sp.p[0] + vx * a0; pos[j + 4] = sp.p[1] + vy * a0 - 0.5 * g * a0 * a0; pos[j + 5] = sp.p[2] + vz * a0;
      const k = Math.pow(1 - age / q.life, 1.5);
      col[j] = SPARK_COL[0] * k * 1.4; col[j + 1] = SPARK_COL[1] * k * 1.4; col[j + 2] = SPARK_COL[2] * k * 1.4;   // 頭は明るく
      col[j + 3] = SPARK_COL[0] * k * 0.2; col[j + 4] = SPARK_COL[1] * k * 0.2; col[j + 5] = SPARK_COL[2] * k * 0.2;   // 尾は暗く
    }
  }
}

/**
 * root に溶接の火花を足す。
 * @param {object} o - { phone, size（光の大きさ m）, count（場所の数、PC）, gap（場所どうしの間 m）, scale（火の粉の飛ぶ速さの倍率） }
 * @returns {{ group: THREE.Group|null, spots: object[] }}
 */
export function addWeldSparks(THREE, root, o = {}) {
  if (!root) return { group: null, spots: [] };
  const phone = !!o.phone; const scale = o.scale ?? 1;
  const boxes = collectPartBoxes(THREE, o.root2 || root);
  const spots = pickWeldSpots(THREE, boxes, { count: phone ? Math.max(1, Math.ceil((o.count ?? 6) / 2)) : (o.count ?? 6), gap: o.gap, minSize: o.minSize });
  if (!spots.length) return { group: null, spots };
  const opt = { n: phone ? 10 : 22, speed: 14 * scale, life: 0.9, g: 9.8 * scale, tail: 0.045 };
  const S = spots.length;
  const pos = new Float32Array(S * opt.n * 6), col = new Float32Array(S * opt.n * 6);
  const glow = new Float32Array(S), cell = new Float32Array(S), gpos = new Float32Array(S * 3);
  spots.forEach((s, i) => gpos.set([s.p[0], s.p[1] + (o.size ?? 3) * 0.15, s.p[2]], i * 3));
  writeWeld(spots, 0, opt, pos, col, glow, cell);

  const group = new THREE.Group(); group.name = 'g47_weld';
  group.userData.noNavLight = true; group.userData.noSurfaceDetail = true;
  // 火の粉
  const lgeo = new THREE.BufferGeometry();
  const pA = new THREE.BufferAttribute(pos, 3); pA.setUsage(THREE.DynamicDrawUsage); lgeo.setAttribute('position', pA);
  const cA = new THREE.BufferAttribute(col, 3); cA.setUsage(THREE.DynamicDrawUsage); lgeo.setAttribute('color', cA);
  const lmat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const lines = new THREE.LineSegments(lgeo, lmat); lines.name = 'g47_weld_sparks'; lines.frustumCulled = false; lines.renderOrder = 5;
  // 光（G47 S2 の 8 マス）
  const ggeo = new THREE.BufferGeometry();
  ggeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
  const gA = new THREE.BufferAttribute(glow, 1); gA.setUsage(THREE.DynamicDrawUsage); ggeo.setAttribute('aGlow', gA);
  const kA = new THREE.BufferAttribute(cell, 1); kA.setUsage(THREE.DynamicDrawUsage); ggeo.setAttribute('aCell', kA);
  const dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); dummy.needsUpdate = true;
  const gmat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: dummy }, uHasTex: { value: 0 }, uSize: { value: o.size ?? 3 }, uScale: { value: 600 }, uCol: { value: new THREE.Vector3(...ARC_COL) } },
    vertexShader: `attribute float aGlow; attribute float aCell; varying float vG; varying float vCell; uniform float uSize; uniform float uScale;
      void main() { vG = aGlow; vCell = aCell; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mv;
        gl_PointSize = aGlow > 0.0 ? max( 3.0, min( 160.0, uSize * uScale / max( -mv.z, 1.0 ) ) ) : 0.0; }`,
    fragmentShader: `uniform sampler2D uTex; uniform float uHasTex; uniform vec3 uCol; varying float vG; varying float vCell;
      void main() { if ( vG <= 0.0 ) discard; vec2 d = gl_PointCoord * 2.0 - 1.0; float r = dot( d, d );
        float core = exp( -r * 18.0 ) * 1.6 + exp( -r * 4.0 ) * 0.35;
        float c = floor( vCell + 0.5 ); vec2 uv = ( vec2( mod( c, 4.0 ), floor( c / 4.0 ) ) + vec2( gl_PointCoord.x, gl_PointCoord.y ) ) / vec2( 4.0, 2.0 );
        float streak = uHasTex > 0.5 ? texture2D( uTex, vec2( uv.x, 1.0 - uv.y ) ).r : 0.0;
        gl_FragColor = vec4( ( uCol * core + vec3( 1.0, 0.78, 0.45 ) * streak * 0.9 ) * vG, 1.0 ); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const pts = new THREE.Points(ggeo, gmat); pts.name = 'g47_weld_glow'; pts.frustumCulled = false; pts.renderOrder = 5;
  group.add(lines, pts);
  // 絵は後から（届くまでは光の玉だけ）。node では読まない
  if (typeof document !== 'undefined' && typeof Image !== 'undefined' && typeof THREE.TextureLoader === 'function') {
    let url = `textures/g47/weld_${phone ? 'sp' : 'pc'}.webp`;
    try { url = new URL(`../../textures/g47/weld_${phone ? 'sp' : 'pc'}.webp`, import.meta.url).href; } catch { /* そのまま */ }
    new THREE.TextureLoader().load(url, (tx) => { tx.colorSpace = THREE.NoColorSpace; gmat.uniforms.uTex.value = tx; gmat.uniforms.uHasTex.value = 1; }, undefined, () => {});
  }
  const _v2 = new THREE.Vector2();
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  let lastT = -1;
  const tick = (renderer) => {
    const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000 - t0;
    if (t === lastT) return; lastT = t;   // 1 フレームに 2 回描かれても計算は 1 回
    writeWeld(spots, t, opt, pos, col, glow, cell);
    pA.needsUpdate = true; cA.needsUpdate = true; gA.needsUpdate = true; kA.needsUpdate = true;
    const h = renderer && renderer.getDrawingBufferSize ? renderer.getDrawingBufferSize(_v2).y : 1200;
    gmat.uniforms.uScale.value = h * 0.8;
  };
  lines.onBeforeRender = tick; pts.onBeforeRender = tick;
  root.add(group);
  return { group, spots, opt, tick };
}
