// [2026-12-16] 撮影モードの自動操縦（お手本プレイ）。本人「お手本プレイみたいなのを機械操作でさせることはできないかな？高速で障害物をどんどん避ける動画」
// 欲しい絵（本人の言葉）：フリーフライトでエースっぽく障害物を避けて飛ぶ／イカロスでビルの合間・ビルの下をすれすれ（オービット・アサルト両方。フリーフライトも両方）／
//   ミサイルが大量の敵をロックオンして破壊／極太レーザーが大量のビルを薙ぎ倒す／最後の夕陽。
// ここは考える所だけ：障害物の脇を通る点を次々に選び（すれすれ）、前を光線で測って避け、機首をそちらへ向ける入力（input.out）を作る。
// ゲームの中身は env（shoot_game.js が渡す）からだけ読む。three.js の Vector3/Quaternion は opts.THREE。DOM なし（node の試験で動く）。
//   env.probe(o, d, L)        … 点 o から単位方向 d へ、長さ L までで最初に当たる距離（当たらなければ L 以上）
//   env.obstacles(pos, R)     … pos から R 以内の障害物 [{ c:[x,y,z], h:[hx,hy,hz] }]（箱の中心と半分の大きさ。球は h が全部 r）
//   env.ground(pos)           … その真下の地面の高さ（無ければ -Infinity）
//   env.foes()                … 撃てる敵 [{ pos }]（生きているものだけ）
//   env.bounds                … { c:[x,y,z], r } 行き先の外へ出ないための円（無ければ null）
//   env.weapons               … { lzState():'ready'|'charge'|'fire'|…, lzFull():bool }（レーザーの段階）

