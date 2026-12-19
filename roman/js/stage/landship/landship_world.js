// Landship static desert world, terrain clipmap, rocks, wrecks, furrows, storm wall, and ambient FX.
// Layer 2 (world): imports only config, world helpers, and stage kit.

import { BlobShadow, Burst, HeatHaze, Plume, Streaks } from '../stage_fx.js';
import { createStageRenderer } from '../stage_kit.js';
import { stageBandsFor } from '../stage_bands.js';   // [2026-12-16] 地平の帯（G44 砂漠、届くまで off）
import { Clipmap } from '../stage_terrain.js';
import { loadImage, loadSet } from '../stage_tex.js';
import { CONFIG, TIER } from './landship_config.js';
import { makeMaterials } from './landship_world_materials.js';
import { buildDesertMonoliths } from './desert_monoliths.js';
import { buildDesertMechs } from './desert_mechs.js';   // [2026-12-18] G49 の虫型メカ
import { CanyonBlizzard, SANDSTORM } from '../canyon/canyon_blizzard.js';   // [2026-12-17] 時々の砂嵐   // [2026-12-17] G48 の大岩
import { applyStageFog } from '../stage_fog.js';
import {
  DECK_Y_ABOVE,
  groundH,
  hash1,
  noise,
  pathH,
  ROCKS,
  SHIP_X0,
  STORM,
  WRECKS,
} from './landship_world_shape.js';

const DEG = Math.PI / 180;
const W = CONFIG.world;
const RG = W.rockGen;
const WG = W.wreckGen;
const FG = W.furrow;

// [2026-12-18] 試験版：低空の白い横筋（風の筋）と地面近くの霞を控えめに。砂嵐の盛りは今まで通り。
//   URL に ?desertfx=old を付けると今までの見た目（見比べ用）。
/** [2026-12-19] 診断用の固定カメラ（?diagcam=1）。スタートの少し先、地面から 40m、+X（陸上艦の進む向き）を 5 度見下ろす。右手前に MONOLITHS[0] */
export const DIAG_CAM = Object.freeze({ x: -8000, z: 2500, agl: 40, yawDeg: -90, pitchDeg: -5 });
// [2026-12-19] 診断用の固定カメラの追加。2：本物の砂丘の斜面（x -8100〜-8500 の、+X 側へ下る面。高低差 約20〜50m）を 8 度見下ろす。太陽は左後ろ。
//   3：低空（地面から 15m）で太陽の方向（水平 x 0.45・z 0.89）へ向く逆光。1 と同じ平らな所。
/** [2026-12-19] 奥行きの案 D1 の傾き（窓は ±0.1 なので、平らな所 0＋揺らぎ ±0.075 ではほぼ混ざらず、砂丘の面で混ざる） */
export const DESERT_D1_SLOPE0 = 0.12;
export const DIAG_CAMS = Object.freeze({
  1: DIAG_CAM,
  2: Object.freeze({ x: -7600, z: 2200, agl: 25, yawDeg: 90, pitchDeg: -8 }),
  3: Object.freeze({ x: -8000, z: 1500, agl: 15, yawDeg: -153, pitchDeg: -3 }),
});
export const DESERT_CALM = Object.freeze({ fogMul: 0.55, streakCount: 1 / 3, streakOpacity: 0.5 });
const DESERT_FX_OLD = typeof location !== 'undefined' && /[?&]desertfx=old(&|$)/.test(location.search || '');

/**
 * Build all 30 desert rock outcrops merged into one BufferGeometry (1 draw call)
 * plus 1-2 static collision boxes per outcrop.
 */
