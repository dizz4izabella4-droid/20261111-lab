// Headless verification test for TASK G41 (Tutorial rebuild & TutTargets).
// Prints "ok N" or "FAIL N reason" for N = 1..6; final line is ALL_PASSED=true|false.
import * as THREE from 'three';

// ---- Minimal DOM / Window / Storage stubs (same pattern as tests/ember/t_g3.mjs) ----
function makeEl() {
  const el = {
    style: { setProperty() {} },
    dataset: {},
    classList: {
      _set: new Set(),
      toggle(k, v) { if (v === undefined) { if (this._set.has(k)) this._set.delete(k); else this._set.add(k); } else if (v) this._set.add(k); else this._set.delete(k); },
      add(k) { this._set.add(k); },
      remove(k) { this._set.delete(k); },
      contains(k) { return this._set.has(k); },
    },
    children: [],
    className: '',
    textContent: '',
    innerHTML: '',
    firstChild: { textContent: '' },
    appendChild(child) { el.children.push(child); return child; },
    querySelector() { return makeEl(); },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
  };
  return el;
}

const hudEl = makeEl();
globalThis.window = {
  addEventListener() {},
  removeEventListener() {},
};
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.document = {
  hidden: false,
  body: makeEl(),
  getElementById(id) { return id === 'hud' ? hudEl : makeEl(); },
  createElement() { return makeEl(); },
  createElementNS() { return makeEl(); },
  addEventListener() {},
  removeEventListener() {},
};
globalThis.fetch = () => Promise.resolve({
  ok: true,
  json: () => Promise.resolve({}),
});
const _store = new Map();
globalThis.localStorage = {
  getItem(k) { return _store.has(k) ? _store.get(k) : null; },
  setItem(k, v) { _store.set(k, String(v)); },
};

// ---- Import modules under test ----
const { TutTargets } = await import('../../js/tut_targets.js');
const { Tutorial, COURSES } = await import('../../js/tutorial.js');
const { DEFAULT_KEYS } = await import('../../js/keys.js');

const results = [];
function report(n, ok, reason = '') {
  results.push(ok);
  if (ok) console.log(`ok ${n}`);
  else console.log(`FAIL ${n} ${reason}`);
}

function makeTutorialContext(tutTargets) {
  const player = {
    pos: new THREE.Vector3(0, 520, 900),
    vel: new THREE.Vector3(0, 0, 0),
    prevVel: new THREE.Vector3(0, 0, 0),
    quat: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI),
    form: 'cruise',
    throttle: 0.65,
    boosting: false,
    xf: null,
    cdodge: null,
    roll: null,
    events: [],
    reset() {
      this.vel.set(0, 0, 0);
      this.prevVel.set(0, 0, 0);
      this.xf = null;
      this.events = [];
    },
  };
  const S = { stick: null, stickCd: 0, pPrev: new THREE.Vector3(), rangeLast: new THREE.Vector3() };
  const weapons = {
    unlimited: false,
    lzLock: false,
    lzThinOnly: false,
    lz: { state: 'idle', thin: false, full: false },
    ms: [],
    mslCool: 0,
    reset() {},
  };
  const arms = { bl: null, nd: [], orbs: [], reset() {} };
  const input = {
    km: { ...DEFAULT_KEYS },
    pad: null,
    padActive: false,
    gpHit: {},
    hit() { return false; },
  };
  const radio = { clear() {}, say() { return true; }, busy() { return false; }, cool: {} };
  const audio = { beep() {} };
  return {
    S,
    player,
    weapons,
    arms,
    input,
    radio,
    audio,
    lines: {},
    tgt: tutTargets,
    range: () => ({ restoreAll() {} }),
    finish() {},
  };
}

// ---- Check 1: Course step lists match section 3 in exact order ----
{
  const expected = {
    of: ['tof_fly', 'tof_boost', 'tof_evade', 'tof_msl', 'tof_lz_thin', 'tof_lz_thick', 'tof_end', 'tut_xform'],
    af: ['tut_xform', 'taf_move', 'taf_qb', 'taf_turn', 'taf_kick', 'taf_land', 'taf_needle', 'taf_orb', 'taf_blade', 'taf_end'],
    both: [
      'tof_fly', 'tof_boost', 'tof_evade', 'tof_msl', 'tof_lz_thin', 'tof_lz_thick', 'tof_end',
      'tut_xform',
      'taf_move', 'taf_qb', 'taf_turn', 'taf_kick', 'taf_land', 'taf_needle', 'taf_orb', 'taf_blade', 'taf_end',
    ],
  };
  let ok = true;
  let reason = '';
  for (const cid of ['of', 'af', 'both']) {
    const got = (COURSES[cid] || []).map((s) => s && s.key);
    const exp = expected[cid];
    if (got.length !== exp.length || got.some((k, i) => k !== exp[i])) {
      ok = false;
      reason = `${cid}: expected [${exp.join(',')}], got [${got.join(',')}]`;
      break;
    }
  }
  report(1, ok, reason);
}

