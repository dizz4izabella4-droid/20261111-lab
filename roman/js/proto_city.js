// [2026-12-11] 試作：人工惑星の上の街（pl_city）の見た目だけを作り直す。URL に ?proto=city を付けたときだけ動く（本編は変わらない）。
// 当たり判定（part.own.boxes）は一切変えない。元の見た目（灰色の箱）を隠し、同じ箱の上に「用途が分かる」見た目を重ねる。
//   ・居住塔（高さ230m超）：暖色の窓、12mおきのバルコニーの縁、屋上の灯りの帯とアンテナ（先端に赤い航空灯）
//   ・オフィス（130〜230m）：青黒いガラス、白い窓の帯、縦のフィン
//   ・工場・設備（130m未満と屋上の機械室）：金属パネル、窓は少なく、外壁の配管、屋上のタンクと換気塔、黄色の作業灯
//   ・中央の最高塔：段ごとに光る帯、上に尖塔とリング、航空灯
//   ・渡り廊下：中に灯りの見える通路。通り：路面に琥珀色の灯りの線
// 外へのはみ出しは、縁・フィン・配管の 1.5m 以内と、屋上の細いアンテナ・小さいタンクだけ（当たり判定はない）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const rnd = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** 外壁の柄（窓の格子）を描く。lit＝灯りの付いた窓だけを描いた発光用 */
function facadeTex(kind, lit) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = rnd(kind.length * 977 + (lit ? 1 : 0) * 13);
  const P = {
    res: { wall: '#4f4a44', win: '#1a1f26', on: ['#ffd9a0', '#ffc77a', '#fff0d0'], cols: 8, rows: 8, ww: 0.62, wh: 0.55, p: 0.3 },
    off: { wall: '#1e2731', win: '#0e1823', on: ['#dff1ff', '#bfe0ff'], cols: 16, rows: 8, ww: 0.86, wh: 0.7, p: 0.5, band: true },
    ind: { wall: '#5d6064', win: '#1d2024', on: ['#ffcf6a'], cols: 4, rows: 4, ww: 0.5, wh: 0.25, p: 0.25 },
  }[kind];
  g.fillStyle = lit ? '#000' : P.wall; g.fillRect(0, 0, S, S);
  if (!lit) { // 外壁のパネル目地と汚れ
    g.globalAlpha = 0.18; for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? '#000' : '#fff'; g.fillRect(r() * S, r() * S, 2 + r() * 40, 1 + r() * 3); } g.globalAlpha = 1;
  }
  const cw = S / P.cols, rh = S / P.rows;
  const rowOn = Array.from({ length: P.rows }, () => r() < P.p);   // オフィスは階ごとに点く（帯になる）
  for (let y = 0; y < P.rows; y++) for (let x = 0; x < P.cols; x++) {
    const on = P.band ? (rowOn[y] && r() < 0.9) : r() < P.p, X = x * cw + cw * (1 - P.ww) / 2, Y = y * rh + rh * (1 - P.wh) / 2, W = cw * P.ww, H = rh * P.wh;
    if (lit) { if (on) { g.fillStyle = P.on[(r() * P.on.length) | 0]; g.globalAlpha = 0.55 + r() * 0.45; g.fillRect(X, Y, W, H); g.globalAlpha = 1; } }
    else { g.fillStyle = P.win; g.fillRect(X, Y, W, H); if (on) { g.fillStyle = P.on[0]; g.globalAlpha = 0.35; g.fillRect(X, Y, W, H); g.globalAlpha = 1; } }
  }
  if (kind === 'ind' && !lit) { g.fillStyle = '#c9a227'; for (let x = 0; x < S; x += 32) { g.save(); g.translate(x, S - 10); g.rotate(-0.6); g.fillRect(0, 0, 12, 4); g.restore(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** 箱の側面4枚と上面を、1テクスチャ＝tile メートルで貼る形にして配列へ足す */
function pushBox(G, b, tile, top = true) {
  const [x0, y0, z0, x1, y1, z1] = b, P = G.p, N = G.n, U = G.u;
  const quad = (a, bb, c, d, n, uw, vh) => {
    for (const [p, uv] of [[a, [0, 0]], [bb, [uw, 0]], [c, [uw, vh]], [a, [0, 0]], [c, [uw, vh]], [d, [0, vh]]]) { P.push(...p); N.push(...n); U.push(uv[0] / tile, uv[1] / tile); }
  };
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], w, h);
  quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], w, h);
  quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], d, h);
  quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], d, h);
  if (top) quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], w * 0, d * 0);
}
const newG = () => ({ p: [], n: [], u: [] });
function toGeo(G) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(G.u, 2)); return g; }

