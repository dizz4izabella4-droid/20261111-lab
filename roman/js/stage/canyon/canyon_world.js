// Layer 2 (world): Procedural world builder for the "canyon" ground stage (WHITE VEIN).
// Builds wall segments, plateau Clipmap, arches, icicles, shelves, caves, dam + gate + alcove/pad,
// tunnel, pipes, lamps, frozen lake + floes, glacier icefall, and horizon cards.

import { CONFIG, TIER } from './canyon_config.js';
import {
  PORT_Z,
  cx,
  zOfS,
  width,
  canyonFloor,
  halfBase,
  halfOpen,
  floorAt,
  plateauAt,
  rimAt,
  wallH,
  sOfZ,
  WALL_S_END,
  hash1,
  noise,
} from './canyon_world_shape.js';
import {
  mergeGeometries,
  buildGridIndices,
  buildWallSegment,
  solveWallHalf,
  buildIcefall,
  buildFrozenLake,
} from './canyon_world_terrain.js';
import { makeMaterials } from './canyon_world_materials.js';
import { Clipmap } from '../stage_terrain.js';
import { applyStageFog } from '../stage_fog.js';
import { buildSnowDrifts } from './canyon_drifts.js';   // [2026-12-17] G48 の吹き溜まり

export { mergeGeometries };

const W = CONFIG.world;
const SEG = W.segments;
const ARC = W.arches;
const ICI = W.icicles;
const SHF = W.shelves;
const CAV = W.caves;
const DAM = W.dam;
const PAD = W.pad;
const TUN = W.tunnel;
const PIP = W.pipes;
const V3S = W.vec3Stride;
const V2S = W.vec2Stride;

/**
 * Map a point from Hakuro local space to canyon local space (+90 deg around Y, offset z = PORT_Z).
 */
export function transformHakuroPoint(hx, hy, hz, portZ = PORT_Z) {
  return [hz, hy, -hx + portZ];
}

/**
 * Map an axis-aligned box [x0,y0,z0,x1,y1,z1] (or {b, graze}) from Hakuro space to canyon space.
 */
export function transformHakuroBox(entry, portZ = PORT_Z) {
  const b = Array.isArray(entry) ? entry : entry.b;
  const nx0 = Math.min(b[2], b[5]);
  const nx1 = Math.max(b[2], b[5]);
  const ny0 = Math.min(b[1], b[4]);
  const ny1 = Math.max(b[1], b[4]);
  const nz0 = Math.min(-b[3] + portZ, -b[0] + portZ);
  const nz1 = Math.max(-b[3] + portZ, -b[0] + portZ);
  return [nx0, ny0, nz0, nx1, ny1, nz1];
}

/**
 * Build the 6 measurement points of 61 §10 (in perf fly-through order 1 -> 2 -> 3 -> 6 -> 4 -> 5).
 */
export function buildPerfPoints() {
  const PP = W.perfPoints;
  const z2 = zOfS(PP.p2S);
  const z3 = zOfS(PP.p3S);
  const z4 = zOfS(PP.p4S);
  const z4Dam = zOfS(PP.p4DamS);
  const z5 = zOfS(PP.p5S);
  const z6 = zOfS(PP.p6S);

  const p1 = {
    id: 1,
    name: '1. Establishing (A1)',
    pos: [PP.p1Pos[0], PP.p1Pos[1], PP.p1Pos[2]],
    look: [
      PP.p1Pos[0],
      PP.p1Pos[1] - PP.p1LookDist * Math.tan((PP.p1PitchDeg * Math.PI) / CONFIG.shape.wall.degPerHalfTurn),
      PP.p1LookZ,
    ],
  };
  const p2 = {
    id: 2,
    name: '2. Floor Run (A2)',
    pos: [cx(z2), canyonFloor(PP.p2S) + PP.p2Alt, z2],
    look: [cx(z2 + PP.p2LookZOff), canyonFloor(PP.p2LookS) + PP.p2Alt, z2 + PP.p2LookZOff],
  };
  const p3 = {
    id: 3,
    name: '3. Narrows Fight (A3)',
    pos: [cx(z3), canyonFloor(PP.p3S) + PP.p3Alt, z3],
    look: [cx(z3 + PP.p3LookZOff), canyonFloor(PP.p3LookS) + PP.p3LookAlt, z3 + PP.p3LookZOff],
  };
  const p4 = {
    id: 4,
    name: '4. Ice Lock Dam',
    pos: [cx(z4), canyonFloor(PP.p4S) + PP.p4Alt, z4],
    look: [cx(z4Dam), canyonFloor(PP.p4DamS) + PP.p4LookAlt, z4Dam],
  };
  const p5 = {
    id: 5,
    name: '5. Port Basin (A4)',
    pos: [cx(z5), PP.p5Y, z5],
    look: [0, PP.p5LookY, PORT_Z],
  };
  const p6 = {
    id: 6,
    name: '6. Top-Down Stress',
    pos: [cx(z6), PP.p6Y, z6],
    look: [cx(z6), canyonFloor(PP.p6S), z6 + PP.p6LookZOff],
  };

  return [p1, p2, p3, p6, p4, p5];
}

/**
 * Build one ice arch spanning from wall to wall at s, with 8 collision boxes along u.
 */
