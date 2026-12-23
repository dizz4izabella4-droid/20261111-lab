// 描画命令・三角形・塗り面積・時間（影は動かないので1回目だけ数える。時間は影を除く本描画、960x540、方式の順を入れ替えながら5周）
import { open } from './lib.mjs'; import fs from 'fs'; const { b, p, err } = await open('?test', 960, 540);
const r = await p.evaluate(() => { const M = ['N', 'B', 'C', 'A', 'D', 'E', 'F'], out = {}; for (const v of ['near', 'mid', 'far']) { __t.look(v); const o = out[v] = {}, T = {}; for (const m of M) { const a = __t.draw(m), c = __t.draw(m, { keep: 1 }); o[m] = { calls: c.calls, tris: c.tris, shCalls: a.calls - c.calls, shTris: a.tris - c.tris, area: __t.area(m) }; T[m] = []; }
    for (let k = 0; k < 5; k++) for (const m of k % 2 ? [...M].reverse() : M) { const t = performance.now(); __t.draw(m, { keep: 1 }); T[m].push(performance.now() - t); }
    for (const m of M) { T[m].sort((a, b) => a - b); o[m].ms = +T[m][2].toFixed(1); o[m].msMin = +T[m][0].toFixed(1); o[m].msMax = +T[m][4].toFixed(1); } } return { load: out, gap: __t.gap(), setup: __t.setup }; });
fs.writeFileSync('res/load.json', JSON.stringify(r, null, 1)); for (const v in r.load) for (const m in r.load[v]) console.log(v, m, JSON.stringify(r.load[v][m])); console.log(JSON.stringify(r.gap), JSON.stringify(r.setup), err); await b.close();
