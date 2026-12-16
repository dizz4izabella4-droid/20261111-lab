// [2026-12-16] EMBER LINE：雲を晴らしてからの強制移動（浮島に降りてリングを向く・島や遺構に当たらない・降りてからドローンの場面・帰還へ）。4つの始まりの位置で確かめる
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
const ISL = [{x:360,y:610,z:-2900,R:80,H:120,seed:1,ruin:3},{x:-60,y:560,z:-3100,R:130,H:190,seed:2,ruin:5,hoop:true},{x:-330,y:650,z:-3420,R:240,H:330,seed:3,ruin:10,hoop:true,sacred:true},
 {x:260,y:720,z:-3500,R:70,H:100,seed:4,ruin:2},{x:-300,y:560,z:-4300,R:100,H:150,seed:5,ruin:4},{x:160,y:640,z:-4500,R:90,H:130,seed:6,ruin:3},{x:-520,y:650,z:-4900,R:140,H:200,seed:7,ruin:5},{x:100,y:500,z:-4950,R:60,H:90,seed:8,ruin:2}];
function lcg(seed){let s=seed>>>0;return function(){s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
const TAU=Math.PI*2, ruins=[];
for (const I of ISL){ const rr=lcg(I.seed*977+13), sc=Math.sqrt(I.R/100); for(let k=0;k<I.ruin;k++){ let px,pz,h,w; if(I.sacred&&k<8){const a=k/8*TAU+0.3;px=Math.cos(a)*I.R*0.52;pz=Math.sin(a)*I.R*0.52;h=(26+30*rr())*sc;w=(5+3*rr())*sc;} else {const a=rr()*TAU,r=I.R*(0.2+0.5*rr());px=Math.cos(a)*r;pz=Math.sin(a)*r;h=(8+34*rr())*sc;w=(3.5+4*rr())*sc;} rr();rr();rr();rr(); ruins.push({x:I.x+px,z:I.z+pz,y0:I.y,y1:I.y+0.07*I.R+h,w}); } }
const boxes=[]; for (const I of ISL){ const ry=(I.H+0.07*I.R)/2+2, cy=I.y+0.07*I.R-ry+2, rx=I.R+2; for (const [fx,fy] of [[0.7,0.7],[0.95,0.3],[0.42,0.9]]) boxes.push([I.x-rx*fx,cy-ry*fy,I.z-rx*fx,I.x+rx*fx,cy+ry*fy,I.z+rx*fx]); }
const RING={x:100,y:732,z:-3790,R:230};
function clearance(p){ let m=Infinity; for(const b of boxes){ const dx=Math.max(b[0]-p.x,0,p.x-b[3]),dy=Math.max(b[1]-p.y,0,p.y-b[4]),dz=Math.max(b[2]-p.z,0,p.z-b[5]); m=Math.min(m,Math.hypot(dx,dy,dz)); }
  for(const r of ruins){ const dh=Math.max(0,Math.hypot(p.x-r.x,p.z-r.z)-r.w), dy=Math.max(r.y0-p.y,0,p.y-r.y1); m=Math.min(m,Math.hypot(dh,dy)); }
  const rx=p.x-RING.x, ry=p.y-RING.y, rz=p.z-RING.z, q=Math.hypot(rx,ry)-RING.R; m=Math.min(m, Math.hypot(q,rz)-16); return m; }
const radio = (()=>{ const spoken=[]; let busy=0; return { spoken, busy:()=>busy>0, external(l){spoken.push(l); l._t=globalThis.__T; busy=3; return true;}, textOnly(){}, clear(){busy=0;}, step(dt){ if(busy>0) busy=Math.max(0,busy-dt);} }; })();
async function run(name, start, startVel) {
  resetTimers(); radio.spoken.length = 0;
  const base = new THREE.Vector3(120000, 0, 0);
  const player = { pos: new THREE.Vector3(...start).add(base), vel: new THREE.Vector3(...startVel), quat: new THREE.Quaternion(), angVel: new THREE.Vector3() };
  player.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), player.vel.clone().normalize(), new THREE.Vector3(0,1,0)));
  let locked = true;
  const weapons = { setNarrow() {}, locked: () => locked };
  const stage = { W: { scene: new THREE.Scene(), ISL }, setReturnMood() {}, getSunState(o){ return o; } };
  const ember = new EmberLine({ scene: new THREE.Scene(), player, radio, audio: { signal(){}, signalStop(){}, urgentBeep(){}, muteWorld(){}, explosion(){}, entry(){} }, bgm: { hold(){}, fadeTo(){}, set(){} }, weapons,
    hostiles: { swarm: [], wardens: [{},{},{}], propList: [], swGroups: [], setActive(){}, lightsOn(){} }, propMux: { add(){}, remove(){} }, descent: { phase: 'off', nav: { i: 0 } },
    explosions: { spawn(){} }, shake: { add(){} }, pc: true, playerR: 6.5, mode: () => 'flight', toEpisodes: () => {} });
  await new Promise((r) => realSetTimeout(r, 40));
  ember.begin(); ember.arrived({ base, stage });
  ember.phase = 'wall'; ember.t = 0; ember.wallState = 'shown'; ember.wallF = 1;
  for (const k of ['wall_approach','wall_thin_fail','wall_consult','wall_ready']) ember.said.add(k);
  ember._wallClear();
  const dt = 1/60; let tStart=-1, tDisc=-1, tLand=-1, tRet=-1, maxSp=0, minClr=Infinity, minAt=null, autoOnAll=true, phases=[];
  for (let i=0;i<200/dt;i++){
    const T=i*dt; globalThis.__T=T; if (T>1.5) locked=false;
    radio.step(dt); ember.update(dt, '');
    const L = ember.L(player.pos, new THREE.Vector3());
    if (ember.forced && tStart<0) tStart=T;
    if (tStart>=0 && ember.phase!=='return') { if (!ember.autoOn) autoOnAll=false; if (ember.forced==='fly' && T>tStart+2) maxSp=Math.max(maxSp, player.vel.length()); const c=clearance(L); if(c<minClr){minClr=c;minAt=L.toArray().map(v=>v.toFixed(0)).join(',');} }
    if (ember.phase==='discover' && tDisc<0) tDisc=T;
    if (ember.forced==='landed' && tLand<0) { tLand=T; var landPos=L.clone(); const fw=new THREE.Vector3(0,0,-1).applyQuaternion(player.quat); const toR=new THREE.Vector3(RING.x-L.x,0,RING.z-L.z).normalize(); var face=fw.dot(toR); }
    if (ember.phase==='return' && tRet<0) { tRet=T; break; }
    if (phases[phases.length-1]!==ember.phase) phases.push(ember.phase);
  }
  const lines = radio.spoken.filter((l,i,a)=>!i||a[i-1].grp!==l.grp).map(l=>l.grp.replace('ember:','')+'@'+l._t.toFixed(0)).join('>');
  const I=ISL[3]; const dIsl = landPos ? Math.hypot(landPos.x-I.x, landPos.z-I.z) : -1;
  const ok = tStart>1.4 && tStart<1.7 && tDisc>0 && tLand>tDisc-60 && tRet>tLand && maxSp<=EMBER.forcedSpeed+40 && minClr>5 && autoOnAll && face>0.97 && dIsl<I.R && landPos.y>I.y && landPos.y<I.y+20;
  console.log(name, 'start', tStart.toFixed(2), 'discover', tDisc.toFixed(1), 'landed', tLand.toFixed(1), 'return', tRet.toFixed(1), 'maxSpeedFly', maxSp.toFixed(0), 'minClear', minClr.toFixed(1), '@', minAt, 'landPos', landPos && landPos.toArray().map(v=>v.toFixed(1)).join(','), 'face', face&&face.toFixed(3), 'phases', phases.join('>'));
  console.log('  lines', lines);
  console.log('  ' + name + ' PASS=' + ok);
  return ok;
}
// [2026-12-16] 雲の壁を大きくした（EMBER.wall）：払う位置は大きな雲の外側
const r = [await run('north', [100, 740, -1400], [0, 0, -120]), await run('west_low', [-2500, 520, -2600], [80, 0, -60]), await run('east_high', [2400, 1000, -3200], [-100, 0, 0]), await run('south', [100, 760, -6300], [0, 0, 100])];
console.log('ALL_PASSED=' + r.every(Boolean));
