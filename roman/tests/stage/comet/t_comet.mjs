// t_comet.mjs — Full G28 test suite (tests 1 through 10) for COLD WAKE (stage id: comet).
// Node + real `three` + lightweight fakes; prints PASS/FAIL per test and ends with ALL_PASSED=true|false.
// NOTE: Per G28 instructions, this test file is written but NOT RUN by the agent.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

import { CONFIG, TIER } from '../../../js/stage/comet/comet_config.js';
import { buildWorld } from '../../../js/stage/comet/comet_world.js';
import { CometJets } from '../../../js/stage/comet/comet_jets.js';
import { build as buildDest } from '../../../js/stage/comet/comet_dest.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STAGE_DIR = path.resolve(__dirname, '../../../js/stage/comet');
const LINES_PATH = path.resolve(__dirname, '../../../conversation/stage_comet_lines.json');

let allPassed = true;
function report(num, name, ok, detail = '') {
  if (ok) {
    console.log(`PASS (${num}) ${name}`);
  } else {
    allPassed = false;
    console.log(`FAIL (${num}) ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function makeFakeCtx(THREE_REF) {
  const said = [];
  const saidByPhase = [];
  const base = new THREE_REF.Vector3(CONFIG.base[0], CONFIG.base[1], CONFIG.base[2]);
  const player = {
    pos: new THREE_REF.Vector3(
      CONFIG.base[0] + CONFIG.spawn[0],
      CONFIG.base[1] + CONFIG.spawn[1],
      CONFIG.base[2] + CONFIG.spawn[2],
    ),
    vel: new THREE_REF.Vector3(0, 0, 0),
    form: 'jet',
    boosting: false,
  };
  const camera = {
    position: player.pos.clone(),
    quaternion: new THREE_REF.Quaternion(),
  };
  let lastFog = null;
  let endStatus = null;
  let lastDamage = 0;

  const ctx = {
    THREE: THREE_REF,
    base,
    player,
    camera,
    said,
    saidByPhase,
    get endStatus() { return endStatus; },
    get lastFog() { return lastFog; },
    get lastDamage() { return lastDamage; },
    say(key) {
      said.push(key);
    },
    push(ax, ay, az) {
      player.vel.x += ax * (1 / 60);
      player.vel.y += ay * (1 / 60);
      player.vel.z += az * (1 / 60);
    },
    surface() {},
    fogRange(near, far, color) {
      lastFog = { near, far, color };
    },
    space: {
      tint() {},
    },
    holdWing() {},
    wingShot() {},
    rinSnipe(target) {
      if (target && target.alive) {
        target.alive = false;
        return true;
      }
      return false;
    },
    marker: {
      set() {},
      clear() {},
    },
    bar: {
      set() {},
      clear() {},
    },
    hitPlayer(dmg) {
      lastDamage = Math.max(lastDamage, dmg || 0);
    },
    explode() {},
    shake() {},
    end(status) {
      endStatus = status;
    },
    dev: {
      setPlayerLocal(x, y, z) {
        player.pos.set(base.x + x, base.y + y, base.z + z);
        camera.position.copy(player.pos);
      },
    },
  };
  return ctx;
}

// ---------------------------------------------------------------------------
// (1) Zones: 6 sample points match hand-made table & border blend <= 5% / 10 m
// ---------------------------------------------------------------------------
{
  const world = buildWorld(THREE, TIER.pc);
  const td = world.tailDir.clone();
  const perp = new THREE.Vector3(-td.z, 0, td.x).normalize();

  const samples = [
    { label: 'spawn outside', p: new THREE.Vector3(3500, 1800, 6000), expect: 'outside' },
    { label: 'sunlit coma', p: new THREE.Vector3(2000, 1000, 2600), expect: 'coma' },
    { label: 'tail along 1000', p: td.clone().multiplyScalar(1000), expect: 'tail' },
    { label: 'tail along 6000', p: td.clone().multiplyScalar(6000), expect: 'tail' },
    { label: 'coma beside tail 1000', p: td.clone().multiplyScalar(1000).addScaledVector(perp, 2000), expect: 'coma' },
    { label: 'outside beside tail 6000', p: td.clone().multiplyScalar(6000).addScaledVector(perp, 3000), expect: 'outside' },
  ];

  const out = { zone: '', near: 0, far: 0, color: 0, inFog: false, along: 0, side: 0 };
  let tableOk = true;
  let detail = '';
  for (const s of samples) {
    world.zoneAt(s.p, out);
    if (out.zone !== s.expect) {
      tableOk = false;
      detail = `${s.label}: got ${out.zone}, expected ${s.expect}`;
      break;
    }
  }

  // Border continuity check: coma <-> outside (r = 4600..5400, step 10 m)
  // and tail <-> coma (along = 2000, side = 1040..1840, step 10 m)
  let blendOk = true;
  const maxStepFrac = 0.0505; // 5% + tiny float slack
  const comaOutSpanNear = Math.abs(CONFIG.fog.outside.near - CONFIG.fog.coma.near);
  const comaOutSpanFar = Math.abs(CONFIG.fog.outside.far - CONFIG.fog.coma.far);
  const prev = { zone: '', near: 0, far: 0, color: 0, inFog: false, along: 0, side: 0 };
  const p = new THREE.Vector3();

  for (let r = 4600; r <= 5400; r += 10) {
    p.copy(world.sunDir).multiplyScalar(r);
    world.zoneAt(p, out);
    if (r > 4600) {
      const dn = Math.abs(out.near - prev.near) / comaOutSpanNear;
      const df = Math.abs(out.far - prev.far) / comaOutSpanFar;
      if (dn > maxStepFrac || df > maxStepFrac) {
        blendOk = false;
        detail = `coma/outside jump at r=${r}: dn=${dn.toFixed(4)}, df=${df.toFixed(4)}`;
        break;
      }
    }
    prev.near = out.near;
    prev.far = out.far;
  }

  if (blendOk) {
    const tailComaSpanNear = Math.abs(CONFIG.fog.coma.near - CONFIG.fog.tail.near);
    const tailComaSpanFar = Math.abs(CONFIG.fog.coma.far - CONFIG.fog.tail.far);
    for (let s = 1040; s <= 1840; s += 10) {
      p.copy(td).multiplyScalar(2000).addScaledVector(perp, s);
      world.zoneAt(p, out);
      if (s > 1040) {
        const dn = Math.abs(out.near - prev.near) / tailComaSpanNear;
        const df = Math.abs(out.far - prev.far) / tailComaSpanFar;
        if (dn > maxStepFrac || df > maxStepFrac) {
          blendOk = false;
          detail = `tail/coma jump at side=${s}: dn=${dn.toFixed(4)}, df=${df.toFixed(4)}`;
          break;
        }
      }
      prev.near = out.near;
      prev.far = out.far;
    }
  }

  world.dispose();
  report(1, 'zones table & border blend continuity (<= 5% per 10 m)', tableOk && blendOk, detail);
}

// ---------------------------------------------------------------------------
// (2) Every nucleus vertex lies on union of 7 spheres within 45 m
// ---------------------------------------------------------------------------
{
  const world = buildWorld(THREE, TIER.pc);
  const pos = world.mesh.geometry.attributes.position;
  const spheres = CONFIG.nucleus.spheres;
  let maxErr = 0;
  const d = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    // distance to the union surface (signed distance), not along the ray from the origin
    let sd = Infinity;
    for (let s = 0; s < spheres.length; s++) {
      const [cx, cy, cz, r] = spheres[s];
      const v = Math.sqrt((vx - cx) ** 2 + (vy - cy) ** 2 + (vz - cz) ** 2) - r;
      if (v < sd) sd = v;
    }
    const err = Math.abs(sd);
    if (err > maxErr) maxErr = err;
  }

  world.dispose();
  report(2, 'nucleus vertices within 45 m of 7-sphere union', maxErr <= 45, `maxErr=${maxErr.toFixed(2)} m`);
}

// ---------------------------------------------------------------------------
// (3) Jet cycle: J0..J4 on iff ((t + offset) mod 16) < 10, every 0.25 s for 64 s
// ---------------------------------------------------------------------------
{
  const sun = new THREE.Vector3(CONFIG.sunDir[0], CONFIG.sunDir[1], CONFIG.sunDir[2]).normalize();
  const jets = new CometJets(THREE, TIER.pc, sun);
  let ok = true;
  let detail = '';

  const steps = Math.round(64 / 0.25);
  for (let k = 0; k <= steps; k++) {
    const t = k * 0.25;
    for (let j = 0; j < jets.jets.length; j++) {
      const offset = CONFIG.jets.offsets[j];
      const phase = ((t + offset) % 16 + 16) % 16;
      const expected = phase < 10;
      if (jets.jets[j].on !== expected) {
        ok = false;
        detail = `J${j} at t=${t} (phase=${phase}): got ${jets.jets[j].on}, expected ${expected}`;
        break;
      }
    }
    if (!ok) break;
    jets.update(0.25);
  }

  jets.dispose();
  report(3, 'jet cycle J0..J4 matches ((t + offset) mod 16) < 10 for 64 s', ok, detail);
}

// ---------------------------------------------------------------------------
// (4) Cone push: dir * 120 * (1 - s / 1800) inside active cone, 0 outside & off
// ---------------------------------------------------------------------------
{
  const sun = new THREE.Vector3(CONFIG.sunDir[0], CONFIG.sunDir[1], CONFIG.sunDir[2]).normalize();
  const jets = new CometJets(THREE, TIER.pc, sun);
  // Advance to t = 2.0 s so J0 (offset 0) is fully ramped (ramp is 1 s)
  jets.update(2.0);
  const j0 = jets.jets[0];
  const out = new THREE.Vector3();
  const p = new THREE.Vector3();
  let ok = true;
  let detail = '';

  for (const s of [100, 500, 900, 1500]) {
    const coneR = 20 + 200 * (s / 1800);
    // Point on axis
    p.copy(j0.vent).addScaledVector(j0.dir, s);
    jets.pushAt(p, out);
    const expMag = 120 * (1 - s / 1800);
    const mag = out.length();
    const dot = mag > 0 ? out.dot(j0.dir) / mag : 0;
    if (Math.abs(mag - expMag) > 0.05 || dot < 0.999) {
      ok = false;
      detail = `axis s=${s}: mag=${mag.toFixed(3)} (exp ${expMag.toFixed(3)}), dot=${dot.toFixed(4)}`;
      break;
    }
    // Point inside cone at 0.5 * coneR
    p.copy(j0.vent).addScaledVector(j0.dir, s).addScaledVector(j0.tanU, coneR * 0.5);
    jets.pushAt(p, out);
    if (Math.abs(out.length() - expMag) > 0.05) {
      ok = false;
      detail = `inner s=${s}: mag=${out.length().toFixed(3)} (exp ${expMag.toFixed(3)})`;
      break;
    }
    // Point outside cone at coneR + 10
    p.copy(j0.vent).addScaledVector(j0.dir, s).addScaledVector(j0.tanU, coneR + 10);
    jets.pushAt(p, out);
    if (out.length() > 1e-4) {
      ok = false;
      detail = `outside lateral s=${s}: mag=${out.length().toFixed(3)}`;
      break;
    }
  }

  // Beyond cone length (s = 1900) and behind vent (s = -50)
  if (ok) {
    p.copy(j0.vent).addScaledVector(j0.dir, 1900);
    jets.pushAt(p, out);
    if (out.length() > 1e-4) { ok = false; detail = `beyond length: ${out.length()}`; }
    p.copy(j0.vent).addScaledVector(j0.dir, -50);
    jets.pushAt(p, out);
    if (out.length() > 1e-4) { ok = false; detail = `behind vent: ${out.length()}`; }
  }

  // Advance to t = 12.0 s so J0 is OFF (phase 12 >= 10)
  if (ok) {
    jets.update(10.0);
    p.copy(j0.vent).addScaledVector(j0.dir, 500);
    jets.pushAt(p, out);
    if (out.length() > 1e-4) { ok = false; detail = `while off: ${out.length()}`; }
  }

  jets.dispose();
  report(4, 'cone push formula inside active cone and zero outside/off', ok, detail);
}

// ---------------------------------------------------------------------------
// (5) Pings every 8 s in phases 1..4 only; rinFoes empty except 3 s after ping
// ---------------------------------------------------------------------------
{
  const dest = await buildDest(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE);
  const game = dest.game(ctx);
  game.start();

  let ok = true;
  let detail = '';

  // Phase 0: 10 s -> no pings, rinFoes empty
  for (let i = 0; i < 100; i++) game.update(0.1);
  if (game.ping.pingCount !== 0 || game.rinFoes.length !== 0) {
    ok = false;
    detail = `phase 0 pingCount=${game.ping.pingCount}, rinFoes=${game.rinFoes.length}`;
  }

  // Jump to phase 1 -> before 8 s rinFoes empty, right after 8 s rinFoes non-empty,
  // after 3 s window rinFoes empty again, and second ping at 16 s.
  if (ok) {
    game.jump(1);
    // Move player near spawned skimmers so they are within 3000 m ping range
    const firstSkim = game.skimmers.units.find((u) => u.alive);
    if (firstSkim) {
      ctx.dev.setPlayerLocal(firstSkim.localPos.x + 200, firstSkim.localPos.y, firstSkim.localPos.z);
    }
    // Advance 7.5 s -> still before first ping
    for (let i = 0; i < 75; i++) game.update(0.1);
    if (game.rinFoes.length !== 0) {
      ok = false;
      detail = `before first ping rinFoes=${game.rinFoes.length}`;
    }
    // Advance 0.6 s (total 8.1 s) -> ping 1 fires
    for (let i = 0; i < 6; i++) game.update(0.1);
    if (game.ping.pingCount < 1 || game.rinFoes.length === 0) {
      ok = false;
      detail = `after ping 1: count=${game.ping.pingCount}, rinFoes=${game.rinFoes.length}`;
    }
    // Advance 3.2 s (total 11.3 s) -> reveal window expired
    for (let i = 0; i < 32; i++) game.update(0.1);
    if (game.rinFoes.length !== 0) {
      ok = false;
      detail = `after 3 s window rinFoes=${game.rinFoes.length}`;
    }
    // Advance 5.0 s (total 16.3 s) -> ping 2 fires
    const prevCount = game.ping.pingCount;
    for (let i = 0; i < 50; i++) game.update(0.1);
    if (game.ping.pingCount !== prevCount + 1) {
      ok = false;
      detail = `expected ping 2 at 16 s, got count=${game.ping.pingCount}`;
    }
  }

  // Phase 5: pings disabled, rinFoes empty
  if (ok) {
    game.jump(5);
    const c5 = game.ping.pingCount;
    for (let i = 0; i < 100; i++) game.update(0.1);
    if (game.ping.pingCount !== c5 || game.rinFoes.length !== 0) {
      ok = false;
      detail = `phase 5 pinged or rinFoes non-empty: count=${game.ping.pingCount}, rinFoes=${game.rinFoes.length}`;
    }
  }

  game.dispose();
  report(5, 'pings every 8 s in phases 1..4 only; rinFoes active only 3 s after ping', ok, detail);
}

// ---------------------------------------------------------------------------
// (6) Cables: 4 hits cut 1 cable; all 4 cut -> J0 eruption 3 s later;
//     flip ends <= 4.5 s and core_open said once
// ---------------------------------------------------------------------------
{
  const dest = await buildDest(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE);
  const game = dest.game(ctx);
  game.start();
  game.jump(3);

  let ok = true;
  let detail = '';

  const hitCable = (idx, thin) => {
    const c = game.rig.cables[idx];
    const P = c.midPos.clone().add(new THREE.Vector3(0, 60, 0));
    const D = c.midPos.clone().sub(P).normalize();
    return game.beam(P, D, 200, 12, thin);
  };

  // 3 thin hits on cable 0 -> not yet cut; 4th thin hit cuts it
  hitCable(0, true);
  hitCable(0, true);
  hitCable(0, true);
  if (game.rig.cables[0].cut) {
    ok = false;
    detail = 'cable 0 cut after only 3 thin hits';
  }
  hitCable(0, true);
  if (!game.rig.cables[0].cut) {
    ok = false;
    detail = 'cable 0 not cut after 4 thin hits';
  }

  // Cut remaining 3 cables (thick beam = 4 dmg each)
  hitCable(1, false);
  hitCable(2, false);
  hitCable(3, false);
  game.update(0.1);

  if (!game.rig.allCablesCut) {
    ok = false;
    detail = 'allCablesCut false after cutting 4 cables';
  }

  // Advance 2.8 s -> J0 forced eruption should not yet have fired
  let tAfterCut = 0;
  for (let i = 0; i < 28; i++) {
    game.update(0.1);
    tAfterCut += 0.1;
  }
  const eruptBefore3s = game.jets.jets[0].forceTimer > 0;
  // Advance 0.4 s (past 3 s) -> eruption fires and transitions to flip
  for (let i = 0; i < 4; i++) {
    game.update(0.1);
    tAfterCut += 0.1;
  }
  const eruptAt3s = game.jets.jets[0].forceTimer > 0 || game.cine.current === 'flip';

  // Measure flip duration from start of flip until core.open
  let flipTime = 0;
  while (!game.rig.core.open && flipTime < 6.0) {
    game.update(0.1);
    flipTime += 0.1;
  }
  const coreOpenCount = ctx.said.filter((k) => k === 'core_open').length;

  if (eruptBefore3s || !eruptAt3s) {
    ok = false;
    detail = `J0 eruption timing wrong (before3s=${eruptBefore3s}, at3s=${eruptAt3s})`;
  } else if (!game.rig.core.open || flipTime > 4.55) {
    ok = false;
    detail = `flip did not finish within 4.5 s (open=${game.rig.core.open}, flipTime=${flipTime.toFixed(2)})`;
  } else if (coreOpenCount !== 1) {
    ok = false;
    detail = `core_open said ${coreOpenCount} times (expected 1)`;
  }

  game.dispose();
  report(6, '4 hits cut cable; 4 cut -> J0 erupt 3 s; flip <= 4.5 s & core_open once', ok, detail);
}

// ---------------------------------------------------------------------------
// (7) Only thick laser damages the core, and only after the flip
// ---------------------------------------------------------------------------
{
  const dest = await buildDest(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE);
  const game = dest.game(ctx);
  game.start();
  game.jump(3);

  const shootCore = (thin) => {
    const corePos = game.rig.core.posLocal.clone();
    const P = corePos.clone().addScaledVector(game.rig.ventNormal, 120);
    const D = corePos.clone().sub(P).normalize();
    return game.beam(P, D, 260, 18, thin);
  };

  // Before flip: neither thin nor thick damages core
  shootCore(true);
  const aliveAfterThinPre = game.rig.core.alive;
  shootCore(false);
  const aliveAfterThickPre = game.rig.core.alive;

  // Complete flip
  game.rig.setFlip(1);
  game.update(0.05);

  // After flip: thin still does NOT damage core; thick DOES destroy core
  shootCore(true);
  const aliveAfterThinPost = game.rig.core.alive;
  shootCore(false);
  const aliveAfterThickPost = game.rig.core.alive;

  const ok = aliveAfterThinPre && aliveAfterThickPre && aliveAfterThinPost && !aliveAfterThickPost;
  game.dispose();
  report(
    7,
    'only thick laser damages core and only after flip',
    ok,
    `preThin=${aliveAfterThinPre}, preThick=${aliveAfterThickPre}, postThin=${aliveAfterThinPost}, postThick=${aliveAfterThickPost}`,
  );
}

// ---------------------------------------------------------------------------
// (8) Phase machine 0 -> 6 with scripted fake player, trigger keys in right phase
// ---------------------------------------------------------------------------
{
  const dest = await buildDest(THREE, { pc: true });
  const ctx = makeFakeCtx(THREE);
  const game = dest.game(ctx);

  const keyPhases = [];
  const origSay = ctx.say.bind(ctx);
  ctx.say = (k) => {
    origSay(k);
    keyPhases.push({ key: k, phase: game.phase });
  };

  game.start();

  // Phase 0: wait 4.5 s for mio_scan
  for (let i = 0; i < 45; i++) game.update(0.1);
  const p0Ok = game.phase === 0 && ctx.said.includes('start') && ctx.said.includes('mio_scan');

  // Enter coma -> Phase 1
  ctx.dev.setPlayerLocal(2200, 900, 2400);
  game.update(0.1);
  // Wait for first ping (8.2 s)
  for (let i = 0; i < 82; i++) game.update(0.1);
  // Kill wave 1 skimmers so wave 2 spawns, then kill wave 2
  for (const u of game.skimmers.units) {
    if (u.alive) game.kill(u);
  }
  game.update(0.2);
  for (const u of game.skimmers.units) {
    if (u.alive) game.kill(u);
  }
  game.update(0.2);
  const p1Ok = game.phase === 2 && ctx.said.includes('fog_in') && ctx.said.includes('ping_first') && ctx.said.includes('swarm');

  // Phase 2 -> approach rig -> Phase 3
  const rp = game.rig.pos;
  const rn = game.rig.ventNormal;
  ctx.dev.setPlayerLocal(rp.x + rn.x * 700, rp.y + rn.y * 700, rp.z + rn.z * 700);
  game.update(0.1);
  const p2Ok = game.phase === 3 && ctx.said.includes('rig_seen');

  // Phase 3 -> cut all 4 cables -> Phase 4
  for (let c = 0; c < 4; c++) {
    const cab = game.rig.cables[c];
    const P = cab.midPos.clone().add(new THREE.Vector3(0, 60, 0));
    const D = cab.midPos.clone().sub(P).normalize();
    game.beam(P, D, 200, 12, false);
    game.update(0.1);
  }
  const p3Ok = game.phase === 4;

  // Phase 4 -> wait for eruption (3 s) + flip (4 s) -> shoot core with thick beam -> breakup (6 s) -> Phase 5
  for (let i = 0; i < 80; i++) game.update(0.1);
  const corePos = game.rig.core.posLocal.clone();
  const cP = corePos.clone().addScaledVector(game.rig.ventNormal, 120);
  const cD = corePos.clone().sub(cP).normalize();
  game.beam(cP, cD, 260, 18, false);
  for (let i = 0; i < 70; i++) game.update(0.1);
  const p4Ok = game.phase === 5 && ctx.said.includes('rig_flip') && ctx.said.includes('core_open') && ctx.said.includes('core_hit') && ctx.said.includes('gold_tail');

  // Phase 5 -> wait 10.5 s for gold -> Phase 6 -> fly outside coma -> finish -> done
  for (let i = 0; i < 105; i++) game.update(0.1);
  ctx.dev.setPlayerLocal(6800, 0, 0);
  let state = 'run';
  for (let i = 0; i < 40; i++) {
    state = game.update(0.1);
    if (state === 'done') break;
  }
  const p56Ok = game.phase === 6 && state === 'done' && ctx.said.includes('finish');

  const cableCutCount = ctx.said.filter((k) => k === 'cable_cut').length;
  const cableHintCount = ctx.said.filter((k) => k === 'cable_hint').length;
  const countsOk = cableCutCount === 2 && cableHintCount <= 1;
  const noDmg = ctx.lastDamage === 0;

  const ok = p0Ok && p1Ok && p2Ok && p3Ok && p4Ok && p56Ok && countsOk && noDmg;
  game.dispose();
  report(
    8,
    'phase machine 0..6 full scripted run & trigger key counts',
    ok,
    `p0=${p0Ok} p1=${p1Ok} p2=${p2Ok} p3=${p3Ok} p4=${p4Ok} p56=${p56Ok} cut=${cableCutCount} hint=${cableHintCount} dmg=${ctx.lastDamage}`,
  );
}

// ---------------------------------------------------------------------------
// (9) 600 frames of game.update allocate nothing per frame
// ---------------------------------------------------------------------------
{
  let allocCount = 0;
  let counting = false;

  const tracked = ['Vector3', 'Matrix4', 'Quaternion', 'Color', 'Euler', 'Box3', 'Sphere'];
  const proxyThree = new Proxy(THREE, {
    get(target, prop, receiver) {
      const val = Reflect.get(target, prop, receiver);
      if (typeof prop === 'string' && tracked.includes(prop) && typeof val === 'function') {
        return new Proxy(val, {
          construct(Ctor, args, newTarget) {
            if (counting) allocCount++;
            return Reflect.construct(Ctor, args, newTarget);
          },
        });
      }
      return val;
    },
  });

  const dest = await buildDest(proxyThree, { pc: true });
  const ctx = makeFakeCtx(proxyThree);
  const game = dest.game(ctx);
  game.start();
  game.jump(3);

  // Warm up 2 frames, then count across 600 frames
  game.update(1 / 60);
  game.update(1 / 60);

  counting = true;
  for (let i = 0; i < 600; i++) {
    game.update(1 / 60);
  }
  counting = false;

  game.dispose();
  report(9, '600 frames of game.update perform zero per-frame allocations', allocCount === 0, `allocCount=${allocCount}`);
}

// ---------------------------------------------------------------------------
// (10) Layers: no tunable literals outside comet_config.js, one-way imports,
//      no meshes in comet_flow.js, lines JSON has all 20 §10 keys & empty lines
// ---------------------------------------------------------------------------
{
  const LAYER_RANK = {
    'comet_config.js': 1,
    'comet_world.js': 2,
    'comet_jets.js': 3,
    'comet_rig.js': 3,
    'comet_skimmers.js': 3,
    'comet_ping.js': 3,
    'comet_cine.js': 4,
    'comet_flow.js': 5,
    'comet_game.js': 6,
    'comet_dest.js': 7,
  };
  const ALLOWED_NUMS = new Set([0, 1, 2, 0.5]);

  function stripCommentsAndStrings(src) {
    let out = '';
    let i = 0;
    const n = src.length;
    while (i < n) {
      const ch = src[i];
      const next = i + 1 < n ? src[i + 1] : '';
      if (ch === '/' && next === '/') {
        while (i < n && src[i] !== '\n') i++;
      } else if (ch === '/' && next === '*') {
        i += 2;
        while (i + 1 < n && !(src[i] === '*' && src[i + 1] === '/')) i++;
        i += 2;
      } else if (ch === '\'' || ch === '"' || ch === '`') {
        const quote = ch;
        i++;
        while (i < n) {
          if (src[i] === '\\') { i += 2; continue; }
          if (src[i] === quote) { i++; break; }
          i++;
        }
        out += ' ';
      } else {
        out += ch;
        i++;
      }
    }
    return out;
  }

  const files = fs.readdirSync(STAGE_DIR).filter((f) => f.endsWith('.js'));
  const errors = [];

  for (const f of files) {
    const full = fs.readFileSync(path.join(STAGE_DIR, f), 'utf8');
    const srcRank = LAYER_RANK[f] || 99;

    // Import direction check (100_stage_layers.md rule 2)
    const impRe = /import\s+[\s\S]*?from\s+['"]\.\/(comet_[a-z]+\.js)['"]/g;
    let m;
    while ((m = impRe.exec(full)) !== null) {
      const target = m[1];
      const targetRank = LAYER_RANK[target] || 99;
      if (targetRank >= srcRank) {
        errors.push(`bad import ${f} -> ${target}`);
      }
    }

    // Tunable number literal check (all files except comet_config.js)
    if (f !== 'comet_config.js') {
      const stripped = stripCommentsAndStrings(full);
      const numRe = /\b(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b/g;
      let nm;
      while ((nm = numRe.exec(stripped)) !== null) {
        const raw = nm[0];
        const val = Number(raw);
        if (!ALLOWED_NUMS.has(val)) {
          errors.push(`tunable literal ${raw} in ${f}`);
          break;
        }
      }
    }

    // Flow creates no mesh
    if (f === 'comet_flow.js') {
      const meshRe = /\b(Mesh|InstancedMesh|Points|Line|Sprite|BufferGeometry|Material)\b/;
      if (meshRe.test(stripCommentsAndStrings(full))) {
        errors.push('comet_flow.js references mesh/geometry/material');
      }
    }
  }

  // Lines JSON check
  const EXPECTED_KEYS = [
    'start', 'mio_scan', 'fog_in', 'ping_first', 'swarm', 'rin_snipe',
    'jet_seen', 'jet_push', 'jet_ride', 'ice_split', 'stand_comet',
    'rig_seen', 'cable_hint', 'cable_cut', 'rig_flip', 'core_open',
    'core_hit', 'gold_tail', 'idle_hint', 'finish',
  ];
  const linesJson = JSON.parse(fs.readFileSync(LINES_PATH, 'utf8'));
  if (linesJson.stage !== 'comet') errors.push('lines.stage !== comet');
  if (!Array.isArray(linesJson.lines) || linesJson.lines.length !== 0) {
    errors.push('lines array must be empty');
  }
  for (const k of EXPECTED_KEYS) {
    if (!linesJson.keys || typeof linesJson.keys[k] !== 'string' || !linesJson.keys[k].length) {
      errors.push(`missing trigger key in stage_comet_lines.json: ${k}`);
    }
  }

  report(10, 'layer rules, zero stray literals, no flow mesh, lines JSON complete', errors.length === 0, errors.join('; '));
}

console.log(`ALL_PASSED=${allPassed}`);
if (!allPassed) process.exitCode = 1;
