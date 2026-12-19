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
const { Weapons, MISSILE } = await import('../../js/weapons.js');
const results = [];
const rec = (n, ok, d = '') => { results.push(ok); console.log(`${n}: ${ok ? 'PASS' : 'FAIL'} ${d}`); };

// 狭い筒（半径 R の円筒、z方向）と、広い空間
const TG = () => { const a = []; for (let i = 0; i < 16; i++) a.push({ pos: new THREE.Vector3((i % 4 - 1.5) * 10, (Math.floor(i / 4) - 1.5) * 10, -3400), r: 5, alive: true }); return a; };
function run(obstacle) {
  const w = new Weapons({ scene: { add() {}, remove() {} }, particles: { emit() {} }, explosions: { spawn() {}, sprite() {} }, shake: { add() {} },
    input: { rumble() {}, }, targets: { list: TG(), kill() {} }, obstacle, audio: null });
  w.unlimited = true;
  const player = { pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(0, 0, -200), quat: new THREE.Quaternion(), form: 'cruise' };
  w.mslCool = 0;
  // [2026-12-19] ミサイルは長押しでロック・離して発射：前方の 16 の的を 1.7 秒押してロックし、離して撃つ（16 発）
  for (let i = 0; i < 102; i++) w.update(1 / 60, player, { msl: i === 0, mslHeld: true }, new THREE.Vector3());
  player.pos.set(0, 0, 0);
  let maxR = 0, wide = null;
  for (let f = 0; f < 90; f++) {
    player.pos.addScaledVector(player.vel, 1 / 60);
    w.update(1 / 60, player, {}, new THREE.Vector3());
    for (const m of w.ms) if (m.on) { maxR = Math.max(maxR, Math.hypot(m.pos.x, m.pos.y)); if (wide == null) wide = m.wide; }
  }
  return { maxR, wide };
}
const R = 30;
const tube = (o, d, L) => { // 円筒 x^2+y^2=R^2 の内側からの距離
  const a = d.x * d.x + d.y * d.y; if (a < 1e-9) return Infinity;
  const b = 2 * (o.x * d.x + o.y * d.y), c = o.x * o.x + o.y * o.y - R * R;
  const t = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a); return t >= 0 ? t : Infinity; };
const open = run(() => Infinity), narrow = run(tube);
rec('1. 広い所は従来どおり大きく開く', open.wide === 1 && open.maxR > 120, `wide=${open.wide} maxR=${open.maxR.toFixed(1)}`);
rec('2. 筒の中は wide が最小近く', narrow.wide != null && narrow.wide <= 0.2, `wide=${narrow.wide}`);
rec('3. 筒の中では1.5秒で横に半径の3倍以上は離れない', narrow.maxR < R * 3, `maxR=${narrow.maxR.toFixed(1)}`);
rec('4. 筒の中の開きは広い所の1/3以下', narrow.maxR < open.maxR / 3);
console.log(`ALL_PASSED=${results.every(Boolean)}`);
