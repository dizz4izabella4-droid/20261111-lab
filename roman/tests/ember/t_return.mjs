// [EMBER G9] Node verification test for EMBER LINE return sequence.
// Uses real `three` package with fake DOM, radio, audio, fetch, and virtual timers.
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import * as THREE from 'three';

// ---- Fake virtual-clock timers (so EndCard fadeIn/hold/fadeOut run deterministically) ----
const realSetTimeout = globalThis.setTimeout;
let vNowMs = 0;
let nextTimerId = 1;
const timerQueue = new Map();

function vSetTimeout(fn, delayMs = 0) {
  const id = nextTimerId++;
  timerQueue.set(id, { at: vNowMs + Math.max(0, Number(delayMs) || 0), fn });
  return id;
}
function vClearTimeout(id) {
  timerQueue.delete(id);
}
function advanceTimers(dtSec) {
  vNowMs += dtSec * 1000;
  let fired = true;
  while (fired) {
    fired = false;
    for (const [id, entry] of Array.from(timerQueue.entries())) {
      if (entry.at <= vNowMs + 1e-6) {
        timerQueue.delete(id);
        entry.fn();
        fired = true;
      }
    }
  }
}
function resetTimers() {
  vNowMs = 0;
  timerQueue.clear();
}

// ---- Minimal Fake DOM ----
class FakeClassList {
  constructor() { this._set = new Set(); }
  add(...names) { for (const n of names) this._set.add(n); }
  remove(...names) { for (const n of names) this._set.delete(n); }
  contains(n) { return this._set.has(n); }
  toggle(n, force) {
    const on = force === undefined ? !this._set.has(n) : !!force;
    if (on) this._set.add(n); else this._set.delete(n);
    return on;
  }
}

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag || 'div').toUpperCase();
    this.id = '';
    this.className = '';
    this.textContent = '';
    this.style = { cssText: '', opacity: '0', display: '', transition: '' };
    this.classList = new FakeClassList();
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.offsetWidth = 100;
    this._listeners = new Map();
  }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  removeChild(child) {
    const i = this.children.indexOf(child);
    if (i >= 0) { this.children.splice(i, 1); child.parentNode = null; }
    return child;
  }
  addEventListener(ev, fn) {
    if (!this._listeners.has(ev)) this._listeners.set(ev, new Set());
    this._listeners.get(ev).add(fn);
  }
  removeEventListener(ev, fn) {
    if (this._listeners.has(ev)) this._listeners.get(ev).delete(fn);
  }
  getContext() { return null; }
}

function findById(node, id) {
  if (!node) return null;
  if (node.id === id) return node;
  for (const c of node.children) {
    const f = findById(c, id);
    if (f) return f;
  }
  return null;
}

function findByClass(node, cls) {
  if (!node) return null;
  if (node.classList.contains(cls) || (node.className && node.className.split(/\s+/).includes(cls))) return node;
  for (const c of node.children) {
    const f = findByClass(c, cls);
    if (f) return f;
  }
  return null;
}

const fakeHead = new FakeElement('head');
const fakeBody = new FakeElement('body');
const fakeRoot = new FakeElement('html');
fakeRoot.appendChild(fakeHead);
fakeRoot.appendChild(fakeBody);

globalThis.document = {
  head: fakeHead,
  body: fakeBody,
  createElement: (tag) => new FakeElement(tag),
  getElementById: (id) => findById(fakeRoot, id),
  querySelector: (sel) => (sel && sel.startsWith('.') ? findByClass(fakeRoot, sel.slice(1)) : null),
};
globalThis.window = {
  devicePixelRatio: 1,
  addEventListener() {},
  removeEventListener() {},
};

// Fake fetch serving ember_lines.json from disk
const linesJsonPath = new URL('../../conversation/ember_lines.json', import.meta.url);
const linesJsonText = fs.readFileSync(linesJsonPath, 'utf8');
globalThis.fetch = async (url) => {
  if (String(url).includes('ember_lines.json')) {
    return { ok: true, json: async () => JSON.parse(linesJsonText), text: async () => linesJsonText };
  }
  throw new Error('Unexpected fetch in t_return.mjs: ' + url);
};

