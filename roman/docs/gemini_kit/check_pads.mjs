// 着陸面（pads）のチェック（Claude作成。Geminiは改変禁止。実行結果をそのまま報告すること）
// 使い方: node check_pads.mjs ./structures_g.js
// 判定（構造物ごと）:
//  1. pads が4つ以上。+Y向き・−Y向き・横向き（±X/±Z）がそれぞれ1つ以上。
//  2. 各 pad の n は軸の単位ベクトル（±X/±Y/±Z）、w・d は 80m 以上。
//  3. 平ら：pad の面を5m間隔で調べ、全点で「面の1m内側は箱の中」「面の1m外側は箱の外」。
//  4. 上が空いている：pad の面から外へ 2〜60m の空間に、箱が1つもない。
// 最後に PADS_CHECK_PASSED=true / false
const path = process.argv[2]; if (!path) { console.error('usage: node check_pads.mjs ./structures_g.js'); process.exit(2); }
const mod = await import(new URL(path, 'file://' + process.cwd() + '/').href);
const MIN_W = 80, CLEAR = 60, STEP = 5;
const inBox = (b, p) => p[0] > b[0] && p[0] < b[3] && p[1] > b[1] && p[1] < b[4] && p[2] > b[2] && p[2] < b[5];
const inAny = (boxes, p) => boxes.some(({ b }) => inBox(b, p));
let allOk = true;
console.log('name, pads, +Y, -Y, side, padResults(index:w x d:flatPct:clear)');
for (const name of mod.STRUCTURE_NAMES) {
  const r = mod.buildStructure(name), pads = r.pads || [], boxes = r.boxes;
  let up = 0, down = 0, side = 0, ok = pads.length >= 4; const res = [];
  pads.forEach((pd, i) => {
    const n = pd.n || [], ax = n.findIndex((v) => Math.abs(v) === 1), s = n[ax];
    const unit = n.length === 3 && ax >= 0 && n.filter((v) => v !== 0).length === 1;
    if (!unit) { ok = false; res.push(`${i}:BAD_n`); return; }
    if (ax === 1 && s > 0) up++; else if (ax === 1) down++; else side++;
    // 面の上の2軸（u, v）。w は u 方向、d は v 方向（u, v は残りの軸を x→y→z の順）
    const [ua, va] = [0, 1, 2].filter((k) => k !== ax);
    const big = pd.w >= MIN_W && pd.d >= MIN_W;
    let flat = 0, tot = 0, clear = true;
    for (let a = -pd.w / 2; a <= pd.w / 2 + 1e-6; a += STEP) for (let b = -pd.d / 2; b <= pd.d / 2 + 1e-6; b += STEP) {
      const p = pd.c.slice(); p[ua] += Math.max(-pd.w / 2 + 0.5, Math.min(pd.w / 2 - 0.5, a)); p[va] += Math.max(-pd.d / 2 + 0.5, Math.min(pd.d / 2 - 0.5, b));
      const pin = p.slice(), pout = p.slice(); pin[ax] -= s * 1; pout[ax] += s * 1;
      tot++; if (inAny(boxes, pin) && !inAny(boxes, pout)) flat++;
      for (let h = 2; h <= CLEAR; h += STEP) { const q = p.slice(); q[ax] += s * h; if (inAny(boxes, q)) { clear = false; break; } }
    }
    const fp = (100 * flat / tot);
    if (!big || fp < 100 || !clear) ok = false;
    res.push(`${i}:${pd.w}x${pd.d}:${fp.toFixed(1)}%:${clear ? 'clear' : 'BLOCKED'}`);
  });
  if (!(up >= 1 && down >= 1 && side >= 1)) ok = false;
  if (!ok) allOk = false;
  console.log(`${name}, ${pads.length}, ${up}, ${down}, ${side}, ${res.join(' ')}  => ${ok ? 'PASS' : 'FAIL'}`);
}
console.log(`\nPADS_CHECK_PASSED=${allOk}`);
