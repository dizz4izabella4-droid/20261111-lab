// [2026-12-17] G47：舞台の建物・船に航空灯を付ける（G46 のコンセプトアート D1・M1・M2・T1・A1・A2 の、赤い明滅・白いストロボ）。
//   明るさは G47 の navLightIntensity（js/stage/g47/nav_lights.js）。
//   置き場所は形から自動で選ぶ：いちばん高い部品の上（赤いビーコン）、左右・前後のいちばん外側の部品の端（赤・緑の舷灯、白いストロボ）。
//   近い所に 2 つ置かないよう、間を空けて選ぶ。舞台の基点は遠いので、灯りは root の子として root の座標で置く。
//   描き方：点 1 つ＝光の玉 1 つ（Points・加算・霧なし・深度は読むが書かない）。遠くても最低 2px は見える。
//   明滅は描く直前（onBeforeRender）に色を書き換えるだけ（数十個）。見えていない間は何もしない。
//   PC とスマホ：スマホは数を半分、玉の大きさは同じ。node の試験では置き場所と色の計算だけ動く。
import { navLightIntensity } from './g47/nav_lights.js';

const COLORS = { beacon: [1.0, 0.16, 0.08], strobe: [1.0, 1.0, 1.0], port: [1.0, 0.12, 0.08], starboard: [0.15, 1.0, 0.35], tail: [1.0, 1.0, 0.92] };

/** root の下の部品の箱（root の座標）を集める。InstancedMesh は 1 つずつ */
export function collectPartBoxes(THREE, root, maxParts = 4000) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4(), mi = new THREE.Matrix4();
  const out = [];
  root.traverse((o) => {
    if (out.length >= maxParts || !o.isMesh || !o.geometry || o.userData.noNavLight || !o.visible) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (mat && (mat.transparent || mat.isMeshBasicMaterial || mat.isPointsMaterial)) return;   // 光る板・半透明は土台にしない
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const gb = o.geometry.boundingBox; if (!gb || gb.isEmpty()) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    const n = o.isInstancedMesh ? Math.min(o.count, maxParts - out.length) : 1;
    for (let i = 0; i < n; i++) {
      if (o.isInstancedMesh) { o.getMatrixAt(i, mi); mi.premultiply(m); } else mi.copy(m);
      const b = gb.clone().applyMatrix4(mi);
      const s = b.getSize(new THREE.Vector3());
      if (s.x * s.y * s.z > 0 || s.x + s.y + s.z > 0) { b.src = o; out.push(b); }
    }
  });
  return out;
}

