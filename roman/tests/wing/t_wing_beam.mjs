// 使い方: node tests/wing/t_wing_beam.mjs <three を解決できる roman のコピー>  [2026-12-17]
// 本人「僚機が自機の前にいるから、極太レーザーを撃つと当たってゲームオーバーになる」「最初のミッションは仕方ないのですり抜け。他は正面から離れる設定を活かして」「あ、すり抜けて当たらないのは全ステージ同じで」
// 1. main.js：極太は全ステージで僚機をすり抜ける（僚機への誤射でゲームオーバーにならない）
// 2. 僚機（ハル・リン）が、チャージ中に見えている極太の外（当たり幅＋余裕）まで離れ、照射中も入らない
import fs from 'node:fs'; import path from 'node:path';
const R = path.resolve(process.argv[2] || '.');
const THREE = await import(R + '/node_modules/three/build/three.module.js');
const { Wingman } = await import(R + '/js/wingmen.js');
const { LASER } = await import(R + '/js/tuning.js');
const { visR } = await import(R + '/js/weapons.js');
let ok = true; const ck = (c, m) => { console.log(c ? 'ok' : 'FAIL', m); if (!c) ok = false; };
const src = fs.readFileSync(R + '/js/main.js', 'utf8');
{ const a = src.indexOf('function laserDestroy('), b = src.indexOf('function gameOver(', a); const body = src.slice(a, b);
  ck(a > 0 && b > a && !/for \(const w of wing\)/.test(body) && !body.includes("gameOver('wing'"), '極太は僚機をすり抜ける（laserDestroy に僚機の当たり判定が無い）');
  ck(body.includes("gameOver('mother'"), '母艦への誤射は今まで通り'); }
const wsrc = fs.readFileSync(R + '/js/weapons.js', 'utf8');
ck(wsrc.includes('R: LASER.width * LASER.visScale, firing'), '退避は見えている太さで測る');

const HIT = visR(LASER.thickRange) + 8;   // main.js の当たり幅（遠い所）＋8m
const player = { pos: new THREE.Vector3(0, 0, 0), vel: new THREE.Vector3(), quat: new THREE.Quaternion() };
const field = { query() {}, dist() { return 1e9; } };
const mk = (role, slot) => {
  const w = Object.create(Wingman.prototype);
  Object.assign(w, { pos: new THREE.Vector3(...slot), vel: new THREE.Vector3(), quat: new THREE.Quaternion(), state: 'formation', t: 0, trails: [], role, slot: new THREE.Vector3(...slot), name: role,
    model: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), userData: {} }, prevQ: new THREE.Quaternion(), av: new THREE.Vector3(), st: {}, thr: 0.5, bank: 0,
    travelK: 0, snipeK: 0, baseQ: new THREE.Quaternion(), acro: null, acroT: 99, wasDodge: false, _fm: true });
  return w;
};
const step = (w, dt) => { try { w.update(dt, player, field, new THREE.Vector3(), null); } catch (e) { /* 模型が無いので姿勢づけで止まる（位置はその前に済む） */ } };
const axisDist = (w, A) => { const v = w.pos.clone().sub(A.P); const s = v.dot(A.D); if (s < 0) return Infinity; return v.addScaledVector(A.D, -s).length(); };
for (const [label, aimYaw, speed] of [['正面', 0, 0], ['少し左を向く', 0.25, 0], ['少し右を向く', -0.25, 0], ['速く飛んでいた', 0, 700]]) {
  for (const [role, slot] of [['haru', [-45, 4, -120]], ['rin', [45, 4, -120]]]) {
    player.pos.set(0, 0, 0); player.vel.set(0, 0, -speed); player.quat.identity();
    const w = mk(role, slot); w.fast = speed > 0;
    for (let i = 0; i < 120; i++) { step(w, 1 / 60); player.pos.addScaledVector(player.vel, 1 / 60); }   // 隊形に落ち着く
    // 照射体制：自機はその場で止まり、向きだけ変える（main.js の pilot）。チャージ 8 秒→照射 2.4 秒
    player.vel.set(0, 0, 0); player.quat.setFromAxisAngle(new THREE.Vector3(0, 1, 0), aimYaw);
    const A = { P: player.pos.clone(), D: new THREE.Vector3(0, 0, -1).applyQuaternion(player.quat), R: LASER.width * LASER.visScale, firing: false };
    w.avoid = A; let minFire = Infinity, out = -1;
    for (let t = 0; t < LASER.chargeFull + LASER.fireTime; t += 1 / 60) {
      A.firing = t >= LASER.chargeFull; step(w, 1 / 60);
      const d = axisDist(w, A);
      if (out < 0 && d > HIT + 20) out = t;
      if (A.firing) minFire = Math.min(minFire, d);
    }
    ck(minFire > HIT + 20, `${label}・${role}：照射中は射線の外（最も近くて ${minFire.toFixed(0)}m、当たり幅 ${HIT.toFixed(0)}m）`);
    ck(out >= 0 && out < 4, `${label}・${role}：チャージを始めて 4 秒以内に外へ出る（${out.toFixed(1)}秒）`);
    w.avoid = null; for (let i = 0; i < 600; i++) step(w, 1 / 60);
    ck(w.pos.distanceTo(new THREE.Vector3(...slot).applyQuaternion(player.quat).add(player.pos)) < 25, `${label}・${role}：撃ち終わると前の左右（視界の中）へ戻る`);
  }
}
console.log('ALL_PASSED=' + ok);
