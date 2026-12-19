// Glue layer: Destination module for the "canyon" ground stage (WHITE VEIN).
// Implements 60 §4 destination contract: builds stage renderer, loads textures,
// places Hakuro port (+90 deg Y at z = PORT_Z), builds canyon world & FX, and wires CanyonGame.

import { CONFIG, TIER } from './canyon_config.js';
import {
  FLOOR_Y,
  PORT_Z,
  BOX_MAX,
  cx,
  zOfS,
  rimAt,
  canyonFloor,
  halfBase,
  setPortGround,
  floorAt,
  wallBoxesAt,
} from './canyon_world_shape.js';
import { makeMaterials, CANYON_PALETTE } from './canyon_world_materials.js';
import {
  buildCanyon,
  transformHakuroPoint,
  transformHakuroBox,
  buildPerfPoints,
} from './canyon_world.js';
import { CanyonGame } from './canyon_game.js';
import { createStageRenderer } from '../stage_kit.js';
import { stageBandsFor } from '../stage_bands.js';   // [2026-12-16] 地平の帯（G44 雪原、届くまで off）
import { loadImage, plainSet } from '../stage_tex.js';
import { applyStageFog } from '../stage_fog.js';
import { Streaks, Curtains, Burst, Sparkles, BlobShadow } from '../stage_fx.js';
import { CanyonBlizzard } from './canyon_blizzard.js';
import { buildCanyonTanks } from './canyon_tanks.js';   // [2026-12-18] G49 の重戦車と煙
import { build as hakuroBuild } from '../../dest/hakuro.js';

export { transformHakuroPoint, transformHakuroBox, buildPerfPoints };

const CO = CONFIG.coords;
const LT = CONFIG.lighting;
const FX = CONFIG.fx;
const W = CONFIG.world;
const WB = CONFIG.shape.wallBoxes;

/**
 * Build the `canyon` ground stage destination module per 60 §4.
 */
