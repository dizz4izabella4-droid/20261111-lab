// 使い方: node tests/m1/t_spear_view.mjs <three を解決できる roman のコピー>
// [2026-12-16] SPEARPOINT：極太は好きなときに撃つ／給電中のリンが視界に入る／撃たれたハルを目で追う／曳航の僚機が左右に見える
import fs from 'node:fs';
const R = process.argv[2];
const mk = () => ({ style: {}, classList: { add() {}, remove() {} }, querySelector() { return { textContent: '' }; } });
globalThis.document = { getElementById: () => null, createElement: () => mk(), body: { appendChild() {} }, head: { appendChild() {} } };
const THREE = await import(R + '/node_modules/three/build/three.module.js');
const { MissionM1, M1 } = await import(R + '/js/mission_m1.js');
const { HeadLook } = await import(R + '/js/headlook.js');
let ok = true; const ck = (c, m) => { console.log(c ? 'ok' : 'FAIL', m); if (!c) ok = false; };
const src = fs.readFileSync(R + '/js/mission_m1.js', 'utf8'), main = fs.readFileSync(R + '/js/main.js', 'utf8');
ck(/w\.autoFire = false;/.test(src) && !/w\.autoFire = true/.test(src), '強化の一撃：溜まっても自動では撃たない（離したときに撃つ）');
ck(main.includes('mission.lookTarget()') && main.includes('trackMax: trk ? trk.max : 1.3'), 'main.js の首の向きは lookTarget から');
// 画面に入っているか：首を向けた後の視線で、fov 72・横長 16:9（スマホの横持ちも同じくらい）。4:3 でも入るか
const cam = new THREE.PerspectiveCamera(72, 16 / 9, 0.5, 1e6);
const inView = (pl, yaw, pitch, p, aspect = 16 / 9) => {
  cam.aspect = aspect; cam.updateProjectionMatrix();
  cam.position.copy(pl.pos); cam.quaternion.copy(pl.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'))); cam.updateMatrixWorld();
  const v = p.clone().project(cam); return v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95;
};
const pl = { pos: new THREE.Vector3(1500, 0, 0), quat: new THREE.Quaternion(), vel: new THREE.Vector3(), angVel: new THREE.Vector3(), speed: 0 };
const cannon = new THREE.Vector3(0, 0, 0);
pl.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(pl.pos, cannon, new THREE.Vector3(0, 1, 0)));   // 砲の真横で砲へ向く（_makePin と同じ）
const rin = { state: 'supply', pos: new THREE.Vector3(...M1.rinSupply).applyQuaternion(pl.quat).add(pl.pos) }, haru = { state: 'decoy', pos: new THREE.Vector3(), damaged: false };
const o = Object.create(MissionM1.prototype);
Object.assign(o, { active: true, phase: 'P2', cannonDown: false, cannonC: cannon, d: { player: pl, wing: [haru, rin] } });
const hl = new HeadLook(); hl.on = true;
const look = (sec) => { for (let i = 0; i < sec * 60; i++) { const t = o.lookTarget(); hl.update(1 / 60, pl, { active: true, track: t ? t.pos : null, trackMax: t ? t.max : 1.3 }); } };
look(3);
ck(inView(pl, hl.outYaw, hl.outPitch, rin.pos) && inView(pl, hl.outYaw, hl.outPitch, cannon), '給電中：リンも砲も視界に入る（16:9）');
ck(inView(pl, hl.outYaw, hl.outPitch, rin.pos, 4 / 3) && inView(pl, hl.outYaw, hl.outPitch, cannon, 4 / 3), '給電中：4:3 の画面でも両方入る');
const rel = new THREE.Vector3(...M1.rinSupply), along = -rel.z, lat = Math.hypot(rel.x, rel.y), visR = 45 * 2 * (0.036 + 0.964 * Math.min(1, along / 100) ** 2 * (3 - 2 * Math.min(1, along / 100)));
ck(lat > visR + 6, `リンは極太の光の外（中心から ${lat.toFixed(0)}m、光の半径 ${visR.toFixed(0)}m）`);
rin.state = 'disabled'; look(2); ck(inView(pl, hl.outYaw, hl.outPitch, rin.pos), 'エネルギー切れで止まったリンも視界に入る');
// 撃たれたハル：自機は前へ飛び、ハルは後ろへ流れる。止まるまで目で追う
o.phase = 'HIT'; o.cannonDown = true; haru.damaged = true; haru.state = 'disabled'; rin.state = 'disabled';
pl.quat.identity(); pl.pos.set(0, 0, 0); haru.pos.set(-40, 10, -150);
let seen = 0, n = 0;
for (let i = 0; i < 6 * 60; i++) {
  pl.pos.z -= 120 / 60; haru.pos.z += 60 / 60 * Math.exp(-i / 120);   // ハルは撃たれた勢いで後ろへ流れていく
  const t = o.lookTarget(); hl.update(1 / 60, pl, { active: true, track: t ? t.pos : null, trackMax: t ? t.max : 1.3 });
  if (i > 30) { n++; if (inView(pl, hl.outYaw, hl.outPitch, haru.pos)) seen++; }
}
ck(seen / n > 0.95, `撃たれたハルを目で追う（後ろへ流れても視界に入る ${(100 * seen / n).toFixed(0)}%）`);
haru.state = 'towed'; ck(o.lookTarget() === null, '曳航に入ったら首はふだんへ');
// 曳航の位置：左右どちらも、正面を見たままで視界に入る
const q = new THREE.Quaternion(); const slot = (side) => o._towSlot(side, new THREE.Vector3());
pl.pos.set(0, 0, 0); pl.quat.copy(q);
ck(inView(pl, 0, 0, slot(-1)) && inView(pl, 0, 0, slot(1)) && inView(pl, 0, 0, slot(-1), 4 / 3) && inView(pl, 0, 0, slot(1), 4 / 3), '曳航：左右の僚機が正面の視界に入る');
ck(slot(-1).x < -10 && slot(1).x > 10, '曳航：左と右に分かれる');
console.log('ALL_PASSED=' + ok);
