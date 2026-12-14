// t_world.mjs — Layer 2 (world) test for Stage DRYDOCK (NOT RUN)
import * as THREE from 'three';
import { CONFIG } from '../../../js/stage/drydock/drydock_config.js';
import { buildWorld } from '../../../js/stage/drydock/drydock_world.js';

let passed = true;
function check(name, cond) {
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  if (!cond) passed = false;
}

const worldPC = buildWorld(THREE, { pc: true });
check('world group created', worldPC.group && worldPC.group.isGroup);
check('hull_frames has 41 instances', worldPC.group.getObjectByName('hull_frames')?.count === 41);
check('dock_towers has 34 instances', worldPC.group.getObjectByName('dock_towers')?.count === 34);
check('static collider shapes within budget', worldPC.collider.shapeCount > 0 && worldPC.collider.shapeCount < CONFIG.maxColliderShapes);
check('standable surfaces exist', worldPC.standableSurfaces.length > 0);
check('exit panel blowout hides mesh', (() => {
  const ep = worldPC.group.getObjectByName('exit_panel');
  const before = ep && ep.visible;
  worldPC.blowOutExitPanel();
  const after = ep && !ep.visible;
  worldPC.restoreExitPanel();
  return before && after && ep.visible;
})());

// 300m culling check
worldPC.updateColliderCulling(new THREE.Vector3(1800, -1280, 3320));
const farEnabled = worldPC.collider._shapes.filter((s) => s.enabled).length;
worldPC.updateColliderCulling(new THREE.Vector3(0, 0, 0));
const nearEnabled = worldPC.collider._shapes.filter((s) => s.enabled).length;
check('300m culling disables distant shapes', farEnabled < nearEnabled);

worldPC.dispose();

const worldPhone = buildWorld(THREE, { phone: true });
check('phone world builds cleanly', worldPhone.group && worldPhone.collider.shapeCount > 0);
worldPhone.dispose();

console.log(`ALL_PASSED=${passed}`);
if (!passed) process.exitCode = 1;
