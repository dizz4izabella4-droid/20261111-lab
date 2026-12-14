// Landship destination module (G16 Steps 9-10).
// Exports build(THREE, opts) matching 60_stage_common.md §4.
// Assembles desert clipmap, merged rock outcrops, 7 wrecks, ring-buffer furrows,
// 3-layer sandstorm wall, sky + mesa cards, PC heat haze, landship model, and LandshipGame.

import { BlobShadow, Burst, HeatHaze, Plume, Streaks } from '../stage_fx.js';
import { createStageRenderer } from '../stage_kit.js';
import { Clipmap } from '../stage_terrain.js';
import { loadImage, loadSet } from '../stage_tex.js';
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
} from './desert_shape.js';
import { LandshipGame } from './landship_game.js';
import { makeMaterials } from './landship_materials.js';
import { buildShip } from './landship_model.js';

const DEG = Math.PI / 180;

/**
 * Build all 30 desert rock outcrops (3-6 stacked, slightly rotated, noise-displaced flat boxes each)
 * merged into one BufferGeometry (1 draw call) plus 1-3 static collision boxes per outcrop.
 */
function buildRockOutcrops(THREE, mat, pc) {
  const unit = new THREE.BoxGeometry(1, 1, 1, pc ? 4 : 2, 1, pc ? 4 : 2);
  const pA = unit.attributes.position;
  const uA = unit.attributes.uv;
  const iA = unit.index;
  const vc = pA.count;
  const ic = iA.count;

  const layersPerRock = [];
  let totalBoxes = 0;
  for (let i = 0; i < ROCKS.length; i++) {
    const n = 3 + (ROCKS[i].seed % 4); // 3..6 stacked layers
    layersPerRock.push(n);
    totalBoxes += n;
  }

  const pos = new Float32Array(totalBoxes * vc * 3);
  const uv = new Float32Array(totalBoxes * vc * 2);
  const idx = (totalBoxes * vc > 65535)
    ? new Uint32Array(totalBoxes * ic)
    : new Uint16Array(totalBoxes * ic);

  const boxes = [];
  let bCursor = 0;

  for (let rIdx = 0; rIdx < ROCKS.length; rIdx++) {
    const r = ROCKS[rIdx];
    const baseY = groundH(r.x, r.z) - 2.0;
    const nLayers = layersPerRock[rIdx];
    const layerH = (r.h + 2.0) / nLayers;
    const baseYaw = r.yaw * DEG;

    for (let l = 0; l < nLayers; l++) {
      const frac = l / Math.max(1, nLayers - 1);
      const scaleW = r.w * (1.0 - frac * 0.42);
      const scaleD = r.w * (0.68 + hash1(r.seed + l * 13) * 0.35) * (1.0 - frac * 0.38);
      const ang = baseYaw + (hash1(r.seed + l * 29) - 0.5) * 0.45;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const ox = (hash1(r.seed + l * 7) - 0.5) * r.w * 0.16;
      const oz = (hash1(r.seed + l * 11) - 0.5) * r.w * 0.16;
      const cy = baseY + (l + 0.5) * layerH;

      const vOff = bCursor * vc;
      for (let i = 0; i < vc; i++) {
        let lx = pA.getX(i) * scaleW;
        let ly = pA.getY(i) * layerH;
        let lz = pA.getZ(i) * scaleD;

        const wx0 = r.x + ox + lx * ca - lz * sa;
        const wz0 = r.z + oz + lx * sa + lz * ca;
        // Deterministic noise displacement for stratified sandstone faces
        const disp = (noise(wx0 / 11 + r.seed, wz0 / 11) - 0.5) * Math.min(5.0, scaleW * 0.16);
        const yDisp = (noise(wx0 / 17, wz0 / 17 + l * 3.1) - 0.5) * layerH * 0.32;

        const o3 = (vOff + i) * 3;
        const o2 = (vOff + i) * 2;
        pos[o3] = wx0 + disp * ca;
        pos[o3 + 1] = cy + ly + yDisp;
        pos[o3 + 2] = wz0 + disp * sa;
        uv[o2] = uA.getX(i) * (scaleW / 18);
        uv[o2 + 1] = uA.getY(i) * (layerH / 10);
      }

      const iOff = bCursor * ic;
      for (let i = 0; i < ic; i++) {
        idx[iOff + i] = iA.getX(i) + vOff;
      }
      bCursor++;
    }

    // 1 to 2 static AABB collision boxes per outcrop (base + upper tier for tall rocks)
    const hw = r.w * 0.5;
    boxes.push([r.x - hw, baseY, r.z - hw, r.x + hw, baseY + r.h * 0.6, r.z + hw]);
    if (r.h >= 14) {
      const hw2 = r.w * 0.34;
      boxes.push([r.x - hw2, baseY + r.h * 0.55, r.z - hw2, r.x + hw2, baseY + r.h + 1, r.z + hw2]);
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
function buildDesertWrecks(THREE, mat, pc) {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const pA = unit.attributes.position;
  const uA = unit.attributes.uv;
  const iA = unit.index;
  const vc = pA.count;
  const ic = iA.count;

  // 3 boxes per wreck (main hull, keel stub, broken tower)
  const partsPerWreck = 3;
  const totalBoxes = WRECKS.length * partsPerWreck;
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
    const beam = w.len * 0.34;
    const height = w.len * 0.22;
    e.set(w.tilt * DEG, w.yaw * DEG, (w.tilt * 0.45) * DEG, 'YXZ');
    q.setFromEuler(e);

    const specs = [
      { sx: w.len, sy: height, sz: beam, ox: 0, oy: height * 0.22, oz: 0 },
      { sx: w.len * 0.55, sy: height * 0.5, sz: beam * 0.72, ox: -w.len * 0.16, oy: height * 0.65, oz: 0 },
      { sx: w.len * 0.18, sy: height * 1.15, sz: beam * 0.4, ox: -w.len * 0.3, oy: height * 0.95, oz: 0 },
    ];

    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;

    for (let s = 0; s < specs.length; s++) {
      const sp = specs[s];
      const vOff = bCursor * vc;
      for (let i = 0; i < vc; i++) {
        v.set(
          pA.getX(i) * sp.sx + sp.ox,
          pA.getY(i) * sp.sy + sp.oy,
          pA.getZ(i) * sp.sz + sp.oz,
        ).applyQuaternion(q);
        const wx = w.x + v.x;
        const wy = gy + v.y - 4;
        const wz = w.z + v.z;
        if (wx < x0) x0 = wx; if (wx > x1) x1 = wx;
        if (wy < y0) y0 = wy; if (wy > y1) y1 = wy;
        if (wz < z0) z0 = wz; if (wz > z1) z1 = wz;

        const o3 = (vOff + i) * 3;
        const o2 = (vOff + i) * 2;
        pos[o3] = wx;
        pos[o3 + 1] = wy;
        pos[o3 + 2] = wz;
        uv[o2] = uA.getX(i) * (sp.sx / 24);
        uv[o2 + 1] = uA.getY(i) * (sp.sy / 24);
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
function buildFurrowStrips(THREE, mat) {
  const STEPS = 300; // 300 * 5 m = 1500 m
  const STEP_M = 5;
  const ROWS = STEPS + 1;
  const PAIRS = [-85, 85]; // z centres of the 2 track corridors (each 50 m wide: +-25 m)
  const HALF_W = 25;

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
      uv[u0] = 0; uv[u0 + 1] = r * 0.25;
      uv[u0 + 2] = 1; uv[u0 + 3] = r * 0.25;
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
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 25000);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'landship_furrows';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;

  let headX = SHIP_X0 - 320; // rear of ship tracks

  function fillFrom(rearX) {
    headX = rearX;
    for (let p = 0; p < PAIRS.length; p++) {
      const zc = PAIRS[p];
      const vBase = p * vertsPerPair;
      for (let r = 0; r < ROWS; r++) {
        const x = rearX - (STEPS - r) * STEP_M;
        const z0 = zc - HALF_W;
        const z1 = zc + HALF_W;
        const y0 = groundH(x, z0) + 0.35;
        const y1 = groundH(x, z1) + 0.35;
        const o0 = (vBase + r * 2) * 3;
        pos[o0] = x; pos[o0 + 1] = y0; pos[o0 + 2] = z0;
        pos[o0 + 3] = x; pos[o0 + 4] = y1; pos[o0 + 5] = z1;
      }
    }
    posAttr.needsUpdate = true;
  }

  fillFrom(headX);

  // Shift ring buffer forward in 5 m steps without any allocation
  function advance(shipX) {
    const rearX = shipX - 320;
    const steps = Math.floor((rearX - headX) / STEP_M);
    if (steps <= 0) return;
    if (steps >= STEPS) {
      fillFrom(rearX);
      return;
    }
    for (let p = 0; p < PAIRS.length; p++) {
      const zc = PAIRS[p];
      const vBase = p * vertsPerPair;
      // Shift existing rows back
      const shiftFloats = steps * 2 * 3;
      const pairStart = vBase * 3;
      const pairLen = vertsPerPair * 3;
      pos.copyWithin(pairStart, pairStart + shiftFloats, pairStart + pairLen);
      // Append new rows at tail
      for (let k = 0; k < steps; k++) {
        const r = ROWS - steps + k;
        const x = headX + (k + 1) * STEP_M;
        const z0 = zc - HALF_W;
        const z1 = zc + HALF_W;
        const o0 = (vBase + r * 2) * 3;
        pos[o0] = x; pos[o0 + 1] = groundH(x, z0) + 0.35; pos[o0 + 2] = z0;
        pos[o0 + 3] = x; pos[o0 + 4] = groundH(x, z1) + 0.35; pos[o0 + 5] = z1;
      }
    }
    headX += steps * STEP_M;
    posAttr.needsUpdate = true;
  }

  return { mesh, geo, advance };
}

/**
 * 3-layer vertical sandstorm wall at STORM.z = -6000.
 */
function buildSandstormWall(THREE, stormMats) {
  const group = new THREE.Group();
  group.name = 'sandstorm_wall';
  const geo = new THREE.PlaneGeometry(STORM.w, STORM.h, 1, 1);
  const offsets = [0, -180, -380];
  for (let i = 0; i < stormMats.length; i++) {
    const m = new THREE.Mesh(geo, stormMats[i]);
    m.position.set(0, STORM.h * 0.48, STORM.z + offsets[i]);
    m.frustumCulled = false;
    m.renderOrder = 2 + i;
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
  return [
    {
      name: '1. Establishing (B1)',
      pos: [-8800, 450, 2500],
      look: [SHIP_X0, deckY, 0],
    },
    {
      name: '2. Side Close (B2)',
      pos: [SHIP_X0 - 120, deckY + 8, -170],
      look: [SHIP_X0 + 260, deckY - 15, -80],
    },
    {
      name: '3. Deck Robot (B3)',
      pos: [SHIP_X0 - 90, deckY + 16, 45],
      look: [SHIP_X0 - 265, deckY + 75, 0],
    },
    {
      name: '4. Breakup 8s (B4)',
      pos: [SHIP_X0 + 1560, deckY + 300, -450],
      look: [SHIP_X0, deckY, 0],
    },
    {
      name: '5. Overhead 400m',
      pos: [SHIP_X0, deckY + 400, 80],
      look: [SHIP_X0, deckY, 0],
    },
    {
      name: '6. Sandstorm Wall',
      pos: [SHIP_X0, groundH(SHIP_X0, -3000) + 200, -3000],
      look: [SHIP_X0, 300, STORM.z],
    },
  ];
}

/**
 * Build the landship destination (60 §4 contract).
 */
export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const renderer = opts.renderer || null;

  // 1. Load texture sets & standalone D2 cards via stage_tex
  const [pbr, mesa1, mesa2, mesa3, stormImg] = await Promise.all([
    loadSet(THREE, 'landship', ['sand', 'sand_packed', 'desert_rock', 'steel', 'rust'], pc),
    loadImage(THREE, 'landship', 'a15_mesas_1.webp', pc),
    loadImage(THREE, 'landship', 'a15_mesas_2.webp', pc),
    loadImage(THREE, 'landship', 'a15_mesas_3.webp', pc),
    loadImage(THREE, 'landship', 'a16_sandstorm.webp', pc),
  ]);

  const horizonCards = [mesa1.tex, mesa2.tex, mesa3.tex].filter(Boolean);
  const texSet = { ...pbr.tex, stormTex: stormImg.tex };
  let totalTexBytes = pbr.bytes + mesa1.bytes + mesa2.bytes + mesa3.bytes + stormImg.bytes;

  // 2. Stage renderer: sun at 68 deg elevation, slightly +Z, D1 desert sky & fog
  const sunElev = 68 * DEG;
  const sunDir = [Math.cos(sunElev) * 0.45, Math.sin(sunElev), Math.cos(sunElev) * 0.89];

  const stage = createStageRenderer(THREE, renderer, {
    pc,
    phone: !pc,
    far: pc ? 16000 : 7000,
    sun: { dir: sunDir, color: 0xFDEFDA, intensity: 3.1 },
    hemi: { sky: 0x5484B8, ground: 0xC38E57, intensity: 0.82 },
    sky: {
      zenith: 0x5484B8,
      horizon: 0xE5CEAE,
      horizonCards: horizonCards.length > 0 ? horizonCards : undefined,
    },
    fog: {
      color: 0xE5CEAE,
      density: pc ? 0.00009 : 0.00017,
      heightFalloff: 0.003,
      baseHeight: 15,
    },
    groundFn: groundH,
  });

  // 3. Materials
  const mats = makeMaterials(THREE, texSet, pc, stage.fogU);

  // 4. Terrain clipmap (6 rings PC / 5 phone)
  const clipmap = new Clipmap(THREE, groundH, {
    size: 18000,
    res: pc ? 2048 : 1024,
    levels: pc ? 6 : 5,
    cell: pc ? 2 : 4,
    center: [0, 0],
    pc,
    material: mats.sand,
    receiveShadow: true,
    castShadow: false,
  });
  stage.add(clipmap.group);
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

  const staticBoxes = [...wrecks.boxes, ...rocks.boxes];

  // 6. Landship model
  const ship = buildShip(THREE, mats, { pc });
  ship.group.position.set(SHIP_X0, pathH(SHIP_X0) + DECK_Y_ABOVE, 0);
  stage.add(ship.group);

  // 7. Desert FX: wind streaks, track dust plume, shared burst pool, PC heat haze, phone blob shadow
  const windStreaks = new Streaks(THREE, {
    pc,
    max: pc ? 700 : 180,
    wind: [32, -2, 6],
    color: [0.90, 0.78, 0.60],
    size: 2.2,
    opacity: 0.36,
  });
  const trackPlume = new Plume(THREE, {
    pc,
    max: pc ? 1100 : 240,
    rate: pc ? 180 : 45,
    color: [0.85, 0.72, 0.54],
    spread: 44,
    size: 32,
    opacity: 0.52,
  });
  const burst = new Burst(THREE, { pc, max: pc ? 1200 : 280 });
  const blobShadow = !pc ? new BlobShadow(THREE, 8, { pc: false, opacity: 0.38 }) : null;

  stage.add(windStreaks.mesh);
  stage.add(trackPlume.mesh);
  stage.add(burst.mesh);
  if (blobShadow) stage.add(blobShadow.mesh);

  const heatHaze = pc ? new HeatHaze(THREE, { pc: true, maxHeight: 70, amplitude: 0.0028 }) : null;
  if (heatHaze) stage.setHeatHaze(heatHaze);

  // 8. Main-scene light group matching the stage sun (for player, wingmen, weapons, explosions)
  const group = new THREE.Group();
  group.name = 'landship_main_lights';
  const mainSun = new THREE.DirectionalLight(0xFDEFDA, 2.8);
  mainSun.position.set(sunDir[0] * 1000, sunDir[1] * 1000, sunDir[2] * 1000);
  const mainHemi = new THREE.HemisphereLight(0x5484B8, 0xC38E57, 0.85);
  group.add(mainSun, mainHemi);

  // Pre-allocated scratch vectors for zero-allocation stage updates
  const _emitPos = new THREE.Vector3();
  const _emitVel = new THREE.Vector3();
  let trackEmitCursor = 0;

  // Wrap stage.update so clipmap, sandstorm, and wind streaks update with the stage camera
  const origStageUpdate = stage.update.bind(stage);
  stage.update = (dt, camera, base, h) => {
    origStageUpdate(dt, camera, base, h);
    clipmap.update(stage.cam.position);
    stormWall.update(dt);
    windStreaks.update(dt, stage.cam.position);
  };

  let activeGame = null;
  const perfPoints = getPerfPoints();

  const gameParts = {
    ship,
    burst,
    fogU: stage.fogU,
    perfPoints,
    onShipStep(shipX, shipY, v, dt) {
      furrows.advance(shipX);
      if (v > 0.5) {
        // Emit dust plume & track spray from moving track units, drifting +X
        const tr = ship.tracks[trackEmitCursor % ship.tracks.length];
        trackEmitCursor++;
        if (tr && tr.state !== 'stopped') {
          _emitPos.set(shipX + tr.center.x - 40, shipY - 104, tr.center.z);
          _emitVel.set(v + 20, 8, 0);
          trackPlume.update(dt, _emitPos, _emitVel);
        } else {
          trackPlume.update(dt, null, null);
        }
      } else {
        trackPlume.update(dt, null, null);
      }
    },
    particleCount() {
      return windStreaks.alive + trackPlume.alive;
    },
    setParticleScale(factor) {
      windStreaks.setScale(factor);
      trackPlume.setScale(factor);
    },
  };

  function ground(lx, lz, ly) {
    const desertY = groundH(lx, lz);
    const shipY = activeGame ? activeGame.groundAt(lx, lz, ly) : null;
    return shipY != null && shipY > desertY ? shipY : desertY;
  }

  return {
    id: 'landship',
    code: 'IRON TIDE',
    group,
    boxes: staticBoxes,
    spawn: new THREE.Vector3(-8800, 450, 2500),
    yaw: -Math.PI / 2, // heading +X
    spawnSpeed: 280,
    ground,
    gravity: 3.0,
    radius: 15000,
    fog: { color: 0xE5CEAE, near: 600, far: pc ? 14000 : 6500 },
    wingFollow: true,
    keep: true,
    stage,
    perfPoints,
    game: (ctx) => {
      activeGame = new LandshipGame(ctx, gameParts);
      return activeGame;
    },
    stats() {
      return stage.stats();
    },
    dispose() {
      clipmap.dispose();
      rocks.geo.dispose();
      wrecks.geo.dispose();
      furrows.geo.dispose();
      stormWall.dispose();
      ship.dispose();
      windStreaks.dispose();
      trackPlume.dispose();
      burst.dispose();
      if (blobShadow) blobShadow.dispose();
      mats.dispose();
      stage.dispose();
    },
  };
}
