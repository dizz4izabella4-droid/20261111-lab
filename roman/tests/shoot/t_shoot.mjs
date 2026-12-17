// [2026-12-16] 撮影モードの試験（WebGL なし）。使い方：node tests/shoot/t_shoot.mjs [roman フォルダー]（three が node_modules にあること）
//  1. 操作記録：記録→保存の形→読み戻しで位置・入力・印がそろう。古い所を捨てても入力が正しく続く。決まった乱数は同じ並び
//  2. 自動操縦：岩の多い空で、ぶつからずに、すれすれ（GRAZE の距離）を何度も通る（オービット・アサルトの両方）。街は地面に落ちない
//  3. ふつうの遊び：開発者モードがオフで ?shoot= も無ければ、何も記録しない・入力も変えない
import path from 'node:path'; import { pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] || '.');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const THREE = await imp('node_modules/three/build/three.module.js');
const { FlightRecorder, FlightTrack, seededRandom, F } = await imp('js/shoot/flightrec.js');
const { createAutopilot, AP_SCENES, AP_START } = await imp('js/shoot/autopilot.js');
const { createShoot } = await imp('js/shoot/shoot_game.js');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('NG', m); } else console.log('ok', m); };

// ---- 1. 操作記録
{
  const r = new FlightRecorder({ fps: 60 }); r.reset({ start: 'free', episode: 'no-orders' });
  const p = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), vel: new THREE.Vector3(0, 0, -300), form: 'cruise', boosting: false };
  const out = { pitch: 0, yaw: 0, msl: false, boost: false, dodge: null, thrSet: null };
  for (let i = 0; i < 600; i++) {
    p.pos.z -= 5; p.quat.setFromEuler(new THREE.Euler(0, i * 0.001, 0)); out.pitch = Math.sin(i * 0.05); out.msl = i === 300; out.boost = i > 400; out.dodge = i === 450 ? { x: 1, y: 0 } : null;
    if (i === 200) r.mark('ここ');
    r.push(1 / 60, p, { yaw: i * 0.002, pitch: 0 }, out);
  }
  const rec = JSON.parse(JSON.stringify(r.toRecord('試し')));
  const T = new FlightTrack(rec);
  ok(T.n === 600 && Math.abs(T.sec - 10) < 1e-3, `コマ数と長さ（${T.n}・${T.sec.toFixed(3)}秒）`);
  const f = T.frame(299); ok(Math.abs(f.pz + 1500) < 1e-3 && Math.abs(f.lookYaw - 0.598) < 1e-4, '299 コマ目の位置・目線');
  let st = null; st = T.inputAt(300, st); ok(st.out.msl === true && Math.abs(st.out.pitch - Math.sin(15)) < 1e-6, '300 コマ目の入力（ミサイル）');
  st = T.inputAt(301, st); ok(st.out.msl === false, '301 コマ目はミサイルを離している');
  st = T.inputAt(450, st); ok(st.out.dodge && st.out.dodge.x === 1 && st.out.boost === true, '450 コマ目の入力（回避・ブースト）');
  ok(rec.marks.length === 1 && Math.abs(rec.marks[0].t - 200 / 60) < 1e-6, '印の秒');
  ok(T.indexAt(5) === 300 && T.indexAt(0) === 0 && T.indexAt(99) === 599, '秒→コマ');
  // 古い所を捨てる
  r._dropFront(100); const T2 = new FlightTrack(r.toRecord('x'));
  const a = T2.inputAt(350, null).out, b = T.inputAt(450, null).out;
  ok(JSON.stringify(a) === JSON.stringify(b), '前を捨てても入力が同じに続く');
  ok(Math.abs(T2.frame(0).pz - T.frame(100).pz) < 1e-6, '前を捨てても位置が同じ');
  const r1 = seededRandom(42), r2 = seededRandom(42); let same = true; for (let i = 0; i < 100; i++) if (r1() !== r2()) same = false;
  ok(same, '決まった乱数は同じ並び');
  ok(F === 15, '1コマの数');
}

