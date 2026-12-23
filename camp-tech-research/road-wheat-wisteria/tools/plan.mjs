// 街道の計画を1回だけ作って plan.json に凍結する： NM=<node_modules> node tools/plan.mjs
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { stages } from './stages.mjs';
const nm = process.env.NM, root = path.resolve(import.meta.dirname, '..'), es = createRequire(nm + '/x.js')('esbuild');
const out = await es.build({ stdin: { contents: fs.readFileSync(root + '/src/plan-make.js', 'utf8'), resolveDir: root + '/src' }, bundle: true, format: 'esm', write: false, plugins: [stages], alias: { three: nm + '/three/build/three.module.js' }, logLevel: 'error' });
const tmp = os.tmpdir() + '/rw-plan.mjs'; fs.writeFileSync(tmp, out.outputFiles[0].text); const m = await import(tmp); const r = m.make();
console.log(JSON.stringify({ ...r.plan.metrics, verdict: r.plan.verdict, notes: r.plan.notes, ok: r.plan.ok, suggest: r.plan.suggest })); if (!r.plan.ok) process.exit(1);
fs.writeFileSync(root + '/plan.json', JSON.stringify(r)); for (const q of m.profile(r)) console.log(q);
