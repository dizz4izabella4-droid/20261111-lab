// t_cine.mjs — Layer 5 (cine) unit test for COLD WAKE (comet).
// Tests eruption (3 s), flip (<= 4.5 s), breakup (6 s), gold (10 s), and finish timing.

import * as THREE from 'three';
import { TIER } from '../../../js/stage/comet/comet_config.js';
import { CometCine } from '../../../js/stage/comet/comet_cine.js';

let passed = true;
function check(name, cond, detail = '') {
  if (cond) {
    console.log(`PASS [cine] ${name}`);
  } else {
    passed = false;
    console.log(`FAIL [cine] ${name}${detail ? ': ' + detail : ''}`);
  }
}

const events = [];
let eruptedIdx = -1;
let flipMaxT = 0;
let breakupMaxT = 0;
let goldOn = false;
let endCalled = false;

const fakeJets = {
  erupt(j) { eruptedIdx = j; },
  eruptAll() { events.push('eruptAll'); },
  setGold(on) { goldOn = on; },
  setRateScale() {},
};
const fakeRig = {
  pos: new THREE.Vector3(0, 0, 0),
  setFlip(t) { if (t > flipMaxT) flipMaxT = t; },
  setBreakUp(t) { if (t > breakupMaxT) breakupMaxT = t; },
};
const fakeWorld = { setGold() {} };
const fakeCtx = {
  space: { tint() { events.push('tint'); } },
  explode() {},
  shake() {},
  end() { endCalled = true; },
};

const cine = new CometCine(THREE, TIER.phone, {
  jets: fakeJets,
  rig: fakeRig,
  world: fakeWorld,
  ctx: fakeCtx,
  onDone: (name) => events.push(`done:${name}`),
});

// 1. Eruption: 3 s delay then J0 fires
cine.play('eruption');
cine.update(2.5);
const stillBusy = cine.busy && eruptedIdx === -1;
cine.update(0.6);
check('eruption fires J0 after 3 s', stillBusy && !cine.busy && eruptedIdx === 0 && events.includes('done:eruption'));

// 2. Flip: ends within 4.5 s
cine.play('flip');
let flipElapsed = 0;
while (cine.busy && flipElapsed < 10) {
  cine.update(0.1);
  flipElapsed += 0.1;
}
check('flip ends within 4.5 s and reaches t=1', flipElapsed <= 4.5 && flipMaxT === 1 && events.includes('done:flip'), `elapsed=${flipElapsed.toFixed(2)}`);

// 3. Breakup: 6 s
cine.play('breakup');
for (let i = 0; i < 65; i++) cine.update(0.1);
check('breakup completes at 6 s', !cine.busy && breakupMaxT === 1 && events.includes('done:breakup'));

// 4. Gold: 10 s
cine.play('gold');
for (let i = 0; i < 105; i++) cine.update(0.1);
check('gold fires all jets, tints space, completes at 10 s', !cine.busy && goldOn && events.includes('eruptAll') && events.includes('tint') && events.includes('done:gold'));

// 5. Finish: calls ctx.end
cine.play('finish');
for (let i = 0; i < 20; i++) cine.update(0.1);
check('finish calls ctx.end', !cine.busy && endCalled && events.includes('done:finish'));

cine.dispose();

console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