// Install virtual timers before importing modules
globalThis.setTimeout = vSetTimeout;
globalThis.clearTimeout = vClearTimeout;

const { EmberLine, EMBER } = await import('../../js/ember/ember_line.js');
const { ReturnFx } = await import('../../js/ember/return_fx.js');

function makeFakeRadio() {
  const spoken = [];
  let busyRem = 0;
  return {
    spoken,
    busy: () => busyRem > 0,
    external(line) {
      spoken.push(line);
      busyRem = 3.0; // simulate 3 s subtitle display
      return true;
    },
    textOnly() {},
    clear() { busyRem = 0; },
    step(dt) { if (busyRem > 0) busyRem = Math.max(0, busyRem - dt); },
  };
}

function makeFakeAudio() {
  return {
    ctx: null,
    world: null,
    signals: [],
    stopped: 0,
    muteWorld() {},
    signal(v) { this.signals.push(v); },
    signalStop() { this.stopped++; },
    urgentBeep() {},
    explosion() {},
  };
}

async function runEnding(seeOff) {
  resetTimers();
  const scene = new THREE.Scene();
  const base = new THREE.Vector3(120000, 0, 0);
  const player = {
    pos: new THREE.Vector3(EMBER.ring[0], EMBER.ring[1], EMBER.ring[2]).add(base),
    vel: new THREE.Vector3(0, 0, 100),
    quat: new THREE.Quaternion(),
    angVel: new THREE.Vector3(),
  };
  const radio = makeFakeRadio();
  const audio = makeFakeAudio();
  const bgm = { hold() {}, fadeTo() {} };
  const weapons = { setNarrow() {} };
  const hostiles = { swarm: [], wardens: [], propList: [], swGroups: [], setActive() {}, lightsOn() {} };
  const propMux = { add() {}, remove() {} };
  const descent = { phase: 'off', nav: { i: 0 } };
  let toEpisodesCount = 0;
  const stage = {
    W: null,
    mood: null,
    setReturnMood(m) { this.mood = m; },
    getSunState(out) {
      out.dir.set(-0.55, seeOff ? 0.22 : 0.12, -0.80).normalize();
      out.sunCol.setHex(seeOff ? 0xffb86c : 0x88a4c2);
      return out;
    },
  };

  const ember = new EmberLine({
    scene,
    player,
    radio,
    audio,
    bgm,
    weapons,
    hostiles,
    propMux,
    descent,
    explosions: { spawn() {} },
    shake: { add() {} },
    pc: true,
    playerR: 6.5,
    mode: () => 'flight',
    toEpisodes: () => { toEpisodesCount++; },
  });

  // Wait for constructor async imports (lines + real AutoFlight/RepairDrones/CloudWall/EndCard)
  await new Promise((r) => realSetTimeout(r, 40));

  ember.begin();
  ember.arrived({ base, stage });
  ember._startReturn(seeOff);

  const cam = new THREE.PerspectiveCamera(72, 16 / 9, 0.5, 40000);
  const dt = 1 / 60;
  const maxSteps = Math.ceil(90 / dt);

  let returnReportCount = 0;
  let seeoffEverExisted = false;
  let cardShownAt = -1;
  let toEpisodesAt = -1;
  let camAllTrueBeforeCard = true;
  let framesBeforeCard = 0;

  for (let step = 0; step < maxSteps; step++) {
    radio.step(dt);
    ember.update(dt, '');
    const placed = ember.camera(cam, dt);
    if (!ember.card) {
      framesBeforeCard++;
      if (!placed) camAllTrueBeforeCard = false;
    } else if (cardShownAt < 0) {
      cardShownAt = (step + 1) * dt;
    }

    if (ember.drones && ember.drones.list.some((d) => d.id === 'seeoff')) {
      seeoffEverExisted = true;
    }

    advanceTimers(dt);

    if (toEpisodesCount > 0 && toEpisodesAt < 0) {
      toEpisodesAt = (step + 1) * dt;
      // Step a few extra frames to ensure toEpisodes is not called a second time
      for (let k = 0; k < 30; k++) {
        radio.step(dt);
        ember.update(dt, '');
        advanceTimers(dt);
      }
      break;
    }
  }

  for (const l of radio.spoken) {
    if (l.ja === '住民数、ゼロ。対応不要。') returnReportCount++;
  }

  ember.stop();
  const camAfterStop = ember.camera(cam, dt);

  return {
    returnReportCount,
    toEpisodesCount,
    seeoffEverExisted,
    cardShownAt,
    toEpisodesAt,
    camAllTrueBeforeCard,
    framesBeforeCard,
    camAfterStop,
  };
}

