// [2026-12-16] 行き先（120km先のステージ・イカロスの街）では PC でも本編のドローン・群れを止め、戻ったら入る前の状態に戻す。main.js の該当行をそのまま実行して確かめる
import fs from 'node:fs';
import * as THREE from 'three';
const any = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any(), apply: () => any(), set: () => true });
globalThis.document = { createElement: () => ({ width: 64, height: 64, style: {}, getContext: () => any() }) };
const { Drones } = await import('../js/drones.js');
const { Hostiles } = await import('../js/hostiles.js');
const src = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').split('\n');
const enter = src.filter(l => /S\.destFoes = \{ drones|^\s*drones\.setActive\(false\); hostiles\.setActive\(false\);   \/\/ \[2026-12-13\] 行き先/.test(l)).join('\n');
const leave = src.filter(l => /const was = S\.destFoes/.test(l)).join('\n');
const reset = src.filter(l => /^\s*S\.destFoes = null;/.test(l)).join('\n');
console.log('lines', enter.split('\n').length, leave.split('\n').length, reset.split('\n').length);
const scene = new THREE.Scene();
let drones, hostiles; try { drones = new Drones(scene); } catch (e) { drones = { active: true, setActive(v) { this.active = v; } }; console.log('drones stub', e.message); }
try { hostiles = new Hostiles(scene); } catch (e) { hostiles = { active: true, setActive(v) { this.active = v; } }; console.log('hostiles stub', e.message); }
const S = { range: false }; let m1 = false; const inM1 = () => m1;
const run = (code) => new Function('S', 'drones', 'hostiles', 'inM1', code)(S, drones, hostiles, inM1);
const st = () => `${drones.active}/${hostiles.active}`;
const out = [];
drones.setActive(true); hostiles.setActive(true);
run(enter); out.push(['space→dest', st(), 'false/false']);
run(enter); out.push(['dest→dest', st(), 'false/false']);
run(leave); out.push(['leave', st(), 'true/true']);
drones.setActive(false); hostiles.setActive(false);   // 降下の話：入る前から止まっている
run(enter); run(leave); out.push(['stopped before', st(), 'false/false']);
drones.setActive(true); hostiles.setActive(false);
run(enter); run(leave); out.push(['mixed', st(), 'true/false']);
drones.setActive(true); hostiles.setActive(true); run(enter); S.range = true; run(leave); out.push(['range keeps off', st(), 'false/false']); S.range = false;
drones.setActive(true); hostiles.setActive(true); run(enter); run(reset); drones.setActive(true); hostiles.setActive(false); run(enter); run(leave); out.push(['reset clears memo', st(), 'true/false']);
let ok = true; for (const [n, g, w] of out) { const p = g === w; ok = ok && p; console.log(n, g, p ? 'ok' : 'NG want ' + w); }
console.log('ALL_PASSED=' + ok);
