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
const { LOCK_STEP } = await import('../../js/weapons.js');
const results = [];
const rec = (n, ok, d = '') => { results.push(ok); console.log(`${n}: ${ok ? 'PASS' : 'FAIL'} ${d}`); };
// [2026-12-19] 長押しでロック・離してロックの数だけ発射（本人「ミサイルも長押ししてロックオンして、ロックオンした数発射する仕様に」）
function mk(targets) {
  const w = new Weapons({ scene: { add() {}, remove() {} }, particles: { emit() {} }, explosions: { spawn() {}, sprite() {} }, shake: { add() {} },
    input: { rumble() {}, }, targets: { list: targets, kill(t) { t.alive = false; } }, obstacle: () => Infinity, audio: null });
  w.unlimited = true; w.wset = 'B';
  const player = { pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(0, 0, -200), quat: new THREE.Quaternion(), form: 'cruise' };
  return { w, player };
}
const T = (x, y, z, hp) => ({ pos: new THREE.Vector3(x, y, z), r: 20, alive: true, hp });
const hold = (w, p, sec) => { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) w.update(1 / 60, p, { msl: i === 0, mslHeld: true }, new THREE.Vector3()); };
const release = (w, p, frames = 30) => { for (let i = 0; i < frames; i++) w.update(1 / 60, p, { msl: false, mslHeld: false }, new THREE.Vector3()); };
const flying = (w) => w.ms.filter((m) => m.on).length + w.pending.length;
{ // 1. 5体を1秒押してロック、離すと5発
  const tg = [0, 1, 2, 3, 4].map((i) => T(-400 + i * 200, 0, -2500));
  const { w, player } = mk(tg); hold(w, player, 1.0);
  const n = w.lockTotal, u = w.locks.length; release(w, player);
  rec('1. 5体：ロック5・離すと5発', n === 5 && u === 5 && flying(w) === 5, `lock=${n} uniq=${u} fired=${flying(w)} cool=${w.mslCool.toFixed(2)}`);
}
{ // 2. 硬い敵（hp30＝4発分）は重ねてロック
  const tg = [T(0, 0, -2000, 30)]; const { w, player } = mk(tg); hold(w, player, 1.0);
  rec('2. 硬い敵は1体に4つ重ねる', w.lockN.get(tg[0]) === 4 && w.lockTotal === 4, `n=${w.lockN.get(tg[0])}`);
}
{ // 3. 何もいないところで押して離すと撃たない
  const { w, player } = mk([]); hold(w, player, 0.5); release(w, player);
  rec('3. ロック0なら撃たない', flying(w) === 0 && w.mslCool <= 0, `fired=${flying(w)}`);
}
{ // 4. 短く押す（1コマ）と1つロックして1発
  const tg = [T(0, 0, -1500), T(300, 0, -1500)]; const { w, player } = mk(tg);
  w.update(1 / 60, player, { msl: true, mslHeld: true }, new THREE.Vector3()); release(w, player);
  rec('4. 短く押すと1発', flying(w) === 1, `fired=${flying(w)}`);
}
{ // 5. 円すいの外・後ろ・遠すぎる敵はロックしない
  const tg = [T(0, 0, 2000), T(3000, 0, -500), T(0, 0, -9000)]; const { w, player } = mk(tg); hold(w, player, 1.0);
  rec('5. 円すいの外はロックしない', w.lockTotal === 0, `lock=${w.lockTotal}`);
}
{ // 6. 多いときは上限（MISSILE.lockMax）で止まる。1つずつ LOCK_STEP 秒ごと
  const tg = []; for (let i = 0; i < 40; i++) tg.push(T((i % 8 - 4) * 120, (Math.floor(i / 8) - 2) * 120, -2500));
  const { w, player } = mk(tg); hold(w, player, 0.35); const mid = w.lockTotal; hold(w, player, 3.0);
  rec('6. 上限で止まる・ゆっくり増える', w.lockTotal === MISSILE.lockMax && mid >= 3 && mid <= 6, `0.35秒で ${mid}、最後 ${w.lockTotal}／上限 ${MISSILE.lockMax}`);
}
{ // 7. ロックした敵が倒れたら外れる
  const tg = [T(0, 0, -2000), T(200, 0, -2000)]; const { w, player } = mk(tg); hold(w, player, 0.5);
  tg[0].alive = false; w.update(1 / 60, player, { msl: false, mslHeld: true }, new THREE.Vector3());
  rec('7. 倒れた敵のロックは外れる', w.lockTotal === 1 && !w.locks.includes(tg[0]), `lock=${w.lockTotal}`);
}
{ // 8. 撃ったあとは冷却。冷却中に押してもロックしない
  const tg = [T(0, 0, -2500)]; const { w, player } = mk(tg); hold(w, player, 0.3); release(w, player, 2);
  const c = w.mslCool; hold(w, player, 0.2);
  rec('8. 冷却中はロックしない', c > 1 && w.lockTotal === 0, `cool=${c.toFixed(2)} lock=${w.lockTotal}`);
}
console.log(`ALL_PASSED=${results.every(Boolean)}`);
