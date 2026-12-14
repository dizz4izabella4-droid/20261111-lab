// [CINE G22] Unit and performance checks for roman/js/cine/feel.js
import * as THREE from 'three';
import { Feel, FEEL } from '../../js/cine/feel.js';

function makeEnv() {
  const calls = { slow: [], duck: [], unduck: [], dropout: [] };
  const cine = {
    active: false,
    timeScale: 1,
    slow(scale, holdSec, inSec, outSec) { calls.slow.push({ scale, holdSec, inSec, outSec }); },
    duck(level, sec, holdSec) { calls.duck.push({ level, sec, holdSec }); },
    unduck(sec) { calls.unduck.push({ sec }); },
  };
  const audio = { ready: false };
  let isSpeaking = false;
  const radio = {
    setSpeaking(v) { isSpeaking = v; },
    speaking() { return isSpeaking; },
    dropout(sec) { calls.dropout.push({ sec }); },
  };
  const player = { pos: new THREE.Vector3(0, 0, 0), quat: new THREE.Quaternion() };
  const feel = new Feel({ cine, audio, radio, player, camera: null, pc: true });
  return { feel, cine, audio, radio, player, calls };
}

let allPassed = true;
function report(idx, label, ok, detail = '') {
  if (!ok) allPassed = false;
  console.log(`${ok ? 'PASS' : 'FAIL'} [${idx}] ${label}${detail ? ' — ' + detail : ''}`);
}

// 1. Big kill calls cine.duck once with 0.05 and does not call cine.slow
{
  const { feel, calls } = makeEnv();
  feel.kill({ warden: true, pos: new THREE.Vector3(0, 0, -800), r: 16, alive: false });
  const ok = calls.duck.length === 1 && calls.duck[0].level === FEEL.bigDuck && calls.slow.length === 0;
  report(1, 'Big kill ducks to 0.05 once without slow motion', ok, `duck=${JSON.stringify(calls.duck)} slow=${calls.slow.length}`);
}

// 2. Last enemy of a 3-foe fight calls cine.slow once, on the third kill
{
  const { feel, calls } = makeEnv();
  const f1 = { pos: new THREE.Vector3(0, 0, -400), r: 4, alive: true };
  const f2 = { pos: new THREE.Vector3(50, 0, -450), r: 4, alive: true };
  const f3 = { pos: new THREE.Vector3(-50, 0, -500), r: 4, alive: true };
  const foes = [f1, f2, f3];
  feel.update(0.016, 0.016, { foes, charging: false });

  f1.alive = false;
  feel.kill(f1);
  const after1 = calls.slow.length;

  f2.alive = false;
  feel.kill(f2);
  const after2 = calls.slow.length;

  f3.alive = false;
  feel.kill(f3);
  const after3 = calls.slow.length;

  const ok = after1 === 0 && after2 === 0 && after3 === 1 && calls.slow[0].scale === FEEL.lastSlow && calls.slow[0].holdSec === FEEL.lastHold;
  report(2, 'Last enemy of 3-foe fight triggers slow motion once on 3rd kill', ok, `counts=${after1},${after2},${after3}`);
}

// 3. Plain kill with no fight never calls cine.slow
{
  const { feel, calls } = makeEnv();
  const solo = { pos: new THREE.Vector3(0, 0, -400), r: 4, alive: true };
  feel.update(0.016, 0.016, { foes: [solo], charging: false });
  solo.alive = false;
  feel.kill(solo);
  const ok = calls.slow.length === 0;
  report(3, 'Plain kill with no fight never calls cine.slow', ok, `slow=${calls.slow.length}`);
}

// 4. Charging for 0.3 s ducks to 0.12; bigFire() unducks in <= 0.1 s
{
  const { feel, calls } = makeEnv();
  for (let i = 0; i < 6; i++) feel.update(0.05, 0.05, { foes: [], charging: true });
  const duckOk = calls.duck.length === 1 && calls.duck[0].level === FEEL.chargeDuck;
  feel.bigFire();
  const unduckOk = calls.unduck.length === 1 && calls.unduck[0].sec <= 0.1;
  report(4, 'Laser charge ducks to 0.12 and bigFire unducks in <= 0.1 s', duckOk && unduckOk, `duck=${JSON.stringify(calls.duck)} unduck=${JSON.stringify(calls.unduck)}`);
}

// 5. Big kill 100 m away while radio.speaking() is true calls radio.dropout once
{
  const { feel, radio, calls } = makeEnv();
  radio.setSpeaking(true);
  feel.kill({ warden: true, pos: new THREE.Vector3(0, 0, -100), r: 16, alive: false });
  const ok = calls.dropout.length === 1;
  report(5, 'Close big kill while radio is speaking triggers radio.dropout once', ok, `dropout=${calls.dropout.length}`);
}

// 6. 10,000 update calls with 30 foes run in under 30 ms
{
  const { feel } = makeEnv();
  const foes = [];
  for (let i = 0; i < 30; i++) {
    foes.push({ pos: new THREE.Vector3((i - 15) * 80, (i % 5) * 40, -600 - i * 30), r: 4, alive: true });
  }
  const ctx = { foes, charging: false };
  const t0 = performance.now();
  for (let i = 0; i < 10000; i++) feel.update(0.016, 0.016, ctx);
  const ms = performance.now() - t0;
  const ok = ms < 30;
  report(6, '10,000 updates with 30 foes complete under 30 ms', ok, `${ms.toFixed(2)} ms`);
}

console.log(`ALL_PASSED=${allPassed}`);
