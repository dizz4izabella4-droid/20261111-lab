// 画質の自動調整係（three.js に依存しない）。使い方は README.md
//  1) 仕事量を「画素」と「三角形」に分け、1コマの時間 ≒ c0 + cp*画素 + cv*三角形 と見積もる
//  2) 落とせる項目を「見た目の損 ÷ 減る時間」の小さい順に選び、足りる所で止める
//  3) 行き先の仕事量も見て、重い場所に着く前にゆっくり変える
//  4) 全部下げても60fpsに届かない時は、30fpsにそろえて画質を戻す（省電力の30fps制限もここで救う）
//  5) 下げても速くならないと起動時に分かっていたら（CPU詰まり）、画質を下げない
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), EPS = 1e-4;
export const TUNE = {
  missRatio: .12, late: 1.25,          // 1.25倍を超えて遅れたコマが12%を超えたら「間に合っていない」
  winFrames: 20, winMs: 320,           // 判断1回に使うコマ数・時間
  down: .88, ahead: .97, up: .86,      // 下げるときの目標、先回りの引き金、上げてよい余裕（目標時間に対する比）
  dwellUp: 4000, probe: 12000, probeMax: 160000, optimism: .92, // 上げる間隔、試し上げの間隔（失敗のたび倍）、試し幅
  tDown: 1.2, tAhead: 4, tUp: 7,       // 端から端まで動かす秒数（間に合わない時／先回り／上げ）
  worth: .4,                           // 見た目の損がこれ以上減るなら上げる
  useless: .12,                        // 全部下げても12%しか減らないなら、下げない
};
export class AdaptiveQuality {
  // knobs: { 名前: { v:[高→低の値], err:[見た目の損の累計] } }
  // load(値の表, 'here'|'ahead') → { pix, tri }（満額の景色を1とした比）
  constructor({ knobs, load, targetFps = 60, refreshMs = 1000 / 60, tune = {} }) {
    this.K = knobs; this.names = Object.keys(knobs); this.load = load; this.t = { ...TUNE, ...tune };
    this.T0 = this.T = Math.max(1000 / targetFps, refreshMs); this.refresh = refreshMs; this.pace = 1; this.stuck = 0; this.paceWait = 30000; this.idx = this.all(0); this.val = this.valuesOf(this.idx); this.log = [];
    this.th = this.th0 = [this.T * .1, this.T * .35, this.T * .35]; this.reset(); this.H = this.t.probe; this.lastUp = -1e9; this.calm = 0; this.useless = false; this.judged = 0; this.long = 0; this.changes = 0;
  }
  all(i) { return Object.fromEntries(this.names.map((n) => [n, Math.min(i, this.K[n].v.length - 1)])); }
  valuesOf(ix) { return Object.fromEntries(this.names.map((n) => [n, this.K[n].v[ix[n]]])); }
  reset() { this.dts = []; this.gpu = []; this.sum = 0; this.skip = 2; }
  ms(x, th = this.th) { return th[0] + th[1] * x.pix + th[2] * x.tri; }
  // 起動時の自己計測：[{pix,tri,ms}] から3係数を決める（係数は0以上）
  calibrate(S) {
    let th = [0, 0, 0]; const X = S.map((s) => [1, s.pix, s.tri]);
    for (let it = 0; it < 4000; it++) for (let j = 0; j < 3; j++) { let a = 0, b = 0; S.forEach((s, i) => { const w = 1 / (s.ms * s.ms), r = s.ms - th[0] * X[i][0] - th[1] * X[i][1] - th[2] * X[i][2] + th[j] * X[i][j]; a += w * X[i][j] * r; b += w * X[i][j] ** 2; }); th[j] = Math.max(0, a / b); }
    this.th = th; this.th0 = [...th]; this.plan(this.t.down, 0); this.val = this.valuesOf(this.idx); this.reset(); return th;
  }
  worst(ix, th) { const v = this.valuesOf(ix); return Math.max(this.ms(this.load(v, 'here'), th), this.ms(this.load(v, 'ahead'), th)); }
  // 満額から始めて、割の良い順に1段ずつ落とす
  solve(budget) {
    const ix = this.all(0); let m = this.worst(ix); const top = m, low = this.worst(this.all(99));
    if (top > budget && low > this.T && (top - low) / top < this.t.useless) return { ix, m, useless: true };
    while (m > budget) { // 最初の1段だけ損が大きい項目（解像度）があるので、何段か先まで見て割の良さを比べる
      let best = null, bs = 1e18; for (const n of this.names) for (let j = ix[n] + 1; j < this.K[n].v.length; j++) { const mj = this.worst({ ...ix, [n]: j }), gain = m - mj; if (gain < this.T * .004) continue; const s = (this.K[n].err[j] - this.K[n].err[ix[n]]) / Math.min(gain, m - budget * .98); if (s < bs) { bs = s; best = [n, j, mj]; } }
      if (!best) break; ix[best[0]] = best[1]; m = best[2];
    }
    return { ix, m };
  }
  plan(b, now) { const p = this.solve(this.T * b); this.apply(p.ix, now, 'まとめて'); return p; }
  apply(ix, now, why) { let d = 0; for (const n of this.names) d += Math.abs(ix[n] - this.idx[n]); if (!d) return false; this.idx = { ...ix }; this.changes++; this.log.push({ t: now, why, ix: { ...ix } }); return true; }
  loss(ix) { return this.names.reduce((q, n) => q + this.K[n].err[ix[n]], 0); }
  settled() { return this.names.every((n) => Math.abs(this.val[n] - this.K[n].v[this.idx[n]]) < EPS); }
  // 画面に出す状態。判断した時の記録ではなく、いま実際に使っている値から毎回作る（判断が休んでいる間も実際とずれない）
  get state() {
    const at = (i) => this.names.every((n) => Math.abs(this.val[n] - this.K[n].v[i < 0 ? this.K[n].v.length - 1 : 0]) < EPS);
    const now = !this.settled() ? '切り替え中' : at(0) ? '満額' : at(-1) ? '最低まで下げた画質' : '一部を下げた画質';
    if (this.long) return now + '・1コマが1秒を超え、判断は休止中';
    if (!this.judged) return now + '・起動時の見積もりのまま（判断前）';
    return now + (this.useless ? '・下げても速くならない' : this.missed ? '・間に合っていない' : '・間に合っている');
  }
  // 毎コマ呼ぶ。dt=前のコマからの間隔(ms)、moving=歩いているか見回しているか、gpuMs=測れる環境だけ。戻り値＝いま使う値
// pace が2の間は、呼ぶ側が前のコマから25ms未満なら描かずに飛ばす（dt は描いたコマどうしの間隔）
  frame(now, dt, { moving = true, gpuMs = 0 } = {}) {
    for (const n of this.names) { // 値は連続して動かす。ただし snap の項目（解像度）は一度で変える：
      // 解像度は少し動かすだけで画面全体の標本点がずれ、1コマの差が1段分とほぼ同じになる（tests/one-frame.json）。滑らせると、そのちらつきが続く
      if (this.K[n].snap) { this.val[n] = this.K[n].v[this.idx[n]]; continue; }
      const v = this.K[n].v, goal = v[this.idx[n]], range = Math.abs(v[0] - v[v.length - 1]), worse = Math.abs(goal - v[0]) > Math.abs(this.val[n] - v[0]);
      const step = range * Math.min(dt, 100) / 1000 / (worse ? (this.missed ? this.t.tDown : this.t.tAhead) : this.t.tUp); this.val[n] += clamp(goal - this.val[n], -step, step);
    }
    this.long = dt > 1000 ? this.long + 1 : 0;
    if (this.skip > 0) { this.skip--; return this.val; }
    if (dt > 1000) { this.reset(); return this.val; } // 別タブから戻った等。毎コマ1秒を超える端末では判断が一度も行われず、起動時の見積もりの設定のままになる
    this.dts.push(dt); if (gpuMs) this.gpu.push(gpuMs); this.sum += dt;
    if (this.dts.length >= this.t.winFrames && this.sum >= this.t.winMs) this.judge(now, moving);
    return this.val;
  }
  judge(now, moving) {
    this.judged++; const T = this.T, s = [...this.dts].sort((a, b) => a - b), med = s[s.length >> 1], d = s.filter((x) => x < Math.max(med * 3, T * 3.2)); // 単発の引っかかりは数えない
    const mean = d.reduce((a, b) => a + b, 0) / d.length, lateR = d.filter((x) => x > T * this.t.late).length / d.length, missed = lateR > this.t.missRatio, x = this.load(this.val, 'here'), g = this.gpu.length ? this.gpu.sort((a, b) => a - b)[this.gpu.length >> 1] : 0;
    this.streak = missed ? (this.streak || 0) + 1 : 0;
    // 画面の更新に合わせて待つので、少しだけ遅れても間隔は2倍に見える。真に受けず控えめに見積もり、続くほど強める
    const est = !missed ? 0 : mean > T * 2.2 ? mean - this.refresh * .5 : T * (1 + (.03 + .09 * lateR) * Math.min(4, this.streak)), pred = this.ms(x); this.reset(); this.skip = 0; this.missed = missed; this.view = { mean, missed, pred, est };
    if (missed) {
      this.calm = 0; if (this.streak === 1) this.before = [...this.th];
      const k = clamp(est / this.ms(x), .8, 1.6); if (k > 1) this.th = this.th.map((q) => q * (1 + (k - 1) * .8));
      if (this.trial && now - this.trial.t < 8000) { this.H = Math.min(this.H * 2, this.t.probeMax); this.trial = null; }
      const low = this.all(99); this.stuck = this.names.every((n) => this.idx[n] === low[n]) && this.settled() ? this.stuck + 1 : 0;
      if (this.stuck >= 3 && this.pace === 1 && this.T0 < 25) { this.pace = 2; this.T = this.T0 * 2; this.stuck = 0; this.paceT = now; this.H = this.t.probe; this.th = this.before; const p = this.solve(this.T * this.t.down); this.apply(p.ix, now, '30fpsにそろえる'); this.lastUp = now; return; }
      const p = this.solve(T * this.t.down); this.useless = !!p.useless; const ix = p.useless ? p.ix : Object.fromEntries(this.names.map((n) => [n, Math.max(p.ix[n], this.idx[n])])); this.apply(ix, now, p.useless ? '戻す（効かない）' : '下げる'); this.lastUp = now;
    } else {
      this.calm ||= now; if (g) { const k = clamp(g / pred, .8, 1.25); this.th = this.th.map((q) => q * (1 + (k - 1) * .3)); } else if (pred > T * .97) this.th = this.th.map((q) => q * (1 + (T * .95 / pred - 1) * .5));
      const cur = this.worst(this.idx), full = this.names.every((n) => this.idx[n] === 0); this.useless = false;
      if (cur > T * this.t.ahead) { const p = this.solve(T * this.t.down); if (!p.useless) this.apply(Object.fromEntries(this.names.map((n) => [n, Math.max(p.ix[n], this.idx[n])])), now, '先回りで下げる'); this.lastUp = now; }
      else if (!full && now - this.lastUp > this.t.dwellUp && this.settled() && moving) { // 上げるのは動いている間だけ。眺めている絵は変えない
        const p = this.solve(T * this.t.up); // 項目の入れ替え（草を戻して解像度を下げる等）も、見た目の損がはっきり減る時だけ行う
        if (this.loss(p.ix) < this.loss(this.idx) - this.t.worth && this.apply(p.ix, now, '上げる')) this.lastUp = now;
        else if (!g && now - Math.max(this.calm, this.lastUp) > this.H) { this.th = this.th.map((q) => q * this.t.optimism); this.trial = { t: now }; this.lastUp = now - this.t.dwellUp; this.calm = now; } // 余力は間隔からは見えないので、少しだけ試す
      }
      if (this.pace === 2 && now - this.paceT > this.paceWait && this.worst(this.all(99)) < this.T0 * .7) { this.pace = 1; this.paceWait *= 4; this.T = this.T0; const p = this.solve(this.T * this.t.down); this.apply(p.ix, now, '60fpsへ戻す'); }
      if (this.trial && now - this.trial.t > 8000) { this.H = this.t.probe; this.trial = null; }
    }
  }
}