const kept = await runEnding(true);
const destroyed = await runEnding(false);

// Check (1): ring kept
const pass1 = kept.returnReportCount === 1 && kept.toEpisodesCount === 1 && kept.toEpisodesAt > 0 && kept.toEpisodesAt <= 90;
console.log(`${pass1 ? 'PASS' : 'FAIL'} (1) ring kept: return_report=${kept.returnReportCount}, toEpisodes=${kept.toEpisodesCount}, cardAt=${kept.cardShownAt.toFixed(2)}s, doneAt=${kept.toEpisodesAt.toFixed(2)}s`);

// Check (2): ring destroyed
const pass2 = destroyed.returnReportCount === 1 && destroyed.toEpisodesCount === 1 && destroyed.toEpisodesAt > 0 && destroyed.toEpisodesAt <= 90 && !destroyed.seeoffEverExisted;
console.log(`${pass2 ? 'PASS' : 'FAIL'} (2) ring destroyed: return_report=${destroyed.returnReportCount}, toEpisodes=${destroyed.toEpisodesCount}, seeoffEverExisted=${destroyed.seeoffEverExisted}, cardAt=${destroyed.cardShownAt.toFixed(2)}s, doneAt=${destroyed.toEpisodesAt.toFixed(2)}s`);

// Check (3): destroyed ending reaches the end card later than kept ending
const pass3 = kept.cardShownAt > 0 && destroyed.cardShownAt > kept.cardShownAt;
console.log(`${pass3 ? 'PASS' : 'FAIL'} (3) end card timing: kept=${kept.cardShownAt.toFixed(2)}s < destroyed=${destroyed.cardShownAt.toFixed(2)}s`);

// Check (4): camera(cam, dt) true on every frame of return before end card and false after stop()
const pass4 = kept.framesBeforeCard > 0 && kept.camAllTrueBeforeCard && !kept.camAfterStop &&
              destroyed.framesBeforeCard > 0 && destroyed.camAllTrueBeforeCard && !destroyed.camAfterStop;
console.log(`${pass4 ? 'PASS' : 'FAIL'} (4) camera(cam, dt): keptBefore=${kept.camAllTrueBeforeCard} (${kept.framesBeforeCard}f), afterStop=${kept.camAfterStop}, destroyedBefore=${destroyed.camAllTrueBeforeCard} (${destroyed.framesBeforeCard}f), afterStop=${destroyed.camAfterStop}`);

// Check (5): 600 frames of ReturnFx.update run in under 50 ms total on PC settings
const fxGroup = new THREE.Group();
const fx = new ReturnFx(fxGroup, { pc: true, seeOff: true, audio: null });
const pl = new THREE.Vector3(100, 900, -2500);
const camL = new THREE.Vector3(60, 910, -2540);
const quat = new THREE.Quaternion();
const fxState = { pl, quat, camLocal: camL, stage: null, external: true, t: 0 };
// Warm up 5 frames
for (let i = 0; i < 5; i++) fx.update(1 / 60, fxState);
const t0 = performance.now();
for (let i = 0; i < 600; i++) {
  pl.y = 780 + (i / 600) * 1500;
  pl.z = -3400 + (i / 600) * 6000;
  camL.set(pl.x - 35, pl.y + 10, pl.z - 40);
  fxState.t = i / 60;
  fx.update(1 / 60, fxState);
}
const elapsedMs = performance.now() - t0;
fx.dispose();
const pass5 = elapsedMs < 50;
console.log(`${pass5 ? 'PASS' : 'FAIL'} (5) ReturnFx 600 frames PC update: ${elapsedMs.toFixed(2)} ms (< 50 ms)`);

const allPassed = pass1 && pass2 && pass3 && pass4 && pass5;
console.log(`ALL_PASSED=${allPassed}`);
