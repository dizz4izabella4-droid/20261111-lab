import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

// ---- Minimal DOM / Window / AudioContext stubs ----
function makeEl() {
  const el = {
    style: { setProperty() {} },
    classList: { toggle() {}, add() {}, remove() {} },
    children: [],
    className: '',
    textContent: '',
    innerHTML: '',
    offsetWidth: 0,
    width: 64,
    height: 64,
    appendChild(child) { el.children.push(child); return child; },
    querySelector() { return makeEl(); },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    getContext() {
      return {
        createRadialGradient() { return { addColorStop() {} }; },
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        fillRect() {},
        beginPath() {},
        arc() {},
        stroke() {},
        moveTo() {},
        lineTo() {},
      };
    },
  };
  return el;
}

class FakeParam {
  constructor(v = 0) { this.value = v; this.events = []; }
  setValueAtTime(v, t) { this.value = v; this.events.push(['set', v, t]); }
  setTargetAtTime(v, t, tc) { this.value = v; this.events.push(['target', v, t, tc]); }
  exponentialRampToValueAtTime(v, t) { this.value = v; this.events.push(['exp', v, t]); }
}

class FakeNode {
  constructor(kind, ctx) {
    this.kind = kind;
    this.ctx = ctx;
    this._connects = [];
    this.gain = new FakeParam(1);
    this.frequency = new FakeParam(440);
    this.Q = new FakeParam(1);
    this.pan = new FakeParam(0);
    this.delayTime = new FakeParam(0);
    this.playbackRate = new FakeParam(1);
    this.threshold = new FakeParam(-14);
    this.ratio = new FakeParam(4);
    this.type = 'sine';
    this.loop = false;
    this.buffer = null;
    this.started = false;
    this.stopped = false;
  }
  connect(dest) {
    this._connects.push(dest);
    if (this.ctx) this.ctx._connects.push([this, dest]);
    return dest;
  }
  disconnect() { this._connects.length = 0; }
  start() { this.started = true; }
  stop() { this.stopped = true; }
}

class FakeAudioContext {
  constructor() {
    this.state = 'running';
    this.sampleRate = 44100;
    this.currentTime = 0;
    this._connects = [];
    this._nodes = [];
    this.destination = new FakeNode('destination', this);
  }
  _mk(kind) { const n = new FakeNode(kind, this); this._nodes.push(n); return n; }
  createGain() { return this._mk('gain'); }
  createOscillator() { return this._mk('osc'); }
  createBiquadFilter() { return this._mk('biquad'); }
  createBufferSource() { return this._mk('bufsrc'); }
  createDynamicsCompressor() { return this._mk('comp'); }
  createStereoPanner() { return this._mk('panner'); }
  createDelay() { return this._mk('delay'); }
  createBuffer(ch, len, sr) {
    return {
      numberOfChannels: ch,
      length: len,
      sampleRate: sr,
      duration: len / sr,
      getChannelData() { return new Float32Array(len); },
    };
  }
  decodeAudioData(ab, res) {
    res({ numberOfChannels: 1, length: 44100, sampleRate: 44100, duration: 1 });
  }
  resume() { this.state = 'running'; return Promise.resolve(); }
}

const hudEl = makeEl();
globalThis.window = {
  AudioContext: FakeAudioContext,
  addEventListener() {},
  removeEventListener() {},
};
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.innerWidth = 1280;
globalThis.innerHeight = 720;
globalThis.document = {
  hidden: false,
  getElementById(id) { return id === 'hud' ? hudEl : makeEl(); },
  createElement() { return makeEl(); },
  createElementNS() { return makeEl(); },
  addEventListener() {},
  removeEventListener() {},
};
globalThis.fetch = () => Promise.resolve({
  ok: true,
  arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
});
globalThis.Audio = class {
  constructor() { this.paused = true; this.currentTime = 0; this.duration = 0; }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
};
const _store = new Map();
globalThis.localStorage = {
  getItem(k) { return _store.has(k) ? _store.get(k) : null; },
  setItem(k, v) { _store.set(k, String(v)); },
};

// ---- Import modules under test ----
const { Weapons, LASER, visR } = await import('../../js/weapons.js');
const { AudioSys } = await import('../../js/audio.js');

const results = [];
function record(name, ok, detail = '') {
  results.push(ok);
  console.log(`${name}: ${ok ? 'PASS' : 'FAIL'}${detail ? ' (' + detail + ')' : ''}`);
}

const weapons = new Weapons({
  scene: { add() {}, remove() {} },
  particles: { emit() {} },
  explosions: { spawn() {}, sprite() {} },
  shake: { add() {} },
  input: { rumble() {} },
  targets: { list: [], kill() {} },
  obstacle: () => Infinity,
  audio: null,
});

const player = {
  pos: new THREE.Vector3(0, 0, 0),
  vel: new THREE.Vector3(0, 0, 0),
  quat: new THREE.Quaternion(),
  form: 'cruise',
};

