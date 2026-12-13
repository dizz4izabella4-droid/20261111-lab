// [2026-12-13] ワープの行き先：イカロスの舞台（夕暮れの崩れた街）。本人の依頼「イカロスの舞台に、オービタルの主人公機及び僚機を登場させたい」
// 原本 icarus/_src/src/01-world.js から、街の並び（blockInfo）とくぐれる崩壊構造物（STRUCT）を、中身を変えずに移した（[移植] の印の所だけ変更）。
// 見た目は原本の専用シェーダー（壁の質感・窓・霧・雲・浮島）ではなく、色分けした箱と、夕暮れの空・霧で近づけた。空の色と太陽の向きは原本の初期値。
// 当たり判定：街の箱そのまま。傾いた棟は高さを3つに分けた箱にする。地面は高さ0。
// 原点＝原本の原点（中央の塔）。原本の飛行ルートは x=-50 の通りを −Z へ。
export async function build(THREE, opts = {}) {
  const LITE = !!opts.lite;
  const group = new THREE.Group(); group.name = 'dest_icarus';
  // ---- 原本 00-core.js の hash3（同じ並びの街になるように）
  function hash3(i, j, k) { let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
  // ---- 原本 01-world.js「荒廃した街データ」
  const BP = 100;
  const BOXMAX = 8;
  const bbuf = new Float32Array(BOXMAX * 8);
  const sbuf = new Float32Array(BOXMAX * 4);
  const STRUCT = new Map();
  (function () {
    function cell(b) { return Math.round((b[0] + b[3]) / 2 / BP) + ',' + Math.round((b[2] + b[5]) / 2 / BP); }
    function add(b) { const k = cell(b); let a = STRUCT.get(k); if (!a) { a = []; STRUCT.set(k, a); } a.push(b); }
    function clear(x0, z0, x1, z1) {
      for (let i = Math.floor((x0 - 48) / BP); i <= Math.ceil((x1 + 48) / BP); i++) for (let j = Math.floor((z0 - 48) / BP); j <= Math.ceil((z1 + 48) / BP); j++) {
        const cx = i * BP, cz = j * BP; if (cx < x0 - 48 || cx > x1 + 48 || cz < z0 - 48 || cz > z1 + 48) continue;
        const k = i + ',' + j; if (!STRUCT.has(k)) STRUCT.set(k, []);
      }
    }
    function place(cx, cz, ori, list) {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; const out = [];
      for (const q of list) {
        const b = ori === 'z' ? [cx + q[0], q[1], cz + q[2], cx + q[3], q[4], cz + q[5], q[6], q[7], q[8], q[9], q[10]]
          : [cx + q[2], q[1], cz + q[0], cx + q[5], q[4], cz + q[3], q[6], q[7], q[8], q[10], q[9]];
        out.push(b); x0 = Math.min(x0, b[0], b[0] + b[9]); x1 = Math.max(x1, b[3], b[3] + b[9]);
        z0 = Math.min(z0, b[2], b[2] + b[10]); z1 = Math.max(z1, b[5], b[5] + b[10]);
      }
      clear(x0, z0, x1, z1); for (const b of out) add(b);
    }
    const S = {
      A(G, h) { const d = 36, tw = 40, s = G / 2 + 8;
        return [[-G / 2 - tw, 0, -d / 2, -G / 2, h, d / 2, 0, 0.30, 0, s, 0], [G / 2, 0, -d / 2, G / 2 + tw, h, d / 2, 1, 0.55, 2, -s, 0],
          [-G * 0.38, h - 12, -d / 2 + 2, G * 0.38, h + 12, d / 2 - 2, 2, 0.60, 0, 0, 6]]; },
      S(W) { return [[-W / 2 - 40, 0, -18, -W / 2, 150, 18, 1, 0.20, 0, 10, 0], [W / 2, 0, -18, W / 2 + 38, 140, 18, 0, 0.40, 2, -6, 0],
        [-W / 2 - 30, 72, -16, W / 2 + 16, 96, 16, 2, 0.62, 0, 0, 18], [-W / 2 + 10, 0, -13, -W / 2 + 40, 14, 13, 0, 0.50, 3, 6, -4]]; },
      T(Wd, Ho) { const D = 100, Ht = Ho + 85;
        return [[-Wd / 2 - 30, 0, -D / 2, -Wd / 2, Ht, D / 2, 0, 0.25, 0, 3, 0], [Wd / 2, 0, -D / 2, Wd / 2 + 30, Ht, D / 2, 1, 0.45, 0, -3, 0],
          [-Wd / 2 - 30, Ho, -D / 2, Wd / 2 + 30, Ht + 8, D / 2, 2, 0.35, 0, 0, 0]]; },
      V(L, Y) { return [[-L / 2, Y, -11, L / 2, Y + 12, 11, 2, 0.50, 0, 0, 4], [-L / 2, 0, -8, -L / 2 + 15, Y, 8, 0, 0.30, 0, 0, 0], [L / 2 - 15, 0, -8, L / 2, Y, 8, 0, 0.60, 2, 2, 0],
        [L / 2 - 70, Y - 26, -10, L / 2 - 4, Y - 12, 10, 2, 0.45, 0, 0, -5]]; },
      B(G, h, Yb) { return [[-G / 2 - 38, 0, -18, -G / 2, h, 18, 1, 0.15, 0, 6, 0], [G / 2, 0, -18, G / 2 + 38, h * 0.92, 18, 0, 0.70, 0, -6, 0],
        [-G / 2 - 6, Yb, -9, G / 2 + 6, Yb + 13, 9, 2, 0.50, 0, 0, 6], [-G / 2 - 6, Yb - 48, -8, G * 0.1, Yb - 36, 8, 2, 0.40, 0, 10, 0]]; },
    };
    place(-50, -1000, 'z', S.A(120, 130)); place(-50, -1360, 'z', S.S(100)); place(-50, -1500, 'z', S.T(110, 95)); place(-50, -1200, 'x', S.V(200, 105));
    place(250, -700, 'z', S.A(110, 120)); place(-420, -1300, 'x', S.A(130, 140)); place(300, -1700, 'x', S.S(110)); place(-300, -500, 'x', S.T(100, 85));
    place(400, -1000, 'z', S.V(180, 90)); place(-500, -1800, 'x', S.V(190, 110)); place(180, -1500, 'z', S.B(100, 125, 82)); place(-250, -1900, 'x', S.B(110, 140, 90));
    place(500, -400, 'x', S.B(90, 110, 78)); place(-450, -2200, 'z', S.T(120, 100)); place(600, -1900, 'z', S.A(120, 135));
  })();
  function blockInfo(i, j) {
    const cx = i * BP, cz = j * BP;
    const r0 = hash3(i, j, 1), r1 = hash3(i, j, 2), r2 = hash3(i, j, 3), r3 = hash3(i, j, 4), r4 = hash3(i, j, 5), r5 = hash3(i, j, 6), r6 = hash3(i, j, 7), r7 = hash3(i, j, 8), r8 = hash3(i, j, 9), r9 = hash3(i, j, 10), rL = hash3(i, j, 11);
    const dist = Math.hypot(i, j);
    let n = 0;
    function put(x0, y0, z0, x1, y1, z1, type, tint, flag, shx, shz) {
      const o = n * 8; bbuf[o] = x0; bbuf[o + 1] = y0; bbuf[o + 2] = z0; bbuf[o + 3] = x1; bbuf[o + 4] = y1; bbuf[o + 5] = z1; bbuf[o + 6] = shx || 0; bbuf[o + 7] = shz || 0;
      const s = n * 4; sbuf[s] = hash3(i, j, 20 + n); sbuf[s + 1] = type; sbuf[s + 2] = tint; sbuf[s + 3] = flag; n++;
    }
    if (i === 0 && j === 0) { put(cx - 22, 0, cz - 22, cx + 22, 150, cz + 22, 0, 0.12, 0, 0, 0); put(cx - 15, 150, cz - 15, cx + 15, 186, cz + 15, 1, 0.12, 0, 0, 0); return n; }
    const stc = STRUCT.get(i + ',' + j);
    if (stc) { for (const q of stc) put(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8], q[9], q[10]); return n; }
    if (r0 < 0.15 && dist > 1.5) return 0;
    if (rL < 0.05 && dist > 3) { const w = 30 + 14 * r2, h = 250 + 130 * r1; put(cx - w / 2, 0, cz - w / 2, cx + w / 2, h, cz + w / 2, 2, r3, 1, (r4 - 0.5) * 0.12 * h, (r5 - 0.5) * 0.12 * h); return n; }
    let h = 16 + 74 * Math.pow(r1, 1.8);
    h *= 1 + 1.5 * Math.exp(-dist / 5.5);
    const w = 40 + 20 * r2, d = 40 + 20 * r3;
    const ox = (r4 - 0.5) * (60 - w), oz = (r5 - 0.5) * (60 - d);
    const type = r6 < 0.5 ? 0 : (r6 < 0.8 ? 1 : 2);
    const kind = r7;
    if (kind < 0.16) {
      put(cx + ox - w / 2, 0, cz + oz - d / 2, cx + ox + w / 2, h, cz + oz + d / 2, type, r8, 0, 0, 0);
      let topY = h, tw = w, td = d;
      if (h > 26 && r8 < 0.7) {
        const w2 = w * (0.62 + 0.2 * r9), d2 = d * (0.62 + 0.2 * r2), h2 = h * (0.22 + 0.35 * r4);
        put(cx + ox - w2 / 2, h, cz + oz - d2 / 2, cx + ox + w2 / 2, h + h2, cz + oz + d2 / 2, (type + 1) % 3, r8, 0, 0, 0);
        topY = h + h2; tw = w2; td = d2;
        if (h > 55 && r9 < 0.45) { const w3 = w2 * 0.62, d3 = d2 * 0.62, h3 = h * (0.10 + 0.16 * r3); put(cx + ox - w3 / 2, topY, cz + oz - d3 / 2, cx + ox + w3 / 2, topY + h3, cz + oz + d3 / 2, type, r8, 0, 0, 0); topY += h3; tw = w3; td = d3; }
      }
      if (r5 > 0.35) { const tz = Math.min(tw, td) * 0.22; put(cx + ox - tw * 0.3 - tz / 2, topY, cz + oz - td * 0.25 - tz / 2, cx + ox - tw * 0.3 + tz / 2, topY + tz * 1.1, cz + oz - td * 0.25 + tz / 2, 2, r6, 0, 0, 0); }
      if (r6 > 0.55) put(cx + ox + tw * 0.2, topY, cz + oz + td * 0.15, cx + ox + tw * 0.2 + 1.4, topY + 9 + 16 * r9, cz + oz + td * 0.15 + 1.4, 1, r2, 1, 0, 0);
    } else if (kind < 0.46) {
      const lim = Math.min(0.5 * h, 46);
      const sg = r8 < 0.5 ? -1 : 1;
      const shx = (r9 < 0.5 ? sg : 0.35 * sg) * lim * (0.5 + 0.5 * r3), shz = (r9 < 0.5 ? 0.3 : 1) * lim * (r2 - 0.5) * 1.3;
      put(cx + ox - w / 2, 0, cz + oz - d / 2, cx + ox + w / 2, h, cz + oz + d / 2, type, r8, 0, shx, shz);
    } else if (kind < 0.84) {
      put(cx + ox - w / 2, 0, cz + oz - d / 2, cx + ox + w / 2, h * (0.75 + 0.35 * r9), cz + oz + d / 2, type, r8, 2, (r3 - 0.5) * 0.2 * h, (r2 - 0.5) * 0.2 * h);
      for (let q = 0; q < 3; q++) {
        const a = (r8 * 6.28) + q * 2.1 + r4 * 3, rr = Math.max(w, d) * 0.5 + 4 + 6 * hash3(i, j, 40 + q);
        const bx = Math.max(-44, Math.min(44, ox + Math.cos(a) * rr)), bz = Math.max(-44, Math.min(44, oz + Math.sin(a) * rr));
        const sz = 4 + 7 * hash3(i, j, 50 + q), hh = 2.5 + 6 * hash3(i, j, 60 + q);
        put(cx + bx - sz / 2, 0, cz + bz - sz / 2, cx + bx + sz / 2, hh, cz + bz + sz / 2, 2, r8, 3, (hash3(i, j, 70 + q) - 0.5) * 4, (hash3(i, j, 80 + q) - 0.5) * 4);
      }
    } else { const hh = 5 + 16 * r1; put(cx + ox - w / 2 - 4, 0, cz + oz - d / 2 - 4, cx + ox + w / 2 + 4, hh, cz + oz + d / 2 + 4, type, r8, 3, (r3 - 0.5) * 14, (r2 - 0.5) * 14); }
    return n;
  }
  // ---- [移植] 街を一度に組む（原本は自機のまわり半径19区画を入れ替え続ける。ここは固定の範囲）
  const RAD = LITE ? 11 : 17;
  const list = [];
  for (let i = -RAD; i <= RAD; i++) for (let j = -RAD - 8; j <= RAD - 8; j++) {   // 飛行ルート（−Z）側へ寄せる
    const n = blockInfo(i, j);
    for (let k = 0; k < n; k++) { const o = k * 8, s = k * 4; list.push([bbuf[o], bbuf[o + 1], bbuf[o + 2], bbuf[o + 3], bbuf[o + 4], bbuf[o + 5], bbuf[o + 6], bbuf[o + 7], sbuf[s], sbuf[s + 1], sbuf[s + 2], sbuf[s + 3]]); }
  }
  // 色：型0＝コンクリート、1＝れんが、2＝石。tint で明るさ、瓦礫（flag 3）は暗く
  const PAL = [[0.62, 0.57, 0.50], [0.55, 0.33, 0.25], [0.42, 0.40, 0.38]];
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.0, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  const boxes = [];
  list.forEach((q, idx) => {
    const [x0, y0, z0, x1, y1, z1, shx, shz, seed, type, tint, flag] = q;
    const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
    m.set(sx, shx, 0, x0, 0, sy, 0, y0, 0, shz, sz, z0, 0, 0, 0, 1);   // 上へ行くほど shx・shz だけずれる（傾いた棟）
    mesh.setMatrixAt(idx, m);
    const p = PAL[type | 0] || PAL[0], l = (0.72 + 0.5 * tint + 0.12 * (seed - 0.5)) * (flag === 3 ? 0.6 : 1) * (flag === 2 ? 0.85 : 1);
    mesh.setColorAt(idx, col.setRGB(p[0] * l, p[1] * l, p[2] * l));
    if (flag === 3 && sy < 10) return;   // 根元の瓦礫（高さ10m未満）は当たり判定を省く（自機は地面から8m より下へは降りない）
    if (Math.abs(shx) < 4 && Math.abs(shz) < 4) boxes.push([x0 + Math.min(0, shx), y0, z0 + Math.min(0, shz), x1 + Math.max(0, shx), y1, z1 + Math.max(0, shz)]);
    else for (let k = 0; k < 3; k++) {   // 傾いた棟：高さを3つに分けて、それぞれの範囲を箱にする
      const a = k / 3, b = (k + 1) / 3;
      boxes.push([x0 + Math.min(shx * a, shx * b), y0 + sy * a, z0 + Math.min(shz * a, shz * b), x1 + Math.max(shx * a, shx * b), y0 + sy * b, z1 + Math.max(shz * a, shz * b)]);
    }
  });
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere(); group.add(mesh);
  // ---- 地面（原本の地面より暗い土色）
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 1 }));
  ground.position.set(0, 0, -800); group.add(ground);
  // ---- 空（原本の初期値：天頂 0x1a2a60・中ほど 0x8aa6e0・地平 0xff9a5a・太陽 0xffb060、太陽の向き (0,0.2,−1)）
  const sky = new THREE.Mesh(new THREE.SphereGeometry(16000, 32, 16), new THREE.ShaderMaterial({
    uniforms: { zen: { value: new THREE.Color(0x1a2a60) }, mid: { value: new THREE.Color(0x8aa6e0) }, hor: { value: new THREE.Color(0xff9a5a) }, sun: { value: new THREE.Color(0xffb060) }, sd: { value: new THREE.Vector3(0, 0.2, -1).normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 zen, mid, hor, sun, sd; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.30, h)); c = mix(c, zen, smoothstep(0.22, 0.95, h));
        float s = max(dot(d, sd), 0.0); c += sun * (pow(s, 4.0) * 0.12 + pow(s, 36.0) * 0.28 + pow(s, 260.0) * 0.5) * 1.6;
        float disc = smoothstep(0.9988, 0.9994, s); c += vec3(1.0, 0.9, 0.7) * disc * 6.0;
        c = mix(c, hor * vec3(0.92, 0.96, 1.0), smoothstep(0.03, -0.30, d.y));
        gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; group.add(sky);
  // ---- 夕日の光（行き先にいる間だけ効く：行き先の外では group ごと隠れる）
  const sunL = new THREE.DirectionalLight(0xffb070, 2.2); sunL.position.set(0, 400, -2000); sunL.target.position.set(0, 0, 0); group.add(sunL, sunL.target);
  group.add(new THREE.HemisphereLight(0x8aa6e0, 0x3a2a20, 1.1));
  return {
    group, boxes, spawn: [-50, 260, (RAD - 8) * BP + 450], yaw: 0,   // 街の手前の空、飛行ルート（x=−50 の通り）を −Z へ向く
    exit: { c: [-50, 300, (-RAD - 8) * BP - 500], axis: 'z' }, exitR: 140,
    ground: () => 0, gravity: 3.0,
    fog: { color: 0xd8a07c, near: 600, far: LITE ? 3600 : 5200 },
    wingFollow: true,
    stats: { boxes: boxes.length, inst: list.length },
  };
}
