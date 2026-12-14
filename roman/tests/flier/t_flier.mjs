import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Headless Node 22 browser stubs (must be installed BEFORE dynamic imports so
// quality.js evaluates matchMedia / location / localStorage cleanly).
// ---------------------------------------------------------------------------
function makeNoopCtx2D() {
  const grad = { addColorStop() {} };
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    fillRect() {},
    strokeRect() {},
    clearRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    rect() {},
    fill() {},
    stroke() {},
    clip() {},
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    setLineDash() {},
    fillText() {},
    strokeText() {},
    drawImage() {},
    createLinearGradient() { return grad; },
    createRadialGradient() { return grad; },
    getImageData(x, y, w, h) {
      return { data: new Uint8ClampedArray(Math.max(1, (w || 1) * (h || 1) * 4)) };
    },
    putImageData() {},
  };
}

function makeStubElement(tag) {
  return {
    tagName: String(tag || '').toUpperCase(),
    width: 256,
    height: 256,
    style: {},
    getContext() { return makeNoopCtx2D(); },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
  };
}

globalThis.document = {
  createElement(tag) { return makeStubElement(tag); },
  createElementNS(_ns, tag) { return makeStubElement(tag); },
};

globalThis.location = { search: '?q=high' };

const _storage = new Map();
globalThis.localStorage = {
  getItem(k) { return _storage.has(k) ? _storage.get(k) : null; },
  setItem(k, v) { _storage.set(k, String(v)); },
  removeItem(k) { _storage.delete(k); },
  clear() { _storage.clear(); },
};

globalThis.matchMedia = () => ({
  matches: false,
  media: '(pointer: coarse)',
  addEventListener() {},
  removeEventListener() {},
});

// Dynamic imports after stubs are active
const { buildFlier, poseFlier, attachFlier, setShownForm } = await import('../../js/flier.js');
const { buildMobileSuit } = await import('../../js/ms.js');

const textures = {
  fighter: {
    map: new THREE.Texture(),
    bump: new THREE.Texture(),
    rough: new THREE.Texture(),
  },
};

function countStats(root) {
  let meshes = 0;
  let triangles = 0;
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    meshes += 1;
    const g = obj.geometry;
    if (!g) return;
    if (g.index) {
      triangles += g.index.count / 3;
    } else if (g.attributes && g.attributes.position) {
      triangles += g.attributes.position.count / 3;
    }
  });
  return { meshes, triangles };
}

