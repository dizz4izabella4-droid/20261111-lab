// 自動配置：台帳にある部品を「選ぶ・置く・確かめる」だけ。新しい形は作らない（three.js なし）
import { validate, part } from './check.js';
const rngOf = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rd = (v) => Math.round(v * 100) / 100;
export function generate(recipe, ledger, seed) {
  for (let t = 0; t < (recipe.rules.tries || 40); t++) {
    const r = rngOf(seed * 1000 + t), used = {}, items = recipe.slots.map((s, n) => {
      const w = s.pick.map(id => Math.pow(recipe.rules.avoidRepeatWeight ?? 1, used[id] || 0)); let k = r() * w.reduce((a, b) => a + b, 0), j = 0; while (j < w.length - 1 && (k -= w[j]) > 0) j++; const id = s.pick[j], p = part(ledger, id); used[id] = (used[id] || 0) + 1;
      const params = {}; for (const [q, d] of Object.entries(p.params)) { const u = (r() + r()) / 2, a = d.default - (d.default - d.min) * .6, b = d.default + (d.max - d.default) * .6; params[q] = rd(a + (b - a) * u); } // 既定値の近くだけで揺らす
      const it = { id: s.id, part: id, seed: seed * 100 + n, params }; if (s.line) it.line = s.line; else { const a = r() * 6.283, q = Math.sqrt(r()) * (s.jitter || 0); it.at = [rd(s.at[0] + Math.cos(a) * q), rd(s.at[1] + Math.sin(a) * q)]; it.yaw = s.yaw ? rd(s.yaw[0] + r() * (s.yaw[1] - s.yaw[0])) : Math.round(r() * 360); } return it; });
    const layout = { schema: 'camp-parts-layout/0.1', id: `${recipe.id}-${seed}`, ledger: ledger.schema, recipe: recipe.id, seed, tries: t + 1, site: recipe.site, rules: recipe.rules, items }; if (!validate(layout, ledger).length) return layout;
  }
  throw Error(`種 ${seed}：条件を満たす配置が見つからない`);
}
