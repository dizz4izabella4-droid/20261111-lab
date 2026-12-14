// t_flow.mjs — Layer 4 (flow) unit test for COLD WAKE (comet).
// Runs CometFlow with fake actors from phase 0 to phase 6 and verifies trigger keys.

import { CONFIG } from '../../../js/stage/comet/comet_config.js';
import { CometFlow } from '../../../js/stage/comet/comet_flow.js';

let passed = true;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`PASS [flow] ${name}`);
  } else {
    passed = false;
    console.log(`FAIL [flow] ${name}${detail ? ': ' + detail : ''}`);
  }
}

const said = [];
const ctx = {
  say(k) { said.push(k); },
  holdWing() {},
  wingShot() {},
  rinSnipe(t) { t.alive = false; return true; },
  marker: { set() {}, clear() {} },
  bar: { set() {}, clear() {} },
};

const fakeWorld = { sunDir: { x: CONFIG.sunDir[0], y: CONFIG.sunDir[1], z: CONFIG.sunDir[2] }, setGold() {} };
const fakeJets = { nearestInfo(_p, out) { out.index = 1; out.dist = 800; out.cyclePhase = 2; out.on = true; return out; } };
const fakeRig = {
  pos: { x: 1000, y: 0, z: 0 },
  ventNormal: { x: 1, y: 0, z: 0 },
  cables: [
    { cut: false, midPos: { x: 900, y: 0, z: 0 } },
    { cut: false, midPos: { x: 900, y: 0, z: 0 } },
    { cut: false, midPos: { x: 900, y: 0, z: 0 } },
    { cut: false, midPos: { x: 900, y: 0, z: 0 } },
  ],
  cutCount: 0,
  allCablesCut: false,
  core: { open: false, alive: true, posLocal: { x: 1000, y: 0, z: 0 } },
  turrets: [{ alive: true, localPos: { x: 1000, y: 50, z: 0 } }],
  setTurretsActive() {},
};
const fakeSkimmers = {
  aliveCount: 0,
  totalKilled: 0,
  spawnWave(n) { this.aliveCount += n; },
};
const fakePing = {
  enabled: false,
  pingCount: 0,
  justPinged: false,
  revealTimer: 0,
  revealed: [],
  setEnabled(on) { this.enabled = on; },
};
const fakeCine = {
  onDone: null,
  lastPlayed: null,
  play(name) { this.lastPlayed = name; },
};

const flow = new CometFlow({
  ctx,
  world: fakeWorld,
  jets: fakeJets,
  rig: fakeRig,
  skimmers: fakeSkimmers,
  ping: fakePing,
  cine: fakeCine,
});

const p = { x: 3500, y: 1800, z: 6000 };
flow.start();
flow.update(4.5, p, { zone: 'outside' });
check('phase 0 says start and mio_scan', flow.phase === 0 && said.includes('start') && said.includes('mio_scan'));

// Enter coma -> phase 1
flow.update(0.1, { x: 2600, y: 1300, z: 4400 }, { zone: 'coma' });
fakePing.pingCount = 1;
fakePing.justPinged = true;
fakePing.revealTimer = 3;
fakePing.revealed = [{ alive: true }];
flow.update(0.1, { x: 2600, y: 1300, z: 4400 }, { zone: 'coma' });
fakeSkimmers.aliveCount = 0;
fakeSkimmers.totalKilled = 8;
flow.update(0.1, { x: 2600, y: 1300, z: 4400 }, { zone: 'coma' });
fakeSkimmers.aliveCount = 0;
fakeSkimmers.totalKilled = 18;
flow.update(0.1, { x: 2600, y: 1300, z: 4400 }, { zone: 'coma' });
check('phase 1 advances to phase 2 after waves down', flow.phase === 2 && said.includes('fog_in') && said.includes('ping_first') && said.includes('swarm') && said.includes('rin_snipe'));

// Phase 2 -> jets & approach rig
flow.onJetPush({ x: 600, y: 0, z: 0 }, { x: 100, y: 0, z: 0 });
flow.onIceSplit();
flow.onStandComet();
flow.update(0.1, { x: 1100, y: 0, z: 0 }, { zone: 'coma' });
check('phase 2 advances to phase 3 near rig', flow.phase === 3 && said.includes('jet_seen') && said.includes('jet_push') && said.includes('jet_ride') && said.includes('ice_split') && said.includes('stand_comet') && said.includes('rig_seen'));

// Phase 3 -> cable_hint at 30 s, then cut 1st and 4th cable
flow.update(31, { x: 1100, y: 0, z: 0 }, { zone: 'coma' });
fakeRig.cutCount = 1;
flow.update(0.1, { x: 1100, y: 0, z: 0 }, { zone: 'coma' });
fakeRig.cutCount = 4;
fakeRig.allCablesCut = true;
flow.update(0.1, { x: 1100, y: 0, z: 0 }, { zone: 'coma' });
const cableCutCount = said.filter((k) => k === 'cable_cut').length;
const cableHintCount = said.filter((k) => k === 'cable_hint').length;
check('phase 3 says cable_hint once and cable_cut twice, advances to phase 4', flow.phase === 4 && cableCutCount === 2 && cableHintCount === 1 && fakeCine.lastPlayed === 'eruption');

// Phase 4 -> eruption -> flip -> core_hit -> breakup -> phase 5
flow.onCineDone('eruption');
flow.onCineDone('flip');
fakeRig.core.alive = false;
flow.update(0.1, { x: 1100, y: 0, z: 0 }, { zone: 'coma' });
flow.onCineDone('breakup');
check('phase 4 says rig_flip, core_open, core_hit and advances to phase 5 (gold_tail)', flow.phase === 5 && said.includes('rig_flip') && said.includes('core_open') && said.includes('core_hit') && said.includes('gold_tail'));

// Phase 5 -> phase 6 -> finish
flow.onCineDone('gold');
flow.update(0.1, { x: 7000, y: 0, z: 0 }, { zone: 'outside' });
flow.onCineDone('finish');
check('phase 6 finishes outside coma', flow.phase === 6 && flow.done && said.includes('finish'));

console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