// ---- Check 2: Every step has rows, demo, check; every row resolves for pc, pad, touch ----
{
  const scene = new THREE.Scene();
  const tutTargets = new TutTargets(scene, 'high');
  const ctx = makeTutorialContext(tutTargets);
  const tut = new Tutorial(ctx);
  let ok = true;
  let reason = '';
  const seen = new Set();
  outer: for (const cid of ['of', 'af', 'both']) {
    for (const st of COURSES[cid]) {
      if (seen.has(st.key)) continue;
      seen.add(st.key);
      if (!Array.isArray(st.rows) || st.rows.length === 0) {
        ok = false; reason = `${st.key} missing rows`; break outer;
      }
      if (typeof st.demo !== 'function') {
        ok = false; reason = `${st.key} missing demo()`; break outer;
      }
      if (typeof st.check !== 'function') {
        ok = false; reason = `${st.key} missing check()`; break outer;
      }
      for (const [act] of st.rows) {
        for (const dev of ['pc', 'pad', 'touch']) {
          const txt = tut.keyText(act, dev, st.form);
          if (typeof txt !== 'string' || txt.trim().length === 0) {
            ok = false;
            reason = `${st.key} row "${act}" empty for ${dev}`;
            break outer;
          }
        }
      }
    }
  }
  report(2, ok, reason);
}

// ---- Check 3: Weapon step spawn counts and lock-cone check ----
{
  const scene = new THREE.Scene();
  const tutTargets = new TutTargets(scene, 'high');
  const ctx = makeTutorialContext(tutTargets);
  const tut = new Tutorial(ctx);
  const expectedWeaponSteps = {
    tof_msl: { count: 8, maxConeDeg: 40 },
    tof_lz_thin: { count: 3 },
    tof_lz_thick: { count: 6 },
    taf_needle: { count: 10 },
    taf_orb: { count: 3 },
    taf_blade: { count: 1 },
  };
  let ok = true;
  let reason = '';
  const stepMap = new Map(COURSES.both.map((s) => [s.key, s]));
  for (const [key, spec] of Object.entries(expectedWeaponSteps)) {
    const st = stepMap.get(key);
    if (!st || typeof st.spawn !== 'function') {
      ok = false; reason = `${key} missing spawn()`; break;
    }
    tut.place(st);
    const n = tutTargets.list.length;
    if (n !== spec.count) {
      ok = false; reason = `${key}: expected ${spec.count} targets, got ${n}`; break;
    }
    if (spec.maxConeDeg !== undefined) {
      const origin = ctx.player.pos;
      const fwd = tut.fwd().clone().normalize();
      for (let i = 0; i < tutTargets.list.length; i++) {
        const dir = tutTargets.list[i].pos.clone().sub(origin).normalize();
        const deg = (fwd.angleTo(dir) * 180) / Math.PI;
        if (deg > spec.maxConeDeg) {
          ok = false;
          reason = `${key} target #${i} at ${deg.toFixed(1)} deg > ${spec.maxConeDeg} deg cone`;
          break;
        }
      }
      if (!ok) break;
    }
  }
  report(3, ok, reason);
}

// ---- Check 4: tgtAll routing sends t.tut === true to TutTargets.kill ----
{
  const scene = new THREE.Scene();
  const tutTargets = new TutTargets(scene, 'high');
  tutTargets.spawn('static', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), { count: 1 });
  const t = tutTargets.list[0];
  let regularKilled = false;
  let tutKilled = false;
  const origKill = tutTargets.kill.bind(tutTargets);
  tutTargets.kill = (x) => { tutKilled = true; origKill(x); };

  const targets = { list: [], kill() { regularKilled = true; } };
  const tgtAll = {
    get list() { return targets.list.concat(tutTargets.list); },
    kill: (x) => (x.tut ? tutTargets.kill(x) : targets.kill(x)),
  };

  const inList = tgtAll.list.includes(t);
  tgtAll.kill(t);
  const ok = inList && t.tut === true && tutKilled && !regularKilled && !t.alive;
  report(4, ok, ok ? '' : `inList=${inList} tutKilled=${tutKilled} regularKilled=${regularKilled} alive=${t.alive}`);
}

// ---- Check 5: clear() leaves list.length === 0 and group.children.length === 0 ----
{
  const scene = new THREE.Scene();
  const tutTargets = new TutTargets(scene, 'high');
  tutTargets.spawn('swarm', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), { count: 10 });
  tutTargets.clear();
  const ok = tutTargets.list.length === 0 && tutTargets.group.children.length === 0;
  report(5, ok, ok ? '' : `list=${tutTargets.list.length} groupChildren=${tutTargets.group.children.length}`);
}

// ---- Check 6: 600 calls of TutTargets.update(1/60) with 10 targets < 30 ms ----
{
  const scene = new THREE.Scene();
  const tutTargets = new TutTargets(scene, 'high');
  tutTargets.spawn('swarm', new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1), { count: 10 });
  // Warm up JIT slightly
  tutTargets.update(1 / 60);
  const t0 = performance.now();
  for (let i = 0; i < 600; i++) tutTargets.update(1 / 60);
  const elapsed = performance.now() - t0;
  const ok = elapsed < 30;
  report(6, ok, ok ? '' : `took ${elapsed.toFixed(2)} ms (>= 30 ms)`);
}

const allPassed = results.every(Boolean);
console.log(`ALL_PASSED=${allPassed}`);
process.exitCode = allPassed ? 0 : 1;