export function buildRockOutcrops(THREE, mat, pc) {
  const tier = pc ? TIER.pc : TIER.phone;
  const segs = tier.rockSegs;
  const unit = new THREE.BoxGeometry(1, 1, 1, segs, 1, segs);
  const pA = unit.attributes.position;
  const uA = unit.attributes.uv;
  const iA = unit.index;
  const vc = pA.count;
  const ic = iA.count;

  const layersPerRock = [];
  let totalBoxes = 0;
  for (let i = 0; i < ROCKS.length; i++) {
    const n = RG.minLayers + (ROCKS[i].seed % RG.layerMod);
    layersPerRock.push(n);
    totalBoxes += n;
  }

  const pos = new Float32Array(totalBoxes * vc * 3);
  const uv = new Float32Array(totalBoxes * vc * 2);
  const idx = (totalBoxes * vc > RG.u16Max)
    ? new Uint32Array(totalBoxes * ic)
    : new Uint16Array(totalBoxes * ic);

  const boxes = [];
  let bCursor = 0;

  for (let rIdx = 0; rIdx < ROCKS.length; rIdx++) {
    const r = ROCKS[rIdx];
    const baseY = groundH(r.x, r.z) - RG.baseSink;
    const nLayers = layersPerRock[rIdx];
    const layerH = (r.h + RG.baseSink) / nLayers;
    const baseYaw = r.yaw * DEG;

    for (let l = 0; l < nLayers; l++) {
      const frac = l / Math.max(1, nLayers - 1);
      const scaleW = r.w * (1.0 - frac * RG.widthTaper);
      const scaleD = r.w * (RG.depthBase + hash1(r.seed + l * RG.seedMulD) * RG.depthVar) * (1.0 - frac * RG.depthTaper);
      const ang = baseYaw + (hash1(r.seed + l * RG.seedMulAng) - 0.5) * RG.angVar;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const ox = (hash1(r.seed + l * RG.seedMulOx) - 0.5) * r.w * RG.offsetFactor;
      const oz = (hash1(r.seed + l * RG.seedMulOz) - 0.5) * r.w * RG.offsetFactor;
      const cy = baseY + (l + 0.5) * layerH;

      const vOff = bCursor * vc;
      for (let i = 0; i < vc; i++) {
        const lx = pA.getX(i) * scaleW;
        const ly = pA.getY(i) * layerH;
        const lz = pA.getZ(i) * scaleD;

        const wx0 = r.x + ox + lx * ca - lz * sa;
        const wz0 = r.z + oz + lx * sa + lz * ca;
        const disp = (noise(wx0 / RG.dispScale + r.seed, wz0 / RG.dispScale) - 0.5) * Math.min(RG.dispCap, scaleW * RG.dispFactor);
        const yDisp = (noise(wx0 / RG.yDispScale, wz0 / RG.yDispScale + l * RG.yDispStep) - 0.5) * layerH * RG.yDispFactor;

        const o3 = (vOff + i) * 3;
        const o2 = (vOff + i) * 2;
        pos[o3] = wx0 + disp * ca;
        pos[o3 + 1] = cy + ly + yDisp;
        pos[o3 + 2] = wz0 + disp * sa;
        uv[o2] = uA.getX(i) * (scaleW / RG.uvScaleW);
        uv[o2 + 1] = uA.getY(i) * (layerH / RG.uvScaleH);
      }

      const iOff = bCursor * ic;
      for (let i = 0; i < ic; i++) {
        idx[iOff + i] = iA.getX(i) + vOff;
      }
      bCursor++;
    }

    const hw = r.w * 0.5;
    boxes.push([r.x - hw, baseY, r.z - hw, r.x + hw, baseY + r.h * RG.baseBoxHFrac, r.z + hw]);
    if (r.h >= RG.tallThresh) {
      const hw2 = r.w * RG.upperHalfWFrac;
      boxes.push([r.x - hw2, baseY + r.h * RG.upperBaseFrac, r.z - hw2, r.x + hw2, baseY + r.h + 1, r.z + hw2]);
    }
  }

  unit.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'desert_rocks';
  mesh.castShadow = pc;
  mesh.receiveShadow = true;
  return { mesh, geo, boxes };
}

