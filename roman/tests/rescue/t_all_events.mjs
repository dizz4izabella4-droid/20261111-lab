// [作業側] 通し試験：G10 の監督（director.js）から 7 本のイベントを1本ずつ呼び、
// 本物の字幕データで「始まり〜お礼」まで通るか、片付くか、PC とスマホの両方で確かめる。
// 動かし方: node roman/tests/rescue/t_all_events.mjs（three が要る）
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { RescueDirector } from '../../js/rescue/director.js';

const el = () => { const e = { style: {}, children: [], textContent: '', className: '', classList: { add() {}, remove() {}, toggle() {} },
  appendChild(c) { this.children.push(c); return c; }, removeChild() {}, remove() {}, setAttribute() {}, querySelector() { return null; } };
  e.style.setProperty = () => {}; e.width = 64; e.height = 64; e.getContext = () => ctx2d; return e; };
// 絵（canvas）の偽物：どんな描き方を呼ばれても受け流す
const grad = { addColorStop() {} };
const ctx2d = new Proxy({}, { get: (o, k) => (k in o ? o[k] : (k.startsWith?.('create') ? () => grad : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(64 * 64 * 4) }) : k === 'measureText' ? () => ({ width: 10 }) : () => {})), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.document = { body: el(), createElement: el };
globalThis.window = { innerWidth: 1280, innerHeight: 720 };
const LINES = JSON.parse(readFileSync(new URL('../../conversation/random_event_lines.json', import.meta.url), 'utf8'));
const tick = async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); };
let allPass = true;
const report = (name, ok, info) => { if (!ok) allPass = false; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} — ${info}`); };

const V = () => new THREE.Vector3();
async function run(id, pc, opt = {}) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 1, 60000);
  const player = { pos: new THREE.Vector3(0, 0, -3000), vel: new THREE.Vector3(0, 0, -150), quat: new THREE.Quaternion(), hull: 100, form: 'cruise' };
  const mk = (x) => ({ pos: new THREE.Vector3(x, 0, -2960), vel: V(), quat: new THREE.Quaternion(), slot: new THREE.Vector3(x, 0, 40), state: 'formation',
    model: { position: V(), quaternion: new THREE.Quaternion(), visible: true } });
  const wing = [mk(-40), mk(40)];
  let now = 0, busyUntil = -1; const played = [];
  const radio = { busy: () => now < busyUntil, external(l) { if (now < busyUntil) return false; played.push(l); busyUntil = now + 2.5; return true; }, textOnly() {} };
  let dir = null; const pending = []; let snipes = 0, lost = 0, hits = 0;
  // main.js と同じ：kill の既定は tgtAll.kill → t.rescue なら rescue.kill
  const tgtKill = (t) => { if (t && t.rescue) dir.kill(t); else lost++; };
  const rinSnipe = opt.rin ? (t, kill) => { if (!t || t.alive === false) return false; snipes++; pending.push({ at: now + 0.2, t, kill: kill || tgtKill }); return true; } : undefined;
  dir = new RescueDirector({ scene, camera, player, wing, radio, explosions: { spawn() {} }, shake: { add() {} }, audio: {}, hitPlayer: () => { hits++; },
    worldBoxes: () => [], pc, devMode: () => false, eligible: () => true, lines: LINES, evParam: id, rinSnipe,
    loader: (x) => import(new URL(`../../js/rescue/ev_${x}.js`, import.meta.url).href) });
  const base = scene.children.length;
  let started = false, ended = false, err = null, maxKids = 0, killT = 0, propsHit = false, phase = 0, at = null;
  const dt = 1 / 60;
  for (let i = 0; i < 60 * 400 && !ended; i++) {
    now += dt;
    for (let k = pending.length - 1; k >= 0; k--) if (now >= pending[k].at) { const p = pending.splice(k, 1)[0]; p.kill(p.t); }
    const ev = dir._ev;
    if (started && ev && dir._state === 'active') {
      at = dir._ctx.at; const fwd = dir._ctx.dir;
      if (id === 'cargo' || id === 'pods' || id === 'buoy' || id === 'test') {
        player.pos.copy(at).addScaledVector(fwd, -400).y += 60;
        if (now - killT > 1.5) { killT = now; for (const f of dir.foes.slice()) if (f.alive !== false) dir.kill(f); }
      } else if (id === 'tanks') {
        player.pos.copy(at).addScaledVector(fwd, -500);
        if (!propsHit && now > 12) { const l = dir.propSet.list; const first = l.find((p) => p.alive && !p.straggler); if (first) { dir.propSet.hit(first, 1, first.pos); propsHit = true; } }
      } else if (id === 'tug') {
        player.form = 'ms';
        const u = V().copy(ev.ringPos).sub(ev.shipPos).normalize();
        player.pos.copy(ev.shipPos).addScaledVector(u, -33); player.vel.copy(u).multiplyScalar(38);
      } else if (id === 'robot') {
        if (phase === 0) { player.pos.copy(ev.robotPos).addScaledVector(fwd, -150); if (dir._said.has('follow')) phase = 1; }
        else { const to = V().copy(ev.tenderPos).sub(player.pos); const r = to.length(); if (r > 5) player.pos.addScaledVector(to.normalize(), Math.min(r, 60 * dt)); }
      } else if (id === 'miner') {
        const toM = V().copy(ev._machinePos).sub(ev._shipPos).normalize();
        if (phase === 0) { player.pos.copy(ev._shipPos).addScaledVector(toM, -100); if (now > 15) phase = 1; }
        else if (player.pos.distanceTo(ev._machinePos) > 2400) player.pos.addScaledVector(toM, 200 * dt);
      }
    }
    try { dir.update(dt); } catch (e) { err = e; break; }
    await tick();
    if (dir._state === 'active') started = true;
    maxKids = Math.max(maxKids, scene.children.length);
    if (started && dir._state === 'idle') ended = true;
  }
  const evLines = LINES.lines.filter((l) => l.event === (id === 'test' ? 'buoy' : id));
  const got = played.map((l) => l.ja);
  // 流れた行は、字幕データの順に並んだ一部であること。最後はお礼
  let j = 0; for (const g of got) { while (j < evLines.length && evLines[j].ja !== g) j++; if (j >= evLines.length) break; j++; }
  const inOrder = got.length > 0 && j <= evLines.length && got.every((g) => evLines.some((l) => l.ja === g));
  const thanks = evLines.filter((l) => l.trigger === 'thanks').map((l) => l.ja);
  const lastIsThanks = got.length > 0 && got[got.length - 1] === thanks[thanks.length - 1];
  const skipped = evLines.filter((l) => !got.includes(l.ja)).map((l) => l.trigger);
  const clean = scene.children.length <= base;
  const ok = !err && started && ended && inOrder && lastIsThanks && clean && lost === 0;
  report(`${id} ${pc ? 'PC' : 'スマホ'}${opt.rin ? ' (リン狙撃あり)' : ''}`, ok,
    `err=${err ? err.message : 'なし'} 始まり=${started} 終わり=${ended} t=${now.toFixed(0)}s 行=${got.length}/${evLines.length}${skipped.length ? ' 出なかった=' + [...new Set(skipped)].join(',') : ''} 順=${inOrder} 最後がお礼=${lastIsThanks} 片付け=${clean}(${base}/${maxKids}/${scene.children.length})${opt.rin ? ` 狙撃=${snipes}` : ''}${lost ? ' 消えない標的=' + lost : ''} 被弾=${hits}`);
}

for (const id of ['cargo', 'pods', 'tug', 'tanks', 'miner', 'robot', 'buoy']) {
  await run(id, true); await run(id, false);
}
await run('miner', true, { rin: true });
console.log(`ALL_PASSED=${allPass}`);
