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

// [2026-12-17] 本人「自動操縦　下手すぎて　障害物当たりまくってるよ」「ただ当たらない飛行　ではなくて、ギリギリで避けまくる。これが全くできていない」
//   「できるだけ単調な動きとならないように、アクロバット的な動きにしてほしい。じぐざぐ走行など」→ 作り直し：
//   1. 守り：進む向き（速度の向き）を太い線で測り、当たるまでの時間が短ければ、いちばん空いた向きへ切る・減速・横へクイック回避。地面のある所は先の地形を見て高さを保つ
//   2. すれすれ：障害物の脇（表面から「すれすれ」の幅の半分ほど）を通る点を次々に選ぶ。左右を交互に選んでスラロームにする
//   3. 技：2.5〜4秒ごとに動きを替える（オービット：ジグザグ横滑り・クイック回避の連続・ロールオーバー・上下の波・ナイフエッジ・スラローム／アサルト：左右スラスターの切り返し・上下・きりもみ・クイックブーストの連続・スラローム）。同じ技は続けない
//   どの技も、その向きが空いているときだけ出す（空いていなければ守りが先）
const PR = 6.5;   // 自機の当たりの半径（main.js の PLAYER_R）
const CRUISE_STYLES = ['slalom', 'zigzag', 'dodge', 'roll', 'wave', 'knife'];
const MS_STYLES = ['slalom', 'strafe', 'hop', 'spin', 'qbzig'];