export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone;
  const phone = !pc;
  const tier = pc ? TIER.pc : TIER.phone;

  const sd = LT.sunDir;
  const sunDir = new THREE.Vector3(sd[0], sd[1], sd[2]).normalize();
  const sunColor = CANYON_PALETTE.sun;
  const fogColor = CANYON_PALETTE.horizon;
  const far = tier.far;

  const stage = createStageRenderer(THREE, opts.renderer, {
    pc,
    phone,
    far,
    sun: { dir: sunDir, color: sunColor, intensity: LT.sunIntensity },
    hemi: { sky: CANYON_PALETTE.skyZenith, ground: CANYON_PALETTE.shadowSnow, intensity: LT.hemiIntensity },
    sky: {
      zenith: CANYON_PALETTE.deepIce,
      horizon: fogColor,
      fogColor,
      sunColor,
      wind: [LT.skyWind[0], LT.skyWind[1]],
    },
    fog: {
      color: fogColor,
      sunColor,
      density: LT.fogDensity,
      heightFalloff: LT.fogHeightFalloff,
      baseY: FLOOR_Y,
      inscatter: LT.fogInscatter,
    },
    bands: stageBandsFor('snow'),
  });

  const [setRes, strataRes, bubblesRes, decalRes, m1Res, m2Res, m3Res, icRes] = await Promise.all([
    // [2026-12-17] 本人「いいよ」（氷の地面と壁を色だけに）：雪・氷・岩は模様を貼らず一色＋陰影。縞（strata）と気泡の模様も使わない
    Promise.resolve(plainSet(THREE, {
      snow: { col: CANYON_PALETTE.freshSnow, rough: 0.9 },
      ice: { col: CANYON_PALETTE.blueIce, rough: 0.35 },
      rock: { col: CANYON_PALETTE.slateRock, rough: 0.85 },
    })),
    Promise.resolve({ tex: null, bytes: 0 }),
    Promise.resolve({ tex: null, bytes: 0 }),
    loadImage(THREE, 'canyon', 'a17_pad_decals.webp', pc),
    loadImage(THREE, 'canyon', 'a07_ice_mountains_1.webp', pc),
    loadImage(THREE, 'canyon', 'a07_ice_mountains_2.webp', pc),
    loadImage(THREE, 'canyon', 'a07_ice_mountains_3.webp', pc),
    loadImage(THREE, 'canyon', 'g47_icicles.webp', pc),   // [2026-12-17] G47 S5 つららの板
  ]);

  const tex = {
    ...setRes.tex,
    strata: strataRes.tex,
    bubbles: bubblesRes.tex,
    padDecal: decalRes.tex,
    icicles: icRes.tex,
  };
  const horizonTextures = [m1Res.tex, m2Res.tex, m3Res.tex].filter(Boolean);
  const loadedTexBytes = setRes.bytes + strataRes.bytes + bubblesRes.bytes + decalRes.bytes
    + m1Res.bytes + m2Res.bytes + m3Res.bytes + icRes.bytes;

  // Build & place Hakuro port (+90 deg Y at (0, 0, PORT_Z)) BEFORE canyon Clipmap bake
  const hakuro = await hakuroBuild(THREE, { ...opts, phone });
  hakuro.group.rotation.y = Math.PI / 2;
  hakuro.group.position.set(0, 0, PORT_Z);

  {
    const seen = new Set();
    hakuro.group.traverse((obj) => {
      if (!obj || !obj.isMesh || !obj.material) return;
      const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < ms.length; i++) {
        const m = ms[i];
        if (m && !seen.has(m)) {
          seen.add(m);
          applyStageFog(m, stage.fogU);
        }
      }
    });
  }
  stage.add(hakuro.group);

  const hakuroBoxes = [];
  if (Array.isArray(hakuro.boxes)) {
    for (let i = 0; i < hakuro.boxes.length; i++) {
      hakuroBoxes.push(transformHakuroBox(hakuro.boxes[i], PORT_Z));
    }
  }

  const fp = W.portFootprint;
  setPortGround(
    (lx, lz) => {
      const g = typeof hakuro.ground === 'function' ? hakuro.ground(-(lz - PORT_Z), lx) : null;
      return g != null ? g : FLOOR_Y;
    },
    fp.x0,
    fp.z0,
    fp.x1,
    fp.z1,
  );

  const mats = makeMaterials(THREE, tex, pc, {
    fogU: stage.fogU,
    sunDir,
    zenith: CANYON_PALETTE.deepIce,
    horizon: fogColor,
    sunColor,
  });

  const canyon = buildCanyon(THREE, mats, {
    pc,
    phone,
    portFootprint: fp,
    horizonTextures,
    fogU: stage.fogU,
  });
  stage.add(canyon.group);
  // [2026-12-19] 見比べの写真用の固定カメラ（?snowcam=1〜3、試験版）：操作に関係なく、景色を描くカメラをいつも同じ位置・向きに置く（HUD・操縦席はそのまま）。
  //   1：谷の縁のすぐ外（s=2000 の右の縁から 80m、縁より 25m 上）から谷と先を見下ろす。2：谷の入口の高い所（地面から約 340m）から遠くの山へ。3：谷の中（s=4000、谷底から 30m）で谷の先へ。
  //   ?snowfix=nocards：遠くの山の板 3 枚（四角い板。端で空が四角く抜ける疑い）を出さない。?snowfix=cardfade：板の端をぼかす。どちらも前後の見比べ用で、ふだんの見た目は変えない
  {
    const q = typeof location !== 'undefined' ? (location.search || '') : '';
    if (/[?&]snowfix=[^&]*nocards/.test(q)) for (const m of canyon.horizonCards || []) m.visible = false;
    // ?snowfix=cardfade：山の板の絵は左右の端まで不透明（端の列の 55〜74% が不透明）なので、板の左右 15% と下 10% を透明へぼかす
    // [2026-12-19] 公開版で同じ角度の写真（snowcam=2）を比べ、板の四角い端が消えて山は残ることを確かめたので、ふだんから掛ける。?snowcards=old で前の見た目
    if (!/[?&]snowcards=old(&|$)/.test(q)) for (const m of canyon.horizonCards || []) {
      const mt = m.material, prev = mt.onBeforeCompile;
      mt.onBeforeCompile = (sh, r) => { if (prev) prev.call(mt, sh, r);
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.a *= smoothstep(0.0, 0.15, vMapUv.x) * (1.0 - smoothstep(0.85, 1.0, vMapUv.x)) * smoothstep(0.0, 0.1, vMapUv.y);'); };
      const key = mt.customProgramCacheKey ? mt.customProgramCacheKey.bind(mt) : () => '';
      mt.customProgramCacheKey = () => key() + '|cardfade'; mt.needsUpdate = true;
    }
    const sel = (q.match(/[?&]snowcam=([123])(&|$)/) || [])[1];
    if (sel) {
      const along = (sv, up, side) => { const z = zOfS(sv), z2 = zOfS(sv + 100), x = cx(z), x2 = cx(z2), fx = x2 - x, fz = z2 - z, n = Math.hypot(fx, fz) || 1;
        return { x: x + side * (-fz / n), y: up, z: z + side * (fx / n), yaw: Math.atan2(-fx, -fz) }; };
      const C = sel === '1' ? (() => { const s0 = 2000, h = halfBase(s0, rimAt(s0) - canyonFloor(s0)); const p = along(s0, rimAt(s0) + 25, h + 80); return { ...p, yaw: p.yaw + 0.55, pitch: -0.17 }; })()
        : sel === '2' ? { x: cx(0), y: rimAt(0) + 80 + 260, z: 500, yaw: 0, pitch: -0.05 }
        : (() => { const p = along(4000, canyonFloor(4000) + 30, 0); return { ...p, pitch: 0 }; })();
      const dc = new THREE.PerspectiveCamera(); dc.userData.local = new THREE.Vector3(C.x, C.y, C.z);
      dc.quaternion.setFromEuler(new THREE.Euler(C.pitch, C.yaw, 0, 'YXZ'));
      const orig = stage.update.bind(stage);
      stage.update = (dt, camera, base, h) => {
        if (camera) { dc.fov = camera.fov; dc.aspect = camera.aspect; dc.position.copy(dc.userData.local); if (base) dc.position.add(base); camera = dc; }
        return orig(dt, camera, base, h);
      };
    }
  }
  stage.setTexBytes(loadedTexBytes + canyon.clipmap.bytes);

  const curtainRims = [];
  for (let i = 0; i < tier.curtainCount; i++) {
    const s0 = (i + 1) * tier.curtainStep;
    const s1 = s0 + FX.curtainSpanS;
    const z0 = zOfS(s0);
    const z1 = zOfS(s1);
    const x0 = cx(z0) + halfBase(s0, rimAt(s0) - canyonFloor(s0));
    const x1 = cx(z1) + halfBase(s1, rimAt(s1) - canyonFloor(s1));
    curtainRims.push([x0, rimAt(s0), z0, x1, rimAt(s1), z1]);
  }

  const curtains = new Curtains(THREE, {
    pc,
    max: tier.curtainMax,
    rims: curtainRims,
    rate: tier.curtainRate,
    color: [FX.curtainColor[0], FX.curtainColor[1], FX.curtainColor[2]],
    opacity: FX.curtainOpacity,
  });
  const streaks = new Streaks(THREE, {
    pc,
    max: tier.streakMax,
    wind: [FX.streakWind[0], FX.streakWind[1], FX.streakWind[2]],
    color: [FX.streakColor[0], FX.streakColor[1], FX.streakColor[2]],
    size: FX.streakSize,
    opacity: FX.streakOpacity,
  });
  const burst = new Burst(THREE, {
    pc,
    max: tier.burstMax,
    opacity: FX.burstOpacity,
  });
  const sparkles = new Sparkles(THREE, {
    pc,
    max: tier.sparkleMax,
    radius: FX.sparkleRadius,
  });
  const blob = new BlobShadow(THREE, FX.blobCount, { pc });

  stage.add(curtains.mesh);
  stage.add(streaks.mesh);
  // [2026-12-17] 時々のブリザード（霧と雪の筋を強める）
  const blizzard = new CanyonBlizzard(THREE, { fogU: stage.fogU, streaks, pc });
  // [2026-12-18] 重戦車ともくもく煙（G49、景色。canyon.group と同じ座標）
  const tanks = buildCanyonTanks(THREE, { pc, fogU: stage.fogU, applyFog: applyStageFog });
  stage.add(tanks.group);
  stage.add(burst.mesh);
  if (pc) stage.add(sparkles.mesh);
  stage.add(blob.mesh);

  const group = new THREE.Group();
  const mainSun = new THREE.DirectionalLight(sunColor, LT.mainSunIntensity);
  mainSun.position.copy(sunDir).multiplyScalar(LT.mainSunDist);
  const mainHemi = new THREE.HemisphereLight(CANYON_PALETTE.skyZenith, CANYON_PALETTE.shadowSnow, LT.mainHemiIntensity);
  group.add(mainSun, mainHemi);

  const staticBoxes = [
    ...canyon.staticBoxes,
    ...hakuroBoxes,
  ];

  // Zero-allocation wallBoxesAt wrapper safe against main.js in-place offset mutation
  const _wallOut = new Float64Array(BOX_MAX * WB.boxFloats);
  const _wallPool = new Array(BOX_MAX);
  for (let i = 0; i < BOX_MAX; i++) _wallPool[i] = [0, 0, 0, 0, 0, 0];
  const _wallRet = [];

  function boxesAt(lx, lz) {
    const n = wallBoxesAt(lx, lz, _wallOut);
    _wallRet.length = n;
    for (let i = 0; i < n; i++) {
      const b = _wallPool[i];
      const o = i * WB.boxFloats;
      b[0] = _wallOut[o];
      b[1] = _wallOut[o + 1];
      b[2] = _wallOut[o + 2];
      b[3] = _wallOut[o + 3];
      b[4] = _wallOut[o + 4];
      b[5] = _wallOut[o + 5];
      _wallRet[i] = b;
    }
    return _wallRet;
  }

  let activeGame = null;
  function ground(lx, lz, ly) {
    const gh = floorAt(lx, lz);
    const pad = canyon.pad;
    let best = gh;
    if (lx >= pad.x0 && lx <= pad.x1 && lz >= pad.z0 && lz <= pad.z1) {
      if (ly == null || ly >= pad.top - W.pad.groundTol) {
        if (pad.top > best) best = pad.top;
      }
    }
    if (activeGame) {
      const ex = activeGame.groundAt(lx, lz, ly);
      if (ex != null && ex > best) best = ex;
    }
    return best;
  }
  stage.setGroundFn(ground);

  const perfPoints = buildPerfPoints();
  const parts = {
    stage,
    canyon,
    mats,
    hakuro,
    portPodPositions: W.portPodPositions,
    fx: { curtains, streaks, burst, sparkles, blob, blizzard, tanks },
    groundFn: ground,
    perfPoints,
  };

  return {
    group,
    boxes: staticBoxes,
    boxesAt,
    spawn: [CO.spawn[0], CO.spawn[1], CO.spawn[2]],
    yaw: CO.yaw,
    ground,
    gravity: CO.gravity,
    radius: CO.radius,
    fog: { color: fogColor, near: LT.mainFogNear, far },
    wingFollow: true,
    keep: true,
    space: false,
    stage,
    perfPoints,
    canyon,
    hakuro,
    hakuroBoxes,
    game(ctx) {
      activeGame = new CanyonGame(ctx, parts);
      return activeGame;
    },
    stats() {
      const st = stage.stats();
      return {
        ...st,
        particlesMax: activeGame
          ? activeGame.maxParticles()
          : (curtains.max + streaks.max + burst.max + sparkles.max),
        particlesAlive: activeGame ? activeGame.particleCount() : 0,
      };
    },
  };
}
