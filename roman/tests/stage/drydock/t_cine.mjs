// t_cine.mjs — Layer 4 (cine) test for Stage DRYDOCK (NOT RUN)
import { createCine } from '../../../js/stage/drydock/drydock_cine.js';

let passed = true;
function check(name, cond) {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  if (!cond) passed = false;
}

const calls = {
  redOff: 0,
  floodOff: 0,
  floodOn: 0,
  blowout: 0,
  armsOff: 0,
  workersOff: 0,
  defOff: 0,
  burst: 0,
  shake: 0,
};

const cine = createCine({
  world: {
    shipFloodCount: 4,
    setRedLampFactor: () => { calls.redOff++; },
    setAllShipFloodsOff: () => { calls.floodOff++; },
    setShipFloodLamp: () => { calls.floodOn++; },
    blowOutExitPanel: () => { calls.blowout++; },
  },
  arms: { setLightsOut: () => { calls.armsOff++; } },
  workers: { setLightsOut: () => { calls.workersOff++; } },
  defense: { setLightsOut: () => { calls.defOff++; } },
  burst: { emit: () => { calls.burst++; } },
  shake: () => { calls.shake++; },
  explode: () => {},
});

check('cine starts idle', !cine.busy);
cine.play('chase_lights');
cine.update(1.2);
check('chase_lights turns on ship floodlights', calls.floodOn === 4);

cine.play('exit_blowout');
check('exit_blowout blows panel and shakes', calls.blowout === 1 && calls.shake >= 1 && calls.burst >= 1);

cine.play('lights_out');
check('lights_out sets busy', cine.busy);
for (let i = 0; i < 20; i++) cine.update(0.1);
check('lights_out finishes over 1.5s', cine.lightsOutDone && calls.armsOff === 1 && calls.redOff > 0 && calls.floodOff > 0);

console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
