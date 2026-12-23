// node tools/build.mjs  （three@0.180.0 と esbuild が必要。NODE_PATH か node_modules から探す）
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), nm = process.env.NM || path.join(root, 'node_modules'), req = createRequire(path.join(nm, 'x.js')), es = req('esbuild');
const out = await es.build({ entryPoints: [root + '/src/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, nodePaths: [nm], charset: 'utf8', legalComments: 'none', alias: { three: path.join(nm, 'three/build/three.module.js') } });
const tex = Object.fromEntries(fs.readdirSync(root + '/assets').filter(f => f.endsWith('.webp')).map(f => [f.slice(0, -5), 'data:image/webp;base64,' + fs.readFileSync(`${root}/assets/${f}`, 'base64')]));
const safe = (s) => s.replace(/<\/script/g, '<\\/script'), ctl = fs.readFileSync(root + '/src/controls-v1.js', 'utf8');
const lic = '/*! three.js r180\n' + fs.readFileSync(root + '/THREE-LICENSE.txt', 'utf8').trim() + '\n*/\n'; // 許諾文は全文を同梱する
const html = fs.readFileSync(root + '/src/page.html', 'utf8').replace('<!--CODE-->', () => `<script>${safe(ctl)}</script><script>window.VINEYARD_TEX=${JSON.stringify(tex)}</script><script>${lic}${safe(out.outputFiles[0].text)}</script>`);
fs.writeFileSync(root + '/index.html', html); console.log('index.html', (html.length / 1e6).toFixed(2), 'MB');
