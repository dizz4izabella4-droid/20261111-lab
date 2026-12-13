// [作業側] 通し試験：本物の three の Scene と字幕データで、?ev=test の試験イベントが始まり〜お礼まで通るか。
// 画面（document）は最小の偽物。全イベントが無いときに取りに行き続けないかも確かめる。
// 動かし方: node roman/tests/g10/t_smoke_ev_test.mjs（three が要る）
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { RescueDirector } from '../../js/rescue/director.js';

const el = () => { const e = { style: {}, children: [], textContent: '', className: '', classList: { add() {}, remove() {}, toggle() {} },
  appendChild(c) { this.children.push(c); return c; }, removeChild() {}, remove() {}, setAttribute() {}, querySelector() { return null; } };
  e.style.setProperty = () => {}; return e; };
globalThis.document = { body: el(), createElement: el };
globalThis.window = { innerWidth: 1280, innerHeight: 720 };

const LINES = JSON.parse(readFileSync(new URL('../../conversation/random_event_lines.json', import.meta.url), 'utf8'));
let pass = true; const report = (n, name, ok, info) => { if (!ok) pass = false; console.log(`(${n}) ${ok ? 'PASS' : 'FAIL'} - ${name} (${info})`); };

// (1) ?ev=test：始まり〜お礼まで
{
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 1, 60000);
  const player = { pos: new THREE.Vector3(0, 0, -3000), vel: new THREE.Vector3(0, 0, -200), quat: new THREE.Quaternion(), hull: 100 };
  const mk = (x) => ({ pos: new THREE.Vector3(x, 0, -2960), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), slot: new THREE.Vector3(x, 0, 40), state: 'formation',
    model: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), visible: true } });
  const wing = [mk(-40), mk(40)];
  let now = 0, busyUntil = -1; const played = [];
  const radio = { busy: () => now < busyUntil, external(l) { if (now < busyUntil) return false; played.push(l); busyUntil = now + 2.5; return true; }, textOnly() {} };
  let hits = 0;
  const dir = new RescueDirector({ scene, camera, player, wing, radio, explosions: { spawn() {} }, shake: { add() {} }, audio: {}, hitPlayer: () => { hits++; },
    worldBoxes: () => [], pc: true, devMode: () => false, eligible: () => true, lines: LINES, evParam: 'test',
    loader: (id) => import(new URL(`../../js/rescue/ev_${id}.js`, import.meta.url).href) });
  const base = scene.children.length;
  let started = false, ended = false, killedAll = false, maxChildren = 0, foesSeen = 0, foesMarked = 0;
  for (let i = 0; i < 60 * 240 && !ended; i++) {
    const dt = 1 / 60; now += dt;
    player.pos.addScaledVector(player.vel, dt * 0);   // 止まって見ている
    dir.update(dt);
    await Promise.resolve(); await Promise.resolve();
    if (dir._state === 'active') started = true;
    maxChildren = Math.max(maxChildren, scene.children.length);
    if (started && !killedAll && now > 20) { for (const f of dir.foes) { foesSeen++; if (f.rescue) foesMarked++; } for (const f of dir.foes.slice()) dir.kill(f); killedAll = true; }   // 20秒で全部落とす
    if (started && dir._state === 'idle') ended = true;
  }
  const want = LINES.lines.filter((l) => l.event === 'buoy' && ['start', 'wave1_clear', 'done', 'thanks'].includes(l.trigger)).map((l) => l.ja);
  const got = played.map((l) => l.ja);
  report(1, '試験イベントが始まり、敵を落とすと 開始→第1波→終わり→お礼 の順に流れて終わる', started && ended && JSON.stringify(got) === JSON.stringify(want),
    `started=${started} ended=${ended} lines=${got.length}/${want.length} t=${now.toFixed(1)}s`);
  report(2, '終わったあと、場面に足した物が片付いている', scene.children.length <= base, `before=${base} max=${maxChildren} after=${scene.children.length}`);
  report(3, '敵は t.rescue の印つき（武器の当たり判定に乗る）', foesSeen > 0 && foesSeen === foesMarked, `foes=${foesSeen} marked=${foesMarked}`);
}

// (4) 7件とも無いとき：一巡したら、それ以上取りに行かない
{
  const player = { pos: new THREE.Vector3(0, 0, -3000), vel: new THREE.Vector3(0, 0, -200), quat: new THREE.Quaternion() };
  let tries = 0;
  const dir = new RescueDirector({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), player, wing: [], radio: { busy: () => false, external: () => true },
    explosions: { spawn() {} }, shake: { add() {} }, audio: {}, hitPlayer() {}, worldBoxes: () => [], pc: false, devMode: () => false, eligible: () => true,
    lines: LINES, evParam: null, loader: () => { tries++; return Promise.reject(new Error('404')); } });
  for (let i = 0; i < 60 * 1200; i++) { dir.update(1 / 60); if (i % 30 === 0) { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); } }
  report(4, 'まだ届いていないイベントは1回ずつしか取りに行かない（20分で7回）', tries === 7, `tries=${tries}`);
}
console.log(`ALL_PASSED=${pass}`);