export function createAutopilot({ THREE, scene = 'ace_of', phone = false, rand = Math.random } = {}) {
  const SC = AP_SCENES[scene] || AP_SCENES.ace_of;
  const V = () => new THREE.Vector3();
  const fwd = V(), up = V(), right = V(), want = V(), l = V(), tmp = V(), tmp2 = V(), tmp3 = V(), qi = new THREE.Quaternion(), aim = V(), wp = V(), wpAfter = V(), vdir = V(), side = V();
  const WUP = new THREE.Vector3(0, 1, 0);
  const GRID = phone ? { ny: 7, np: 5 } : { ny: 11, np: 7 };
  const used = [];              // 最近使った障害物（同じ物ばかり回らない）
  const st = { t: 0, step: 0, stepT: 0, wp: null, wpKey: '', planT: 1, choice: V(), xformT: 0, beamSide: 1, beamT: 0, fireT: 0, lastFire: -9, stuckT: 0, escT: 0, escChk: 0, escDir: V(0, 1, 0), passing: false,
    style: 'slalom', styleT: 0, styleDur: 3, styleN: 0, flip: 1, flipT: 0, slalomSide: 1, bank: null, evadeT: 0, ground: false, gnd: -Infinity,
    hugH: -1, hugS: V(), hugScan: 0, hugPh: 0, hugT: 0, hugOff: 0, ban: V(), banT: 0, rt: false, planChk: 0, planOk: false, wpOut: V(), wpExt: 0, flourish: 0, flN: 0 };
  const stats = { styles: [], moves: { dodge: 0, barrel: 0, side: 0, dash: 0, qb: 0, evade: 0, spin: 0, wave: 0, knife: 0, wp: 0, hug: 0, touch: 0 } };

  const kind = () => (SC.plan[st.step] || SC.plan[SC.plan.length - 1])[0];
  const done = () => st.t >= SC.plan.reduce((a, p) => a + p[1], 0);
  const gAt = (env, p) => (env.ground ? env.ground(p) : -Infinity);
  const grazeW = (speed) => 7 + speed * 0.035;   // ゲームの「すれすれ」の幅（main.js：表面からこの距離より近いと数える）

  /** 太さのある測り方：真ん中と、機体の幅ぶん上下左右にずらした線のいちばん近い所（細い線1本だと角をかすめて当たる） */
  const FAT = phone ? [[1, 0], [-1, 0], [0, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const po = V(), ax = V(), ay2 = V(), escV = V();
  const ESC = [[0, 1.45], [0, 0.8], [0.8, 0.8], [-0.8, 0.8], [1.6, 0.7], [-1.6, 0.7], [2.6, 0.6], [-2.6, 0.6], [3.14, 0.7], [0, 0.2], [1.6, 0.1], [-1.6, 0.1], [0, -0.5], [3.14, -0.3]];   // 抜ける向きの候補 [向きの角, 仰角]
  function probeFat(env, pos, d, L, R = PR + 2.5) {
    let f = env.probe(pos, d, L);
    ax.crossVectors(d, Math.abs(d.y) > 0.9 ? tmp2.set(1, 0, 0) : tmp2.set(0, 1, 0)).normalize(); ay2.crossVectors(ax, d).normalize();
    for (const [a, b] of FAT) { po.copy(pos).addScaledVector(ax, a * R).addScaledVector(ay2, b * R); const g = env.probe(po, d, L); if (g < f) f = g; }
    return f;
  }
  /** 地面の上の余裕：先の t 秒ぶんの道筋で、いちばん足りない高さ（＋なら上げる必要がある） */
  const _gp = V(), GK = [0, 0.25, 0.5, 0.8, 1.1, 1.4], GKR = [0, 0.15, 0.3, 0.45, 0.6];   // 通り道（谷）では近くだけ見る（曲がる谷の先の壁で上へ逃げない。壁は横へ避ける）
  function groundNeed(env, pos, dir, speed, floor) {
    if (!st.ground) return -1e9;
    let need = -1e9;
    for (const k of (st.rt ? GKR : GK)) { _gp.copy(pos).addScaledVector(dir, speed * k); const g = gAt(env, _gp); if (!(g > -1e8)) continue; need = Math.max(need, g + floor - _gp.y); }
    return need;
  }
  const floorH = (P) => (SC.city ? (P.form === 'ms' ? 18 : 24) : (P.form === 'ms' ? 22 : 30));

  /** 次に脇をかすめる点を選ぶ。前方の、まわりに物が多い障害物の横。スラロームのときは左右を交互に */
  function pickWaypoint(P, env, speed) {
    const pos = P.pos, list = env.obstacles(pos, SC.city ? 1800 : 3500) || [];
    const vd = tmp3.copy(P.vel).lengthSq() > 100 ? tmp3.copy(P.vel).normalize() : tmp3.copy(fwd);
    const near = SC.city ? Math.max(120, speed * 0.55) : Math.max(200, speed * 0.7), far = SC.city ? 1200 : clamp(speed * 2.4, 700, 1600);   // 近い物を次々に
    let best = null, bs = -1e9;
    for (let i = 0; i < list.length; i++) {
      const o = list[i]; const key = o.c.map((x) => Math.round(x / 10)).join(',');
      if (used.includes(key)) continue;
      tmp2.set(o.c[0] - pos.x, o.c[1] - pos.y, o.c[2] - pos.z); const d = tmp2.length(); if (d < 1) continue;
      const ext = Math.max(o.h[0], o.h[1], o.h[2]);
      if (ext > 900) continue;   // 大きすぎる物（地形の塊・母艦の外形）は脇を回る点にしない
      if (d - ext < near || d > far + ext) continue;
      const c = tmp2.dot(vd) / d; if (c < (P.form === 'ms' ? (SC.city ? 0.6 : 0.45) : SC.city ? 0.62 : 0.78)) continue;   // オービットは曲がりが大きいと外す：前寄りだけ
      let dense = 0; for (let j = 0; j < list.length; j += Math.max(1, list.length >> 6)) { const q = list[j]; if (Math.abs(q.c[0] - o.c[0]) + Math.abs(q.c[1] - o.c[1]) + Math.abs(q.c[2] - o.c[2]) < (SC.city ? 260 : 700)) dense++; }
      let s = c * 4 + Math.min(dense, 12) * 0.25 - 2 * d / far;
      if (st.ground) { const g = gAt(env, tmp.set(o.c[0], o.c[1], o.c[2])); if (o.c[1] - o.h[1] - g > 34 && SC.city) s += 1.5; if (o.c[1] + o.h[1] < g + 10) s -= 3; }
      if (s > bs) { bs = s; best = o; }
    }
    if (!best) { stats.rej = (stats.rej || {}); stats.rej.none = (stats.rej.none || 0) + 1; return false; }
    const c = tmp.set(best.c[0], best.c[1], best.c[2]), a = tmp2.copy(c).sub(pos).normalize();
    // かすめる側：スラロームは左右交互（進む向きの右・左）、ほかはいま居る側
    right.set(1, 0, 0).applyQuaternion(P.quat);
    const sd = V();
    if (st.style === 'slalom' || st.style === 'strafe') { sd.crossVectors(a, WUP); if (sd.lengthSq() < 1e-4) sd.copy(right); sd.normalize().multiplyScalar(st.slalomSide); }
    else { sd.copy(pos).sub(c); sd.addScaledVector(a, -sd.dot(a)); }
    if (SC.city || st.ground) sd.y = 0;
    if (sd.lengthSq() < 1) sd.set(-a.z, 0, a.x);
    sd.normalize();
    const ext = best.s ? best.h[0] : Math.abs(sd.x) * best.h[0] + Math.abs(sd.y) * best.h[1] + Math.abs(sd.z) * best.h[2];   // 球は半径、箱はその向きの厚み
    const gap = PR + clamp(grazeW(speed) * 0.55, 6, 14);   // 表面から「すれすれ」の幅の半分ほど外を通る（通る正確さ±数m を見込む）
    wp.copy(c).addScaledVector(sd, ext + gap);
    if (st.ground) {   // 地面のある所：低く飛ぶ。下をくぐれる物は下の真ん中、それ以外は物の高さの中
      const g = gAt(env, wp), bot = best.c[1] - best.h[1], top = best.c[1] + best.h[1], fl = floorH(P) + 6;
      if (SC.city && bot - g > 34) { wp.copy(c); wp.y = (g + bot) / 2; }
      else wp.y = clamp(g + fl + (SC.city ? 30 : 55) * rand(), Math.max(g + fl, bot + 12), Math.max(g + fl, bot + 12, top - 12));
    }
    // 通り道を確かめる：そこへの線が空いていて、その点が別の物の中・すぐそばでないこと
    tmp2.copy(wp).sub(pos); const dw = tmp2.length(); tmp2.divideScalar(dw);
    if (probeFat(env, pos, tmp2, dw - 10, PR + 1.5) < dw - 12) { stats.rej = (stats.rej || {}); stats.rej.path = (stats.rej.path || 0) + 1; return false; }
    // 抜けた先（物の向こう側）も空いていること
    wpAfter.copy(wp).addScaledVector(a, ext * 2 + 80);
    tmp2.copy(wpAfter).sub(wp); const da = tmp2.length(); tmp2.divideScalar(da);
    if (env.probe(wp, tmp2, da) < da * 0.9) { stats.rej = (stats.rej || {}); stats.rej.after = (stats.rej.after || 0) + 1; return false; }
    st.wp = wp; st.wpOut.copy(sd); st.wpExt = ext; st.flN = 0; st.wpKey = best.c.map((x) => Math.round(x / 10)).join(',');
    used.push(st.wpKey); if (used.length > 14) used.shift();
    st.slalomSide = -st.slalomSide; stats.moves.wp++;
    return true;
  }

  /** 光線で前を扇形に測って、物の「縁」を見つけ、その縁から「すれすれ」の幅の半分ほど外を通る点を選ぶ。
   *  箱の一覧に無い物（ステージの構造物・リング・リボン・峡谷の壁）にも効く。左右（上下）の縁のどちらを抜けるかはスラロームなら交互 */
  const SA = [], _sd = V(), _sh = V(), _sv = V(), _sdir = V();
  for (let a = -0.6; a <= 0.6001; a += 0.1) SA.push(+a.toFixed(2));
  function rayAt(plane, a, out) { return out.copy(vdir).multiplyScalar(Math.cos(a)).addScaledVector(plane, Math.sin(a)).normalize(); }
  function scanWaypoint(P, env, speed) {
    const pos = P.pos;
    _sh.crossVectors(vdir, WUP); if (_sh.lengthSq() < 1e-4) _sh.copy(right); _sh.normalize(); _sv.crossVectors(_sh, vdir).normalize();
    const Lw = clamp(speed * 2.6, 300, 1500), near = Math.max(70, speed * 0.4), gapS = clamp(grazeW(speed) * 0.55, 6, 14);
    const planes = st.ground ? [_sh] : [_sh, _sv];
    let best = null, bs = -1e9;
    for (const plane of planes) {
      const T = SA.map((a) => env.probe(pos, rayAt(plane, a, _sd), Lw));
      for (let i = 0; i < SA.length - 1; i++) for (const [hi, fi] of [[i, i + 1], [i + 1, i]]) {
        const th = T[hi], tf = T[fi];
        if (!(th < Lw * 0.92) || th < near) continue;
        if (!(tf > th + 60)) continue;   // 隣が空いている（または、ずっと奥）＝ここが縁
        let aH = SA[hi], aF = SA[fi];
        for (let k = 0; k < 4; k++) { const m = (aH + aF) / 2; if (env.probe(pos, rayAt(plane, m, _sd), th + 40) < th + 40) aH = m; else aF = m; }
        const sgn = Math.sign(aF - aH), at = aF + sgn * (PR + gapS) / th;
        const sideSign = plane === _sh ? sgn : 0;   // 物の右（＋）を抜けるか左か
        let s = -Math.abs(at) * 2.2 - th / Lw * 0.8;
        if ((st.style === 'slalom' || st.style === 'strafe') && sideSign) s += sideSign === st.slalomSide ? 0.9 : -0.3;
        if (plane === _sv && st.ground && sgn < 0) continue;   // 地面のある所で下をくぐる縁は選ばない（地面へ寄りすぎる）
        if (s > bs) { rayAt(plane, at, _sdir); const tw = th; tmp.copy(pos).addScaledVector(_sdir, tw); _sd.copy(plane).multiplyScalar(sgn);
          if (st.ground && tmp.y - gAt(env, tmp) < floorH(P) + 4) continue;
          if (probeFat(env, pos, _sdir, tw - 8, PR + 1.5) < tw - 10) continue;
          bs = s; best = { p: tmp.clone(), dir: _sdir.clone(), side: sideSign, out: _sd.clone() }; }
      }
    }
    if (!best) return false;
    wp.copy(best.p); wpAfter.copy(best.p).addScaledVector(best.dir, clamp(speed * 0.6, 90, 260));
    tmp2.copy(wpAfter).sub(wp).normalize();
    if (env.probe(wp, tmp2, wp.distanceTo(wpAfter)) < wp.distanceTo(wpAfter) * 0.9) { stats.rej = stats.rej || {}; stats.rej.after = (stats.rej.after || 0) + 1; return false; }
    st.wp = wp; st.wpOut.copy(best.out); st.wpExt = 40; st.flN = 0; st.wpKey = 'scan'; if (best.side) st.slalomSide = -best.side; stats.moves.wp++; stats.moves.scan = (stats.moves.scan || 0) + 1;
    return true;
  }

  /** 横・上・下のいちばん近い面（壁・船体・岩肌・構造物）を探す。返すのは面までの横の距離（無ければ -1）と、その向き hs */
  const HUGA = []; for (let i = 0, n = phone ? 8 : 12; i < n; i++) HUGA.push(i / n * Math.PI * 2);
  const hs = V(), hd = V(), hpar = V(), rdir = V();
  function hugFind(P, env, speed) {
    _sh.crossVectors(vdir, WUP); if (_sh.lengthSq() < 1e-4) _sh.copy(right); _sh.normalize(); _sv.crossVectors(_sh, vdir).normalize();
    const Lh = clamp(speed * 0.7, 140, 380), TA = 0.35;
    let bh = Lh, found = false;
    for (const a of HUGA) {
      const cx = Math.cos(a), cy = Math.sin(a);
      if (st.ground && cy < -0.35) continue;   // 地面の上：真下（地面）は沿う相手にしない（高さは別に守る）
      hd.copy(_sh).multiplyScalar(cx).addScaledVector(_sv, cy).normalize();
      if (st.banT > 0 && hd.dot(st.ban) > 0.5) continue;
      const h0 = env.probe(P.pos, hd, Lh);
      tmp.copy(hd).multiplyScalar(Math.cos(TA)).addScaledVector(vdir, Math.sin(TA));
      const h1 = env.probe(P.pos, tmp, Lh);
      const hit0 = h0 < Lh * 0.97, hit1 = h1 < Lh * 0.97;
      if (!hit0 && !hit1) continue;
      // 面の向き：2本の当たり点を結んだ線（面に沿う向き）に直角な向き。横の線だけ当たれば、その向き
      let d;
      if (hit0 && hit1) {
        tmp2.copy(tmp).multiplyScalar(h1).addScaledVector(hd, -h0);   // 当たり点1→2（面に沿う）
        tmp2.normalize(); tmp3.copy(hd).addScaledVector(tmp2, -hd.dot(tmp2));
        if (tmp3.lengthSq() < 1e-4) continue;
        tmp3.normalize(); d = h0 * hd.dot(tmp3);
      } else if (hit0) { tmp3.copy(hd); d = h0; }
      else { tmp3.copy(tmp); d = h1; }   // 斜め前だけ：その向きへの距離（近づいている面）
      if (tmp3.dot(vdir) > 0.45) continue;   // 正面を向いた面（前の壁）は沿う相手ではない：避けるのは守りの役目
      if (d < bh) { bh = d; hs.copy(tmp3); found = true; }
    }
    return found ? bh : -1;
  }

  /** 近くに物が無いとき：遠くまで測って、いちばん近い物の方へ寄っていく（すれすれを作る相手を探す） */
  const seekDir = V(); let seekT = 0, seekOk = false;
  function seek(P, env, speed, dt) {
    seekT -= dt; if (seekT > 0) return seekOk;
    seekT = 0.8; seekOk = false;
    const Ls = 3800; let bt = Ls;
    _sh.crossVectors(vdir, WUP); if (_sh.lengthSq() < 1e-4) _sh.copy(right); _sh.normalize(); _sv.crossVectors(_sh, vdir).normalize();
    const pitches = st.ground ? [-0.12, 0, 0.1] : [-0.5, -0.25, 0, 0.25, 0.5];
    for (let iy = -6; iy <= 6; iy++) for (const pp of pitches) {
      const ay = iy * 0.22; _sd.copy(vdir).applyAxisAngle(WUP, ay); _sd.addScaledVector(WUP, Math.sin(pp)).normalize();
      const t = env.probe(P.pos, _sd, Ls); if (t < 250) continue;
      const tt = t * (1 + Math.abs(ay) * 0.35);   // 正面寄りを少しひいき
      if (tt < bt) { bt = tt; seekDir.copy(_sd); seekOk = true; }
    }
    // 何も見えない：行き先の真ん中の方へ（ステージの構造物はたいてい真ん中のまわりにある）
    if (!seekOk && env.bounds) { const b = env.bounds; _sd.set(b.c[0], b.c[1], b.c[2]).sub(P.pos); const dd = _sd.length(); if (dd > Math.min(1500, b.r * 0.2)) { seekDir.copy(_sd.divideScalar(dd)); seekOk = true; } }
    return seekOk;
  }

  /** dir のまわりを測って、ぶつからない向きを選ぶ。格子は細い線で、上位いくつかを太い線で確かめる */
  const cand = [];
  const RING = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];   // まわりの間合いを測る向き [右, 上]
  const WIDE = [[1.57, 0], [-1.57, 0], [2.3, 0], [-2.3, 0], [3.14, 0], [0, 1.2], [0, -1.0], [1.57, 0.6], [-1.57, 0.6], [1.57, -0.5], [-1.57, -0.5], [3.14, 0.6]];   // 行き止まりで見る広い向き [左右, 上下]（いまの進む向き基準）
  function avoid(P, env, dir, L, speed) {
    const pos = P.pos, fl = floorH(P);
    const gpen = (d) => { if (!st.ground) return 0; const n = groundNeed(env, pos, d, Math.max(120, speed), fl); return n > 0 ? -Math.min(3, n / 30 + 1) : 0; };
    const free0 = probeFat(env, pos, dir, L);
    if (free0 >= L * 0.98 && gpen(dir) === 0) { st.choice.copy(dir); return free0; }
    const score = (d, f) => Math.min(f, L) / L * 2.6 + d.dot(dir) * 0.9 + d.dot(vdir) * 0.6 + gpen(d);
    cand.length = 0;
    for (let iy = 0; iy < GRID.ny; iy++) for (let ip = 0; ip < GRID.np; ip++) {
      const ay = (iy / (GRID.ny - 1) - 0.5) * 2 * 1.0, ap = (ip / (GRID.np - 1) - 0.5) * 2 * (st.ground ? 0.5 : 0.7);
      const d = V().copy(dir).applyAxisAngle(up, ay).applyAxisAngle(right, ap).normalize();
      cand.push([score(d, env.probe(pos, d, L)), d]);
    }
    cand.push([score(dir, free0), V().copy(dir)]);
    cand.sort((a, b) => b[0] - a[0]);
    let best = -1e9, bf = free0; st.choice.copy(dir);
    for (let i = 0; i < Math.min(phone ? 3 : 5, cand.length); i++) { const d = cand[i][1], f = probeFat(env, pos, d, L), s = score(d, f); if (s > best) { best = s; st.choice.copy(d); bf = f; } }
    // 前の扇がどこも詰まっている（行き止まり・壁の角）：横・後ろ・上下まで広げて、いちばん空いた向きへ大きく曲がる
    if (bf < Math.max(90, speed * 0.6)) {
      let wb = -1e9;
      for (const [a, e] of WIDE) {
        const d = V().copy(vdir).applyAxisAngle(up, a).applyAxisAngle(right, e).normalize();
        const f = probeFat(env, pos, d, L), s2 = Math.min(f, L) + d.dot(dir) * 30 + gpen(d) * 60;
        if (s2 > wb) { wb = s2; if (f > bf) { st.choice.copy(d); bf = f; } }
      }
    }
    return bf;
  }

  /** 機首を d（世界の向き）へ向ける入力。opt.bank：傾きを決め打ち（ナイフエッジ）。opt.hard：急いで曲がる */
  function steer(P, out, d, opt = {}) {
    l.copy(d).applyQuaternion(qi);
    const errY = Math.atan2(-l.x, -l.z), errP = Math.atan2(l.y, Math.hypot(l.x, l.z));
    const bank = Math.atan2(right.y, up.y);
    const ms = P.form === 'ms';
    let wantBank;
    if (opt.bank != null) wantBank = opt.bank;
    else if (ms || opt.level) wantBank = 0;
    else {
      const off = Math.acos(clamp(-l.z, -1, 1));
      wantBank = off > 0.14 ? clamp(Math.atan2(-l.x, Math.max(0.15, l.y + 0.35)), -1.35, 1.35) : clamp(errY * 3, -0.6, 0.6);
      if (SC.city) wantBank = clamp(wantBank, -1.05, 1.05);
    }
    const k = opt.hard ? 1.6 : 1;
    out.pitch = clamp(errP * (ms ? 3.2 : 2.6) * k, -1, 1);
    out.yaw = clamp(errY * (ms ? 3.0 : 1.6) * k, -1, 1);
    out.roll = clamp((wantBank - bank) * 2.4, -1, 1);
  }

  /** 横（世界の向き s）へ dist ずれても空いているか。ずれた先から前も空いているか */
  function sideClear(env, P, s, dist, speed) {
    if (probeFat(env, P.pos, s, dist + 15, PR + 1) < dist + 15) return false;
    tmp.copy(P.pos).addScaledVector(s, dist);
    if (st.ground && tmp.y - gAt(env, tmp) < floorH(P) + 8) return false;
    return probeFat(env, tmp, vdir, Math.max(120, speed * 0.9), PR + 1) >= Math.max(120, speed * 0.9) * 0.98;
  }

  /** 技の切り替え：同じ技を続けない。地面が近い・物が詰まっているときは向かない技を避ける */
  function nextStyle(P) {
    const list = P.form === 'ms' ? MS_STYLES : CRUISE_STYLES;
    let s = st.style, guard = 0;
    while ((s === st.style || (SC.city && (s === 'wave' || s === 'knife'))) && guard++ < 20) s = list[Math.floor(rand() * list.length)];
    st.style = s; st.styleT = 0; st.styleDur = 2.5 + rand() * 1.5; st.flipT = 0; st.flip = rand() < 0.5 ? 1 : -1; st.styleN++;
    stats.styles.push([+st.t.toFixed(2), s]);
  }

  function update(dt, P, out, env) {
    st.t += dt; st.stepT += dt;
    while (st.step < SC.plan.length - 1 && st.stepT > SC.plan[st.step][1]) { st.stepT -= SC.plan[st.step][1]; st.step++; st.wp = null; st.beamT = 0; }
    qi.copy(P.quat).invert();
    fwd.set(0, 0, -1).applyQuaternion(P.quat); up.set(0, 1, 0).applyQuaternion(P.quat); right.set(1, 0, 0).applyQuaternion(P.quat);
    const speed = P.vel.length();
    if (speed > 10) vdir.copy(P.vel).divideScalar(speed); else vdir.copy(fwd);
    st.gnd = gAt(env, P.pos); st.ground = st.gnd > -1e8;
    // 入力をきれいにしてから決める
    out.pitch = 0; out.yaw = 0; out.roll = 0; out.boost = false; out.brake = false; out.laser = false; out.msl = false; out.mslHeld = false; out.xform = false;
    out.fwd = 0; out.rev = 0; out.slideX = 0; out.slideY = 0; out.dash = 0; out.thrSet = null; out.throttleDelta = 0; out.steer = false; out.steerX = 0;
    out.side = 0; out.dodge = null; out.barrel = 0; out.qb = false; out.nitro = false; out.flip = false; out.drift = false;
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
    return skim(dt, P, out, env, speed, ms);
  }

  /** すれすれ（skim）＋技 */
  function skim(dt, P, out, env, speed, ms) {
    // ---- 技の時計（抜け出している間も進める：同じ技が長く続かない）
    st.styleT += dt; if (st.styleT > st.styleDur || stats.styles.length === 0) nextStyle(P);
    // ---- 詰まった（物の間に挟まって遅い）：次の点を捨て、上へ抜ける
    st.stuckT = speed < (ms ? 50 : 110) ? st.stuckT + dt : Math.max(0, st.stuckT - dt * 2);
    if (st.stuckT > (ms ? 0.7 : 0.35)) st.escT = 1.6;   // オービットは遅いと曲がれないので早めに抜ける
    if (st.escT > 0) {
      st.escT -= dt; st.wp = null; st.stuckT = 0;
      // 抜ける向き：上を中心に14方向を測り、いちばん空いている向き（上寄りを少し優先）。0.3秒ごとに測り直す
      // （真上へ決め打ちすると、ドックの甲板の下などで頭から当たる）
      st.escChk -= dt;
      if (!(st.escChk > 0)) {
        st.escChk = 0.3; let best = -1e9;
        for (const [a, e] of ESC) {
          const ce = Math.cos(e);
          // a は自機の向きを基準に回す
          const fx = fwd.x, fz = fwd.z, fl = Math.hypot(fx, fz) || 1;
          escV.set((fx * Math.cos(a) - fz * Math.sin(a)) / fl * ce, Math.sin(e), (fz * Math.cos(a) + fx * Math.sin(a)) / fl * ce).normalize();
          const f = probeFat(env, P.pos, escV, 220), sc = Math.min(f, 220) + escV.y * 40;
          if (sc > best) { best = sc; st.escDir.copy(escV); }
        }
      }
      want.copy(st.escDir); steer(P, out, want, { level: true });
      if (ms) { out.slideY = 1; out.fwd = 0.3; out.boost = st.escT < 1.2; } else out.thrSet = 1;
      // 向きを変え切る前に前の物へ寄っていく：止まって、抜ける向きの横へ滑る（遅いと曲がれないので横へ動かす）
      const fv = speed > 5 ? probeFat(env, P.pos, vdir, 120, PR + 1.5) : 120;
      if (fv < 25 + speed * 0.5) {
        const sx = st.escDir.dot(right), sy = st.escDir.dot(up);
        if (ms) { out.fwd = 0; out.dash = Math.abs(sx) > 0.25 ? Math.sign(sx) : 0; out.slideY = sy >= 0 ? 1 : -1; }
        else { out.thrSet = 0; out.brake = true; out.boost = false; out.side = Math.abs(sx) > 0.15 ? Math.sign(sx) : (st.flip || 1); }
      }
      return out;
    }
    st.flipT -= dt; let flipped = false;
    const PER = { zigzag: 0.8, dodge: 0.72, roll: 1.25, wave: 1.0, knife: 1.6, strafe: 0.6, hop: 0.8, spin: 1.5, qbzig: 0.5, slalom: 9 }[st.style] || 1;
    if (st.flipT <= 0) { st.flipT = PER; st.flip = -st.flip; flipped = true; }

    // ---- ステージの通り道（谷など）があれば、それに沿って進む
    const rp = env.route ? env.route(P.pos, clamp(speed * 1.6, 300, 900)) : null;
    st.rt = !!rp; if (rp) rdir.copy(rp).sub(P.pos).normalize(); else rdir.copy(vdir);
    // ---- 行きたい向き：すれすれの点 → 抜けた先 → なければまっすぐ（範囲の中・地面の上）
    if (st.wp) {
      tmp.copy(st.wp).sub(P.pos); const d = tmp.length();
      if (!st.passing && (tmp.dot(vdir) < 0 || d < 14)) st.wp = null;
      else if (!st.passing && d < Math.max(30, speed * 0.22)) st.passing = true;
      if (st.passing) {
        const past = -tmp.dot(vdir);   // 点を過ぎた距離
        if (past > 0 && !st.flN) { st.flN = 1; st.flourish = 1; }   // いちばん近づいた直後：外へ技を出す（ギリギリで避けた見え方）
        tmp.copy(wpAfter).sub(P.pos); if (tmp.dot(vdir) < 0 || tmp.length() < 30 || past > st.wpExt + 40) { st.wp = null; st.passing = false; }
      }
    } else st.passing = false;
    st.planT -= dt;
    if (!st.wp && st.planT <= 0 && !st.rt) { st.planT = 0.2; if (!(SC.city && pickWaypoint(P, env, speed))) scanWaypoint(P, env, speed) || pickWaypoint(P, env, speed); }
    if (st.wp && st.passing) want.copy(wpAfter).sub(P.pos).normalize();
    else if (st.wp) {   // 点へ：今の進む向きとのずれを先回りして直す（遅れて大きく外さない）
      want.copy(st.wp).sub(P.pos).normalize();
      if (want.dot(vdir) > 0.3) { tmp.copy(want).sub(vdir); want.addScaledVector(tmp, 1.6).normalize(); }
    }
    else if (st.rt) want.copy(rdir);
    else if (seek(P, env, speed, dt)) { want.copy(seekDir); if (st.ground) { want.y = clamp(want.y, -0.25, 0.25); want.normalize(); } }
    else {
      want.copy(vdir);
      if (env.bounds) { const b = env.bounds; tmp.set(b.c[0], b.c[1], b.c[2]).sub(P.pos); const dist = tmp.length(); const k0 = SC.city ? 0.7 : 0.35;
        if (dist > b.r * k0) want.lerp(tmp.normalize(), clamp((dist - b.r * k0) / (b.r * 0.4), 0.15, 1)).normalize(); }
      if (st.ground) { want.y = clamp((st.gnd + (SC.city ? 45 : 70) - P.pos.y) / 300, -0.35, 0.35); want.normalize(); }
    }
    // ---- 面に沿う：横（上下）に面があれば、そこから「すれすれ」の距離まで寄り、ときどき少し離れてまた寄る（何度もかすめる）。
    //      面に沿って 6 秒たったら 1.5 秒は離れて別の物を探す（同じ壁ばかりにならない）
    let hugging = false;
    st.hugScan -= dt; st.hugOff -= dt; st.banT -= dt;
    // 面の向きは 0.45 秒ごとに測り直し（その間は向きを固定して距離だけ測る：寄る速さ＝その向きの速度が分かる）
    if (st.hugScan <= 0) { st.hugScan = phone ? 0.5 : 0.45; st.hugH = hugFind(P, env, speed); if (st.hugH > 0) st.hugS.copy(hs); }
    else if (st.hugH > 0) { const Lh = clamp(speed * 0.7, 140, 380) + 60; const h = env.probe(P.pos, st.hugS, Lh); st.hugH = h < Lh * 0.98 ? h : -1; if (st.hugH < 0) st.hugScan = 0; }
    if (st.hugH > 0 && st.hugOff <= 0 && !st.wp && speed > 80) {   // すれすれの点が無いときだけ（点があれば点が先）
      hugging = true; st.hugT += dt; st.hugPh += dt; stats.moves.hug += dt;
      if (st.hugT > (st.rt ? 2.6 : 6)) { st.hugT = 0; st.ban.copy(st.hugS); st.banT = st.rt ? 1.4 : 2.5; if (!st.rt) st.hugOff = 1.5; }   // 通り道（谷）では反対の壁へ渡る（壁から壁へのスラローム）
      const gW = grazeW(speed), close = PR + clamp(gW * 0.28, 3.5, 7.5);
      const cyc = st.hugPh % 1.7, tgt = cyc < 1.05 ? close : close + gW + 26;   // 1 秒寄って、0.65 秒離れる
      const s0 = st.hugS, h = st.hugH;
      hpar.copy(rdir).addScaledVector(s0, -rdir.dot(s0)); if (hpar.lengthSq() < 1e-3) hpar.copy(fwd); hpar.normalize();
      const vLat = P.vel.dot(s0), vDes = clamp((h - tgt) * 3.2, -160, h < close + 3 ? 40 : 150);
      const lat = clamp((vDes + (vDes - vLat) * 0.7) / Math.max(100, speed), -0.5, 0.5);
      want.copy(hpar).addScaledVector(s0, lat).normalize();
      if (h < close + 1.5 && Math.abs(vDes - vLat) < 30 && cyc < 1.05) stats.moves.touch += dt;
    } else if (st.hugH <= 0) st.hugT = Math.max(0, st.hugT - dt * 2);
    // ---- 技（向きを少し変える分）：すれすれの点へ向かっている最中は、点を外さない程度に
    const onWp = !!st.wp;
    const final = onWp && st.wp.distanceTo(P.pos) < Math.max(150, speed * 1.1);   // 点の手前：技で向きを曲げない（外さない）
    const wk = final ? 0 : onWp ? 0.45 : 1;
    st.bank = null;
    if (hugging) { if (!ms && st.style === 'knife') st.bank = st.flip * 1.45; }
    else if (!ms) {
      if (st.style === 'zigzag') want.applyAxisAngle(WUP, st.flip * 0.3 * wk).normalize();
      else if (st.style === 'wave') { want.y += st.flip * 0.32 * wk; want.normalize(); }
      else if (st.style === 'knife' && !final) st.bank = st.flip * 1.45;
    } else {
      if (st.style === 'spin') { /* 下で回す */ }
    }
    // ---- 地面：先の地形を見て高さを保つ（どのステージでも）
    if (st.ground) {
      const need = groundNeed(env, P.pos, want, Math.max(100, speed), floorH(P));
      if (need > -10) { want.y = Math.max(want.y, clamp((need + 12) / Math.max(120, speed * 0.8), 0.08, 0.8)); want.normalize(); }
      // 高すぎる：先の地形のいちばん高い所から 40〜90m まで下りる（地面すれすれ・谷の中・構造物の高さで飛ぶ）
      if (need < -40 && !(st.passing)) { const dn = clamp((need + 40 + 25 * Math.sin(st.t * 0.7)) / Math.max(150, speed), -0.32, 0); if (want.y > dn) { want.y = dn; want.normalize(); } }
      const lo = P.pos.y - st.gnd - floorH(P);
      if (lo < 10 && P.vel.y < 0) { want.y = Math.max(want.y, 0.35); want.normalize(); }
    }
    // ---- 守り：進む向きが詰まっていれば、いちばん空いた向きへ
    const L = clamp(speed * (SC.city ? 1.5 : 2.0), SC.city ? 150 : 240, SC.city ? 900 : 1600);
    // 面に沿っているときは、面と平行な向きで前を測る（斜めに寄っている分で壁を「前」と見誤らない）。前が空いていれば寄せる向きのまま
    const freeV = hugging ? probeFat(env, P.pos, hpar, L, PR + 1.2) : probeFat(env, P.pos, vdir, L);
    let free;
    if (hugging && freeV >= L * 0.98 && (!st.ground || groundNeed(env, P.pos, want, Math.max(100, speed), floorH(P)) <= 0)) { st.choice.copy(want); free = freeV; }
    else free = avoid(P, env, want, L, speed);
    let ttc = freeV >= L * 0.98 ? 99 : freeV / Math.max(30, speed);
    if (hugging) { const vl = P.vel.dot(st.hugS); if (vl > 1 && (st.hugH - PR - 1.5) / vl < 0.22) ttc = Math.min(ttc, 0.5); }   // 沿っている面へ寄る速さが速すぎる（間に合わない）
    // すれすれの点へ向かう途中：点までの道と抜けた先が空いていれば、その計画を信じる（曲がり切る前の向きで「前に壁」と見て逃げない）。寸前だけ守る
    st.planChk -= dt;
    if (st.wp && st.planChk <= 0) { st.planChk = 0.1; const tgtP = st.passing ? wpAfter : st.wp; tmp.copy(tgtP).sub(P.pos); const dl = tmp.length(); tmp.divideScalar(dl); st.planOk = probeFat(env, P.pos, tmp, dl, PR + 1.5) >= dl - 4; }
    const planOk = !!st.wp && st.planOk && tmp2.copy(st.passing ? wpAfter : st.wp).sub(P.pos).normalize().dot(vdir) > 0.97;   // 進む向きが計画の線に乗っているときだけ
    const danger = ttc < (planOk ? 0.42 : SC.city ? 0.9 : 1.1) && !(st.passing && freeV > 60);
    if (danger) { st.evadeT = 0.5; if (free < freeV + 20 && freeV < speed * 0.5) st.wp = null; }
    st.evadeT -= dt;
    const evading = st.evadeT > 0;
    steer(P, out, st.choice, { bank: evading ? null : st.bank, hard: evading || final });
    // ---- 速さ
    const tight = free < speed * 0.7 || freeV < speed * 0.7;
    if (ms) { out.fwd = 1; out.boost = !tight && free > (SC.city ? 260 : 500) && freeV > speed * 1.2 + (SC.city ? 150 : 250) && !evading && !(st.wp && !st.passing && st.wp.distanceTo(P.pos) < Math.max(150, speed * 1.2)); }   // 点の手前では吹かさない（行き過ぎて建物へ）
    else {
      // 次の点が遠ければブーストで詰め、近づいたら落とす（点から点へ速く・抜ける所は正確に）
      const wpFar = st.wp && !st.passing && st.planOk && st.wp.distanceTo(P.pos) > Math.max(450, speed * 1.6);
      out.boost = !tight && !evading && !SC.city && !st.ground && (wpFar || (free >= L * 0.9 && !st.wp));
      if (st.wp && !st.passing && !wpFar && speed > 420) out.brake = true;
      out.thrSet = SC.city ? (tight ? 0.3 : 0.6) : tight ? 0.6 : 1;
      out.brake = out.brake || freeV < speed * 0.45 || (evading && freeV < speed * 0.8);
    }
    // ---- まわりの間合い：横・上下のすぐ近くに物があり、そちらへ寄っていれば離れる（遅いときに横へ流れて当たるのを防ぐ）。
    //      すれすれの幅（7m＋速さ×0.035）より内側の 3.5m の隙間は残すので、かすめは数えられる
    {
      let nd = 1e9, nx = 0, ny = 0;
      for (const [a, b] of RING) {
        side.copy(right).multiplyScalar(a).addScaledVector(up, b).normalize();
        const f = env.probe(P.pos, side, PR + 14); if (f < nd) { nd = f; nx = a; ny = b; }
      }
      side.copy(right).multiplyScalar(nx).addScaledVector(up, ny).normalize();
      const vin = P.vel.dot(side);
      if (nd < PR + 3.5 + Math.max(0, vin) * 0.18) {
        stats.moves.space = (stats.moves.space || 0) + 1;
        if (Math.abs(nx) > 0.3) { if (ms) out.dash = -Math.sign(nx); else out.side = -Math.sign(nx); }
        if (Math.abs(ny) > 0.3) { if (ms) out.slideY = -Math.sign(ny); else { want.copy(vdir).addScaledVector(up, -Math.sign(ny) * 0.5).normalize(); steer(P, out, want, { hard: true }); } }
      }
    }
    // ---- 寸前の切り返し：当たるまで 0.6 秒を切ったら、空いている横へクイック回避（オービット）／スラスター（アサルト）
    if (ttc < (planOk ? 0.3 : 0.6) && !(st.passing && freeV > 40)) {
      const sides = [[right, 1, 0], [right, -1, 0], [up, 0, 1], [up, 0, -1]];
      let bestS = null, bestF = 0;
      for (const [b, sx, sy] of sides) { side.copy(b).multiplyScalar(sx || sy); const f = probeFat(env, P.pos, side, 110, PR + 1); if (st.ground && sy < 0) continue; if (f > bestF) { bestF = f; bestS = [sx, sy]; } }
      if (bestS && bestF > 80) {
        if (!ms) out.dodge = { x: bestS[0], y: bestS[1] }; else { out.dash = bestS[0]; out.slideY = bestS[1]; }
        stats.moves.evade++;
      }
      return out;
    }
    if (evading) return out;
    // ---- 技（ボタン）：その向きが空いているときだけ。すれすれの点へ向かっている間は押さない（横へずれて点を外す）。抜けた直後・点の無い間に出す
    if (st.flourish) {   // かすめた直後の技：物から外の向きへ（クイック回避・ロールオーバー・スラスター・クイックブースト）
      st.flourish = 0;
      const ox = st.wpOut.dot(right), oy = st.wpOut.dot(up), ax = Math.abs(ox) >= Math.abs(oy);
      const sx = ax ? Math.sign(ox) : 0, sy = ax ? 0 : Math.sign(oy);
      side.copy(right).multiplyScalar(sx).addScaledVector(up, sy);
      if ((sx || sy) && !(st.ground && sy < 0) && sideClear(env, P, side, ms ? 60 : 85, speed)) {
        if (!ms) {
          if (sx && (st.style === 'roll' || st.style === 'knife') && sideClear(env, P, side, 120, speed)) { out.barrel = -sx; stats.moves.barrel++; }
          else { out.dodge = { x: sx, y: sy }; stats.moves.dodge++; }
        } else if (sx && (st.style === 'qbzig' || st.style === 'spin')) { out.qb = true; out.slideX = sx; stats.moves.qb++; }
        else { out.dash = sx; out.slideY = sy; stats.moves.dash += 0.2; }
        stats.moves.flourish = (stats.moves.flourish || 0) + 1;
        return out;
      }
    }
    if (st.wp && !st.passing) return out;
    if (!ms) {
      if (st.style === 'zigzag') { side.copy(right).multiplyScalar(st.flip); if (sideClear(env, P, side, 60, speed)) { out.side = st.flip; stats.moves.side += dt; } }
      else if (st.style === 'dodge' && flipped) { side.copy(right).multiplyScalar(st.flip); if (sideClear(env, P, side, 85, speed)) { out.dodge = { x: st.flip, y: 0 }; stats.moves.dodge++; } }
      else if (st.style === 'roll' && flipped) { side.copy(right).multiplyScalar(-st.flip); if (sideClear(env, P, side, 120, speed)) { out.barrel = st.flip; stats.moves.barrel++; } }
      else if (st.style === 'wave') stats.moves.wave += dt;
      else if (st.style === 'knife') stats.moves.knife += dt;
    } else {
      if (st.style === 'strafe') { side.copy(right).multiplyScalar(st.flip); if (sideClear(env, P, side, 70, speed)) { out.dash = st.flip; stats.moves.dash += dt; } }
      else if (st.style === 'hop') { side.copy(up).multiplyScalar(st.flip); if (sideClear(env, P, side, 60, speed)) { out.slideY = st.flip; stats.moves.dash += dt; } }
      else if (st.style === 'spin') { out.roll = st.flip; stats.moves.spin += dt; }
      else if (st.style === 'qbzig' && flipped) { side.copy(right).multiplyScalar(st.flip); if (sideClear(env, P, side, 130, speed) && freeV > speed * 0.9 + 60) { out.qb = true; out.slideX = st.flip; stats.moves.qb++; } }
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
    const free = avoid(P, env, want, clamp(speed * 2, 250, 1400), speed);
    steer(P, out, st.choice);
    out.thrSet = d > 2500 ? 1 : 0.7; out.boost = d > 3200 && free > 1200;
    // 前の円錐（ミサイル 40°・3.5km）に入っている数
    let inCone = 0; for (const f of foes) { tmp.copy(f.pos).sub(P.pos); const dd = tmp.length(); if (dd < 3400 && dd > 60 && tmp.dot(fwd) / dd > Math.cos(0.6)) inCone++; }
    if (inCone >= Math.min(6, foes.length) && st.t - st.lastFire > 4.6) { out.msl = true; st.lastFire = st.t; }
    if (st.t - st.lastFire < 1.4) out.mslHeld = true;   // [2026-12-19] ミサイルは長押しでロック・離して発射：1.4秒押して離す
    return out;
  }
  /** 穏やかに：ゆるく左右へ曲がりながら、地面から 90〜160m、ぶつからない向きへ。ブーストなし（僚機が隊形のまま前にいる） */
  function tour(dt, P, out, env, speed) {
    want.copy(fwd); want.y = 0; if (want.lengthSq() < 1e-4) want.set(0, 0, -1); want.normalize();
    want.applyAxisAngle(tmp.set(0, 1, 0), Math.sin(st.t * 0.22) * 0.18);
    if (env.ground) { const g = env.ground(P.pos); want.y = clamp((g + 120 - P.pos.y) / 400, -0.25, 0.3); }
    if (env.bounds) { const b = env.bounds; tmp.set(b.c[0], P.pos.y, b.c[2]).sub(P.pos); const dist = tmp.length(); if (dist > b.r * 0.6) want.lerp(tmp.normalize(), clamp((dist - b.r * 0.6) / (b.r * 0.3), 0, 0.8)); }
    want.normalize();
    const free = avoid(P, env, want, clamp(speed * 2.4, 300, 1200), speed);
    steer(P, out, st.choice);
    out.roll = clamp(out.roll, -0.5, 0.5); out.thrSet = 0.7; out.brake = free < speed * 0.5;
    return out;
  }
  const update0 = (dt, P, out, env) => { want.copy(fwd); const free = avoid(P, env, want, 800, P.vel.length()); steer(P, out, st.choice); out.thrSet = 0.8; out.brake = free < 120; return out; };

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
    get t() { return st.t; }, get done() { return done(); }, get waypoint() { return st.wp; }, get kind() { return kind(); }, get style() { return st.style; }, stats,
    update,
  };
}
