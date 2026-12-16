// 使い方: node tests/taxi/t_taxi.mjs <three を解決できる roman のコピー>  [2026-12-16] 甲板を歩いてカタパルトへ
const R = process.argv[2];
const { DeckTaxi, TAXI } = await import(R + '/js/taxi.js');
let ok = true; const ck = (c, m) => { console.log(c ? 'ok' : 'FAIL', m); if (!c) ok = false; };
const END = [-28, 250], Y = 49.5;
const run = (from, fast = false) => {
  const t = new DeckTaxi(END, Y, from); let T = 0, steps = 0, maxYawRate = 0, prevYaw = t.yaw, minWing = 1e9, xMin = 1e9, xMax = -1e9, zMax = -1e9, arrived = 0;
  while (!t.done && T < 120) { const e = t.update(1 / 60, fast); T += 1 / 60; if (e.step) steps++; if (e.arrived) arrived++;
    let d = t.yaw - prevYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; maxYawRate = Math.max(maxYawRate, Math.abs(d) * 60 * (fast ? 1 / TAXI.fast : 1)); prevYaw = t.yaw;
    for (const [wx, wz] of [[28, 250], [28, 305]]) minWing = Math.min(minWing, Math.hypot(t.pos.x - wx, t.pos.z - wz));
    xMin = Math.min(xMin, t.pos.x); xMax = Math.max(xMax, t.pos.x); zMax = Math.max(zMax, t.pos.z); }
  return { t, T, steps, maxYawRate, minWing, xMin, xMax, zMax, arrived };
};
const a = run(null);
console.log(`start: len=${a.t.len.toFixed(0)}m time=${a.T.toFixed(1)}s steps=${a.steps} yawRate=${(a.maxYawRate * 57.3).toFixed(0)}deg/s wing=${a.minWing.toFixed(0)}m x=[${a.xMin.toFixed(0)},${a.xMax.toFixed(0)}] zMax=${a.zMax.toFixed(0)}`);
ck(a.t.done && a.arrived === 1, '出撃のはじめ：カタパルトに着く');
ck(Math.hypot(a.t.pos.x - END[0], a.t.pos.z - END[1]) < 0.1 && Math.abs(a.t.yaw) < 1e-6 && a.t.pos.y === Y, '位置・艦首向きぴったり');
ck(a.T > 8 && a.T < 20, '時間は8〜20秒 ' + a.T.toFixed(1));
ck(a.xMin > -48 && a.xMax < 48 && a.zMax < 296, '甲板からはみ出さない');
ck(a.minWing > 12, '僚機にぶつからない ' + a.minWing.toFixed(1));
ck(a.maxYawRate < 1.0, '向きの変わり方がゆるやか（57°/s 未満）');
const f = run(null, true); ck(f.T < a.T / 2.5, 'ブーストで速く ' + f.T.toFixed(1));
for (const z of [190, 220, 250]) {
  const b = run({ x: 0, z, yaw: 0 });
  console.log(`landing z=${z}: len=${b.t.len.toFixed(0)} time=${b.T.toFixed(1)} wing=${b.minWing.toFixed(0)} zMax=${b.zMax.toFixed(0)}`);
  ck(b.t.done && Math.hypot(b.t.pos.x - END[0], b.t.pos.z - END[1]) < 0.1 && b.zMax < 296 && b.minWing > 12 && b.T < 30, `帰艦のあと z=${z} からカタパルトへ`);
}
for (const [x, z] of [[0, -350], [0, 120], [-20, 284], [10, 290]]) {   // 艦首のほうで止まった・艦尾ぎりぎりで止まった
  const b = run({ x, z, yaw: 0 });
  console.log(`landing x=${x} z=${z}: len=${b.t.len.toFixed(0)} time=${b.T.toFixed(1)} wing=${b.minWing.toFixed(0)} zMax=${b.zMax.toFixed(0)} yaw=${(b.maxYawRate * 57.3).toFixed(0)}`);
  ck(b.t.done && Math.hypot(b.t.pos.x - END[0], b.t.pos.z - END[1]) < 0.1 && b.zMax < 300 && b.minWing > 12 && b.T < 30 && b.xMin > -48 && b.xMax < 48, `帰艦のあと (${x}, ${z}) からカタパルトへ`);
}
console.log('ALL_PASSED=' + ok);
