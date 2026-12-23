// 公開済み2ステージの原本を「読むだけ」で組み込む esbuild の部品。
// 原本のファイルは書き換えない。差し替えは patches.mjs の表だけで、当てはまる箇所がちょうど1つでなければ失敗する。
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { PATCH } from './patches.mjs';
export const repo = path.resolve(import.meta.dirname, '../../..'), here = path.resolve(import.meta.dirname, '..');
export const DIR = { wheat: repo + '/fantasy-wheat-pilgrimage/src', court: repo + '/fantasy-wisteria-court/src', gen: repo + '/camp-tech-research/auto-road/src/gen' };
export const used = new Map(); const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const stages = { name: 'stages', setup(b) {
  // wheat:land（麦の巡礼路）、road:land（麦の部品を街道用にもう一組）、court:kit（白石中庭）、gen:ledger（自動街道）、trial:design（この試作）
  const mk = (tag, f) => ({ path: `${tag}/${f}`, namespace: 'stage', pluginData: { tag, f } });
  b.onResolve({ filter: /^trial:/ }, (a) => ({ path: `${here}/src/${a.path.slice(6)}.js` }));
  b.onResolve({ filter: /^(wheat|road|court|gen):/ }, (a) => { const [tag, f] = a.path.split(':'); return mk(tag, f + '.js'); });
  b.onResolve({ filter: /^\.\//, namespace: 'stage' }, (a) => mk(a.importer.split('/')[0], path.basename(a.path)));
  b.onLoad({ filter: /.*/, namespace: 'stage' }, (a) => { const { tag, f } = a.pluginData, base = f === 'extras.js' ? 'main.js' : f, file = `${DIR[tag === 'road' ? 'wheat' : tag]}/${base}`; let s = fs.readFileSync(file, 'utf8'); used.set(path.relative(repo, file), sha(s));
    for (const [t, n, from, to, why] of PATCH) if (t === tag && n + '.js' === f) { if (typeof from === 'function') { s = from(s); continue; } const c = s.split(from).length - 1; if (c !== 1) throw new Error(`${tag}:${n} の差し替え「${why}」が ${c} か所に当てはまる`); s = s.replace(from, () => to); }
    return { contents: s, loader: 'js', resolveDir: here }; });
} };
