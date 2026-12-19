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
// [2026-12-19] 武器の役割分け（本人「全部行きましょう」）：細いレーザー L1〜L4・拡散 N1〜N4・ホーミング O1〜O2
const { Weapons, MISSILE } = await import('../../js/weapons.js');
const { PlayerArms } = await import('../../js/playerarms.js');
const { LASER_V2, NEEDLE_V2, ORB_V2, NEEDLE } = await import('../../js/tuning.js');
const results = [];
const rec = (n, ok, d = '') => { results.push(ok); console.log(`${n}: ${ok ? 'PASS' : 'FAIL'} ${d}`); };
const V0 = new THREE.Vector3();
function mk(targets) {
  let spawns = 0;
  const explosions = { spawn() { spawns++; }, sprite() {} };
  const w = new Weapons({ scene: { add() {}, remove() {} }, particles: { emit() {} }, explosions, shake: { add() {} },
    input: { rumble() {} }, targets: { list: targets, kill(t) { t.alive = false; } }, obstacle: () => Infinity, audio: null });
  w.unlimited = true; w.wset = 'B'; w.lzLock = false; w.lzThinOnly = false; w.ndTagSec = NEEDLE_V2.tag;
  if (!w.stat) w.stat = makeEl();
  const arms = new PlayerArms({ scene: { add() {}, remove() {} }, targets: { list: targets }, weapons: w, audio: null, shake: { add() {} }, input: { rumble() {} } });
  const player = { pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(0, 0, 0), quat: new THREE.Quaternion(), form: 'ms', boosting: false };
  return { w, arms, player, spawns: () => spawns };
}
const T = (x, y, z, hp) => ({ pos: new THREE.Vector3(x, y, z), r: 20, alive: true, hp });
const step = (o, ctlW, ctlA, sec) => { const n = Math.max(1, Math.round(sec * 60)); for (let i = 0; i < n; i++) { o.arms.update(1 / 60, o.player, ctlA, V0); o.w.update(1 / 60, o.player, ctlW, V0); } };
{ // L1 遠いほど強い
  const o = mk([]); const a = o.w._thinDps(300), b = o.w._thinDps(3000), c = o.w._thinDps(1650);
  rec('L1. 細いレーザー 近24・遠48・中間', a === 24 && b === 48 && c > 24 && c < 48, `${a} ${c.toFixed(1)} ${b}`);
}
{ // L2 1本で2体：LINE ×2
  const tg = [T(0, 0, -1500, 200), T(0, 0, -2600, 200)]; const o = mk(tg); let got = 0; o.w.onLine = (n) => { got = Math.max(got, n); };
  step(o, { laser: true }, null, 0.3);
  rec('L2. 1本で2体貫くと LINE ×2', got === 2, `n=${got}`);
}
{ // L4 長押しでも細いビームは1.1秒出しきる → L3 溜め5秒・当たり予告・撃破数
  const tg = [T(0, 0, -1500, 500), T(0, 0, -3000, 500)]; const o = mk(tg); const L = o.w.lz;   // 細いビームで倒れないよう硬い敵
  step(o, { laser: true }, null, 1.05); const thinStill = L.state === 'fire' && L.thin;
  step(o, { laser: true }, null, 0.15); const charging = L.state === 'charge';
  step(o, { laser: true }, null, 4.7); const notYet = !L.full; const marks = o.w._bmList.length;
  step(o, { laser: true }, null, 0.4); const full = L.full;
  let tally = 0; o.w.onBeamTally = (n) => { tally = n; };
  step(o, { laser: false }, null, 3.0);
  rec('L4. 1.05秒でも細いビームのまま、1.2秒で溜め', thinStill && charging, `thin=${thinStill} charge=${charging}`);
  rec('L3. 溜めは約5秒・当たる2体に印・撃破数2', notYet && full && marks === 2 && tally === 2, `notYet=${notYet} full=${full} marks=${marks} tally=${tally}`);
}
{ // N2 熱：撃ち続けると OVERHEAT。N1 絞り：押した時間が伸びる
  const o = mk([]); step(o, null, { ndl: true }, 0.7); const hold = o.arms.ndHold;
  step(o, null, { ndl: true }, 2.0);
  rec('N1. 押し続けで絞りの時間が伸びる', hold > 0.6, `hold=${hold.toFixed(2)}`);
  rec('N2a. 2.5秒ほどで撃てなくなる（OVERHEAT）', o.arms.ndOver > 0, `over=${o.arms.ndOver.toFixed(2)} heat=${o.arms.ndHeat.toFixed(2)}`);
}
{ // N2 放熱の一斉射：熱7割以上で離すと20本・2倍
  const o = mk([]); step(o, null, { ndl: true }, 1.95); const h = o.arms.ndHeat;
  step(o, null, { ndl: false }, 1 / 60); const big = o.arms.nd.filter((n) => n.on && n.m === NEEDLE_V2.ventMul).length;
  rec('N2b. 熱7割以上で離すと一斉射', h >= NEEDLE_V2.ventAt && big === NEEDLE_V2.ventCount && o.arms.ndHeat === 0, `heat=${h.toFixed(2)} vent=${big}`);
}
{ // N3/N4 当てた敵はミサイルの長押しで自動ロック（円すいの外でも）
  const t = T(0, 0, -250, 500); const o = mk([t]); step(o, null, { ndl: true }, 0.5);
  const tagged = o.w.ndTags.has(t);
  o.player.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);   // 横を向く（ミサイルの円すいの外）
  o.w.update(1 / 60, o.player, { msl: true, mslHeld: true }, V0);
  rec('N4. 拡散で当てた敵はミサイルで自動ロック', tagged && (o.w.lockN.get(t) || 0) >= 1, `tag=${tagged} lock=${o.w.lockN.get(t) || 0}`);
}
{ // O1 溜め：1.4秒で3発・別々の敵・冷却4秒／短押し1発・冷却1.5秒
  const tg = [T(-300, 0, -1500), T(0, 0, -1500), T(300, 0, -1500)]; const o = mk(tg);
  step(o, null, { orb: true, orbHeld: true }, 1 / 60); step(o, null, { orb: false, orbHeld: true }, 1.4); step(o, null, { orb: false, orbHeld: false }, 1 / 60);
  const on = o.arms.orbs.filter((b) => b.on), uniq = new Set(on.map((b) => b.tgt)).size, c3 = o.arms.orbCool;
  rec('O1a. 長押し1.4秒で3発・別々の敵', on.length === 3 && uniq === 3 && Math.abs(c3 - ORB_V2.coolMax) < 0.05, `n=${on.length} uniq=${uniq} cool=${c3.toFixed(2)}`);
  const o2 = mk([T(0, 0, -1500)]); step(o2, null, { orb: true }, 1 / 60); step(o2, null, {}, 1 / 60);
  rec('O1b. 短押しは1発・冷却1.5秒', o2.arms.orbs.filter((b) => b.on).length === 1 && Math.abs(o2.arms.orbCool - ORB_V2.coolMin) < 0.05, `cool=${o2.arms.orbCool.toFixed(2)}`);
}
{ // O2 起爆：飛んでいる間にもう一度押すとその場で爆発、近くの敵を巻き込む
  const near = T(0, 0, -260, 100); const o = mk([T(0, 0, -3000, 500), near]);
  step(o, null, { orb: true }, 1 / 60); step(o, null, {}, 0.3);
  const p = o.arms.orbs.find((b) => b.on); const hp0 = near.hp; const s0 = o.spawns();
  step(o, null, { orb: true }, 1 / 60);
  rec('O2. もう一度押すと起爆・巻き込み', p && !o.arms.orbs.some((b) => b.on) && o.spawns() > s0 && near.hp < hp0, `hp ${hp0}→${near.hp} at z=${p ? p.pos.z.toFixed(0) : '-'}`);
}
console.log(`ALL_PASSED=${results.every(Boolean)}`);