function buildArch(THREE, spec, idx, mat, pc) {
  const tier = pc ? TIER.pc : TIER.phone;
  const s = spec.s;
  const z = zOfS(s);
  const cX = cx(z);
  const fl = canyonFloor(s);
  const w = width(s) + ARC.wallAnchor;
  const h = spec.height;
  const thickness = spec.thickness;
  const steps = ARC.steps;
  const radial = tier.archRadial;

  const pts = [];
  const radii = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const px = cX + (u - 0.5) * w;
    const py = fl + h + ARC.arcLift * Math.sin(Math.PI * u) - ARC.arcLift;
    const pz = z;
    pts.push(new THREE.Vector3(px, py, pz));
    const n = (noise(u * ARC.noiseScaleU, idx * ARC.noiseSeedStep + ARC.noiseSeedOff) * 2 - 1) * ARC.noiseAmp;
    radii.push(Math.max(ARC.minRadius, thickness * 0.5 + n));
  }

  const vCount = (steps + 1) * (radial + 1);
  const positions = new Float32Array(vCount * V3S);
  const normals = new Float32Array(vCount * V3S);
  const uvs = new Float32Array(vCount * V2S);
  const indices = [];

  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const binorm = new THREE.Vector3();
  const norm = new THREE.Vector3();

  for (let i = 0; i <= steps; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(steps, i + 1)];
    tangent.subVectors(pNext, pPrev).normalize();
    binorm.crossVectors(tangent, up);
    if (binorm.lengthSq() < ARC.binormEps) binorm.set(0, 0, 1);
    else binorm.normalize();
    norm.crossVectors(binorm, tangent).normalize();

    const p = pts[i];
    const rad = radii[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const nx = norm.x * ca + binorm.x * sa;
      const ny = norm.y * ca + binorm.y * sa;
      const nz = norm.z * ca + binorm.z * sa;

      const vi = i * (radial + 1) + j;
      const o3 = vi * V3S;
      const o2 = vi * V2S;
      positions[o3] = p.x + nx * rad;
      positions[o3 + 1] = p.y + ny * rad;
      positions[o3 + 2] = p.z + nz * rad;
      normals[o3] = nx;
      normals[o3 + 1] = ny;
      normals[o3 + 2] = nz;
      uvs[o2] = i / steps;
      uvs[o2 + 1] = j / radial;
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = (i + 1) * (radial + 1) + j;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, V3S));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, V3S));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, V2S));
  geo.setIndex(indices);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = pc;
  mesh.receiveShadow = true;

  const boxes = [];
  const boxSegs = ARC.boxSegs;
  const segStep = steps / boxSegs;
  for (let b = 0; b < boxSegs; b++) {
    const i0 = Math.floor(b * segStep);
    const i1 = Math.min(steps, Math.ceil((b + 1) * segStep));
    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = i0; i <= i1; i++) {
      const p = pts[i];
      const r = radii[i];
      if (p.x - r < x0) x0 = p.x - r;
      if (p.y - r < y0) y0 = p.y - r;
      if (p.z - r < z0) z0 = p.z - r;
      if (p.x + r > x1) x1 = p.x + r;
      if (p.y + r > y1) y1 = p.y + r;
      if (p.z + r > z1) z1 = p.z + r;
    }
    boxes.push([x0, y0, z0, x1, y1, z1]);
  }

  return {
    index: idx,
    s,
    z,
    unstable: !!spec.unstable,
    broken: false,
    center: new THREE.Vector3(cX, fl + h, z),
    width: w,
    height: h,
    thickness,
    mesh,
    geo,
    boxes,
  };
}

/**
 * Build all static and dynamic meshes of the ice canyon stage.
 * @param {object} THREE
 * @param {object} mats - from makeMaterials()
 * @param {object} [q] - { pc, phone, portFootprint, horizonTextures, fogU }
 */
/**
 * [2026-12-14] 雪原（Clipmap）を、壁の帯が覆う谷の中では描かない（雪原の材質の描画で点を捨てる）。
 * [2026-12-16] 捨てる範囲を 2D の白黒の型（PC 11.7m／スマホ 23m の升目をぼかして読む）から、谷に沿った 1 本の帯の表に変えた。
 *   升目のぼけで捨てる境目が縁のリップ（幅 20m）の外へはみ出し、雪原にもリップにも覆われない細い隙間が空いていた（透けて見える所）。
 *   表は谷に沿って z を n 等分し、各行に「谷の中心 x」と「捨てる半幅＝壁の上端の半幅＋リップの半分（10m）」を持つ。
 *   捨てる境目は x 方向にぼけず、いつもリップの真ん中に来る（外側半分は雪原とリップが重なり、隙間ができない）。
 */
export function cutProfile(n) {
  const z0 = zOfS(0), z1 = zOfS(WALL_S_END);
  const data = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const z = z0 + (z1 - z0) * i / (n - 1);
    const s = Math.max(0, sOfZ(z));
    data[i * 4] = cx(z);
    data[i * 4 + 1] = solveWallHalf(s, wallH(s)) + SEG.rimLipWidth * 0.5;
  }
  return { data, z0, z1 };
}

/** [2026-12-18] 雪面の斜面判定をこの値にすると、氷の色は混ざらない（1 - 法線の上向き成分は最大 1） */
export const SNOW_NO_ICE_SLOPE = 9;

function maskCanyonCut(THREE, mat, n) {
  if (!mat || !n) return null;
  const { data, z0, z1 } = cutProfile(n);
  const tex = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = function (sh, renderer) {
    if (typeof prev === 'function') prev.call(this, sh, renderer);
    sh.uniforms.uCutProf = { value: tex };
    sh.uniforms.uCutZ = { value: new THREE.Vector3(z0, z1, n) };
    let fs = sh.fragmentShader;
    const head = 'uniform sampler2D uCutProf;\nuniform vec3 uCutZ;\n' + (fs.includes('varying vec3 vTerrainWP;') ? '' : 'varying vec3 vTerrainWP;\n');
    fs = head + fs;
    fs = fs.replace('void main() {', `void main() {
  {
    float cutF = (vTerrainWP.z - uCutZ.x) / (uCutZ.y - uCutZ.x);
    if (cutF >= 0.0 && cutF <= 1.0) {
      float cutP = cutF * (uCutZ.z - 1.0);
      float cutI = floor(cutP);
      vec2 cutA = texture2D(uCutProf, vec2((cutI + 0.5) / uCutZ.z, 0.5)).rg;
      vec2 cutB = texture2D(uCutProf, vec2((min(cutI + 1.0, uCutZ.z - 1.0) + 0.5) / uCutZ.z, 0.5)).rg;
      vec2 cutC = mix(cutA, cutB, cutP - cutI);
      if (abs(vTerrainWP.x - cutC.x) < cutC.y) discard;
    }
  }`);
    sh.fragmentShader = fs;
  };
  const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => prevKey() + '|canyonCut2';
  mat.needsUpdate = true;
  return tex;
}

