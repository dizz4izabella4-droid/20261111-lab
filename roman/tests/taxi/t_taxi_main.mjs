// 使い方: node tests/taxi/t_taxi_main.mjs <three を解決できる roman のコピー>  [2026-12-16] 甲板の移動：main.js の組み込みと、僚機が自分で待機位置へ降りる
import fs from 'node:fs';
const R = process.argv[2];
const THREE = await import(R + '/node_modules/three/build/three.module.js');
const { Wingman } = await import(R + '/js/wingmen.js');
let ok = true; const ck = (c, m) => { console.log(c ? 'ok' : 'FAIL', m); if (!c) ok = false; };
const src = fs.readFileSync(R + '/js/main.js', 'utf8');
const has = (s) => src.includes(s);
ck(has("import { DeckTaxi } from './taxi.js'"), 'taxi.js を読み込む');
ck(has("S.taxi = S.range ? null : 'pending'"), '出撃準備のたびに歩く（テスト場は歩かない）');
ck(has('new DeckTaxi([CARRIER.catX[0], CARRIER.catStartZ], DECK_POS_Y, S.taxiFrom)'), 'prep の最初に歩き出す');
ck(/const ready = S\.t > 3\.0 && taxiOK/.test(src), '着くまで発進できない');
ck(has("if (S.t > 2.4 && taxiOK && !S.said2)"), '「発進準備よし」は着いてから');
ck(has("if (inM1() && L.t > 2.5) fade(true);") && has('S.taxiFromNext = { x: player.pos.x'), '帰艦のあと：暗転せず止まった所から歩く（初回任務は今まで通り）');
ck(has("wing[0].park(") && has("w.state === 'park' || w.state === 'docked'"), '帰艦のあと：僚機は自分で降りる・ワープさせない');
ck(/const pmode = S\.mode === 'prep' && S\.taxi && S\.taxi\.done === false \? 'stand'/.test(src), '歩いている間は立った姿勢');
// 僚機：隊形から待機位置へ降りて止まる（模型の姿勢づけは省く）
const w = Object.create(Wingman.prototype);
Object.assign(w, { pos: new THREE.Vector3(-45, 53.5, 80), vel: new THREE.Vector3(0, 0, -40), quat: new THREE.Quaternion(), state: 'formation', t: 0, trails: [], model: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), userData: {} }, prevQ: new THREE.Quaternion(), av: new THREE.Vector3(), st: {}, thr: 0.5 });
ck(w.park(28, 250, 49.5) === true && w.state === 'park', '隊形中なら待機位置へ向かう');
let T = 0, maxStep = 0, prev = w.pos.clone(), minHead = 1e9;
while (w.state === 'park' && T < 30) { try { w.update(1 / 60, null, null, new THREE.Vector3()); } catch (e) { /* 模型が無いので姿勢づけで止まる（位置の計算はその前に済む） */ } T += 1 / 60; maxStep = Math.max(maxStep, w.pos.distanceTo(prev)); prev.copy(w.pos); minHead = Math.min(minHead, w.pos.distanceTo(new THREE.Vector3(0, 49.5, 200))); }
console.log(`park: ${T.toFixed(1)}s maxStep=${maxStep.toFixed(2)}m end=(${w.pos.x.toFixed(1)}, ${w.pos.y.toFixed(1)}, ${w.pos.z.toFixed(1)})`);
ck(w.state === 'docked' && w.pos.distanceTo(new THREE.Vector3(28, 49.5, 250)) < 0.01 && T < 15, '待機位置に止まる（15秒以内）');
ck(maxStep < 70 / 60 + 0.05, '途中で飛ばない（ワープしない）');
ck(minHead > 15, '止まった自機に近づきすぎない ' + minHead.toFixed(1));
const w2 = Object.create(Wingman.prototype); Object.assign(w2, { state: 'lost' });
ck(w2.park(28, 250, 49.5) === false && w2.state === 'lost', '隊形中でなければ何もしない');
console.log('ALL_PASSED=' + ok);
