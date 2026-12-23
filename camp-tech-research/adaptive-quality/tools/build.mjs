// node tools/build.mjs … 1枚で開ける index.html を作る（three@0.180.0 と esbuild が要る。場所は環境変数 NM）
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), nm = process.env.NM || path.join(root, 'node_modules'), es = createRequire(path.join(nm, 'x.js'))('esbuild');
const out = await es.build({ entryPoints: [root + '/app.js'], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, nodePaths: [nm], charset: 'utf8', legalComments: 'none', alias: { three: path.join(nm, 'three/build/three.module.js') } });
const tex = Object.fromEntries(fs.readdirSync(root + '/assets').filter((f) => f.endsWith('.webp')).map((f) => [f.slice(0, -5), 'data:image/webp;base64,' + fs.readFileSync(`${root}/assets/${f}`, 'base64')]));
const safe = (s) => s.replace(/<\/script/g, '<\\/script'), ctl = fs.readFileSync(root + '/scene/controls-v1.js', 'utf8');
const html = fs.readFileSync(root + '/page.html', 'utf8').replace('<!--CODE-->', () => `<script>${safe(ctl)}</script><script>window.TEX=${JSON.stringify(tex)}</script><script>/*! three.js r180 (c) 2010-2025 three.js authors, MIT License */\n${safe(out.outputFiles[0].text)}</script>`);
fs.writeFileSync(root + '/index.html', html); console.log('index.html', (html.length / 1e6).toFixed(2), 'MB');