function isDescendant(ancestor, node) {
  let cur = node;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Test 1: buildFlier for 'lead', 'two', 'three'
// ---------------------------------------------------------------------------
globalThis.location.search = '?q=high';
const flLead = buildFlier(textures, 'lead');
const flTwo = buildFlier(textures, 'two');
const flThree = buildFlier(textures, 'three');

assert.ok(flLead instanceof THREE.Group, 'lead must return THREE.Group');
assert.ok(flTwo instanceof THREE.Group, 'two must return THREE.Group');
assert.ok(flThree instanceof THREE.Group, 'three must return THREE.Group');

// ---------------------------------------------------------------------------
// Test 2: Bounding box of 'lead'
// ---------------------------------------------------------------------------
flLead.updateMatrixWorld(true);
const box = new THREE.Box3().setFromObject(flLead);
const size = new THREE.Vector3();
box.getSize(size);

assert.ok(size.z >= 18 && size.z <= 20, `length Z out of range [18,20]: ${size.z.toFixed(3)}`);
assert.ok(size.x >= 12.5 && size.x <= 14.5, `wingspan X out of range [12.5,14.5]: ${size.x.toFixed(3)}`);
assert.ok(size.y >= 4 && size.y <= 6, `height Y out of range [4,6]: ${size.y.toFixed(3)}`);
assert.ok(box.min.z < 0, `nose (min Z) must be negative, got ${box.min.z.toFixed(3)}`);

// ---------------------------------------------------------------------------
// Test 3: userData.nozzles.main
// ---------------------------------------------------------------------------
const mainNozzles = flLead.userData.nozzles && flLead.userData.nozzles.main;
assert.ok(Array.isArray(mainNozzles), 'userData.nozzles.main must be an array');
assert.equal(mainNozzles.length, 2, 'must have exactly 2 main nozzles');
const wp = new THREE.Vector3();
for (let i = 0; i < mainNozzles.length; i++) {
  const n = mainNozzles[i];
  assert.ok(n instanceof THREE.Group, `nozzle[${i}] must be THREE.Group`);
  assert.ok(n.userData.plume, `nozzle[${i}] must have userData.plume`);
  assert.ok(typeof n.userData.r === 'number' && n.userData.r > 0, `nozzle[${i}] must have positive userData.r`);
  n.getWorldPosition(wp);
  assert.ok(wp.z > 6, `nozzle[${i}] z must be > 6, got ${wp.z.toFixed(3)}`);
}

// ---------------------------------------------------------------------------
// Test 4: userData.muzzle
// ---------------------------------------------------------------------------
const muzzle = flLead.userData.muzzle;
assert.ok(muzzle instanceof THREE.Object3D, 'userData.muzzle must be a THREE.Object3D');
assert.ok(isDescendant(flLead, muzzle), 'userData.muzzle must be a descendant of flier');

// ---------------------------------------------------------------------------
// Test 5: attachFlier & setShownForm + robot userData preservation
// ---------------------------------------------------------------------------
const msRoot = buildMobileSuit(textures, 'lead');
const keysBefore = Object.keys(msRoot.userData).sort();

attachFlier(msRoot, flLead);
assert.equal(flLead.visible, false, 'flier must start hidden after attachFlier');
assert.equal(msRoot.userData.flier, flLead, 'msRoot.userData.flier must store the flier');

const keysAfter = Object.keys(msRoot.userData).filter((k) => k !== 'flier').sort();
assert.deepEqual(keysAfter, keysBefore, 'msRoot.userData keys must be unchanged except added flier');

setShownForm(msRoot, 'cruise');
assert.equal(flLead.visible, true, 'flier must be visible in cruise form');
for (const child of msRoot.children) {
  if (child !== flLead) {
    assert.equal(child.visible, false, 'non-flier children must be hidden in cruise form');
  }
}

setShownForm(msRoot, 'ms');
assert.equal(flLead.visible, false, 'flier must be hidden in ms form');
for (const child of msRoot.children) {
  if (child !== flLead) {
    assert.equal(child.visible, true, 'non-flier children must be visible in ms form');
  }
}

// ---------------------------------------------------------------------------
// Test 6 & Test 8: poseFlier 600 frames + limp mode + performance < 50 ms
// ---------------------------------------------------------------------------
const dt = 1 / 60;
const angVel = { x: 0, y: 0, z: 0 };
const st = { mode: 'fly', angVel, boost: false, brake: false, throttle: 0.5, speed: 180 };

const t0 = performance.now();
for (let f = 0; f < 600; f++) {
  angVel.x = Math.sin(f * 0.05) * 1.4;
  angVel.y = Math.cos(f * 0.04) * 1.2;
  angVel.z = Math.sin(f * 0.07) * 1.8;
  st.boost = (f % 120) < 30;
  st.brake = (f % 120) >= 60 && (f % 120) < 90;
  st.throttle = 0.2 + 0.8 * ((f % 60) / 60);
  st.speed = 120 + (f % 100) * 3;
  poseFlier(flLead, dt, st);
}
const elapsedMs = performance.now() - t0;
assert.ok(elapsedMs < 50, `poseFlier 600 frames took ${elapsedMs.toFixed(2)} ms (limit: 50 ms)`);

// Limp mode check: both plumes must be invisible
poseFlier(flLead, dt, { mode: 'limp', angVel: { x: 0, y: 0, z: 0 }, boost: false, brake: false, throttle: 0, speed: 0 });
for (let i = 0; i < mainNozzles.length; i++) {
  assert.equal(mainNozzles[i].userData.plume.visible, false, `nozzle[${i}] plume must be invisible in limp mode`);
}

// ---------------------------------------------------------------------------
// Test 7: PC (?q=high) and Lite (?q=mid) draw-call and triangle budgets
// ---------------------------------------------------------------------------
globalThis.location.search = '?q=high';
const flPC = buildFlier(textures, 'lead');
const pcStats = countStats(flPC);
assert.ok(pcStats.meshes <= 12, `PC draw calls exceeded 12: ${pcStats.meshes}`);
assert.ok(pcStats.triangles <= 40000, `PC triangles exceeded 40000: ${pcStats.triangles}`);

globalThis.location.search = '?q=mid';
const flLite = buildFlier(textures, 'lead');
const liteStats = countStats(flLite);
assert.ok(liteStats.meshes <= 8, `Lite draw calls exceeded 8: ${liteStats.meshes}`);
assert.ok(liteStats.triangles <= 12000, `Lite triangles exceeded 12000: ${liteStats.triangles}`);

console.log(
  `PASS t_flier: size=(${size.x.toFixed(2)}, ${size.y.toFixed(2)}, ${size.z.toFixed(2)}) `
  + `PC=(${pcStats.meshes} dc, ${pcStats.triangles} tris) `
  + `Lite=(${liteStats.meshes} dc, ${liteStats.triangles} tris) `
  + `pose600=${elapsedMs.toFixed(2)}ms`
);
console.log('ALL_PASSED=true');
