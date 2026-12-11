// [2026-12-11] ワープの行き先：ノラ（Opus）案「ハクロ氷精製港」
// 原本 hakuro_preview.html（src/scene.js・src/layout.js）から、建物・地形・光の演出の組み立てをそのまま移した（中身は変えていない）。
// 移植で変えた所（[移植] の印）：three.js r149→r187（encoding→colorSpace）、scene→group、低負荷では地形 8m 格子・人を省く。
// 省いたもの：レンダラー・カメラ・画面の操作・重ね表示・星（ORBITAL の宇宙背景を使う）・点光源（r187 の光の単位では暗すぎて効かない）。
// 当たり判定：原本の colliders()（箱72＋球12。球は内側に収まる十字の箱3枚にする）＋ game_data.json の溝の壁の補助箱4＋地形の高さ（ground）。
import HK from './hakuro_layout.js';

const TRENCH_WALLS = [[-400, 0, 64, 400, 40, 70], [-400, 0, -70, -270, 40, -64], [270, 0, -70, 400, 40, -64], [-430, 0, -70, -400, 60, 70]];

export async function build(THREE, opts = {}) {
  const LITE = !!opts.lite;
  const L = HK.L;
  const group = new THREE.Group(); group.name = 'dest_hakuro';
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  // ---------- 手続き的テクスチャ ----------
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function canvasTex(size, draw, opts = {}) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'); draw(g, size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (!opts.linear) t.colorSpace = THREE.SRGBColorSpace;   // [移植] r149 の encoding → r187 の colorSpace
    if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
    return t;
  }
  function speckle(g, s, r, n, cols, a, maxW) {
    for (let i = 0; i < n; i++) {
      g.globalAlpha = a * (0.3 + r() * 0.7);
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      const w = 1 + r() * maxW; g.fillRect(r() * s, r() * s, w, w * (0.5 + r()));
    }
    g.globalAlpha = 1;
  }
  // 1枚 = 8 m 角。パネル 4 m × 2 m
  const texConcrete = canvasTex(512, (g, s) => {
    const r = rng(7);
    for (let py = 0; py < 4; py++) for (let px = 0; px < 2; px++) {
      const l = 76 + r() * 7; g.fillStyle = `hsl(36,9%,${l}%)`; g.fillRect(px * 256, py * 128, 256, 128);
    }
    speckle(g, s, r, 9000, ['#8d877d', '#ece6da', '#a49c90'], 0.25, 2);
    for (let i = 0; i < 60; i++) { // 雨だれ状の汚れ（宇宙でも排気の煤として）
      const x = r() * s, y = r() * s, h = 30 + r() * 140;
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(70,64,56,0.22)'); gr.addColorStop(1, 'rgba(70,64,56,0)');
      g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 5, h);
    }
    g.fillStyle = 'rgba(40,36,32,0.75)';
    for (let i = 0; i <= 2; i++) g.fillRect(i * 256 - 1.5, 0, 3, s);
    for (let i = 0; i <= 4; i++) g.fillRect(0, i * 128 - 1.5, s, 3);
    g.fillStyle = 'rgba(255,250,240,0.25)';
    for (let i = 0; i <= 2; i++) g.fillRect(i * 256 + 1.5, 0, 1, s);
  }, { repeat: [1 / 8, 1 / 8] });
  const texCopper = canvasTex(512, (g, s) => {
    const r = rng(21);
    g.fillStyle = '#8f5a36'; g.fillRect(0, 0, s, s);
    speckle(g, s, r, 6000, ['#b8774a', '#6e4026', '#c98d5c'], 0.35, 3);
    for (let i = 0; i < 26; i++) { // 緑青のまだら
      const x = r() * s, y = r() * s, rad = 40 + r() * 120;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(96,160,140,0.55)'); gr.addColorStop(0.6, 'rgba(84,140,120,0.25)'); gr.addColorStop(1, 'rgba(84,140,120,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 50; i++) {
      const x = r() * s, y = r() * s, h = 40 + r() * 200;
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(110,175,150,0.5)'); gr.addColorStop(1, 'rgba(110,175,150,0)');
      g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 6, h);
    }
    g.fillStyle = 'rgba(40,24,14,0.6)'; for (let i = 0; i <= 4; i++) g.fillRect(0, i * 128 - 1, s, 2);
  }, { repeat: [1 / 5, 1 / 5] });
  const texSteel = canvasTex(512, (g, s) => {
    const r = rng(33);
    g.fillStyle = '#7f8384'; g.fillRect(0, 0, s, s);
    speckle(g, s, r, 8000, ['#6a6d6e', '#9a9d9c', '#5d5f60'], 0.3, 2);
    for (let i = 0; i < 90; i++) { // 錆の筋
      const x = r() * s, y = r() * s, h = 20 + r() * 160;
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(130,64,30,0.75)'); gr.addColorStop(1, 'rgba(130,64,30,0)');
      g.fillStyle = gr; g.fillRect(x, y, 1.5 + r() * 4, h);
    }
    for (let i = 0; i < 40; i++) { const x = r() * s, y = r() * s; g.fillStyle = 'rgba(120,60,28,0.5)'; g.beginPath(); g.arc(x, y, 2 + r() * 6, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(30,30,30,0.6)'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 128 - 1, 0, 2, s); }
  }, { repeat: [1 / 8, 1 / 8] });
  const texRock = canvasTex(512, (g, s) => {
    const r = rng(55);
    g.fillStyle = '#8b8781'; g.fillRect(0, 0, s, s);
    for (let o = 0; o < 4; o++) speckle(g, s, r, 2500, ['#6b6762', '#a7a29a', '#57534f', '#bdb8b0'], 0.25, 3 + o * 6);
    g.strokeStyle = 'rgba(40,38,36,0.55)'; g.lineWidth = 1.2;
    for (let i = 0; i < 40; i++) { let x = r() * s, y = r() * s; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 40; y += (r() - 0.3) * 30; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = 'rgba(50,46,42,0.35)'; for (let i = 0; i < 12; i++) g.fillRect(0, r() * s, s, 1 + r() * 3);
  });
  // 窓・内部照明の発光テクスチャ
  const texBandWin = canvasTex(256, (g, s) => {
    const r = rng(77); g.fillStyle = '#05070a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) {
      const on = r() > 0.25; const l = on ? 55 + r() * 25 : 8;
      g.fillStyle = `hsl(${34 + r() * 8},${on ? 70 : 10}%,${l}%)`; g.fillRect(i * 16 + 1, 20, 14, s - 40);
      if (on) { g.fillStyle = 'rgba(255,240,200,0.9)'; g.fillRect(i * 16 + 1, 22, 14, 6); }
    }
  }, { repeat: [1 / 16, 1] });
  function vaultTex(kind) {
    return canvasTex(512, (g, s) => {
      const r = rng(kind.length * 13);
      const warm = kind === 'greenhouse' ? ['#1d3a20', '#7fbf6a', '#c8f0a0'] : kind === 'refinery' ? ['#2a1a0c', '#e0a050', '#fff0c8'] : ['#24160c', '#d89048', '#ffe4b0'];
      const gr = g.createLinearGradient(0, s, 0, 0); gr.addColorStop(0, warm[1]); gr.addColorStop(0.35, warm[0]); gr.addColorStop(1, '#050505');
      g.fillStyle = gr; g.fillRect(0, 0, s, s);
      for (let f = 0; f < 6; f++) { // 床と照明の列
        const y = s - 30 - f * 70; g.fillStyle = warm[2]; g.globalAlpha = 0.85 - f * 0.1;
        for (let x = 0; x < s; x += 22) if (r() > 0.2) g.fillRect(x + r() * 6, y, 10, 3);
        g.globalAlpha = 0.35; g.fillStyle = warm[0]; g.fillRect(0, y + 4, s, 10);
      }
      g.globalAlpha = 1;
      if (kind === 'refinery') { // 精製塔のシルエット
        g.fillStyle = 'rgba(10,6,3,0.85)';
        for (let i = 0; i < 5; i++) { const x = 60 + i * 90 + r() * 20; g.fillRect(x, 140 + r() * 80, 26, s); }
      }
      if (kind === 'greenhouse') { g.fillStyle = 'rgba(20,60,20,0.9)'; for (let i = 0; i < 300; i++) { g.beginPath(); g.arc(r() * s, s - r() * 180, 4 + r() * 10, 0, 7); g.fill(); } }
    });
  }
  const texTubeWin = canvasTex(256, (g, s) => {
    g.fillStyle = '#080a0d'; g.fillRect(0, 0, s, s);
    const gr = g.createLinearGradient(0, 0, s, 0); gr.addColorStop(0, '#3a2a18'); gr.addColorStop(0.5, '#e8c080'); gr.addColorStop(1, '#3a2a18');
    g.fillStyle = gr; g.fillRect(0, 30, s, s - 60);
    g.fillStyle = '#101214'; for (let i = 0; i < 4; i++) g.fillRect(i * 64, 0, 6, s);
  }, { repeat: [1 / 8, 1 / 8] });
  const texCone = canvasTex(64, (g, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }, { linear: true });
  const texPool = canvasTex(128, (g, s) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }, { linear: true });

  // ---------- 材質 ----------
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {
    concrete: std({ map: texConcrete, color: 0xd6d0c6, roughness: 0.88, metalness: 0 }),
    concreteDark: std({ map: texConcrete, color: 0x8f8a83, roughness: 0.9 }),
    copper: std({ map: texCopper, roughness: 0.6, metalness: 0.3 }),
    steel: std({ map: texSteel, color: 0xc4c6c6, roughness: 0.7, metalness: 0.15 }),
    steelDark: std({ map: texSteel, color: 0x8c8e90, roughness: 0.65, metalness: 0.2 }),
    steelLight: std({ color: 0xc9ccca, roughness: 0.5, metalness: 0.35 }),
    yellow: std({ color: 0xe0b318, roughness: 0.55, metalness: 0.1 }),
    cable: std({ color: 0x222426, roughness: 0.5, metalness: 0.6 }),
    glassBand: std({ color: 0x0b0e12, emissive: 0xffffff, emissiveMap: texBandWin, emissiveIntensity: 1.1, roughness: 0.18, metalness: 0.3 }),
    glassTube: std({ color: 0x0a0d10, emissive: 0xffffff, emissiveMap: texTubeWin, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.4 }),
    glassWarm: std({ color: 0x14100a, emissive: 0xffc078, emissiveIntensity: 1.2, roughness: 0.2 }),
    hangarBack: std({ color: 0x2a2620, emissive: 0xffb060, emissiveIntensity: 0.35, roughness: 0.8 }),
    lampWarm: new THREE.MeshBasicMaterial({ color: 0xffe0a8 }),
    lampWhite: new THREE.MeshBasicMaterial({ color: 0xf4f8ff }),
    beacon: new THREE.MeshBasicMaterial({ color: 0xff3020 }),
    ice: std({ color: 0xcfe6f2, emissive: 0x24404e, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.05, flatShading: true }),
    suit: std({ color: 0xc4561a, roughness: 0.75 }),
    helmet: std({ color: 0xf2f2ee, roughness: 0.4 }),
    white: std({ color: 0xe8e8e2, roughness: 0.5, metalness: 0.2 }),
    orange: std({ color: 0xd8601c, roughness: 0.6 }),
  };
  const vaultGlass = {};
  for (const k of ['habitat', 'refinery', 'greenhouse']) vaultGlass[k] = std({ color: 0x0a0c0e, emissive: 0xffffff, emissiveMap: vaultTex(k), emissiveIntensity: 1.0, roughness: 0.15, metalness: 0.3 });
  Object.assign(M, { vault_habitat: vaultGlass.habitat, vault_refinery: vaultGlass.refinery, vault_greenhouse: vaultGlass.greenhouse });

  // ---------- 形を材質ごとに集めて結合 ----------
  const bins = {};
  function add(key, geom, matrix) {
    let g = geom.index ? geom.toNonIndexed() : geom;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (matrix) g.applyMatrix4(matrix);
    (bins[key] || (bins[key] = [])).push(g);
  }
  function mergeBins() {
    const meshes = [];
    for (const key in bins) {
      const list = bins[key]; let n = 0; for (const g of list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let o = 0;
      for (const g of list) {
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2);
        o += g.attributes.position.count; g.dispose();
      }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      bg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      bg.computeBoundingSphere();
      const m = new THREE.Mesh(bg, M[key]);
      const emissiveOnly = M[key].isMeshBasicMaterial;
      m.castShadow = !emissiveOnly && !key.startsWith('glass') && !key.startsWith('vault_');
      m.receiveShadow = !emissiveOnly;
      m.name = key; group.add(m); meshes.push(m);
    }
    return meshes;
  }
  // m単位のUVを持つ箱
  function boxG(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv; const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0], uv.getY(k) * dims[f][1]); }
    return g;
  }
  function placeBox(key, x0, x1, y0, y1, z0, z1) {
    const g = boxG(x1 - x0, y1 - y0, z1 - z0);
    add(key, g, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  }
  // a→b を結ぶ角材（断面 w×t）
  function beamBetween(key, a, b, w, t) {
    const d = b.clone().sub(a), len = d.length();
    const g = boxG(w, len, t);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize());
    add(key, g, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V3(1, 1, 1)));
  }
  function cylBetween(key, a, b, r, seg = 10) {
    const d = b.clone().sub(a), len = d.length();
    const g = new THREE.CylinderGeometry(r, r, len, seg, 1, false); scaleUV(g, 2 * Math.PI * r, len);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize());
    add(key, g, new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, V3(1, 1, 1)));
  }
  function scaleUV(g, su, sv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); }
  function shapeOf(pts, holes) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
    if (holes) for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
    return s;
  }
  const EXT = (depth, bevel) => ({ depth, steps: 1, bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 1, curveSegments: 24 });
  // 断面 (x,y) を Z 方向 z0→z1 に押し出す
  function extrudeXY(key, pts, z0, z1, bevel, holes, tx = 0, ty = 0) {
    const g = new THREE.ExtrudeGeometry(shapeOf(pts, holes), EXT(z1 - z0 - 2 * (bevel || 0), bevel));
    add(key, g, new THREE.Matrix4().makeTranslation(tx, ty, z0 + (bevel || 0)));
  }
  // 断面 (z,y) を X 方向 x0→x1 に押し出す
  function extrudeZY(key, pts, x0, x1, bevel) {
    const b = bevel || 0;
    const g = new THREE.ExtrudeGeometry(shapeOf(pts), EXT(x1 - x0 - 2 * b, bevel));
    const m = new THREE.Matrix4().set(0, 0, -1, x1 - b, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);
    add(key, g, m);
  }
  function ellipseArc(a, b, n, a0 = 0, a1 = Math.PI) {
    const out = []; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; out.push([a * Math.cos(t), b * Math.sin(t)]); } return out;
  }
  function archRing(aO, bO, aI, bI, n = 40) {
    const outer = ellipseArc(aO, bO, n); const inner = ellipseArc(aI, bI, n).reverse();
    return outer.concat(inner);
  }
  function rock(key, cx, cy, cz, r, seed, sy = 1) {
    const g = new THREE.DodecahedronGeometry(r, 0).toNonIndexed();
    const rr = rng(seed), p = g.attributes.position;
    const jit = new Map();
    for (let i = 0; i < p.count; i++) {
      const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3);
      if (!jit.has(k)) jit.set(k, 0.86 + rr() * 0.14);
      const s = jit.get(k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * sy, p.getZ(i) * s);
    }
    g.computeVertexNormals();
    add(key, g, new THREE.Matrix4().makeTranslation(cx, cy, cz));
  }

  // ================= 地形 =================
  function buildTerrain() {
    const X0 = -720, X1 = 720, Z0 = -440, Z1 = 340, STEP = LITE ? 8 : 4;   // [移植] 低負荷では 8m 格子
    const nx = Math.round((X1 - X0) / STEP), nz = Math.round((Z1 - Z0) / STEP);
    const g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz);
    g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const cIce = new THREE.Color(0xb9c6ce), cIceDeep = new THREE.Color(0x8fa6b4), cA = new THREE.Color(0x605d5a), cB = new THREE.Color(0x85817b), cPlain = new THREE.Color(0xa3a6a6), tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = HK.H(x, z); p.setY(i, y);
      const n = HK.fbm(x * 0.04 + 3, z * 0.04);
      const inTrench = Math.abs(z) < 70 && x > -402 && x < 520;
      const iceRidge = x < -395 && x > -540 && Math.abs(z) < 140;
      if (iceRidge) tmp.copy(cIce).lerp(cIceDeep, n);
      else if (inTrench && y < 2) tmp.copy(cIce).lerp(cIceDeep, 0.3 + n * 0.5).multiplyScalar(0.92);
      else if (z > 0 && y < 46 && y > 34) tmp.copy(cPlain).lerp(cIce, n * 0.6);
      else { const band = 0.5 + 0.5 * Math.sin(y * 0.33 + n * 3.0); tmp.copy(cA).lerp(cB, band * 0.8 + n * 0.2); }
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const mat = std({ map: texRock, vertexColors: true, roughness: 0.95, metalness: 0 });
    mat.onBeforeCompile = (sh) => { // 三方向投影（崖の縦面でもテクスチャが伸びない）
      sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vWP = (modelMatrix * vec4(position,1.0)).xyz; vWN = normalize(mat3(modelMatrix) * normal);');
      sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.fragmentShader.replace('#include <map_fragment>',
        `vec3 bw = pow(abs(normalize(vWN)), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
         float sc = 1.0/26.0;
         vec4 tri = texture2D(map, vWP.zy*sc)*bw.x + texture2D(map, vWP.xz*sc)*bw.y + texture2D(map, vWP.xy*sc)*bw.z;
         vec4 tri2 = texture2D(map, vWP.zy*sc*0.23+0.37)*bw.x + texture2D(map, vWP.xz*sc*0.23+0.37)*bw.y + texture2D(map, vWP.xy*sc*0.23+0.37)*bw.z;
         diffuseColor *= mix(tri, tri2, 0.45) * 1.1;`);
    };
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; m.name = 'terrain';
    group.add(m);
    return m;
  }

  // ================= 北の基壇（格納口） =================
  function buildPlinth() {
    const P = L.plinth, B = L.building, hw = P.bayW / 2;
    placeBox('concreteDark', B.x0, B.x1, P.bayH, P.h, P.z0, P.z1); // まぐさ
    const edges = [B.x0]; for (const bx of P.bays) edges.push(bx - hw, bx + hw); edges.push(B.x1);
    for (let i = 0; i < edges.length; i += 2) placeBox('concreteDark', edges[i], edges[i + 1], 0, P.bayH, P.z0, P.z1);
    P.bays.forEach((bx, bi) => {
      placeBox('hangarBack', bx - hw, bx + hw, 0, P.bayH, P.z0, P.z0 + 6);
      placeBox('concreteDark', bx - hw, bx + hw, 0, 0.3, P.z0 + 6, L.hood.zFront);
      for (const dx of [-8, 0, 8]) placeBox('lampWarm', bx + dx - 0.3, bx + dx + 0.3, P.bayH - 0.6, P.bayH - 0.3, P.z0 + 8, P.z1 - 2);
      // 面取りしたフード（01の格納口の形）
      const o = [[-18, 0], [18, 0], [18, 17], [13, 22], [-13, 22], [-18, 17]].map(q => [q[0] + bx, q[1]]);
      const h = [[-hw, 0], [-hw, 13], [-hw + 3, 16], [hw - 3, 16], [hw, 13], [hw, 0]].map(q => [q[0] + bx, q[1]]);
      extrudeXY('concreteDark', o, -60.5, L.hood.zFront, 0.35, [h]);
      placeBox('yellow', bx - hw, bx + hw, 0, 0.12, L.hood.zFront - 1.2, L.hood.zFront - 0.4); // 入口の黄色い線
      // 格納口番号の札
      placeBox('lampWarm', bx - 2, bx + 2, 18.2, 19.4, L.hood.zFront - 0.05, L.hood.zFront + 0.05);
      if (bi === 3) { // 停泊中の作業艇（スケール用）
        placeBox('white', bx - 5, bx + 5, 0.3, 4.5, -84, -68);
        placeBox('orange', bx - 5.1, bx + 5.1, 2.2, 3.0, -84.1, -67.9);
        placeBox('glassWarm', bx - 3, bx + 3, 3.2, 4.4, -68.2, -67.6);
      }
    });
    // デッキ1の黄色手すり（基壇の前縁、高さ1.1 m）
    railing(B.x0, B.x1, P.h, -60.6, 2.0);
  }
  function railing(x0, x1, y, z, step) {
    for (let x = x0; x <= x1 + 1e-6; x += step) placeBox('yellow', x - 0.05, x + 0.05, y, y + 1.1, z - 0.05, z + 0.05);
    placeBox('yellow', x0, x1, y + 1.02, y + 1.12, z - 0.07, z + 0.07);
    placeBox('yellow', x0, x1, y + 0.5, y + 0.56, z - 0.05, z + 0.05);
  }
  function railingZ(z0, z1, y, x, step) {
    for (let z = z0; z <= z1 + 1e-6; z += step) placeBox('yellow', x - 0.05, x + 0.05, y, y + 1.1, z - 0.05, z + 0.05);
    placeBox('yellow', x - 0.07, x + 0.07, y + 1.02, y + 1.12, z0, z1);
  }

  // ================= 放熱板（銅・緑青） =================
  function buildFins() {
    for (const x of L.fins) {
      extrudeZY('copper', [[-60, 0], [-50, 0], [-51.5, 6], [-57, 34], [-60, 34]], x - 3.5, x + 3.5, 0.3);
      for (let y = 4; y < 32; y += 4) placeBox('steelDark', x - 3.7, x + 3.7, y, y + 0.35, -59.8, -59.8 + (10 - (y / 34) * 7) * 0.85);
    }
  }

  // ================= 帯状棟・デッキ2 =================
  function buildBand() {
    const B = L.building, b = L.band;
    extrudeZY('concrete', [[-96, 24], [-70, 24], [-70, 29.5], [-72, 30], [-72, 36], [-70, 36.5], [-70, 41], [-67.5, 42.5], [-67.5, 43.3], [-69, 44], [-96, 44]], B.x0, B.x1, 0.2);
    const g = new THREE.PlaneGeometry(B.x1 - B.x0, b.winY1 - b.winY0); scaleUV(g, (B.x1 - B.x0), 1);
    add('glassBand', g, new THREE.Matrix4().makeTranslation(0, (b.winY0 + b.winY1) / 2, -71.9));
    for (let x = B.x0 + 1; x < B.x1; x += 4) placeBox('steelDark', x - 0.15, x + 0.15, b.winY0, b.winY1, -72, -71.4);
    placeBox('copper', B.x0, B.x1, 36.5, 37.2, -70.3, -69.7);
    // 屋上設備
    const r = rng(91);
    for (let x = B.x0 + 12; x < B.x1 - 10; x += 26 + r() * 20) {
      const w = 4 + r() * 6, d = 4 + r() * 8; placeBox('steelLight', x, x + w, 44, 45.5 + r() * 2.5, -92, -92 + d);
      if (r() > 0.5) placeBox('steelDark', x + 1, x + 2.2, 44, 49, -90, -88.8);
    }
    placeBox('concreteDark', B.x0, B.x1, 43.6, 44.25, L.deck2.z0, L.deck2.z1); // デッキ2の舗装
    railing(B.x0, B.x1, 44.3, -68.4, 2.0);
    // 端部の面取りした控え壁
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? B.x0 - 10 : B.x1, x1 = s < 0 ? B.x0 : B.x1 + 10;
      extrudeZY('concrete', [[-100, 0], [-62, 0], [-62, 10], [-76, 46], [-100, 46]], x0, x1, 0.4);
    }
  }

  // ================= ヴォールト3棟 =================
  function buildVaults() {
    for (const v of L.vaults) {
      const a = v.hw, b = v.rise;
      extrudeXY('concrete', archRing(a, b, a - 2.5, b - 2.5), v.z0, v.z1 - 0.5, 0, null, v.x, v.y0);
      extrudeXY('concreteDark', ellipseArc(a, b, 40), v.z0, v.z0 + 2, 0, null, v.x, v.y0); // 背面の壁
      // 頂部の天窓帯
      const sky = ellipseArc(a + 0.25, b + 0.25, 10, Math.PI * 0.42, Math.PI * 0.58).concat(ellipseArc(a - 0.4, b - 0.4, 10, Math.PI * 0.42, Math.PI * 0.58).reverse());
      extrudeXY(v.kind === 'greenhouse' ? 'vault_greenhouse' : 'glassWarm', sky, v.z0 + 8, v.z1 - 4, 0, null, v.x, v.y0);
      // 側面の低い窓帯（左右）
      for (const s of [-1, 1]) {
        const arc = ellipseArc(a + 0.2, b + 0.2, 6, s < 0 ? Math.PI * 0.86 : Math.PI * 0.06, s < 0 ? Math.PI * 0.94 : Math.PI * 0.14);
        const arcI = ellipseArc(a - 0.3, b - 0.3, 6, s < 0 ? Math.PI * 0.86 : Math.PI * 0.06, s < 0 ? Math.PI * 0.94 : Math.PI * 0.14).reverse();
        extrudeXY('glassWarm', arc.concat(arcI), v.z0 + 30, v.z1 - 6, 0, null, v.x, v.y0);
      }
      // 銅のリブ（12.5 m間隔）
      for (let z = v.z1 - 12.5; z > v.z0 + 4; z -= 12.5) extrudeXY('copper', archRing(a + 1.3, b + 1.3, a - 0.2, b - 0.2, 36), z - 0.8, z + 0.8, 0, null, v.x, v.y0);
      // 正面の銅の大枠と段
      extrudeXY('copper', archRing(a + 3.2, b + 3.2, a - 1.0, b - 1.0, 48), v.z1 - 1.0, v.z1 + 3.0, 0.3, null, v.x, v.y0);
      extrudeXY('concreteDark', archRing(a - 1.0, b - 1.0, a - 2.4, b - 2.4, 48), v.z1 - 2.5, v.z1 + 0.5, 0, null, v.x, v.y0);
      // ガラスの妻面（内部の明かり）
      const ai = a - 2.4, bi = b - 2.4;
      const sg = new THREE.ShapeGeometry(shapeOf(ellipseArc(ai, bi, 48)), 48);
      const uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * ai) + 0.5, uv.getY(i) / bi);
      add('vault_' + v.kind, sg, new THREE.Matrix4().makeTranslation(v.x, v.y0, v.z1 - 1.6));
      // 方立と無目
      for (let x = -ai + 4.5; x < ai - 1; x += 4.5) {
        const h = bi * Math.sqrt(Math.max(0, 1 - (x / ai) ** 2)); if (h < 1) continue;
        placeBox('steelDark', v.x + x - 0.22, v.x + x + 0.22, v.y0, v.y0 + h, v.z1 - 1.5, v.z1 - 0.9);
      }
      for (let y = 4.5; y < bi - 1; y += 4.5) {
        const w = ai * Math.sqrt(Math.max(0, 1 - (y / bi) ** 2));
        placeBox(y % 13.5 < 0.1 ? 'copper' : 'steelDark', v.x - w, v.x + w, v.y0 + y - 0.18, v.y0 + y + 0.18, v.z1 - 1.5, v.z1 - 0.9);
      }
      // 入口
      placeBox('lampWarm', v.x - 6, v.x + 6, v.y0 + 0.2, v.y0 + 5, v.z1 - 1.4, v.z1 - 1.2);
      // 両脇の斜めの控え（01の巨大な斜め壁）
      for (const s of [-1, 1]) {
        const x0 = v.x + s * (a + 3), x1 = v.x + s * (a + 11);
        extrudeZY('concrete', [[v.z1 - 30, v.y0], [v.z1 + 4, v.y0], [v.z1 + 4, v.y0 + 6], [v.z1 - 6, v.y0 + 24], [v.z1 - 30, v.y0 + 24]], Math.min(x0, x1), Math.max(x0, x1), 0.4);
        placeBox('copper', Math.min(x0, x1) + 2, Math.max(x0, x1) - 2, v.y0, v.y0 + 6.2, v.z1 + 3.6, v.z1 + 4.4);
      }
    }
  }

  // ================= 門型ガントリー =================
  const floodPositions = [];
  function buildPortals() {
    const P = L.portals;
    P.xs.forEach((xc, i) => {
      for (const s of [-1, 1]) {
        const zc = s * P.legZ;
        extrudeZY('steel', [[zc - 9, 0], [zc + 9, 0], [zc + 5, 10], [zc + 5, 72], [zc - 5, 72], [zc - 5, 10]], xc - 6, xc + 6, 0.25);
        placeBox('concreteDark', xc - 10, xc + 10, -0.6, 1.2, zc - 11, zc + 11); // 基礎
        placeBox('yellow', xc - 6.1, xc + 6.1, 10, 11.2, zc - 5.1, zc + 5.1); // 黄色の帯
        for (const dx of [-3, 3]) placeBox('steelDark', xc + dx - 0.4, xc + dx + 0.4, 11, 72, zc - 5.35, zc + 5.35); // 縦の補剛材
        // 方杖
        beamBetween('steel', V3(xc, 56, s * 49), V3(xc, 72, s * 36), 8, 2.6);
        // 梯子とケージ（内側の面）
        const zf = zc - s * 5.2;
        for (const dx of [1.6, 2.6]) placeBox('yellow', xc + dx - 0.06, xc + dx + 0.06, 1.2, 72, zf - 0.06, zf + 0.06);
        for (let y = 1.6; y < 72; y += 0.6) placeBox('yellow', xc + 1.6, xc + 2.6, y - 0.03, y + 0.03, zf - 0.03, zf + 0.03);
        for (let y = 4; y < 72; y += 3) {
          const zo = zf - s * 1.2;
          placeBox('yellow', xc + 0.9, xc + 3.3, y - 0.05, y + 0.05, zo - 0.05, zo + 0.05);
          placeBox('yellow', xc + 0.9 - 0.05, xc + 0.9 + 0.05, y - 0.05, y + 0.05, Math.min(zf, zo), Math.max(zf, zo));
          placeBox('yellow', xc + 3.3 - 0.05, xc + 3.3 + 0.05, y - 0.05, y + 0.05, Math.min(zf, zo), Math.max(zf, zo));
        }
      }
      // 梁（下弦・上弦・トラス）
      placeBox('steel', xc - 5, xc + 5, 72, 75, -62, 62);
      placeBox('steel', xc - 5, xc + 5, 83, 86, -62, 62);
      placeBox('yellow', xc - 5.06, xc + 5.06, 72, 72.7, -62, 62);
      for (const sx of [-1, 1]) {
        const xf = xc + sx * 4.4;
        for (let z = -60; z <= 60; z += 10) placeBox('steelDark', xf - 0.5, xf + 0.5, 75, 83, z - 0.6, z + 0.6);
        for (let z = -60; z < 60; z += 10) {
          const up = ((z + 60) / 10) % 2 === 0;
          beamBetween('steelDark', V3(xf, up ? 75 : 83, z), V3(xf, up ? 83 : 75, z + 10), 0.9, 0.9);
        }
      }
      for (const zl of [-36, -12, 12, 36]) {
        placeBox('steelDark', xc - 1.6, xc + 1.6, 70.8, 72, zl - 1.0, zl + 1.0);
        placeBox('lampWhite', xc - 1.3, xc + 1.3, 70.7, 70.8, zl - 0.8, zl + 0.8);
        floodPositions.push([xc, 70.7, zl]);
      }
    });
    // 走行トラス（梁の上をX方向に通す）と点検通路
    const R = L.runway;
    for (const s of [-1, 1]) {
      const z = s * R.z;
      for (const dz of [-3, 3]) {
        placeBox('steel', R.x0, R.x1, R.y0, R.y0 + 1.2, z + dz - 0.6, z + dz + 0.6);
        placeBox('steel', R.x0, R.x1, R.y1 - 1.2, R.y1, z + dz - 0.6, z + dz + 0.6);
        for (let x = R.x0; x <= R.x1; x += 10) placeBox('steelDark', x - 0.4, x + 0.4, R.y0 + 1.2, R.y1 - 1.2, z + dz - 0.4, z + dz + 0.4);
        for (let x = R.x0; x < R.x1; x += 10) {
          const up = ((x - R.x0) / 10) % 2 === 0;
          beamBetween('steelDark', V3(x, up ? R.y0 + 1.2 : R.y1 - 1.2, z + dz), V3(x + 10, up ? R.y1 - 1.2 : R.y0 + 1.2, z + dz), 0.7, 0.7);
        }
      }
      placeBox('steelDark', R.x0, R.x1, R.y1, R.y1 + 0.3, z - 3.4, z + 3.4);
      railing(R.x0, R.x1, R.y1 + 0.3, z - 3.3, 2.5);
      railing(R.x0, R.x1, R.y1 + 0.3, z + 3.3, 2.5);
    }
    // クレーントロリーと吊り氷塊（門3）
    const T = L.trolley, I = L.iceBlock;
    placeBox('yellow', T.x0, T.x1, T.y0, T.y1, T.z0, T.z1);
    placeBox('steelDark', T.x0 - 0.3, T.x1 + 0.3, T.y0 - 0.6, T.y0, T.z0 + 2, T.z1 - 2);
    placeBox('lampWhite', T.x0 + 1, T.x1 - 1, T.y0 - 0.7, T.y0 - 0.6, T.z0 + 6, T.z0 + 7);
    const cx = (I.x0 + I.x1) / 2, cz = (I.z0 + I.z1) / 2;
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) beamBetween('cable', V3(cx + dx, T.y0 - 0.6, cz + dz), V3(cx + dx * 0.4, I.y1 - 1, cz + dz * 0.4), 0.25, 0.25);
    placeBox('steelDark', cx - 5, cx + 5, I.y1 - 1.6, I.y1 + 0.4, cz - 5, cz + 5); // 吊り具
    rock('ice', cx, (I.y0 + I.y1) / 2 - 0.5, cz, 12, 501, 1.02);
  }

  // ================= 溝の底（レール・氷塊・台車） =================
  function buildFloor() {
    for (const zc of [-30, 30]) {
      for (const dz of [-0.75, 0.75]) placeBox('steelDark', -398, 398, 0, 0.45, zc + dz - 0.12, zc + dz + 0.12);
      for (let x = -396; x <= 396; x += 4) placeBox('concreteDark', x - 0.4, x + 0.4, -0.2, 0.15, zc - 1.4, zc + 1.4);
    }
    L.chunks.forEach((c, i) => rock('ice', c[0], c[2] * 0.6, c[1], c[2], 300 + i, 0.85));
    // 台車
    placeBox('yellow', -378, -360, 0.5, 3.5, 26, 34);
    placeBox('steelDark', -377, -361, 0, 1.2, 25.4, 34.6);
    rock('ice', -369, 8.5, 30, 5.5, 777, 0.9);
    // 採氷面の切断機（簡素）
    placeBox('steel', -400, -392, 0, 22, -14, -6);
    placeBox('yellow', -400.2, -391.8, 22, 24, -16, -4);
    placeBox('steelDark', -396, -394, 24, 50, -11, -9);
  }

  // ================= 連絡チューブ =================
  function buildTube() {
    const T = L.tube, x = T.x;
    const body = [[-6, 61], [6, 61], [6, 67], [3, 70], [-3, 70], [-6, 67]];
    extrudeXY('glassTube', body, T.z0, T.z1, 0, null, x, 0);
    extrudeXY('concrete', [[-6.2, 58], [6.2, 58], [7, 59.3], [7, 61], [-7, 61], [-7, 59.3]], T.z0, T.z1, 0, null, x, 0);
    for (let z = T.z0 + 6; z < T.z1 - 2; z += 12) {
      extrudeXY('copper', [[-6.6, 57.8], [6.6, 57.8], [6.6, 67.2], [3.2, 70.6], [-3.2, 70.6], [-6.6, 67.2]], z - 0.3, z + 0.3, 0,
        [[[-6, 61], [-6, 67], [-3, 70], [3, 70], [6, 67], [6, 61]]], x, 0);
    }
    for (const p of T.piers) {
      extrudeXY('concrete', [[-3, p.y0], [3, p.y0], [3, 46], [9, 54], [9, 58], [-9, 58], [-9, 54], [-3, 46]], p.z - 3, p.z + 3, 0.3, null, x, 0);
      placeBox('copper', x - 3.2, x + 3.2, p.y0 + (p.y0 === 0 ? 14 : 4), p.y0 + (p.y0 === 0 ? 15 : 5), p.z - 3.2, p.z + 3.2);
    }
    // 北の岩盤内駅
    extrudeXY('concrete', [[-12, 52], [12, 52], [12, 72], [8, 76], [-8, 76], [-12, 72]], -122, -100, 0.4, null, x, 0);
    extrudeXY('copper', [[-9, 56], [9, 56], [9, 71], [6, 74], [-6, 74], [-9, 71]], -100.5, -99, 0, [[[-7, 58], [-7, 69], [-4, 72], [4, 72], [7, 69], [7, 58]]], x, 0);
    placeBox('glassWarm', x - 7, x + 7, 58, 69, -100.4, -100.2);
  }

  // ================= 係留塔・タンク・タンカー =================
  function buildTowerArea() {
    const W = L.tower;
    let g = new THREE.CylinderGeometry(W.r, 18, 12, 32); scaleUV(g, 2 * Math.PI * 18, 12);
    add('concreteDark', g, new THREE.Matrix4().makeTranslation(W.x, W.y0 + 6, W.z));
    g = new THREE.CylinderGeometry(W.r, W.r, W.y1 - 52, 32, 1); scaleUV(g, 2 * Math.PI * W.r, W.y1 - 52);
    add('steel', g, new THREE.Matrix4().makeTranslation(W.x, (52 + W.y1) / 2, W.z));
    for (let y = 60; y < W.y1; y += 12) {
      g = new THREE.CylinderGeometry(W.r + 0.8, W.r + 0.8, 1.4, 32); scaleUV(g, 80, 1.4);
      add(y === 108 ? 'yellow' : 'steelDark', g, new THREE.Matrix4().makeTranslation(W.x, y, W.z));
    }
    g = new THREE.CylinderGeometry(W.r + 0.25, W.r + 0.25, 6, 32, 1, true);
    add('glassWarm', g, new THREE.Matrix4().makeTranslation(W.x, 127, W.z));
    g = new THREE.CylinderGeometry(3, 6, 6, 16); add('steelDark', g, new THREE.Matrix4().makeTranslation(W.x, W.y1 + 3, W.z));
    cylBetween('steelDark', V3(W.x, W.y1 + 6, W.z), V3(W.x, W.y1 + 13, W.z), 0.4, 6);
    g = new THREE.SphereGeometry(1.4, 12, 8); add('beacon', g, new THREE.Matrix4().makeTranslation(W.x, W.y1 + 13.5, W.z));
    for (const a of HK.towerArms()) {
      const A = V3(a.a[0], a.y, a.a[1]), Bp = V3(a.b[0], a.y, a.b[1]);
      beamBetween('steel', A, Bp, 4.5, 3.6);
      beamBetween('yellow', A.clone().add(V3(0, 2.0, 0)), Bp.clone().add(V3(0, 2.0, 0)), 0.3, 0.3);
      placeBox('steelLight', a.b[0] - 3, a.b[0] + 3, a.y - 3, a.y + 3, a.b[1] - 3, a.b[1] + 3);
      g = new THREE.SphereGeometry(0.8, 8, 6); add('beacon', g, new THREE.Matrix4().makeTranslation(a.b[0], a.y + 3.6, a.b[1]));
    }
    for (const k of L.tanks) {
      g = new THREE.SphereGeometry(k.r, 36, 18); scaleUV(g, 2 * Math.PI * k.r, Math.PI * k.r);
      add('steelLight', g, new THREE.Matrix4().makeTranslation(k.x, k.y, k.z));
      g = new THREE.CylinderGeometry(k.r + 0.15, k.r + 0.15, 1.4, 36, 1, true);
      add('yellow', g, new THREE.Matrix4().makeTranslation(k.x, k.y, k.z));
      for (let i = 0; i < 6; i++) {
        const t = i / 6 * Math.PI * 2;
        cylBetween('steelDark', V3(k.x + Math.cos(t) * 13, 40, k.z + Math.sin(t) * 13), V3(k.x + Math.cos(t) * 12, k.y - 4, k.z + Math.sin(t) * 12), 0.7, 8);
      }
      placeBox('concreteDark', k.x - 15, k.x + 15, 39.5, 40.6, k.z - 15, k.z + 15);
      cylBetween('steelDark', V3(k.x, 41.5, k.z), V3(W.x, 41.5, W.z), 1.0, 8);
    }
    // 民間タンカー（仮、全長64 m）
    const tk = L.tanker, tx = (tk.x0 + tk.x1) / 2, ty = (tk.y0 + tk.y1) / 2;
    cylBetween('white', V3(tx, ty, tk.z0 + 8), V3(tx, ty, tk.z1 - 10), 6.5, 20);
    for (const zz of [tk.z0 + 22, tk.z0 + 36]) cylBetween('orange', V3(tx, ty, zz - 1), V3(tx, ty, zz + 1), 6.7, 20);
    placeBox('white', tx - 5, tx + 5, ty - 4, ty + 6.5, tk.z1 - 10, tk.z1);
    placeBox('glassWarm', tx - 4, tx + 4, ty + 3, ty + 5, tk.z1 - 0.2, tk.z1 + 0.05);
    placeBox('steelDark', tx - 6.5, tx + 6.5, ty - 6.5, ty + 6.5, tk.z0, tk.z0 + 8);
    for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) cylBetween('cable', V3(tx + dx, ty + dy, tk.z0 - 0.1), V3(tx + dx, ty + dy, tk.z0 + 1), 1.6, 12);
  }

  // ================= 人物（1.8 m） =================
  function buildPeople() {
    const r = rng(404), spots = [];
    for (let i = 0; i < 14; i++) spots.push([-250 + r() * 500, L.plinth.h, -61.8 - r() * 7, r() * 6.28]);
    for (let i = 0; i < 14; i++) spots.push([-250 + r() * 500, 44.25, -71 - r() * 30, r() * 6.28]);
    for (let i = 0; i < 6; i++) spots.push([-240 + r() * 480, L.runway.y1 + 0.3, (r() > 0.5 ? 1 : -1) * L.runway.z + (r() - 0.5) * 3, r() * 6.28]);
    // 近景視点の手前にいる3人
    spots.push([-122, 24, -63.2, 1.2], [-119.5, 24, -64.4, 3.6], [-104, 24, -62.4, 0.4]);
    for (const [x, y, z, ang] of spots) {
      const m = new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), ang), V3(1, 1, 1));
      const part = (key, w, h, d, cy) => { const g = boxG(w, h, d); g.translate(0, cy, 0); add(key, g, m); };
      const partAt = (key, w, h, d, cx, cy, cz) => { const g = boxG(w, h, d); g.translate(cx, cy, cz); add(key, g, m); };
      partAt('suit', 0.16, 0.86, 0.2, -0.11, 0.43, 0);
      partAt('suit', 0.16, 0.86, 0.2, 0.11, 0.43, 0);
      partAt('suit', 0.46, 0.6, 0.28, 0, 1.16, 0);
      partAt('suit', 0.12, 0.6, 0.14, -0.3, 1.13, 0);
      partAt('suit', 0.12, 0.6, 0.14, 0.3, 1.13, 0);
      partAt('helmet', 0.34, 0.42, 0.14, 0, 1.2, -0.2);
      const hg = new THREE.SphereGeometry(0.15, 10, 8); hg.translate(0, 1.64, 0); add('helmet', hg, m);
    }
  }

  // ================= 光の演出（投光器の光錐・床の光だまり・窓の光点） =================
  function buildLightFx() {
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, alphaMap: texCone, transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const poolMat = new THREE.MeshBasicMaterial({ color: 0xcfe0ff, map: texPool, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending });
    const cones = [], pools = [];
    for (const [x, y, z] of floodPositions) {
      const c = new THREE.ConeGeometry(15, y - 0.5, 24, 1, true); c.translate(0, -(y - 0.5) / 2, 0); c.translate(x, y, z); cones.push(c.toNonIndexed());
      const p = new THREE.PlaneGeometry(34, 34); p.rotateX(-Math.PI / 2); p.translate(x, 0.6, z); pools.push(p.toNonIndexed());
    }
    const merge = (arr) => { const g = new THREE.BufferGeometry(); const keys = ['position', 'uv'];
      for (const k of keys) { const sz = arr[0].attributes[k].itemSize; let n = 0; arr.forEach(a => n += a.attributes[k].array.length); const out = new Float32Array(n); let o = 0; arr.forEach(a => { out.set(a.attributes[k].array, o); o += a.attributes[k].array.length; }); g.setAttribute(k, new THREE.BufferAttribute(out, sz)); }
      return g; };
    const cm = new THREE.Mesh(merge(cones), coneMat); cm.name = 'fx_cones'; cm.renderOrder = 5; group.add(cm);
    const pm = new THREE.Mesh(merge(pools), poolMat); pm.name = 'fx_pools'; pm.renderOrder = 4; group.add(pm);
    // 灯火のにじみ（スプライト）
    const glowTex = canvasTex(64, (g, s) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); }, { linear: true });
    const glows = [];
    const W = L.tower;
    glows.push([W.x, W.y1 + 13.5, W.z, 0xff4030, 16]);
    for (const a of HK.towerArms()) glows.push([a.b[0], a.y + 3.6, a.b[1], 0xff4030, 8]);
    for (const [x, y, z] of floodPositions) glows.push([x, y - 0.3, z, 0xe8f0ff, 7]);
    for (const g of glows) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: g[3], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.position.set(g[0], g[1], g[2]); sp.scale.set(g[4], g[4], 1); sp.name = 'fx_glow'; group.add(sp);
    }
  }

  // ---------- 構築 ----------
  buildTerrain();
  buildPlinth(); buildFins(); buildBand(); buildVaults(); buildPortals(); buildFloor(); buildTube(); buildTowerArea(); if (!LITE) buildPeople();
  mergeBins();
  buildLightFx();
  if (LITE) group.traverse(o => { if (o.isMesh) o.castShadow = false; });

  // ---------- 当たり判定 ----------
  const boxes = [];
  for (const c of HK.colliders()) {
    if (c.type === 'box') boxes.push([c.min[0], c.min[1], c.min[2], c.max[0], c.max[1], c.max[2]]);
    else { const [x, y, z] = c.c, a = c.r * 0.8, t = c.r * 0.4;   // 球 → 内側に収まる十字（角まで 0.98r）
      boxes.push([x - a, y - t, z - t, x + a, y + t, z + t], [x - t, y - a, z - t, x + t, y + a, z + t], [x - t, y - t, z - a, x + t, y + t, z + a]); }
  }
  for (const b of TRENCH_WALLS) boxes.push(b.slice());
  // 地形の高さ（原本の H。地形の範囲の外は無し）
  const ground = (x, z) => (x < -720 || x > 720 || z < -440 || z > 340) ? null : HK.H(x, z);
  // 入口：航路 P0 の手前から +X 向き。出口（帰りの輪）：P11 の先
  const ey = Math.max(150, (HK.H(700, -20) || 0) + 150);
  return { group, boxes, spawn: [-780, 140, 0], yaw: -Math.PI / 2, exit: { c: [700, ey, -20], axis: 'x' }, exitR: 110, ground };
}
