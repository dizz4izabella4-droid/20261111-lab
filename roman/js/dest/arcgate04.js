// [2026-12-11] ワープの行き先：Gemini 案「アークゲート04」（民生の航路門）
// 原本 orbital_civilian_prototype.html の頂点データ（主構造・表示用細部・照明）をそのまま arcgate04_mesh.bin に移した（形は変えていない）。
//   bin の中身：位置 Float32×3、法線 Int8×3（×127）、色 Uint8×4（RGBA。A は原本の「発光の割合」）を、主構造・細部・照明の順に続けたもの。
// 当たり判定：原本の簡易当たり箱 23 個（collision_flightpath_perf_memo.md の表と同じ値）。
// 大きさ：原本は小型民生艇（幅9m）向けで、主航路が 28m×24m。ORBITAL の自機（半径6.5m・巡航約250m/s）で抜けられるよう、形も当たり判定も SCALE 倍にした。
// 色：原本は色の値をそのまま画面に出していたので、sRGB として読み、three.js のリニアに直す。
const SCALE = 3;
const COUNTS = [2088, 22692, 4752];   // 主構造・細部・照明の頂点数
const BOXES = [[-14, 0, -58, 14, 4, 58], [-24, 0, -58, -14, 13.5, 58], [14, 0, -58, 24, 13.5, 58], [-19.8, 13.5, -50.2, -15.8, 42, -45.8], [15.8, 13.5, -50.2, 19.8, 42, -45.8], [-19.8, 13.5, -30.2, -15.8, 42, -25.8], [15.8, 13.5, -30.2, 19.8, 42, -25.8], [-19.8, 13.5, 25.8, -15.8, 42, 30.2], [15.8, 13.5, 25.8, 19.8, 42, 30.2], [-19.8, 13.5, 45.8, -15.8, 42, 50.2], [15.8, 13.5, 45.8, 19.8, 42, 50.2], [-19.8, 29.5, -50.2, 19.8, 39.5, -45.8], [-19.8, 29.5, -30.2, 19.8, 39.5, -25.8], [-19.8, 29.5, 25.8, 19.8, 39.5, 30.2], [-19.8, 29.5, 45.8, 19.8, 39.5, 50.2], [-22.4, 13.5, -18, -15.6, 36, 18], [15.6, 13.5, -18, 22.4, 36, 18], [-20.5, 36, -18, 20.5, 54.5, 18], [-19.4, 35.8, -54, -16.2, 41.8, 54], [16.2, 35.8, -54, 19.4, 41.8, 54], [18, 20, -3.4, 48.2, 26.2, 3.4], [41, 0, -4.6, 45, 20, 4.6], [-25.2, 13.5, -34.2, -16, 20.8, -23.8]];

export async function build(THREE) {
  const buf = await (await fetch(new URL('./arcgate04_mesh.bin', import.meta.url))).arrayBuffer();
  const N = COUNTS.reduce((a, b) => a + b, 0);
  const pos = new Float32Array(buf, 0, N * 3), norOff = N * 12, colOff = norOff + Math.ceil(N * 3 / 4) * 4;
  const nor = new Int8Array(buf, norOff, N * 3), col = new Uint8Array(buf, colOff, N * 4);
  const group = new THREE.Group(); group.name = 'dest_arcgate04';
  const lin = (v) => THREE.MathUtils.clamp(new THREE.Color().setRGB(v, v, v, THREE.SRGBColorSpace).r, 0, 1);
  const LUT = new Float32Array(256); for (let i = 0; i < 256; i++) LUT[i] = lin(i / 255);
  let o = 0;
  COUNTS.forEach((n, k) => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++) { p[i * 3 + j] = pos[(o + i) * 3 + j] * SCALE; nn[i * 3 + j] = nor[(o + i) * 3 + j] / 127; c[i * 3 + j] = LUT[col[(o + i) * 4 + j]]; }
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.computeBoundingSphere();
    const mat = k === 2 ? new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.6, 1.6, 1.6) })   // 照明（発光）
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.2, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, mat); m.castShadow = k === 0; m.receiveShadow = k !== 2; m.name = ['primary', 'detail', 'emissive'][k];
    group.add(m); o += n;
  });
  const boxes = BOXES.map(b => b.map(v => v * SCALE));
  // 入口：主航路（Z +58→−58、床 4m〜横桁下 28m）の手前から −Z 向き。出口（帰りの輪）：抜けた先
  const yc = 16 * SCALE;
  return { group, boxes, spawn: [0, yc, 58 * SCALE + 500], yaw: 0, exit: { c: [0, yc, -58 * SCALE - 420], axis: 'z' }, exitR: 120 };
}
