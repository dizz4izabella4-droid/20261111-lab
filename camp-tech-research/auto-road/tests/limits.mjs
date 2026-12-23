// 目標と許容の試験（画面なし）。 node tests/limits.mjs → 合否と tests/limits-result.json
// 1 確定した4本が基準（114bc21）と同じ 2 保存点からの測り直し 3 判定の境目 4 README・報告・画面の数字が実装と一致 5 引き方を変えた試し引き
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
import { Ledger } from '../src/gen/ledger.js'; import * as D from '../src/gen/demo.js'; import { RULE, TOL, gradeLevel, bridgeLevel, planEdge } from '../src/gen/route.js'; import { deckY } from '../src/gen/world.js'; import { rngOf } from '../src/gen/util.js';
const root = path.resolve(import.meta.dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), out = { roads: {} };
let ng = 0; const ok = (n, c, x = '') => { console.log(c ? 'PASS' : 'FAIL', n, x); if (!c) ng++; };
const BASE = '2e9ba13287cf868703f02f8c8b94735c0e4a2ba9b15993d7328e703aebba9aa2'; // 114bc21 の plans（座標・判定・見せ場を含む）の SHA-256
const WANT = { E1: [294.89, 9.62], E2: [288.42, 7.95], E3: [590.62, 13.06], E4: [661.79, 16.03] };
const L = D.build(Ledger); L.connect(structuredClone(D.EDGE4));
const measure = (p) => { // 保存した点だけから測る。橋の上は含めない
  const on = (i) => p.bridges.some(b => i > b.i0 && i < b.i1); let len = 0, g = 0;
  for (let i = 1; i < p.pts.length; i++) { const a = p.pts[i - 1], b = p.pts[i], d = Math.hypot(b[0] - a[0], b[2] - a[2]); len += d; if (!on(i) && !on(i - 1)) g = Math.max(g, Math.abs(b[1] - a[1]) / d); }
  return { len, g }; };

const sha = createHash('sha256').update(JSON.stringify(L.plans)).digest('hex'); ok('4本の道が 114bc21 と完全に同じ', sha === BASE, sha.slice(0, 12));
for (const p of Object.values(L.plans)) {
  const { len, g } = measure(p), [wl, wg] = WANT[p.id], rule = RULE[p.kind];
  const bridges = p.bridges.map(b => { let s = 0; for (let i = 0; i < 100; i++) s = Math.max(s, Math.abs(deckY(b, (i + 1) / 100) - deckY(b, i / 100)) / (b.len / 100)); return { len: b.len, target: rule.bridge, allow: rule.bridge + TOL.bridgeStop, deckSlopePct: +(s * 100).toFixed(1) }; });
  out.roads[p.id] = { length: +len.toFixed(2), gradePct: +(g * 100).toFixed(2), targetPct: +(rule.grade * 100).toFixed(2), verdict: p.verdict, bridges };
  ok(`${p.id} 長さと勾配が検収値と一致し、許容内で「良」`, Math.abs(len - wl) < .02 && Math.abs(g * 100 - wg) < .006 && !gradeLevel(g, rule) && p.bridges.every(b => !bridgeLevel(b.len, rule)) && p.verdict === '良', `${len.toFixed(2)}m ${(g * 100).toFixed(2)}%`);
}
ok('E4 の橋は 10.495m：目標10mを超え、許容16m内', L.plans.E4.bridges.length === 1 && L.plans.E4.bridges[0].len === 10.495);

for (const [k, r] of Object.entries(RULE)) { const e = 1e-6, a = r.grade * TOL.gradeOk, b = r.grade * TOL.gradeStop, c = r.bridge + TOL.bridgeStop;
  ok(`${r.label}：判定の境目`, [gradeLevel(r.grade, r), gradeLevel(a - e, r), gradeLevel(a + e, r), gradeLevel(b - e, r), gradeLevel(b + e, r), bridgeLevel(r.bridge + e, r), bridgeLevel(c, r), bridgeLevel(c + e, r)].join() === '0,0,1,1,2,0,0,2', `良≤${(a * 100).toFixed(2)}% 注意≤${(b * 100).toFixed(2)}% 橋≤${c}m`); }

const n = (v) => String(+v.toFixed(2)), md = read('README.md'), rep = read('report.html'), map = read('src/view/map.js'), route = read('src/gen/route.js');
for (const r of Object.values(RULE)) { const v = [n(r.grade * 100) + '%', n(r.grade * TOL.gradeOk * 100) + '%', n(r.grade * TOL.gradeStop * 100) + '%', r.bridge + 'm', r.bridge + TOL.bridgeStop + 'm'];
  ok(`${r.label}：README と報告の表が実装と同じ`, md.includes(`${r.label} | ${r.width}m | ${v.join(' | ')} |`) && rep.includes(`<td>${r.label}</td>` + v.map(q => `<td class="n">${q}</td>`).join(''))); }
ok('README・報告・画面・判定文が、目標を「上限」と呼ばない', ![md, rep, map, route].some(s => /(勾配|橋)(の長さ)?の上限|の上限 \$|（上限/.test(s)) && /目標/.test(map));

{ // 引き方を変えた試し引き：道の種類 × 通る点
  const R = rngOf(12), t = { tried: 0, 良: 0, 注意: 0, 不可: 0, bridges: 0, bridgeOverAllow: 0, trailBridges: 0, trailBridgeOverTarget: 0, trailBridgeMax: 0 };
  for (const e0 of L.def.edges) for (const kind of Object.keys(RULE)) for (let k = 0; k < 8; k++) {
    const e = { ...structuredClone(e0), kind }, A = L.port(e.from), B = L.port(e.to), u = .3 + .4 * R(), d = (R() - .5) * 160, dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz); delete e.width; if (k) e.overrides = { via: [[A.x + dx * u - dz / l * d, A.z + dz * u + dx / l * d]] };
    const keep = { ...L.plans }; delete keep[e.id]; L.W.setPlans(keep); const p = planEdge(L.W, e, A, B); L.W.setPlans(L.plans); t.tried++; t[p.verdict]++;
    for (const b of p.bridges || []) { t.bridges++; if (bridgeLevel(b.len, RULE[kind])) t.bridgeOverAllow++; if (kind === 'trail') { t.trailBridges++; if (b.len > RULE.trail.bridge) t.trailBridgeOverTarget++; t.trailBridgeMax = Math.max(t.trailBridgeMax, b.len); } } }
  out.trials = t; ok('試し引き96通りが報告の数字と同じ', [t.tried, t.良, t.注意, t.不可, t.bridges, t.bridgeOverAllow, t.trailBridges, t.trailBridgeOverTarget, t.trailBridgeMax].join() === '96,72,7,17,45,0,20,20,13.06', JSON.stringify(t)); }
fs.writeFileSync(path.join(root, 'tests/limits-result.json'), JSON.stringify(out, null, 1)); console.log(ng ? `不合格 ${ng}` : 'すべて合格'); process.exit(ng ? 1 : 0);