/**
 * [2026-12-16] 谷の入口（s=0）の切り口をふさぐ面。雪原を谷の縁まで平らにしたので、谷の中から入口のほうを振り返ると
 *   谷底から縁までの切り口が空いて空が透けていた。最初の壁の帯の断面（谷底・壁・リップ）から縁の高さまでを壁の材質で埋める。
 */
function buildMouthCap(THREE, segGeo) {
  const pos = segGeo.attributes.position.array;
  const cols = SEG.cols;
  const top = rimAt(0) + 2;
  const verts = new Float32Array(cols * 4 * 3); // 表と裏で頂点を分ける（法線を打ち消し合わないように）
  for (let c = 0; c < cols; c++) {
    const x = pos[c * 3], y = pos[c * 3 + 1], z = pos[c * 3 + 2];
    verts.set([x, y, z, x, Math.max(top, y), z], c * 6);
    verts.set([x, y, z, x, Math.max(top, y), z], cols * 6 + c * 6);
  }
  const idx = [];
  const B = cols * 2;
  for (let c = 0; c < cols - 1; c++) {
    const a = c * 2, b = c * 2 + 1, d = c * 2 + 2, e = c * 2 + 3;
    idx.push(a, d, b, b, d, e);
    idx.push(B + a, B + b, B + d, B + b, B + e, B + d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cols * 4 * 3).fill(1), 3)); // 壁の材質は頂点色を使う
  const uv = new Float32Array(cols * 4 * 2);
  for (let k = 0; k < cols * 4; k++) { uv[k * 2] = (k % B) / B; uv[k * 2 + 1] = verts[k * 3 + 1] / SEG.uvScaleS; }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildCanyon(THREE, mats, q = {}) {
  const pc = q.pc != null ? !!q.pc : !q.phone;
  const tier = pc ? TIER.pc : TIER.phone;
  const fp = q.portFootprint || W.portFootprint;

  const group = new THREE.Group();
  group.name = 'canyon_root';
  const ownedGeos = [];
  const ownedMats = [];
  const staticBoxes = [];
  const ownedTex = [];

  // Prevent z-fighting between plateau Clipmap and canyon floor
  if (mats.snow) {
    mats.snow.polygonOffset = true;
    mats.snow.polygonOffsetFactor = CONFIG.materials.snowPolygonOffset;
    mats.snow.polygonOffsetUnits = CONFIG.materials.snowPolygonOffset;
  }

  // ---- 4a. Wall segments (48 x 200 m, 3 prebuilt LOD index buffers) ----
  // [2026-12-20] 本人「谷の壁を調べて」「今のうちに作って」：谷の壁と谷底の面は全部外向き（壁は岩の側、谷底は下向き）で、片面の材質なので谷の中や上から見ると描かれていなかった。
  //   ?snowwall=new で三角形の並び（遠近の3段すべて。update の差し替えも同じ配列）と光の向きを谷の内側へ。入口のふた・氷の滝は変えない。既定は今のまま（写真で前後を比べてから既定にする）
  //   [2026-12-20] Chi の同じ角度の前後写真（snowcam=1/2/3、静止で60 FPS）で壁と谷底がつながって見えるのを確かめたので、内向きを既定に。?snowwall=old で前の向き
  const WALL_IN = !(typeof location !== 'undefined' && /[?&]snowwall=old(&|$)/.test(location.search || ''));
  const wallLodIndices = [
    buildGridIndices(THREE, SEG.rows, SEG.cols, W.lodStrides[0], WALL_IN),
    buildGridIndices(THREE, SEG.rows, SEG.cols, W.lodStrides[1], WALL_IN),
    buildGridIndices(THREE, SEG.rows, SEG.cols, W.lodStrides[2], WALL_IN),
  ];
  const segments = [];
  for (let i = 0; i < SEG.count; i++) {
    const seg = buildWallSegment(THREE, i, wallLodIndices, mats.ice, pc, WALL_IN);
    segments.push(seg);
    group.add(seg.mesh);
    ownedGeos.push(seg.geo);
  }
  {
    const capGeo = buildMouthCap(THREE, segments[0].geo);
    const cap = new THREE.Mesh(capGeo, mats.ice);
    cap.name = 'canyon_mouth_cap';
    cap.receiveShadow = true;
    group.add(cap);
    ownedGeos.push(capGeo);
  }

  // ---- 4b. Basin & plateau Clipmap ----
  const clipmap = new Clipmap(THREE, plateauAt, {   // [2026-12-16] 谷の中は縁の高さで焼く（plateauAt の説明）
    size: W.clipmap.size,
    res: tier.clipmapRes,
    levels: tier.clipmapLevels,
    cell: tier.clipmapCell,
    center: [W.clipmap.center[0], W.clipmap.center[1]],
    pc,
    material: mats.snow,
    receiveShadow: true,
    castShadow: false,
  });
  group.add(clipmap.group);
  const cutMask = maskCanyonCut(THREE, mats.snow, tier.clipmapCutRows);
  if (cutMask) ownedTex.push(cutMask);
  // [2026-12-18] 試験版の切り分け（雪面の青い斑点の原因を写真で確かめる）。URL の ?snowdbg=red,noshadow（どちらか、または両方）
  //   red：雪面に混ざる氷の色を赤にする（斑点が赤くなれば、斜面とみなされて氷の色が混ざっている）
  //   noshadow：雪面に影を落とさない（斑点が消えれば、影の乱れ）
  {
    const dbg = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('snowdbg') || '') : '';
    const tu = mats.snow && mats.snow.userData && mats.snow.userData.terrainUniforms;
    if (/\bred\b/.test(dbg) && tu && tu.uCol1) {
      const red = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1, THREE.RGBAFormat);
      red.needsUpdate = true; tu.uCol1.value = red; ownedTex.push(red);
    }
    if (/\bnoshadow\b/.test(dbg)) for (const m of clipmap.meshes) m.receiveShadow = false;
    // [2026-12-18] 雪面の青い斑点の応急処置（氷の色を混ぜない）。[2026-12-19] 原因の地面の向きの計算を直したので既定では使わない。
    //   ?snowfx=noice で応急処置を付ける（見比べ用）
    const noice = typeof location !== 'undefined' && /[?&]snowfx=noice(&|$)/.test(location.search || '');
    if (noice && !/\bred\b/.test(dbg) && tu && tu.uSlope0) tu.uSlope0.value = SNOW_NO_ICE_SLOPE;
  }

  // ---- 4c. Arches (4 in S1 + 2 unstable in S2) ----
  // [2026-12-17] 本人「アーチなしでいいんじゃない？　破壊して楽しいとかもないし」→ アーチは作らない（ARCHES_ON を true に戻せば元通り）。
  //   アーチの数を使う所（当たり判定・崩落・ハルの曲芸・ミオの印・セリフ）は数 0 で何もしない
  const ARCHES_ON = false;
  const arches = [];
  for (let i = 0; ARCHES_ON && i < ARC.specs.length; i++) {
    const sp = ARC.specs[i];
    const thickness = sp.thickSpan > 0 ? sp.thickBase + sp.thickSpan * hash1(sp.seed) : sp.thickBase;
    const arch = buildArch(THREE, { s: sp.s, height: sp.height, thickness, unstable: sp.unstable }, i, mats.iceClear, pc);
    arches.push(arch);
    group.add(arch.mesh);
    ownedGeos.push(arch.geo);
  }

  // ---- 4d. Icicles (1 InstancedMesh: 12 clusters x 30 PC / 12 phone) ----
  const conesPerCluster = tier.conesPerCluster;
  // [2026-12-17] アーチを外した分、アーチに下がるつららの房も作らない（張り出しの下の房だけ）
  const clusterCount = Math.min(ICI.clusterCount, arches.length + ICI.overhangS.length);
  const totalIcicles = clusterCount * conesPerCluster;
  const icicleGeo = new THREE.ConeGeometry(ICI.coneRadius, 1, ICI.coneSegs);
  icicleGeo.rotateX(Math.PI);
  icicleGeo.translate(0, -0.5, 0);
  const iciclesMesh = new THREE.InstancedMesh(icicleGeo, mats.iceClear, totalIcicles);
  iciclesMesh.castShadow = false;
  iciclesMesh.receiveShadow = true;
  ownedGeos.push(icicleGeo);

  const m4 = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const icicleCenters = [];

  let icIdx = 0;
  for (let cl = 0; cl < clusterCount; cl++) {
    let baseX, baseY, baseZ, spanX;
    if (cl < arches.length) {
      const a = arches[cl];
      baseX = a.center.x;
      baseY = a.center.y - a.thickness * ICI.archYFactor;
      baseZ = a.center.z;
      spanX = a.width * ICI.archSpanFactor;
    } else {
      const s = ICI.overhangS[cl - arches.length];
      const z = zOfS(s);
      const side = (cl % 2 === 0) ? -1 : 1;
      const fl = canyonFloor(s);
      const t = ICI.overhangHBase + ICI.overhangHSpan * hash1(cl + ICI.overhangSeedOff);
      baseX = cx(z) + side * (halfOpen(s, t) - ICI.overhangInset);
      baseY = fl + t;
      baseZ = z;
      spanX = ICI.overhangSpanX;
    }
    icicleCenters.push(new THREE.Vector3(baseX, baseY, baseZ));
    for (let j = 0; j < conesPerCluster; j++) {
      const seed = cl * ICI.seedStride + j;
      const ox = (hash1(seed + 1) * 2 - 1) * spanX;
      const oz = (hash1(seed + ICI.seedOffOz) * 2 - 1) * ICI.ozSpan;
      const len = ICI.lenBase + ICI.lenSpan * hash1(seed + ICI.seedOffLen);
      pos.set(baseX + ox, baseY, baseZ + oz);
      scl.set(len, len, len);
      m4.compose(pos, quat, scl);
      iciclesMesh.setMatrixAt(icIdx++, m4);
    }
  }
  iciclesMesh.instanceMatrix.needsUpdate = true;
  group.add(iciclesMesh);

  // ---- 4e. [2026-12-17] G47 S5 つららの板（細かいつららの列。切り絵 8 種、1 回で描く） ----
  let curtainMesh = null;
  if (mats.iceCurtain && tier.curtainsPerCluster > 0) {
    const nC = clusterCount * tier.curtainsPerCluster;
    const P = new Float32Array(nC * 12), N = new Float32Array(nC * 12), U = new Float32Array(nC * 8), I = new Uint16Array(nC * 6);
    const mu = 24 / 2048, mv = 24 / 1024;   // 升目の外周の黒い余白
    let k = 0;
    for (let cl = 0; cl < clusterCount; cl++) {
      const c0 = icicleCenters[cl], onArch = cl < arches.length;
      for (let j = 0; j < tier.curtainsPerCluster; j++) {
        const seed = cl * ICI.seedStride + 500 + j * 7;
        const w = 9 + 9 * hash1(seed), h = w * (0.85 + 0.3 * hash1(seed + 1));
        const yaw = (onArch ? 0 : Math.PI / 2) + (hash1(seed + 2) - 0.5) * 0.5;
        const along = (j / Math.max(1, tier.curtainsPerCluster - 1) - 0.5) * (onArch ? 2 * Math.max(8, arches[cl].width * ICI.archSpanFactor) : 28) + (hash1(seed + 3) - 0.5) * 4;
        const dx = Math.cos(yaw), dz = -Math.sin(yaw);   // 板の横の向き
        const ox = c0.x + (onArch ? along : (hash1(seed + 4) - 0.5) * 3), oz = c0.z + (onArch ? (hash1(seed + 4) - 0.5) * 6 : along), top = c0.y + 0.6;
        const cell = Math.floor(hash1(seed + 5) * 8) % 8, col = cell % 4, row = cell >> 2;
        const u0 = col / 4 + mu, u1 = (col + 1) / 4 - mu, v1 = 1 - row / 2 - mv, v0 = 1 - (row + 1) / 2 + mv;   // 画像の上（つららの根元）が板の上
        const flip = hash1(seed + 6) < 0.5;
        const pts = [[-w / 2, 0], [w / 2, 0], [-w / 2, -h], [w / 2, -h]], uvs = [[flip ? u1 : u0, v1], [flip ? u0 : u1, v1], [flip ? u1 : u0, v0], [flip ? u0 : u1, v0]];
        for (let q = 0; q < 4; q++) {
          const b = (k * 4 + q);
          P[b * 3] = ox + dx * pts[q][0]; P[b * 3 + 1] = top + pts[q][1]; P[b * 3 + 2] = oz + dz * pts[q][0];
          N[b * 3] = Math.sin(yaw); N[b * 3 + 1] = 0; N[b * 3 + 2] = Math.cos(yaw);
          U[b * 2] = uvs[q][0]; U[b * 2 + 1] = uvs[q][1];
        }
        I.set([k * 4, k * 4 + 2, k * 4 + 1, k * 4 + 1, k * 4 + 2, k * 4 + 3], k * 6); k++;
      }
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.BufferAttribute(P, 3)); cg.setAttribute('normal', new THREE.BufferAttribute(N, 3)); cg.setAttribute('uv', new THREE.BufferAttribute(U, 2)); cg.setIndex(new THREE.BufferAttribute(I, 1));
    cg.computeBoundingSphere();
    curtainMesh = new THREE.Mesh(cg, mats.iceCurtain); curtainMesh.name = 'g47_icicle_curtains'; curtainMesh.castShadow = false; curtainMesh.receiveShadow = true;
    group.add(curtainMesh); ownedGeos.push(cg);
  }

  // ---- [2026-12-17] 雪の吹き溜まり（G48 W1/W2、ローポリ・描画1回、当たりなし） ----
  const drifts = buildSnowDrifts(THREE, { pc, fogU: q.fogU, applyFog: applyStageFog });
  group.add(drifts.mesh);
  ownedGeos.push(drifts.geo);
  ownedMats.push(drifts.mat);

  // ---- S2 Ice Shelves (6 ledges) & Ice Caves (3 mouths) ----
  const shelves = [];
  const shelfGeos = [];
  for (let i = 0; i < SHF.sList.length; i++) {
    const s = SHF.sList[i];
    const z = zOfS(s);
    const fl = canyonFloor(s);
    const side = (i % 2 === 0) ? -1 : 1;
    const h = SHF.hBase + SHF.hSpan * hash1(i + SHF.seedOff);
    const wallX = cx(z) + side * halfOpen(s, h);
    const sx = wallX - side * (SHF.width * SHF.insetFactor);
    const sy = fl + h;
    const g = new THREE.BoxGeometry(SHF.width, SHF.height, SHF.depth);
    g.translate(sx, sy - SHF.height * 0.5, z);
    shelfGeos.push(g);

    const box = [
      sx - SHF.width * 0.5, sy - SHF.height, z - SHF.depth * 0.5,
      sx + SHF.width * 0.5, sy, z + SHF.depth * 0.5,
    ];
    staticBoxes.push(box);
    shelves.push({
      index: i,
      s,
      side,
      pos: new THREE.Vector3(sx, sy, z),
      podPos: [sx, sy, z],
      box,
    });
  }
  const mergedShelvesGeo = mergeGeometries(THREE, shelfGeos, true);
  for (let i = 0; i < shelfGeos.length; i++) shelfGeos[i].dispose();
  const shelvesMesh = new THREE.Mesh(mergedShelvesGeo, mats.ice);
  shelvesMesh.receiveShadow = true;
  shelvesMesh.castShadow = pc;
  group.add(shelvesMesh);
  ownedGeos.push(mergedShelvesGeo);

  const caves = [];
  const caveMat = new THREE.MeshBasicMaterial({ color: CONFIG.palette.caveColor, fog: false });
  const caveGlowMat = new THREE.MeshBasicMaterial({
    color: CONFIG.palette.caveGlowColor,
    transparent: true,
    opacity: CAV.glowOpacity,
    fog: false,
  });
  ownedMats.push(caveMat, caveGlowMat);
  // [2026-12-19] 試験版の見比べ（?snowfix=cavefog）：洞窟の黒い箱と光だけ高さの霧が掛かっていない（ほかの壁・雪は applyStageFog）。
  //   霧・ブリザードで壁が白く沈んでも洞窟の黒い箱だけ残り、「白い中に黒い板が浮く」原因の疑い。ふだんの見た目は変えない
  if (q.fogU && typeof location !== 'undefined' && /[?&]snowfix=[^&]*cavefog/.test(location.search || '')) { applyStageFog(caveMat, q.fogU); applyStageFog(caveGlowMat, q.fogU); }
  const caveShellGeos = [];
  for (let i = 0; i < CAV.sList.length; i++) {
    const s = CAV.sList[i];
    const z = zOfS(s);
    const fl = canyonFloor(s);
    const side = (i % 2 === 0) ? 1 : -1;
    const wallX = cx(z) + side * halfOpen(s, CAV.wallT);
    const cg = new THREE.BoxGeometry(CAV.boxW, CAV.boxH, CAV.boxD);
    cg.translate(wallX + side * CAV.boxInset, fl + CAV.boxY, z);
    caveShellGeos.push(cg);

    const glowGeo = new THREE.PlaneGeometry(CAV.glowW, CAV.glowH);
    const glowMesh = new THREE.Mesh(glowGeo, caveGlowMat);
    glowMesh.position.set(wallX - side * CAV.glowInset, fl + CAV.boxY, z);
    glowMesh.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    glowMesh.visible = true;
    group.add(glowMesh);
    ownedGeos.push(glowGeo);

    caves.push({
      index: i,
      s,
      z,
      side,
      spawnPos: new THREE.Vector3(wallX - side * CAV.spawnInset, fl + CAV.spawnY, z),
      glowMesh,
    });
  }
  const mergedCavesGeo = mergeGeometries(THREE, caveShellGeos, false);
  for (let i = 0; i < caveShellGeos.length; i++) caveShellGeos[i].dispose();
  const cavesMesh = new THREE.Mesh(mergedCavesGeo, caveMat);
  group.add(cavesMesh);
  ownedGeos.push(mergedCavesGeo);

  // ---- 4e. Dam at s = 8600, Sluice Gate, Alcove, and Maintenance Pad ----
  const damS = DAM.s;
  const zDam = zOfS(damS);
  const xDam = cx(zDam);
  const flDam = canyonFloor(damS);
  const damW = width(damS) + DAM.widthPad;
  const damH = DAM.height;
  const damThick = DAM.thick;
  const gateW = DAM.gateW;
  const gateH = DAM.gateH;
  const halfGate = gateW * 0.5;
  const flankW = Math.max(DAM.minFlankW, (damW - gateW) * 0.5);

  const damFlankGeos = [];
  const damCenterGeos = [];
  const layerH = damH / DAM.layers;

  for (let l = 0; l < DAM.layers; l++) {
    const y0 = flDam + l * layerH;
    const y1 = y0 + layerH;
    const jitter = (hash1(l * DAM.jitterSeedStep + DAM.jitterSeedOff) * 2 - 1) * DAM.jitterAmp;
    const thick = damThick + jitter;

    const lg = new THREE.BoxGeometry(flankW, layerH, thick);
    lg.translate(xDam - halfGate - flankW * 0.5, (y0 + y1) * 0.5, zDam);
    damFlankGeos.push(lg);

    const rg = new THREE.BoxGeometry(flankW, layerH, thick);
    rg.translate(xDam + halfGate + flankW * 0.5, (y0 + y1) * 0.5, zDam);
    damFlankGeos.push(rg);

    if (y1 > flDam + gateH) {
      const cy0 = Math.max(y0, flDam + gateH);
      const ch = y1 - cy0;
      if (ch > 1) {
        const cg = new THREE.BoxGeometry(gateW, ch, thick);
        cg.translate(xDam, cy0 + ch * 0.5, zDam);
        damCenterGeos.push(cg);
      }
    }
  }

  const damFlanksGeo = mergeGeometries(THREE, damFlankGeos, true);
  for (let i = 0; i < damFlankGeos.length; i++) damFlankGeos[i].dispose();
  const damFlanksMesh = new THREE.Mesh(damFlanksGeo, mats.ice);
  damFlanksMesh.castShadow = pc;
  damFlanksMesh.receiveShadow = true;
  group.add(damFlanksMesh);
  ownedGeos.push(damFlanksGeo);

  const damCenterGeo = mergeGeometries(THREE, damCenterGeos, true);
  for (let i = 0; i < damCenterGeos.length; i++) damCenterGeos[i].dispose();
  const damCenterMesh = new THREE.Mesh(damCenterGeo, mats.ice);
  damCenterMesh.castShadow = pc;
  damCenterMesh.receiveShadow = true;
  group.add(damCenterMesh);
  ownedGeos.push(damCenterGeo);

  const damLeftBox = [
    xDam - halfGate - flankW, flDam - DAM.boxFloorPad, zDam - damThick * 0.5,
    xDam - halfGate, flDam + damH, zDam + damThick * 0.5,
  ];
  const damRightBox = [
    xDam + halfGate, flDam - DAM.boxFloorPad, zDam - damThick * 0.5,
    xDam + halfGate + flankW, flDam + damH, zDam + damThick * 0.5,
  ];
  const damCenterBox = [
    xDam - halfGate, flDam + gateH, zDam - damThick * 0.5,
    xDam + halfGate, flDam + damH, zDam + damThick * 0.5,
  ];
  staticBoxes.push(damLeftBox, damRightBox);

  // Sluice gate: 6 vertical iron plates merged into 1 draw call
  const plateGeos = [];
  for (let p = 0; p < DAM.gatePlates; p++) {
    const pg = new THREE.BoxGeometry(DAM.plateW, gateH, DAM.plateThick);
    pg.translate(xDam - halfGate + DAM.plateStartOff + p * DAM.plateStep, flDam + gateH * 0.5, zDam);
    plateGeos.push(pg);
  }
  const gateGeo = mergeGeometries(THREE, plateGeos, false);
  for (let i = 0; i < plateGeos.length; i++) plateGeos[i].dispose();
  const gateMesh = new THREE.Mesh(gateGeo, mats.metal);
  gateMesh.castShadow = pc;
  gateMesh.receiveShadow = true;
  group.add(gateMesh);
  ownedGeos.push(gateGeo);

  const gateBoxes = [
    [xDam - halfGate, flDam, zDam - DAM.gateBoxHalfZ, xDam + halfGate, flDam + gateH, zDam + DAM.gateBoxHalfZ],
  ];

  // Alcove frame & Maintenance Pad
  const padX = xDam + PAD.offsetX;
  const padZ = zDam + PAD.offsetZ;
  const padY = flDam + PAD.heightAboveFloor;
  const padTop = padY + 0.5;
  const padGeo = new THREE.BoxGeometry(PAD.size, PAD.thick, PAD.size);
  const padMesh = new THREE.Mesh(padGeo, mats.decal);
  padMesh.position.set(padX, padY, padZ);
  padMesh.receiveShadow = true;
  group.add(padMesh);
  ownedGeos.push(padGeo);

  const metalStaticGeos = [];
  const ledgeGeo = new THREE.BoxGeometry(PAD.ledgeW, PAD.ledgeH, PAD.ledgeD);
  ledgeGeo.translate(padX, flDam + PAD.ledgeY, padZ);
  metalStaticGeos.push(ledgeGeo);
  const alcoveRoofGeo = new THREE.BoxGeometry(PAD.ledgeW, PAD.roofH, PAD.ledgeD);
  alcoveRoofGeo.translate(padX, flDam + PAD.roofY, padZ);
  metalStaticGeos.push(alcoveRoofGeo);

  // ---- 4f. Tunnel behind the gate (400 m long, 90 x 70 m) ----
  const tunLen = TUN.len;
  const tunZ0 = zDam - damThick * 0.5;
  const tunZMid = tunZ0 - tunLen * 0.5;
  const tunRoof = new THREE.BoxGeometry(gateW + TUN.roofPadW, TUN.roofH, tunLen);
  tunRoof.translate(xDam, flDam + gateH + TUN.roofYOff, tunZMid);
  metalStaticGeos.push(tunRoof);
  const tunWallL = new THREE.BoxGeometry(TUN.wallThick, gateH, tunLen);
  tunWallL.translate(xDam - halfGate - TUN.wallOffX, flDam + gateH * 0.5, tunZMid);
  metalStaticGeos.push(tunWallL);
  const tunWallR = new THREE.BoxGeometry(TUN.wallThick, gateH, tunLen);
  tunWallR.translate(xDam + halfGate + TUN.wallOffX, flDam + gateH * 0.5, tunZMid);
  metalStaticGeos.push(tunWallR);

  // ---- 4g. Pipes along the right wall (s = 6000 to port at floor + 120) ----
  const pipePts = [];
  for (let s = PIP.sStart; s <= PIP.sEnd; s += PIP.sStep) {
    const z = zOfS(s);
    const fl = canyonFloor(s);
    const x = cx(z) + Math.min(halfBase(s, PIP.heightAboveFloor) - PIP.wallInset, PIP.maxOffsetX);
    pipePts.push(new THREE.Vector3(x, fl + PIP.heightAboveFloor, z));
  }
  const pipeCurve = new THREE.CatmullRomCurve3(pipePts);
  const pipeGeo = new THREE.TubeGeometry(pipeCurve, tier.pipeTubularSegs, PIP.radius, tier.pipeRadialSegs, false);
  metalStaticGeos.push(pipeGeo);

  const mergedMetalGeo = mergeGeometries(THREE, metalStaticGeos, false);
  for (let i = 0; i < metalStaticGeos.length; i++) metalStaticGeos[i].dispose();
  const metalStaticMesh = new THREE.Mesh(mergedMetalGeo, mats.metal);
  metalStaticMesh.receiveShadow = true;
  metalStaticMesh.castShadow = pc;
  group.add(metalStaticMesh);
  ownedGeos.push(mergedMetalGeo);

  // All amber lamps in ONE InstancedMesh
  const lampPositions = [];
  for (let d = TUN.lampStep; d < tunLen; d += TUN.lampStep) {
    const lz = tunZ0 - d;
    lampPositions.push([xDam - halfGate + TUN.lampInsetX, flDam + gateH - TUN.lampDropY, lz]);
    lampPositions.push([xDam + halfGate - TUN.lampInsetX, flDam + gateH - TUN.lampDropY, lz]);
  }
  for (let s = PIP.sStart; s <= PIP.sEnd; s += PIP.lampStep) {
    const u = (s - PIP.sStart) / (PIP.sEnd - PIP.sStart);
    const pt = pipeCurve.getPoint(Math.min(1, Math.max(0, u)));
    lampPositions.push([pt.x + PIP.lampOffX, pt.y + PIP.lampOffY, pt.z]);
  }
  lampPositions.push([padX - PAD.lampOffX, padTop + PAD.lampOffY, padZ + PAD.lampOffZ]);
  lampPositions.push([padX + PAD.lampOffX, padTop + PAD.lampOffY, padZ + PAD.lampOffZ]);

  const ls = W.lamps.size;
  const lampGeo = new THREE.BoxGeometry(ls[0], ls[1], ls[2]);
  const lampsMesh = new THREE.InstancedMesh(lampGeo, mats.lamp, lampPositions.length);
  for (let i = 0; i < lampPositions.length; i++) {
    const lp = lampPositions[i];
    pos.set(lp[0], lp[1], lp[2]);
    scl.set(1, 1, 1);
    m4.compose(pos, quat, scl);
    lampsMesh.setMatrixAt(i, m4);
  }
  lampsMesh.instanceMatrix.needsUpdate = true;
  group.add(lampsMesh);
  ownedGeos.push(lampGeo);

  // ---- 4i. Frozen Lake & Floes ----
  const lakeBuilt = buildFrozenLake(THREE, mats, pc, fp);
  group.add(lakeBuilt.lakeMesh, lakeBuilt.floesMesh);
  ownedGeos.push(lakeBuilt.lakeGeo, lakeBuilt.floeGeo);

  // ---- 4j. Glacier Icefall Backdrop ----
  const icefall = buildIcefall(THREE, mats.ice, pc);
  group.add(icefall.mesh);
  ownedGeos.push(icefall.geo);

  // ---- Optional D2 Horizon Mountain Cards ----
  const horizonCards = [];
  if (Array.isArray(q.horizonTextures) && q.horizonTextures.length > 0) {
    const cardSpecs = W.horizonCards.specs;
    for (let i = 0; i < Math.min(cardSpecs.length, q.horizonTextures.length); i++) {
      const hTex = q.horizonTextures[i];
      if (!hTex) continue;
      const cs = cardSpecs[i];
      const cGeo = new THREE.PlaneGeometry(cs.w, cs.h);
      const cMat = new THREE.MeshBasicMaterial({
        map: hTex,
        transparent: true,
        depthWrite: false,
        opacity: W.horizonCards.opacity,
      });
      if (q.fogU) applyStageFog(cMat, q.fogU);
      const cMesh = new THREE.Mesh(cGeo, cMat);
      cMesh.position.set(cs.x, cs.y, cs.z);
      cMesh.rotation.y = cs.ry;
      group.add(cMesh);
      horizonCards.push(cMesh);
      ownedGeos.push(cGeo);
      ownedMats.push(cMat);
    }
  }

  // ---- Zero-allocation LOD & Clipmap update ----
  const cullDist2 = tier.cullDist * tier.cullDist;
  const lod0Sq = SEG.lodDist0 * SEG.lodDist0;
  const lod1Sq = SEG.lodDist1 * SEG.lodDist1;

  function update(camPos) {
    if (!camPos) return;
    clipmap.update(camPos);

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const dx = camPos.x - seg.center.x;
      const dy = camPos.y - seg.center.y;
      const dz = camPos.z - seg.center.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const vis = d2 <= cullDist2;
      seg.mesh.visible = vis;
      if (!vis) continue;

      let lod = d2 < lod0Sq ? 0 : d2 < lod1Sq ? 1 : 2;
      if (!pc && lod < 2) lod++;
      if (lod !== seg.lod) {
        seg.lod = lod;
        seg.geo.setIndex(wallLodIndices[lod]);
      }
    }

    {
      const dx = camPos.x - icefall.center.x;
      const dy = camPos.y - icefall.center.y;
      const dz = camPos.z - icefall.center.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      let lod = d2 < lod0Sq ? 0 : d2 < lod1Sq ? 1 : 2;
      if (!pc && lod < 2) lod++;
      if (lod !== icefall.lod) {
        icefall.lod = lod;
        icefall.geo.setIndex(icefall.lodIndices[lod]);
      }
    }
  }

  function dispose() {
    clipmap.dispose();
    for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
    for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
    for (let i = 0; i < ownedTex.length; i++) ownedTex[i].dispose();
  }

  return {
    group,
    segments,
    arches,
    shelves,
    drifts,
    caves,
    dam: {
      s: damS,
      z: zDam,
      x: xDam,
      floor: flDam,
      flanksMesh: damFlanksMesh,
      centerMesh: damCenterMesh,
      centerBoxes: [damCenterBox],
      flankBoxes: [damLeftBox, damRightBox],
      broken: false,
    },
    gate: {
      mesh: gateMesh,
      boxes: gateBoxes,
      openY: 0,
      opened: false,
    },
    pad: {
      mesh: padMesh,
      center: new THREE.Vector3(padX, padTop, padZ),
      top: padTop,
      half: PAD.half,
      x0: padX - PAD.half,
      x1: padX + PAD.half,
      z0: padZ - PAD.half,
      z1: padZ + PAD.half,
    },
    lake: lakeBuilt.lakeMesh,
    floes: lakeBuilt.floesMesh,
    icefall,
    clipmap,
    pipes: metalStaticMesh,
    lamps: lampsMesh,
    icicles: iciclesMesh,
    icicleCurtains: curtainMesh,
    icicleCenters,
    horizonCards,
    staticBoxes,
    update,
    dispose,
  };
}

/**
 * Layer 2 entry point per 100_stage_layers.md: buildWorld(THREE, tier, opts).
 * Accepts tier ('pc' | 'phone' | boolean) and optional { tex, mats, fogU, sunDir, portFootprint, horizonTextures }.
 */
export function buildWorld(THREE, tier = 'pc', opts = {}) {
  const pc = typeof tier === 'boolean' ? tier : tier !== 'phone';
  const mats = opts.mats || makeMaterials(THREE, opts.tex || {}, pc, opts);
  const canyon = buildCanyon(THREE, mats, {
    pc,
    phone: !pc,
    portFootprint: opts.portFootprint,
    horizonTextures: opts.horizonTextures,
    fogU: opts.fogU,
  });
  return {
    ...canyon,
    mats,
    colliders: canyon.staticBoxes,
  };
}