/**
 * Build the 7 half-buried desert battleship wrecks merged into one mesh (1 draw call)
 * plus static collision boxes.
 */
export function buildDesertWrecks(THREE, mat, pc) {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const pA = unit.attributes.position;
  const uA = unit.attributes.uv;
  const iA = unit.index;
  const vc = pA.count;
  const ic = iA.count;

  const totalBoxes = WRECKS.length * WG.partsPerWreck;
  const pos = new Float32Array(totalBoxes * vc * 3);
  const uv = new Float32Array(totalBoxes * vc * 2);
  const idx = new Uint16Array(totalBoxes * ic);
  const boxes = [];

  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  let bCursor = 0;

  for (let wIdx = 0; wIdx < WRECKS.length; wIdx++) {
    const w = WRECKS[wIdx];
    const gy = groundH(w.x, w.z);
    const beam = w.len * WG.beamRatio;
    const height = w.len * WG.heightRatio;
    e.set(w.tilt * DEG, w.yaw * DEG, (w.tilt * WG.rollRatio) * DEG, 'YXZ');
    q.setFromEuler(e);

    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;

    for (let s = 0; s < WG.parts.length; s++) {
      const sp = WG.parts[s];
      const sx = w.len * sp.sx;
      const sy = height * sp.sy;
      const sz = beam * sp.sz;
      const ox = w.len * sp.ox;
      const oy = height * sp.oy;
      const oz = beam * sp.oz;
      const vOff = bCursor * vc;
      for (let i = 0; i < vc; i++) {
        v.set(
          pA.getX(i) * sx + ox,
          pA.getY(i) * sy + oy,
          pA.getZ(i) * sz + oz,
        ).applyQuaternion(q);
        const wx = w.x + v.x;
        const wy = gy + v.y - WG.sinkY;
        const wz = w.z + v.z;
        if (wx < x0) x0 = wx; if (wx > x1) x1 = wx;
        if (wy < y0) y0 = wy; if (wy > y1) y1 = wy;
        if (wz < z0) z0 = wz; if (wz > z1) z1 = wz;

        const o3 = (vOff + i) * 3;
        const o2 = (vOff + i) * 2;
        pos[o3] = wx;
        pos[o3 + 1] = wy;
        pos[o3 + 2] = wz;
        uv[o2] = uA.getX(i) * (sx / WG.uvScale);
        uv[o2 + 1] = uA.getY(i) * (sy / WG.uvScale);
      }
      const iOff = bCursor * ic;
      for (let i = 0; i < ic; i++) {
        idx[iOff + i] = iA.getX(i) + vOff;
      }
      bCursor++;
    }

    boxes.push([x0, y0, z0, x1, y1, z1]);
  }

  unit.dispose();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'desert_wrecks';
  mesh.castShadow = pc;
  mesh.receiveShadow = true;
  return { mesh, geo, boxes };
}

/**
 * Track furrow strips (2 pairs, 50 m wide each, 1500 m long in 5 m steps).
 * Fixed-size ring-buffer geometry updated in place with zero per-frame allocations.
 */