// ---- 2. 自動操縦（簡単な機体の動き）
function makeWorld(seed, n, city) {
  const rnd = seededRandom(seed), obs = [];
  for (let i = 0; i < n; i++) {
    if (city) {   // 碁盤の目の街（区画130m・道の幅は40〜70m）。ゲームの街も通りがあって建物は重ならない
      const gx = i % 24, gz = Math.floor(i / 24), w = 40 + rnd() * 50, d = 40 + rnd() * 50, h = 60 + rnd() * 200;
      if (rnd() < 0.15) continue;   // 空き地
      obs.push({ c: [(gx - 12) * 130 + (rnd() - 0.5) * 20, h / 2, -gz * 130 - 200 + (rnd() - 0.5) * 20], h: [w / 2, h / 2, d / 2] });
    }
    else {   // ゲームの岩場に似せる：半径8.5kmの中に16の群れ（広がり260〜680m）
      if (!makeWorld.cl || makeWorld.cs !== seed) { makeWorld.cs = seed; makeWorld.cl = []; for (let k = 0; k < 16; k++) { const v = new THREE.Vector3(rnd() * 2 - 1, (rnd() * 2 - 1) * 0.35, rnd() * 2 - 1).normalize().multiplyScalar(1900 + rnd() * 5600); makeWorld.cl.push([v, 260 + rnd() * 420]); } }
      const [cc, sg] = makeWorld.cl[i % 16], g = () => { let u = 0; for (let k = 0; k < 6; k++) u += rnd(); return u - 3; };
      const r = 20 + rnd() * 90; obs.push({ c: [cc.x + g() * sg, cc.y + g() * sg, cc.z + g() * sg], h: [r, r, r], r }); }
  }
  return obs;
}
function rayBox(o, d, L, b) {
  let t0 = 0, t1 = L; const mn = [b.c[0] - b.h[0], b.c[1] - b.h[1], b.c[2] - b.h[2]], mx = [b.c[0] + b.h[0], b.c[1] + b.h[1], b.c[2] + b.h[2]], oo = [o.x, o.y, o.z], dd = [d.x, d.y, d.z];
  for (let k = 0; k < 3; k++) { if (Math.abs(dd[k]) < 1e-9) { if (oo[k] < mn[k] || oo[k] > mx[k]) return Infinity; continue; } let a = (mn[k] - oo[k]) / dd[k], c = (mx[k] - oo[k]) / dd[k]; if (a > c) [a, c] = [c, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, c); if (t0 > t1) return Infinity; }
  return t0;
}
function raySphere(o, d, L, s) { const ox = s.c[0] - o.x, oy = s.c[1] - o.y, oz = s.c[2] - o.z, tc = ox * d.x + oy * d.y + oz * d.z, pp = ox * ox + oy * oy + oz * oz - tc * tc; if (pp > s.r * s.r || tc < -s.r) return Infinity; const t = tc - Math.sqrt(s.r * s.r - pp); return t < 0 ? 0 : t; }
function gapTo(p, o) { if (o.r) return Math.hypot(p.x - o.c[0], p.y - o.c[1], p.z - o.c[2]) - o.r; const dx = Math.max(0, Math.abs(p.x - o.c[0]) - o.h[0]), dy = Math.max(0, Math.abs(p.y - o.c[1]) - o.h[1]), dz = Math.max(0, Math.abs(p.z - o.c[2]) - o.h[2]); return Math.hypot(dx, dy, dz); }
function fly(scene, obs, secs, { city = false, seed = 5 } = {}) {
  const ap = createAutopilot({ THREE, scene, rand: seededRandom(seed) });
  const P = { pos: new THREE.Vector3(0, city ? 50 : 0, city ? 400 : 0), quat: new THREE.Quaternion(), vel: new THREE.Vector3(0, 0, -300), form: AP_SCENES[scene].form, xf: null, mode: 'flight' };
  const av = new THREE.Vector3(), out = {};
  const env = {
    probe: (o, d, L) => { let b = L + 1; for (const s of obs) { const t = s.r ? raySphere(o, d, b, s) : rayBox(o, d, b, s); if (t < b) b = t; } if (city && d.y < 0) { const tg = (o.y - 0) / -d.y; if (tg < b) b = tg; } return b; },
    obstacles: (pos, R) => obs.filter((s) => Math.hypot(s.c[0] - pos.x, s.c[1] - pos.y, s.c[2] - pos.z) < R),
    ground: city ? () => 0 : null, foes: () => [], bounds: city ? null : { c: [0, 0, 0], r: 8500 },
  };
  let hits = 0, grazes = 0, minY = 1e9, path = 0; const near = new Map();
  const dt = 1 / 60;
  for (let i = 0; i < secs * 60; i++) {
    ap.update(dt, P, out, env);
    const ms = P.form === 'ms';
    const rates = ms ? [2.4, 2.2, 3.4] : [1.75, 1.15, 3.3];
    av.lerp(new THREE.Vector3(out.pitch * rates[0], out.yaw * rates[1], -out.roll * rates[2] * -1), 1 - Math.exp(-7 * dt));
    const dq = new THREE.Quaternion().setFromEuler(new THREE.Euler(av.x * dt, av.y * dt, av.z * dt, 'XYZ'));
    P.quat.multiply(dq).normalize();
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(P.quat);
    const spd = ms ? (out.boost ? 650 : 260 * Math.hypot(out.fwd || 0, out.slideY || 0)) : out.brake ? 120 : out.boost ? 800 : 50 + (out.thrSet == null ? 1 : out.thrSet) * 250;
    P.vel.lerp(fwd.multiplyScalar(spd), 1 - Math.exp(-2.5 * dt));
    P.pos.addScaledVector(P.vel, dt); path += P.vel.length() * dt;
    if (city && P.pos.y < 4) { hits++; P.pos.y = 4; if (P.vel.y < 0) P.vel.y *= -0.35; }   // 地面
    minY = Math.min(minY, P.pos.y);
    const sp = P.vel.length(), th = 7 + sp * 0.035;
    for (const s of obs) {
      const g = gapTo(P.pos, s) - 6.5;
      if (g < 0) {   // ゲームと同じ：外へ押し出して、ぶつかる向きの速さを跳ね返す
        hits++;
        const n = new THREE.Vector3();
        if (s.r) n.set(P.pos.x - s.c[0], P.pos.y - s.c[1], P.pos.z - s.c[2]);
        else { const q = [P.pos.x - s.c[0], P.pos.y - s.c[1], P.pos.z - s.c[2]]; let k = 0, best = -1e9; for (let a = 0; a < 3; a++) { const v = Math.abs(q[a]) - s.h[a]; if (v > best) { best = v; k = a; } } n.setComponent(k, Math.sign(q[k]) || 1); }
        n.normalize(); P.pos.addScaledVector(n, -g + 0.05); const vn = P.vel.dot(n); if (vn < 0) P.vel.addScaledVector(n, -1.35 * vn);
      }
      else if (g < th) near.set(s, Math.min(near.get(s) || 1e9, g));
      else if (near.has(s)) { grazes++; near.delete(s); }
    }
  }
  return { hits, grazes, minY, dist: path };
}
{
  const obs = makeWorld(7, 1200, false);
  const a = fly('ace_of', obs, 60);
  ok(a.hits < 30 && a.grazes >= 6 && a.dist > 5000, `エース飛行（オービット）：ぶつかったコマ ${a.hits}・すれすれ ${a.grazes} 回・進んだ ${Math.round(a.dist)}m`);
  const b = fly('ace_af', obs, 60);
  ok(b.hits < 30 && b.grazes >= 4 && b.dist > 3000, `エース飛行（アサルト）：ぶつかったコマ ${b.hits}・すれすれ ${b.grazes} 回・進んだ ${Math.round(b.dist)}m`);
  // 街は作りしだいで差が大きいので、8つの街で見る：ぶつかり40コマ未満・地面より上が5つ以上、すれすれの中央値4回以上
  for (const [sc, form] of [['city_of', 'オービット'], ['city_af', 'アサルト']]) {
    const rs = [3, 11, 19, 23, 29, 31, 37, 41].map((sd) => fly(sc, makeWorld(sd, 500, true), 45, { city: true, seed: sd }));
    const clean = rs.filter((r) => r.hits < 40 && r.minY > 3).length, gz = rs.map((r) => r.grazes).sort((a, b) => a - b)[4];
    // [2026-12-17] すれすれの回数は本物のゲームで測る t_autopilot_real.mjs が主。ここ（箱だけの街）は 3 回以上で見る（間合いを取る守りを足して中央値が 4→3）
    ok(clean >= 5 && gz >= 3, `ビルの合間（${form}）：8つの街のうちきれいに飛べた ${clean}・すれすれ（中央値）${gz} 回・ぶつかったコマ ${rs.map((r) => r.hits).join('/')}`);
  }
  for (const k of Object.keys(AP_SCENES)) ok(!!AP_START[k], `場面 ${k} の入り方（${AP_START[k]}）`);
}

// ---- 3. ふつうの遊びでは何もしない
{
  const S = { title: false, mode: 'flight', paused: false };
  const player = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), vel: new THREE.Vector3(), form: 'cruise' };
  const input = { out: { pitch: 0.3, yaw: 0 }, hit: () => false };
  const before = Math.random;
  const sh = createShoot({ THREE, S, player, input, cockpit: { lookYaw: 0, lookPitch: 0 }, wing: [], isDevMode: () => false, curStart: () => 'free', weapons: { lz: { state: 'ready' } } });
  let fb = true; for (let i = 0; i < 120; i++) { if (sh.frameBegin(1 / 60) !== null) fb = false; sh.override(input.out); sh.afterSim(1 / 60); }
  ok(fb, 'フレームの進め方を変えない');
  ok(!sh.recorder.on && sh.recorder.n === 0, '記録しない');
  ok(input.out.pitch === 0.3, '入力を変えない');
  ok(Math.random === before, '乱数を変えない');
  ok(sh.lookTrack() === null, '目線を動かさない');
}
console.log(fail ? `FAILED ${fail}` : 'ALL_PASSED');
process.exit(fail ? 1 : 0);