export const AP_SCENES = {
  // 名前は撮影ツールの一覧にもそのまま出る
  ace_of:  { label: 'フリーフライト：エース飛行（オービット）', form: 'cruise', plan: [['skim', 95]] },
  ace_af:  { label: 'フリーフライト：エース飛行（アサルト）', form: 'ms', plan: [['skim', 80]] },
  city_of: { label: 'イカロス：ビルの合間をすれすれ（オービット）', form: 'cruise', city: true, plan: [['skim', 80]] },
  city_af: { label: 'イカロス：ビルの合間をすれすれ（アサルト）', form: 'ms', city: true, plan: [['skim', 70]] },
  missile: { label: 'ミサイルで大量の敵をロックオン', form: 'cruise', plan: [['hunt', 75]] },
  laser:   { label: '極太レーザーでビルを薙ぎ倒す', form: 'cruise', city: true, plan: [['skim', 10], ['beam', 22], ['skim', 8], ['beam', 22], ['skim', 8]] },
  // 本人「３秒ぐらいずつ　砂漠のステージと雪原のステージも入れて。僚機が前を飛んでいて、描写が壊れていないところ」→ 穏やかに30秒飛ぶ（僚機は隊形で前）。使う3秒は撮影ツールで選ぶ
  desert:  { label: '砂漠のステージ：僚機と並んで飛ぶ', form: 'cruise', tour: true, plan: [['tour', 30]] },
  snow:    { label: '雪原のステージ：僚機と並んで飛ぶ', form: 'cruise', tour: true, plan: [['tour', 30]] },
};
/** 場面ごとの入り方（episodes.js の start） */
export const AP_START = { ace_of: 'free', ace_af: 'free', missile: 'free', city_of: 'icarus', city_af: 'icarus', laser: 'icarus', desert: 'landship', snow: 'canyon' };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createAutopilot({ THREE, scene = 'ace_of', phone = false, rand = Math.random } = {}) {
  const SC = AP_SCENES[scene] || AP_SCENES.ace_of;
  const V = () => new THREE.Vector3();
  const fwd = V(), up = V(), right = V(), want = V(), l = V(), tmp = V(), tmp2 = V(), qi = new THREE.Quaternion(), aim = V(), wp = V();
  const GRID = phone ? { ny: 7, np: 5 } : { ny: 11, np: 7 };
  const used = [];              // 最近使った障害物（同じ物ばかり回らない）
  const st = { t: 0, step: 0, stepT: 0, wp: null, wpKey: '', planT: 1, choice: V(), ok: false, xformT: 0, beamSide: 1, beamT: 0, fireT: 0, lastFire: -9, alt: 0, stuckT: 0, escT: 0, passing: false };

  const kind = () => (SC.plan[st.step] || SC.plan[SC.plan.length - 1])[0];
  const done = () => st.t >= SC.plan.reduce((a, p) => a + p[1], 0);

  /** 次に脇をかすめる点を選ぶ。前方の、まわりに物が多い障害物の横 */
  function pickWaypoint(P, env, speed) {
    const pos = P.pos, list = env.obstacles(pos, SC.city ? 1800 : 3500) || [];
    const vdir = tmp.copy(P.vel).lengthSq() > 100 ? tmp.copy(P.vel).normalize() : tmp.copy(fwd);
    let best = null, bs = -1e9;
    for (let i = 0; i < list.length; i++) {
      const o = list[i]; const key = o.c.map((x) => Math.round(x / 10)).join(',');
      if (used.includes(key)) continue;
      tmp2.set(o.c[0] - pos.x, o.c[1] - pos.y, o.c[2] - pos.z); const d = tmp2.length(); if (d < 1) continue;
      const ext = Math.max(o.h[0], o.h[1], o.h[2]);
      // 速いほど遠く・正面寄りを選ぶ（曲がりきれない点は選ばない）
      const near = SC.city ? 140 : Math.max(260, speed * 0.8), far = SC.city ? 1500 : 3200;
      if (d - ext < near || d > far + ext) continue;
      const c = tmp2.dot(vdir) / d; if (c < (SC.city ? 0.55 : speed > 500 ? 0.6 : 0.35)) continue;
      // まわりの物の多さ（すれすれが続く所ほど良い）
      let dense = 0; for (let j = 0; j < list.length; j += Math.max(1, list.length >> 6)) { const q = list[j]; if (Math.abs(q.c[0] - o.c[0]) + Math.abs(q.c[1] - o.c[1]) + Math.abs(q.c[2] - o.c[2]) < (SC.city ? 260 : 700)) dense++; }
      let s = c * 3 + Math.min(dense, 12) * 0.25 - d / far;
      if (SC.city) { const under = o.c[1] - o.h[1] - (env.ground ? env.ground(tmp2.set(o.c[0], o.c[1], o.c[2])) : 0); if (under > 34) s += 1.5; }   // 下をくぐれる（張り出し・傾いた棟の上の段）
      if (s > bs) { bs = s; best = o; }
    }
    if (!best) return false;
    // かすめる側：いま居る側（障害物から見て自機の方）へ、表面から gap 離れた点
    const c = tmp.set(best.c[0], best.c[1], best.c[2]), a = tmp2.copy(c).sub(pos).normalize();
    const side = V().copy(pos).sub(c); side.addScaledVector(a, -side.dot(a));
    if (SC.city) side.y = 0;
    if (side.lengthSq() < 1) side.set(-a.z, 0, a.x);
    side.normalize();
    const ext = Math.abs(side.x) * best.h[0] + Math.abs(side.y) * best.h[1] + Math.abs(side.z) * best.h[2];
    const gap = 6.5 + (7 + speed * 0.035) * (SC.city ? 0.5 : 0.55) + 3;   // ゲームの「すれすれ」の幅（7+速さ×0.035）の半分ほど外
    wp.copy(c).addScaledVector(side, ext + gap);
    if (SC.city) {   // 街：低く飛ぶ。下をくぐれる物は下の真ん中、それ以外は地面から 26〜70m（建物の高さの中）
      const g = env.ground ? env.ground(wp) : 0, bot = best.c[1] - best.h[1], top = best.c[1] + best.h[1];
      if (bot - g > 34) { wp.copy(c); wp.y = (g + bot) / 2; }
      else if (P.form === 'ms' || rand() < 0.5) wp.y = clamp(g + 26 + 30 * rand(), bot + 12, Math.max(bot + 12, top - 12));
      else wp.y = Math.max(g + 40, top - 14 - 26 * rand());   // オービットは曲がる半径が大きいので、半分は低い棟の上・高い棟の肩の高さで脇を抜ける
    }
    st.wp = wp; st.wpKey = best.c.map((x) => Math.round(x / 10)).join(',');
    used.push(st.wpKey); if (used.length > 14) used.shift();
    return true;
  }

  /** 太さのある測り方：真ん中と、機体の幅ぶん上下左右にずらした線のいちばん近い所（細い線1本だと角をかすめて当たる） */
  const FAT = phone ? [[1, 0], [-1, 0]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const po = V(), ax = V(), ay2 = V();
  function probeFat(env, pos, d, L, R = 9) {
    let f = env.probe(pos, d, L);
    ax.crossVectors(d, Math.abs(d.y) > 0.9 ? tmp2.set(1, 0, 0) : tmp2.set(0, 1, 0)).normalize(); ay2.crossVectors(ax, d).normalize();
    for (const [a, b] of FAT) { po.copy(pos).addScaledVector(ax, a * R).addScaledVector(ay2, b * R); const g = env.probe(po, d, L); if (g < f) f = g; }
    return f;
  }
  /** dir のまわりを測って、ぶつからない向きを選ぶ。格子は細い線で、上位いくつかを太い線で確かめる */
  const cand = [];
  function avoid(P, env, dir, L) {
    const pos = P.pos;
    const free0 = probeFat(env, pos, dir, L);
    if (free0 >= L * 0.98) { st.choice.copy(dir); return free0; }
    const g0 = SC.city && env.ground ? env.ground(pos) : null;
    const score = (d, f) => { let s = Math.min(f, L) / L * 2.2 + d.dot(dir) * 0.9 + d.dot(fwd) * 0.5; if (g0 != null && pos.y + d.y * Math.max(200, P.vel.length() * 0.9) - g0 < 22) s -= 2; return s; };
    cand.length = 0;
    for (let iy = 0; iy < GRID.ny; iy++) for (let ip = 0; ip < GRID.np; ip++) {
      const ay = (iy / (GRID.ny - 1) - 0.5) * 2 * 0.95, ap = (ip / (GRID.np - 1) - 0.5) * 2 * (SC.city ? 0.45 : 0.6);
      const d = V().copy(dir).applyAxisAngle(up, ay).applyAxisAngle(right, ap).normalize();
      cand.push([score(d, env.probe(pos, d, L)), d]);
    }
    cand.push([score(dir, free0), V().copy(dir)]);
    cand.sort((a, b) => b[0] - a[0]);
    let best = -1e9, bf = free0; st.choice.copy(dir);
    for (let i = 0; i < Math.min(phone ? 3 : 5, cand.length); i++) { const d = cand[i][1], f = probeFat(env, pos, d, L), s = score(d, f); if (s > best) { best = s; st.choice.copy(d); bf = f; } }
    return bf;
  }

  /** 機首を d（世界の向き）へ向ける入力 */
  function steer(P, out, d, opt = {}) {
    l.copy(d).applyQuaternion(qi);
    const errY = Math.atan2(-l.x, -l.z), errP = Math.atan2(l.y, Math.hypot(l.x, l.z));
    const bank = Math.atan2(right.y, up.y);
    const ms = P.form === 'ms';
    let wantBank;
    if (ms || opt.level) wantBank = 0;
    else {
      const off = Math.acos(clamp(-l.z, -1, 1));
      wantBank = off > 0.14 ? clamp(Math.atan2(-l.x, Math.max(0.15, l.y + 0.35)), -1.35, 1.35) : clamp(errY * 3, -0.6, 0.6);
      if (SC.city) wantBank = clamp(wantBank, -1.05, 1.05);
    }
    out.pitch = clamp(errP * (ms ? 3.2 : 2.6), -1, 1);
    out.yaw = clamp(errY * (ms ? 3.0 : 1.6), -1, 1);
    out.roll = clamp((wantBank - bank) * 2.4, -1, 1);
  }

  function update(dt, P, out, env) {
    st.t += dt; st.stepT += dt;
    while (st.step < SC.plan.length - 1 && st.stepT > SC.plan[st.step][1]) { st.stepT -= SC.plan[st.step][1]; st.step++; st.wp = null; st.beamT = 0; }
    qi.copy(P.quat).invert();
    fwd.set(0, 0, -1).applyQuaternion(P.quat); up.set(0, 1, 0).applyQuaternion(P.quat); right.set(1, 0, 0).applyQuaternion(P.quat);
    const speed = P.vel.length();
    // 入力をきれいにしてから決める
    out.pitch = 0; out.yaw = 0; out.roll = 0; out.boost = false; out.brake = false; out.laser = false; out.msl = false; out.xform = false;
    out.fwd = 0; out.rev = 0; out.slideX = 0; out.slideY = 0; out.dash = 0; out.thrSet = null; out.throttleDelta = 0; out.steer = false; out.steerX = 0;
    // 形：場面の形へ変える（変形の最中は押さない）
    st.xformT -= dt;
    const wantForm = kind() === 'beam' || kind() === 'hunt' ? 'cruise' : SC.form;
    if (P.mode === 'flight' && P.form !== wantForm && !P.xf && st.xformT <= 0) { out.xform = true; st.xformT = 2.5; }
    if (P.mode === 'prep') { out.boost = !P.taxiHold; return out; }   // 甲板：歩いて、カタパルトで発進
    if (P.mode !== 'flight') return out;
    const ms = P.form === 'ms';
    const k = kind();
    if (k === 'beam') return beam(dt, P, out, env, speed);
    if (k === 'hunt') return hunt(dt, P, out, env, speed);
    if (k === 'tour') return tour(dt, P, out, env, speed);
    // ---- すれすれ（skim）
    // 詰まった（物の間に挟まって遅い）：次の点を捨て、上へ抜ける
    st.stuckT = speed < (ms ? 50 : 90) ? st.stuckT + dt : Math.max(0, st.stuckT - dt * 2);
    if (st.stuckT > 0.7) st.escT = 1.6;
    if (st.escT > 0) {
      st.escT -= dt; st.wp = null; st.stuckT = 0;
      want.set(0, 1, 0).addScaledVector(fwd, 0.3);
      // いちばん近い物から離れる向きも足す（壁に沿って擦り続けない）
      { let bd = 1e9, bx = 0, bz = 0; for (const o of env.obstacles(P.pos, 200) || []) { const dx = P.pos.x - o.c[0], dz = P.pos.z - o.c[2], gx = Math.max(0, Math.abs(dx) - o.h[0]), gz = Math.max(0, Math.abs(dz) - o.h[2]), g = Math.hypot(gx, gz); if (g < bd) { bd = g; bx = gx >= gz ? Math.sign(dx) : 0; bz = gz > gx ? Math.sign(dz) : 0; } }
        if (bd < 60) want.x += bx * 0.8, want.z += bz * 0.8; }
      want.normalize(); steer(P, out, want, { level: true });
      if (ms) { out.slideY = 1; out.fwd = 0.3; out.boost = st.escT < 1.2; } else out.thrSet = 1;
      return out;
    }
    if (st.wp) {   // 通り過ぎた・近づいた・後ろになったら次へ
      tmp.copy(st.wp).sub(P.pos); const d = tmp.length();
      if (tmp.dot(fwd) < 0 || d < 12) st.wp = null;                 // 通り過ぎた
      else if (d < 40 + speed * 0.08) st.passing = true;            // 脇を抜けるところ：向きを変えずにまっすぐ（ここで曲がると離れてしまう）
    } else st.passing = false;
    st.planT -= dt;
    if (!st.wp && st.planT <= 0) { st.planT = 0.25; pickWaypoint(P, env, speed); }
    if (st.wp && st.passing) want.copy(P.vel).normalize();
    else if (st.wp) want.copy(st.wp).sub(P.pos).normalize();
    else {   // 次の点が無い：まっすぐ、街なら高さを保って、範囲の外へは出ない
      want.copy(fwd);
      if (env.bounds) { const b = env.bounds; tmp.set(b.c[0], b.c[1], b.c[2]).sub(P.pos); const dist = tmp.length(); const k0 = SC.city ? 0.7 : 0.3;   // 宇宙：物の無い所では中の方へ戻る
        if (dist > b.r * k0) want.lerp(tmp.normalize(), clamp((dist - b.r * k0) / (b.r * 0.4), 0.15, 1)).normalize(); }
      if (SC.city && env.ground) { const g = env.ground(P.pos); want.y = clamp((g + 45 - P.pos.y) / 300, -0.35, 0.35); want.normalize(); }
    }
    // 街：地面に近すぎたら上へ（下へ向かっているときは特に）。オービットは翼があるので少し高め
    if (SC.city && env.ground) {
      const floor = env.ground(P.pos) + (ms ? 18 : 26), lo = Math.min(P.pos.y, P.pos.y + P.vel.y * 0.7) - floor;   // 0.7秒先の高さで見る
      if (lo < 14 && (want.y < 0.12 || P.vel.y < 0)) { want.y = Math.max(want.y, clamp((14 - lo) / 40, 0.12, 0.6) - Math.min(0, P.vel.y) / Math.max(60, speed)); want.normalize(); }
    }
    const L = clamp(speed * (SC.city ? 1.6 : 2.2), SC.city ? 160 : 250, SC.city ? 900 : 1600);
    const free = avoid(P, env, want, L);
    steer(P, out, st.choice);
    // 速さ：開けていれば加速、詰まっていれば緩める
    const tight = free < speed * 0.7;
    if (ms) { out.fwd = 1; out.boost = !tight && free > (SC.city ? 260 : 500); }
    else {
      out.boost = !tight && free >= L * 0.9 && !SC.city;
      out.thrSet = SC.city ? (tight ? 0.35 : 0.85) : 1;
      out.brake = free < speed * 0.35;
    }
    if (free < 60 && !st.passing) st.wp = null;
    return out;
  }

  /** 敵の群れへ寄って、たくさん前に入ったらミサイル */
  function hunt(dt, P, out, env, speed) {
    const foes = (env.foes && env.foes()) || [];
    if (!foes.length) return update0(dt, P, out, env);
    // 群れの重心に近い、前方の敵の固まり
    let best = null, bs = -1e9;
    for (const f of foes) {
      tmp.copy(f.pos).sub(P.pos); const d = tmp.length(); if (d < 1) continue;
      let n = 0; for (const g of foes) if (g.pos.distanceToSquared(f.pos) < 600 * 600) n++;
      const s = n * 1.2 - d / 1500 + tmp.dot(fwd) / d;
      if (s > bs) { bs = s; best = f; }
    }
    aim.copy(best.pos); tmp.copy(aim).sub(P.pos); const d = tmp.length();
    want.copy(tmp).normalize();
    if (d < 700) { want.addScaledVector(right, 0.9).normalize(); }   // 近すぎ：脇へ抜けて回り込む
    const free = avoid(P, env, want, clamp(speed * 2, 250, 1400));
    steer(P, out, st.choice);
    out.thrSet = d > 2500 ? 1 : 0.7; out.boost = d > 3200 && free > 1200;
    // 前の円錐（ミサイル 40°・3.5km）に入っている数
    let inCone = 0; for (const f of foes) { tmp.copy(f.pos).sub(P.pos); const dd = tmp.length(); if (dd < 3400 && dd > 60 && tmp.dot(fwd) / dd > Math.cos(0.6)) inCone++; }
    if (inCone >= Math.min(6, foes.length) && st.t - st.lastFire > 4.6) { out.msl = true; st.lastFire = st.t; }
    return out;
  }
  /** 穏やかに：ゆるく左右へ曲がりながら、地面から 90〜160m、ぶつからない向きへ。ブーストなし（僚機が隊形のまま前にいる） */
  function tour(dt, P, out, env, speed) {
    want.copy(fwd); want.y = 0; if (want.lengthSq() < 1e-4) want.set(0, 0, -1); want.normalize();
    want.applyAxisAngle(tmp.set(0, 1, 0), Math.sin(st.t * 0.22) * 0.18);
    if (env.ground) { const g = env.ground(P.pos); want.y = clamp((g + 120 - P.pos.y) / 400, -0.25, 0.3); }
    if (env.bounds) { const b = env.bounds; tmp.set(b.c[0], P.pos.y, b.c[2]).sub(P.pos); const dist = tmp.length(); if (dist > b.r * 0.6) want.lerp(tmp.normalize(), clamp((dist - b.r * 0.6) / (b.r * 0.3), 0, 0.8)); }
    want.normalize();
    const free = avoid(P, env, want, clamp(speed * 2.4, 300, 1200));
    steer(P, out, st.choice);
    out.roll = clamp(out.roll, -0.5, 0.5); out.thrSet = 0.7; out.brake = free < speed * 0.5;
    return out;
  }
  const update0 = (dt, P, out, env) => { want.copy(fwd); const free = avoid(P, env, want, 800); steer(P, out, st.choice); out.thrSet = 0.8; out.brake = free < 120; return out; };

  /** 極太：ビルの多い方へ向けて溜め、撃ちながら横へ薙ぐ */
  function beam(dt, P, out, env, speed) {
    st.beamT += dt;
    const W = env.weapons, s = W ? W.lzState() : 'ready';
    if (st.beamT < 3 && s !== 'charge' && s !== 'fire') {   // 向きを決める：前方の建物の多い方へ、地面から少し上
      const list = env.obstacles(P.pos, 2600) || []; let cx = 0, cy = 0, cz = 0, n = 0;
      for (const o of list) { tmp.set(o.c[0] - P.pos.x, o.c[1] - P.pos.y, o.c[2] - P.pos.z); const d = tmp.length(); if (d > 400 && tmp.dot(fwd) / d > 0.4) { cx += o.c[0]; cy += o.c[1]; cz += o.c[2]; n++; } }
      if (n) { aim.set(cx / n, cy / n, cz / n); want.copy(aim).sub(P.pos).normalize(); want.y = clamp(want.y, -0.25, 0.05); want.normalize(); }
      else want.copy(fwd).setY(-0.08).normalize();
      steer(P, out, want, { level: true }); out.thrSet = 0.3; out.brake = speed > 200;
      // 高さ：建物の上を少し越える所（60〜140m）
      if (env.ground) { const g = env.ground(P.pos); out.pitch = clamp(out.pitch + (g + 95 - P.pos.y) * 0.01, -1, 1); }
      return out;
    }
    if (s === 'ready' || s === 'charge') {   // 溜め：押し続け、溜まりきったら離す
      out.laser = !(W && W.lzFull());
      steer(P, out, fwd, { level: true }); st.beamSide = st.beamSide || 1;
      return out;
    }
    if (s === 'fire') {   // 照射中：左右へ薙ぐ（動けないので向きだけ）
      st.fireT += dt;
      out.yaw = st.beamSide * 0.55; out.pitch = Math.sin(st.fireT * 1.7) * 0.12; out.roll = 0;
      return out;
    }
    st.beamSide = -st.beamSide; st.fireT = 0;
    want.copy(fwd); steer(P, out, want, { level: true }); out.thrSet = 0.5;
    return out;
  }

  return {
    scene, label: SC.label, form: SC.form, city: !!SC.city, start: AP_START[scene] || 'free', seconds: SC.plan.reduce((a, p) => a + p[1], 0),
    get t() { return st.t; }, get done() { return done(); }, get waypoint() { return st.wp; }, get kind() { return kind(); },
    update,
  };
}