export function protoCity(scene, world) {
  const part = world.parts.find(p => p.name === 'pl_city'); if (!part) return null;
  part.own.group.visible = false;   // 元の見た目を隠す（箱＝当たり判定はそのまま）
  const out = new THREE.Group(); out.name = 'proto_city'; scene.add(out);
  const boxes = part.own.boxes.map(x => x.b), base = Math.min(...boxes.map(b => b[1]));
  const cx = (part.bb[0] + part.bb[3]) / 2, cz = (part.bb[2] + part.bb[5]) / 2;
  const T = { res: [facadeTex('res'), facadeTex('res', true)], off: [facadeTex('off'), facadeTex('off', true)], ind: [facadeTex('ind'), facadeTex('ind', true)] };
  const M = {}, G = { res: newG(), off: newG(), ind: newG() };
  for (const k of ['res', 'off', 'ind']) M[k] = new THREE.MeshStandardMaterial({ map: T[k][0], emissiveMap: T[k][1], emissive: 0xffffff, emissiveIntensity: k === 'off' ? 0.8 : k === 'res' ? 1.0 : 1.3, roughness: k === 'off' ? 0.35 : 0.8, metalness: k === 'off' ? 0.6 : 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.9, metalness: 0.3 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.5, metalness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.7, metalness: 0.5 });
  const glowW = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 1.5) }), glowC = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 2.2, 3.0) }), glowA = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 1.7, 0.5) });
  const parts = { roof: [], metal: [], dark: [], glowW: [], glowC: [], glowA: [] };
  const box = (k, x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parts[k].push(g); };
  const cyl = (k, x, y0, z, r, h, seg = 12) => { const g = new THREE.CylinderGeometry(r, r, h, seg); g.translate(x, y0 + h / 2, z); parts[k].push(g); };
  const beacons = [];
  const r = rnd(4242);

  // 箱を仕分ける：地面から立つ＝建物、ほかの箱の上に載る＝屋上の機械室・最高塔の上段、細長く浮く＝渡り廊下
  const onGround = boxes.filter(b => Math.abs(b[1] - base) < 0.5);
  const stacked = boxes.filter(b => Math.abs(b[1] - base) >= 0.5);
  const isBridge = (b) => (b[4] - b[1]) <= 17 && Math.max(b[3] - b[0], b[5] - b[2]) >= 60 && Math.min(b[3] - b[0], b[5] - b[2]) <= 17;
  const central = (b) => Math.abs((b[0] + b[3]) / 2 - cx) < 80 && Math.abs((b[2] + b[5]) / 2 - cz) < 80;

  for (const b of onGround) {
    const [x0, y0, z0, x1, y1, z1] = b, h = y1 - y0, w = x1 - x0, d = z1 - z0;
    if (central(b)) { pushBox(G.off, b, 32, false); box('glowC', x0 - 0.6, y1 - 6, z0 - 0.6, x1 + 0.6, y1 - 3, z1 + 0.6); box('roof', x0, y1 - 0.2, z0, x1, y1 + 0.3, z1); continue; }
    if (w < 20 && d < 20) { pushBox(G.ind, b, 16); continue; }   // 最高塔の控え柱
    const kind = h > 230 ? 'res' : h < 130 ? 'ind' : (r() < 0.5 ? 'off' : 'res');
    pushBox(G[kind], b, kind === 'off' ? 32 : 24, false);
    box('roof', x0, y1 - 0.2, z0, x1, y1 + 0.4, z1);
    if (kind === 'res') {   // バルコニーの縁（12mおき、外へ1.2m）
      for (let y = y0 + 12; y < y1 - 6; y += 12) { box('dark', x0 - 1.2, y, z0 - 1.2, x1 + 1.2, y + 0.8, z0); box('dark', x0 - 1.2, y, z1, x1 + 1.2, y + 0.8, z1 + 1.2); box('dark', x0 - 1.2, y, z0, x0, y + 0.8, z1); box('dark', x1, y, z0, x1 + 1.2, y + 0.8, z1); }
      if (h > 230) {   // 屋上の灯りの帯とアンテナ・航空灯
        box('glowW', x0 - 0.5, y1 - 10, z0 - 0.5, x1 + 0.5, y1 - 7, z1 + 0.5);
        const n = 1 + (r() * 2 | 0); for (let i = 0; i < n; i++) { const ax = x0 + 8 + r() * (w - 16), az = z0 + 8 + r() * (d - 16), ah = 25 + r() * 40; cyl('metal', ax, y1, az, 0.8, ah, 6); beacons.push([ax, y1 + ah + 1, az]); }
      }
    } else if (kind === 'off') {   // 縦のフィン（9mおき、外へ1.2m）と、20mおきの窓の帯の区切り
      for (let x = x0 + 4.5; x < x1; x += 9) { box('metal', x - 0.4, y0, z0 - 1.2, x + 0.4, y1, z0); box('metal', x - 0.4, y0, z1, x + 0.4, y1, z1 + 1.2); }
      for (let z = z0 + 4.5; z < z1; z += 9) { box('metal', x0 - 1.2, y0, z - 0.4, x0, y1, z + 0.4); box('metal', x1, y0, z - 0.4, x1 + 1.2, y1, z + 0.4); }
      box('glowC', x0 - 0.4, y1 - 4, z0 - 0.4, x1 + 0.4, y1 - 2.5, z1 + 0.4);
    } else {   // 工場・設備：外壁の配管、屋上のタンク・換気塔、作業灯
      for (let y = y0 + 18; y < y1 - 8; y += 26) { box('metal', x0 - 1.4, y, z0 - 1.4, x1 + 1.4, y + 1.4, z0); box('metal', x0 - 1.4, y, z1, x1 + 1.4, y + 1.4, z1 + 1.4); }
      const nt = 1 + (r() * 3 | 0); for (let i = 0; i < nt; i++) cyl('metal', x0 + 10 + r() * (w - 20), y1, z0 + 10 + r() * (d - 20), 4 + r() * 4, 6 + r() * 6);
      box('dark', x0 + 4, y1, z0 + 4, x0 + 12, y1 + 10, z0 + 12);
      box('glowA', x0 - 0.5, y0 + 6, z0 - 0.5, x1 + 0.5, y0 + 7, z1 + 0.5);
    }
  }
  for (const b of stacked) {
    const [x0, y0, z0, x1, y1, z1] = b;
    if (isBridge(b)) {   // 渡り廊下：暗い外殻と、中の灯りの線
      box('dark', x0, y0, z0, x1, y1, z1);
      const alongX = (x1 - x0) > (z1 - z0), my = (y0 + y1) / 2;
      if (alongX) { box('glowC', x0, my - 1, z0 - 0.3, x1, my + 1, z0); box('glowC', x0, my - 1, z1, x1, my + 1, z1 + 0.3); }
      else { box('glowC', x0 - 0.3, my - 1, z0, x0, my + 1, z1); box('glowC', x1, my - 1, z0, x1 + 0.3, my + 1, z1); }
      continue;
    }
    if (central(b)) {   // 最高塔の上段：ガラスと段ごとの光る帯
      pushBox(G.off, b, 32, false); box('roof', x0, y1 - 0.2, z0, x1, y1 + 0.3, z1);
      box('glowC', x0 - 0.6, y1 - 6, z0 - 0.6, x1 + 0.6, y1 - 3, z1 + 0.6);
      continue;
    }
    pushBox(G.ind, b, 16); // 屋上の機械室
    box('dark', x0 + 3, y1, z0 + 3, x0 + 9, y1 + 5, z0 + 9);
  }
  // 最高塔の尖塔・リング・航空灯
  const topY = Math.max(...boxes.filter(central).map(b => b[4]));
  cyl('metal', cx, topY, cz, 3, 110, 10); cyl('metal', cx, topY, cz, 7, 30, 12);
  for (const [y, rr] of [[topY + 36, 16], [topY + 62, 11]]) { const g = new THREE.TorusGeometry(rr, 1.1, 6, 32); g.rotateX(Math.PI / 2); g.translate(cx, y, cz); parts.glowC.push(g); }
  beacons.push([cx, topY + 112, cz]);
  // 通り：路面に琥珀色の灯りの線（通りの中心）
  const bb = part.bb;
  for (const s of [-500, -300, -100, 100, 300, 500]) {
    box('glowA', cx + s - 1, base + 0.2, bb[2], cx + s + 1, base + 0.6, bb[5]);
    box('glowA', bb[0], base + 0.2, cz + s - 1, bb[3], base + 0.6, cz + s + 1);
  }

  // まとめて描く（描画回数を抑える）
  for (const k of ['res', 'off', 'ind']) if (G[k].p.length) out.add(new THREE.Mesh(toGeo(G[k]), M[k]));
  const mats = { roof: roofMat, metal, dark, glowW, glowC, glowA };
  for (const k in parts) if (parts[k].length) out.add(new THREE.Mesh(mergeGeometries(parts[k].map(g => g.index ? g.toNonIndexed() : g)), mats[k]));
  // 航空灯：遠くからも見える赤い点（画面上で一定の大きさ、ゆっくり点滅）
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(0.3, '#ff3020'); gr.addColorStop(1, 'rgba(255,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const bm = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: false, transparent: true });
  for (const p of beacons) { const s = new THREE.Sprite(bm); s.position.set(...p); s.scale.setScalar(0.012); out.add(s); }
  out.userData.tick = (t) => { bm.opacity = 0.35 + 0.65 * (Math.sin(t * 3) > 0 ? 1 : 0.2); };
  return out;
}