// 1. visR(s) for s = 0, 50, 100, 500
{
  const samples = [0, 50, 100, 500];
  const expected = samples.map((s) => {
    const k = Math.min(1, Math.max(0, s / LASER.taperLen));
    const sm = k * k * (3 - 2 * k);
    return LASER.width * LASER.visScale * (LASER.tipRatio + (1 - LASER.tipRatio) * sm);
  });
  const offBefore = samples.map((s) => visR(s));
  const okOff = !weapons.narrow && offBefore.every((v, i) => Math.abs(v - expected[i]) < 1e-9);

  weapons.setNarrow(true);
  const onVals = samples.map((s) => visR(s));
  const okOn = weapons.narrow && onVals.every((v, i) => Math.abs(v - expected[i] * 0.12) < 1e-9);

  weapons.setNarrow(false);
  const offAfter = samples.map((s) => visR(s));
  const okRestore = !weapons.narrow && offAfter.every((v, i) => Math.abs(v - expected[i]) < 1e-9);

  record('1. visR narrow scaling and restore', okOff && okOn && okRestore);
}

// 2. onBeam callback with power 0.6 (narrow) and 1 (normal)
{
  const calls = [];
  weapons.onBeam = (origin, dir, power) => {
    calls.push({ origin, dir, power, dirLen: dir.length() });
  };
  weapons.lz.state = 'fire';
  weapons.lz.thin = false;
  weapons.lz.t = 2.0;
  weapons.lz.dur = 2.4;
  weapons.lz.power = 1;

  weapons.setNarrow(false);
  weapons.update(0.016, player, null, new THREE.Vector3());

  weapons.setNarrow(true);
  weapons.update(0.016, player, null, new THREE.Vector3());

  weapons.setNarrow(false);
  weapons.onBeam = null;

  const ok = calls.length === 2
    && calls[0].power === 1
    && calls[1].power === 0.6
    && calls[0].origin instanceof THREE.Vector3
    && calls[0].dir instanceof THREE.Vector3
    && Math.abs(calls[0].dirLen - 1) < 1e-6
    && Math.abs(calls[1].dirLen - 1) < 1e-6
    && calls[0].origin === calls[1].origin
    && calls[0].dir === calls[1].dir;
  record('2. onBeam power (1 normal, 0.6 narrow) and reused Vector3s', ok);
}

// 3. Extra prop set hit() on laser line, and no hit after removeProps
{
  let hits = 0;
  const prop = { pos: new THREE.Vector3(0, -2.6, -200), r: 5, alive: true };
  const extraSet = { list: [prop], hit() { hits++; } };

  weapons.addProps(extraSet);
  weapons.lz.state = 'fire';
  weapons.lz.thin = false;
  weapons.lz.t = 2.0;
  weapons.lz.dur = 2.4;
  weapons.lz.power = 1;
  weapons.update(0.016, player, null, new THREE.Vector3());
  const hitsAdded = hits;

  weapons.removeProps(extraSet);
  hits = 0;
  weapons.update(0.016, player, null, new THREE.Vector3());
  const hitsRemoved = hits;

  record('3. addProps/removeProps laser hit detection', hitsAdded === 1 && hitsRemoved === 0, `added=${hitsAdded}, removed=${hitsRemoved}`);
}

// 4. AudioContext routing: engine -> world -> master, voice() -> master
const audio = new AudioSys();
{
  audio.init();
  const worldToMaster = audio.world && audio.world._connects.includes(audio.master);
  const engToWorld = audio.engBus && audio.engBus._connects.includes(audio.world) && !audio.engBus._connects.includes(audio.master);
  const v = audio.voice('audio/radio_line.mp3', 1);
  await v.play();
  const voiceGain = v._src && v._src._connects[0];
  const voiceToMaster = !!(voiceGain && voiceGain._connects.includes(audio.master) && !voiceGain._connects.includes(audio.world));
  record('4. AudioSys routing (engine->world, voice->master)', worldToMaster && engToWorld && voiceToMaster);
}

// 5. urgentBeep scheduling: 10 s at urgency 0 (8-9 beeps), urgency 1 (50-60 beeps)
{
  const countBeeps = (urgency, startT) => {
    const before = audio.ctx._nodes.length;
    audio.urgentBeep(null);
    for (let i = 0; i < 600; i++) {
      audio.ctx.currentTime = startT + i / 60;
      audio.urgentBeep(urgency);
    }
    audio.urgentBeep(null);
    const added = audio.ctx._nodes.slice(before);
    return added.filter((n) => n.kind === 'osc' && n.frequency.value === 1400 && n._connects[0] && n._connects[0]._connects.includes(audio.world)).length;
  };
  const c0 = countBeeps(0, 0);
  const c1 = countBeeps(1, 20);
  const ok = c0 >= 8 && c0 <= 9 && c1 >= 50 && c1 <= 60;
  record('5. urgentBeep scheduling (10s @ u=0 and u=1)', ok, `u0=${c0}, u1=${c1}`);
}

// 6. node --check for all four files
{
  const files = ['weapons.js', 'playerarms.js', 'audio.js', 'bgm.js'];
  let ok = true;
  let failed = '';
  for (const f of files) {
    const p = fileURLToPath(new URL(`../../js/${f}`, import.meta.url));
    try {
      execFileSync(process.execPath, ['--check', p], { stdio: 'pipe' });
    } catch (e) {
      ok = false;
      failed = f;
      break;
    }
  }
  record('6. node --check on all four edited files', ok, failed ? `failed=${failed}` : '4/4');
}

const allPassed = results.every(Boolean);
console.log(`ALL_PASSED=${allPassed}`);
process.exitCode = allPassed ? 0 : 1;