/** 置き場所を選ぶ（試験からも呼ぶ）。返り値：{ kind, p:[x,y,z], phase }[] */
export function pickNavSpots(THREE, boxes, o = {}) {
  const nBeacon = o.beacons ?? 6, gap = o.gap ?? 40, minSize = o.minSize ?? 2;
  const spots = [];
  const far = (p) => spots.every((s) => (s.p[0] - p[0]) ** 2 + (s.p[1] - p[1]) ** 2 + (s.p[2] - p[2]) ** 2 > gap * gap);
  const big = boxes.filter((b) => { const s = b.getSize(new THREE.Vector3()); return Math.max(s.x, s.y, s.z) >= minSize; });
  if (!big.length) return spots;
  // ビーコン：高い順に、上の面の真ん中
  const byTop = big.slice().sort((a, b) => b.max.y - a.max.y);
  for (const b of byTop) {
    if (spots.length >= nBeacon) break;
    const p = [(b.min.x + b.max.x) / 2, b.max.y + 0.4, (b.min.z + b.max.z) / 2];
    if (far(p)) spots.push({ kind: 'beacon', p, phase: spots.length * 0.37, src: b.src });
  }
  if (o.sides !== false) {
    // 舷灯：いちばん左（-x）が赤、右（+x）が緑。ストロボ：前後（z）のいちばん外側
    const ext = (key, sign) => big.reduce((best, b) => ((sign > 0 ? b.max[key] : -b.min[key]) > (sign > 0 ? best.max[key] : -best.min[key]) ? b : best), big[0]);
    const put = (kind, b, key, sign, phase) => {
      const p = [(b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2];
      p[key === 'x' ? 0 : 2] = sign > 0 ? b.max[key] + 0.4 : b.min[key] - 0.4;
      if (far(p)) spots.push({ kind, p, phase, src: b.src });
    };
    put('port', ext('x', -1), 'x', -1, 0); put('starboard', ext('x', 1), 'x', 1, 0);
    put('strobe', ext('z', -1), 'z', -1, 0); put('strobe', ext('z', 1), 'z', 1, 0.6);
  }
  return spots;
}

/** 土台の部品が見えているか（壊れて消えた部品の上で灯りが浮かないように） */
function shown(o) { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }

/** 明るさ→色（試験からも呼ぶ）。col は長さ 3n の配列 */
export function writeNavColors(spots, t, col) {
  for (let i = 0; i < spots.length; i++) {
    const s = spots[i], c = COLORS[s.kind] || COLORS.tail, k = (s.src && !shown(s.src)) ? 0 : navLightIntensity(s.kind, t, s.phase);
    col[i * 3] = c[0] * k; col[i * 3 + 1] = c[1] * k; col[i * 3 + 2] = c[2] * k;
  }
  return col;
}

/**
 * root に航空灯を足す。
 * @param {object} o - { phone, size（玉の大きさ m）, beacons, gap, sides, root2（部品を探す所。既定は root） }
 * @returns {{ points: THREE.Points|null, spots: object[] }}
 */
export function addNavLights(THREE, root, o = {}) {
  if (!root) return { points: null, spots: [] };
  const boxes = collectPartBoxes(THREE, o.root2 || root);
  let spots = pickNavSpots(THREE, boxes, o);
  if (o.phone) spots = spots.filter((s, i) => s.kind !== 'beacon' || i % 2 === 0);   // スマホ：ビーコンを半分
  if (!spots.length) return { points: null, spots };
  const pos = new Float32Array(spots.length * 3), col = new Float32Array(spots.length * 3);
  spots.forEach((s, i) => pos.set(s.p, i * 3));
  writeNavColors(spots, 0, col);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const cAttr = new THREE.BufferAttribute(col, 3); cAttr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('color', cAttr);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSize: { value: o.size ?? 3 }, uScale: { value: 600 } },
    vertexShader: `attribute vec3 color; varying vec3 vC; uniform float uSize; uniform float uScale;
      void main() { vC = color; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mv;
        gl_PointSize = max( 2.0, min( 64.0, uSize * uScale / max( -mv.z, 1.0 ) ) ); }`,
    fragmentShader: `varying vec3 vC;
      void main() { vec2 d = gl_PointCoord * 2.0 - 1.0; float r = dot( d, d ); if ( r > 1.0 ) discard;
        float a = exp( -r * 4.0 ) + 0.6 * exp( -r * 28.0 ); gl_FragColor = vec4( vC * a, 1.0 ); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'g47_nav_lights'; pts.frustumCulled = false; pts.renderOrder = 5;
  pts.userData.noNavLight = true; pts.userData.noSurfaceDetail = true;
  const _v2 = new THREE.Vector2();
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  pts.onBeforeRender = (renderer) => {
    const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000 - t0;
    writeNavColors(spots, t, col); cAttr.needsUpdate = true;
    const h = renderer && renderer.getDrawingBufferSize ? renderer.getDrawingBufferSize(_v2).y : 1200;   // [2026-12-17] 毎フレーム新しく作らない
    mat.uniforms.uScale.value = h * 0.8;   // 画面の高さに合わせて、同じ距離なら同じ見た目の大きさ
  };
  root.add(pts);
  return { points: pts, spots };
}