export function buildFurrowStrips(THREE, mat) {
  const STEPS = FG.steps;
  const STEP_M = FG.stepM;
  const ROWS = STEPS + 1;
  const PAIRS = FG.pairs;
  const HALF_W = FG.halfW;

  const vertsPerPair = ROWS * 2;
  const totalVerts = PAIRS.length * vertsPerPair;
  const trisPerPair = STEPS * 2;
  const totalIndices = PAIRS.length * trisPerPair * 3;

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new Uint16Array(totalIndices);

  let iPtr = 0;
  for (let p = 0; p < PAIRS.length; p++) {
    const vBase = p * vertsPerPair;
    for (let r = 0; r < ROWS; r++) {
      const o0 = (vBase + r * 2) * 3;
      const o1 = o0 + 3;
      nrm[o0] = 0; nrm[o0 + 1] = 1; nrm[o0 + 2] = 0;
      nrm[o1] = 0; nrm[o1 + 1] = 1; nrm[o1 + 2] = 0;
      const u0 = (vBase + r * 2) * 2;
      uv[u0] = 0; uv[u0 + 1] = r * FG.uvStep;
      uv[u0 + 2] = 1; uv[u0 + 3] = r * FG.uvStep;
    }
    for (let r = 0; r < STEPS; r++) {
      const a = vBase + r * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx[iPtr++] = a; idx[iPtr++] = c; idx[iPtr++] = b;
      idx[iPtr++] = b; idx[iPtr++] = c; idx[iPtr++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), FG.boundRadius);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'landship_furrows';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  let headX = SHIP_X0 - FG.rearOffset;

  function fillFrom(rearX) {
    headX = rearX;
    for (let p = 0; p < PAIRS.length; p++) {
      const zc = PAIRS[p];
      const vBase = p * vertsPerPair;
      for (let r = 0; r < ROWS; r++) {
        const x = rearX - (STEPS - r) * STEP_M;
        const z0 = zc - HALF_W;
        const z1 = zc + HALF_W;
        const y0 = groundH(x, z0) + FG.yOffset;
        const y1 = groundH(x, z1) + FG.yOffset;
        const o0 = (vBase + r * 2) * 3;
        pos[o0] = x; pos[o0 + 1] = y0; pos[o0 + 2] = z0;
        pos[o0 + 3] = x; pos[o0 + 4] = y1; pos[o0 + 5] = z1;
      }
    }
    posAttr.needsUpdate = true;
  }

  fillFrom(headX);

  function advance(shipX) {
    const rearX = shipX - FG.rearOffset;
    const steps = Math.floor((rearX - headX) / STEP_M);
    if (steps <= 0) return;
    if (steps >= STEPS) {
      fillFrom(rearX);
      return;
    }
    for (let p = 0; p < PAIRS.length; p++) {
      const zc = PAIRS[p];
      const vBase = p * vertsPerPair;
      const shiftFloats = steps * 2 * 3;
      const pairStart = vBase * 3;
      const pairLen = vertsPerPair * 3;
      pos.copyWithin(pairStart, pairStart + shiftFloats, pairStart + pairLen);
      for (let k = 0; k < steps; k++) {
        const r = ROWS - steps + k;
        const x = headX + (k + 1) * STEP_M;
        const z0 = zc - HALF_W;
        const z1 = zc + HALF_W;
        const o0 = (vBase + r * 2) * 3;
        pos[o0] = x; pos[o0 + 1] = groundH(x, z0) + FG.yOffset; pos[o0 + 2] = z0;
        pos[o0 + 3] = x; pos[o0 + 4] = groundH(x, z1) + FG.yOffset; pos[o0 + 5] = z1;
      }
    }
    headX += steps * STEP_M;
    posAttr.needsUpdate = true;
  }

  return { mesh, geo, advance };
}

/**
 * 3-layer vertical sandstorm wall at STORM.z.
 */
export function buildSandstormWall(THREE, stormMats) {
  const group = new THREE.Group();
  group.name = 'sandstorm_wall';
  const geo = new THREE.PlaneGeometry(STORM.w, STORM.h, 1, 1);
  const offsets = STORM.layerOffsets;
  for (let i = 0; i < stormMats.length; i++) {
    const m = new THREE.Mesh(geo, stormMats[i]);
    m.position.set(0, STORM.h * STORM.yFactor, STORM.z + offsets[i]);
    m.frustumCulled = false;
    m.renderOrder = STORM.renderOrderBase + i;
    group.add(m);
  }
  return {
    group,
    update(dt) {
      for (let i = 0; i < stormMats.length; i++) {
        stormMats[i].uniforms.uTime.value += dt;
      }
    },
    dispose() {
      geo.dispose();
    },
  };
}

/**
 * Measurement points (62_stage_land_ship_design.md §8) for ?perf=1 and landship_view.html.
 */
export function getPerfPoints() {
  const deckY = pathH(SHIP_X0) + DECK_Y_ABOVE;
  return W.perfPoints.map((pt) => {
    let pos;
    let look;
    if (pt.posAbs) {
      pos = pt.posAbs.slice();
    } else if (pt.posShipOff) {
      pos = [SHIP_X0 + pt.posShipOff[0], deckY + pt.posShipOff[1], pt.posShipOff[2]];
    } else {
      pos = [SHIP_X0, groundH(SHIP_X0, pt.posGroundZ) + pt.posGroundYAdd, pt.posGroundZ];
    }
    if (pt.lookShipOff) {
      look = [SHIP_X0 + pt.lookShipOff[0], deckY + pt.lookShipOff[1], pt.lookShipOff[2]];
    } else {
      look = [SHIP_X0, pt.lookY, STORM.z];
    }
    return { name: pt.name, pos, look };
  });
}

/**
 * Build the static desert world, materials, stage renderer, and ambient FX.
 * @param {object} THREE
 * @param {object} [opts] - { pc, phone, renderer }
 */
export async function buildWorld(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const tier = pc ? TIER.pc : TIER.phone;
  const renderer = opts.renderer || null;

  // 1. Load texture sets & standalone D2 cards via stage_tex
  const [pbr, mesa1, mesa2, mesa3, stormImg] = await Promise.all([
    loadSet(THREE, CONFIG.id, W.textures.pbr, pc),
    loadImage(THREE, CONFIG.id, W.textures.mesas[0], pc),
    loadImage(THREE, CONFIG.id, W.textures.mesas[1], pc),
    loadImage(THREE, CONFIG.id, W.textures.mesas[2], pc),
    loadImage(THREE, CONFIG.id, W.textures.storm, pc),
  ]);

  const horizonCards = [mesa1.tex, mesa2.tex, mesa3.tex].filter(Boolean);
  const texSet = { ...pbr.tex, stormTex: stormImg.tex };   // [2026-12-17] 足元は最初の砂に戻した（G47 の履帯の跡は使わない）
  let totalTexBytes = pbr.bytes + mesa1.bytes + mesa2.bytes + mesa3.bytes + stormImg.bytes;

  // 2. Stage renderer: sun at 68 deg elevation, slightly +Z, D1 desert sky & fog
  const sunElev = W.sun.elevDeg * DEG;
  const sunDir = [
    Math.cos(sunElev) * W.sun.dirHorizX,
    Math.sin(sunElev),
    Math.cos(sunElev) * W.sun.dirHorizZ,
  ];

  const stage = createStageRenderer(THREE, renderer, {
    pc,
    phone: !pc,
    far: tier.far,
    sun: { dir: sunDir, color: W.sun.color, intensity: W.sun.intensity },
    hemi: { sky: W.hemi.sky, ground: W.hemi.ground, intensity: W.hemi.intensity },
    sky: {
      zenith: W.sky.zenith,
      horizon: W.sky.horizon,
      horizonCards: horizonCards.length > 0 ? horizonCards : undefined,
    },
    fog: {
      color: W.fog.color,
      density: tier.fogDensity * (DESERT_FX_OLD ? 1 : DESERT_CALM.fogMul),   // [2026-12-18] 地面近くの霞を薄く（試験版。?desertfx=old で前の濃さ）
      heightFalloff: W.fog.heightFalloff,
      baseHeight: W.fog.baseHeight,
    },
    groundFn: groundH,
    bands: stageBandsFor('desert'),
  });

  // 3. Materials
  const mats = makeMaterials(THREE, texSet, pc, stage.fogU);

  // 4. Terrain clipmap
  const clipmap = new Clipmap(THREE, groundH, {
    size: W.clipmap.size,
    res: tier.clipmapRes,
    levels: tier.clipmapLevels,
    cell: tier.clipmapCell,
    center: W.clipmap.center,
    pc,
    material: mats.sand,
    outside: { h: 12, fade: 1500 },   // [2026-12-18] 地面を約 8km まで広げたので、地図の外は 1.5km かけて平らな砂へ
    receiveShadow: true,
    castShadow: false,
  });
  stage.add(clipmap.group);
  // [2026-12-18] 試験版の切り分け（低空の白い横筋の出どころを写真で確かめる）。?sanddbg=nonrm（砂の模様の凹凸なし）・norip（砂の波紋なし）
  {
    const dbg = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('sanddbg') || '') : '';
    const tu = mats.sand && mats.sand.userData && mats.sand.userData.terrainUniforms;
    if (tu && /\bnonrm\b/.test(dbg)) tu.uNrmGain.value = 0;
    if (tu && /\bnorip\b/.test(dbg)) tu.uRipGain.value = 0;
    // [2026-12-19] 凹凸・波紋を消しても白い横筋が残ったので、さらに切り分ける。flat：砂を一色・照りなしに（凹凸・波紋も消す）
    if (tu && /\bflat\b/.test(dbg)) { tu.uFlat.value = 1; tu.uNrmGain.value = 0; tu.uRipGain.value = 0; }
    // [2026-12-19] rough1：照り（粗さ）だけを 1 に。凹凸・波紋・色はそのまま（2×2 の診断用）
    if (tu && /\brough1\b/.test(dbg)) tu.uRoughOne.value = 1;
    // [2026-12-19] 色の切り分け：colflat（画像の色を一色に）・nomacro（大きな明暗の揺らぎなし）・noao（くぼみの暗さなし）・t3（3つとも。凹凸と照りはそのまま）
    const t3 = /\bt3\b/.test(dbg);
    if (tu && (t3 || /\bcolflat\b/.test(dbg))) tu.uColFlat.value = 1;
    if (tu && (t3 || /\bnomacro\b/.test(dbg))) tu.uNoMacro.value = 1;
    if (tu && (t3 || /\bnoao\b/.test(dbg))) tu.uNoAO.value = 1;
    // noshadow：地面に影を落とさない。lod：地面の細かさの段ごとに色を付ける
    if (/\bnoshadow\b/.test(dbg)) for (const m of clipmap.meshes) m.receiveShadow = false;
    if (/\blod\b/.test(dbg) && clipmap.uniforms.uClipTint) clipmap.uniforms.uClipTint.value = 1;
    // [2026-12-19] 直しの候補（試験）：fixw＝色の重みに使う地面の向きだけ正しく／fixn＝それに加えてライティングの向きも正しく
    if (tu && (/\bfixw\b/.test(dbg) || /\bfixn\b/.test(dbg))) tu.uWNFix.value = 1;
    if (/\bfixn\b/.test(dbg) && clipmap.uniforms.uNrmFix) clipmap.uniforms.uNrmFix.value = 1;
    // [2026-12-19] 奥行きの案（試験、fixn と組み合わせて使う）：d1＝締まった砂が混ざり始める傾きを 0.22→0.12（本物の砂丘の面 約0.08 前後に出る）／d3＝1〜2km の明暗の揺らぎ
    if (tu && /\bd1\b/.test(dbg)) tu.uSlope0.value = DESERT_D1_SLOPE0;
    if (tu && /\bd3\b/.test(dbg)) tu.uMacro2.value = 1;
  }
  totalTexBytes += clipmap.bytes;
  stage.setTexBytes(totalTexBytes);

  // 5. Desert rock outcrops (merged), 7 wrecks (merged), track furrows, sandstorm wall
  const rocks = buildRockOutcrops(THREE, mats.rock, pc);
  const wrecks = buildDesertWrecks(THREE, mats.wreck, pc);
  const furrows = buildFurrowStrips(THREE, mats.furrow);
  const stormWall = buildSandstormWall(THREE, mats.storm);
  stage.add(rocks.mesh);
  stage.add(wrecks.mesh);
  stage.add(furrows.mesh);
  stage.add(stormWall.group);

  // 5b. [2026-12-17] 大岩5つ（G48 I1/I2、ローポリ・描画1回）
  // [2026-12-18] 試験版：大岩1つの根元を砂になじませる（裾・小石・接地影）。?desertfx=old で付けない
  const monoliths = buildDesertMonoliths(THREE, { pc, fogU: stage.fogU, applyFog: applyStageFog, withSkirt: !DESERT_FX_OLD, sunDir: { x: sunDir[0], z: sunDir[2] } });
  stage.add(monoliths.mesh);
  if (monoliths.skirtShadow) stage.add(monoliths.skirtShadow.mesh);

  const staticBoxes = [...wrecks.boxes, ...rocks.boxes, ...monoliths.boxes];

  // 6. Desert FX: wind streaks, track dust plume, shared burst pool, PC heat haze, phone blob shadow
  const windStreaks = new Streaks(THREE, {
    pc,
    max: tier.windStreaksMax,
    wind: W.fx.windStreaks.wind,
    color: W.fx.windStreaks.color,
    size: W.fx.windStreaks.size,
    opacity: W.fx.windStreaks.opacity,
  });
  const trackPlume = new Plume(THREE, {
    pc,
    max: tier.trackPlumeMax,
    rate: tier.trackPlumeRate,
    color: W.fx.trackPlume.color,
    spread: W.fx.trackPlume.spread,
    size: W.fx.trackPlume.size,
    opacity: W.fx.trackPlume.opacity,
  });
  const burst = new Burst(THREE, { pc, max: tier.burstMax });
  const blobShadow = tier.blobShadow
    ? new BlobShadow(THREE, W.fx.blobShadow.count, { pc: false, opacity: W.fx.blobShadow.opacity })
    : null;

  stage.add(windStreaks.mesh);
  stage.add(trackPlume.mesh);
  stage.add(burst.mesh);
  if (blobShadow) stage.add(blobShadow.mesh);

  const heatHaze = tier.heatHaze
    ? new HeatHaze(THREE, { pc: true, maxHeight: W.fx.heatHaze.maxHeight, amplitude: W.fx.heatHaze.amplitude })
    : null;
  {   // [2026-12-19] 切り分け：nohaze（地面近くのかげろうを止める）・nofx（風の筋・砂煙・履帯の跡を隠す）
    const dbg = typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('sanddbg') || '') : '';
    if (heatHaze && /\bnohaze\b/.test(dbg)) heatHaze.enabled = false;
    if (/\bnofx\b/.test(dbg)) { windStreaks.mesh.visible = false; trackPlume.mesh.visible = false; furrows.mesh.visible = false; }
  }
  if (heatHaze) stage.setHeatHaze(heatHaze);

  // 7. Main-scene light group matching the stage sun
  const group = new THREE.Group();
  group.name = 'landship_main_lights';
  const mainSun = new THREE.DirectionalLight(W.sun.color, W.sun.mainIntensity);
  mainSun.position.set(
    sunDir[0] * W.sun.mainDist,
    sunDir[1] * W.sun.mainDist,
    sunDir[2] * W.sun.mainDist,
  );
  const mainHemi = new THREE.HemisphereLight(W.hemi.sky, W.hemi.ground, W.hemi.mainIntensity);
  group.add(mainSun, mainHemi);

  // Wrap stage.update so clipmap, sandstorm, and wind streaks update with the stage camera
  // [2026-12-17] 時々の砂嵐（霧を黄土色に濃く、風の筋を濃く。G48 I3）
  // [2026-12-18] ワームとサソリ（G49、景色）
  const mechs = buildDesertMechs(THREE, { pc, fogU: stage.fogU, applyFog: applyStageFog });
  stage.add(mechs.group);
  const sandstorm = new CanyonBlizzard(THREE, { fogU: stage.fogU, streaks: windStreaks, pc, tune: SANDSTORM });
  if (!DESERT_FX_OLD) sandstorm.mul /= DESERT_CALM.fogMul;   // [2026-12-18] 砂嵐の盛りの霧は今までと同じ濃さ
  const origStageUpdate = stage.update.bind(stage);
  // [2026-12-19] 診断用の固定カメラ（?diagcam=1）：操作に関係なく、地面を描くカメラをいつも同じ位置・高さ・向きに置く。
  //   見比べの写真を同じ条件で撮るため。画角と縦横比はゲームのカメラのまま（HUD・コックピット・僚機は動いたまま）。
  const diagSel = typeof location !== 'undefined' ? ((location.search || '').match(/[?&]diagcam=([123])(&|$)/) || [])[1] : null;
  const diagCam = diagSel ? new THREE.PerspectiveCamera() : null;
  if (diagCam) {
    const D = DIAG_CAMS[diagSel];
    diagCam.userData.local = new THREE.Vector3(D.x, groundH(D.x, D.z) + D.agl, D.z);
    diagCam.quaternion.setFromEuler(new THREE.Euler(D.pitchDeg * DEG, D.yawDeg * DEG, 0, 'YXZ'));
  }
  stage.update = (dt, camera, base, h) => {
    if (diagCam && camera) {
      diagCam.fov = camera.fov; diagCam.aspect = camera.aspect;
      diagCam.position.copy(diagCam.userData.local); if (base) diagCam.position.add(base);
      camera = diagCam;
    }
    origStageUpdate(dt, camera, base, h);
    clipmap.update(stage.cam.position);
    stormWall.update(dt);
    if (!DESERT_FX_OLD && windStreaks._seeded) {   // [2026-12-18] ふだんの風の筋は本数 1/3、砂嵐が来るほど今までの本数へ（最初の1コマで全部の位置を作ってから絞る）
      const b = sandstorm.amount;
      windStreaks.cap = Math.max(1, Math.round(windStreaks.max * (DESERT_CALM.streakCount + (1 - DESERT_CALM.streakCount) * b)));
      if (windStreaks.count < windStreaks.cap) windStreaks.count = windStreaks.cap;
    }
    windStreaks.update(dt, stage.cam.position);
    sandstorm.update(dt);
    if (!DESERT_FX_OLD && sandstorm.su) {   // ふだんは濃さ半分、砂嵐の盛りは今までと同じ濃さ
      const b = sandstorm.amount, s0 = W.fx.windStreaks.opacity;
      sandstorm.su.value = s0 * DESERT_CALM.streakOpacity + (Math.min(1, s0 * SANDSTORM.streakMul) - s0 * DESERT_CALM.streakOpacity) * b;
    }
    mechs.update(dt);
  };

  const perfPoints = getPerfPoints();

  return {
    pc,
    tier,
    stage,
    mats,
    group,
    boxes: staticBoxes,
    clipmap,
    rocks,
    monoliths,
    sandstorm,
    mechs,
    wrecks,
    furrows,
    stormWall,
    windStreaks,
    trackPlume,
    burst,
    blobShadow,
    heatHaze,
    perfPoints,
    dispose() {
      clipmap.dispose();
      rocks.geo.dispose();
      monoliths.geo.dispose();
      monoliths.mat.dispose();
      if (monoliths.skirtShadow) { monoliths.skirtShadow.geo.dispose(); monoliths.skirtShadow.mat.dispose(); }
      wrecks.geo.dispose();
      furrows.geo.dispose();
      stormWall.dispose();
      sandstorm.dispose();
      mechs.dispose();
      windStreaks.dispose();
      trackPlume.dispose();
      burst.dispose();
      if (blobShadow) blobShadow.dispose();
      mats.dispose();
      stage.dispose();
    },
  };
}
