// NM=<node_modules> node tools/build.mjs （three@0.180.0 と esbuild が必要）→ index.html
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), nm = process.env.NM || path.join(root, 'node_modules'), es = createRequire(path.join(nm, 'x.js'))('esbuild');
const b = async (f) => (await es.build({ entryPoints: [root + f], bundle: true, minify: true, format: 'iife', target: 'es2021', write: false, nodePaths: [nm], charset: 'utf8', legalComments: 'none', alias: { three: path.join(nm, 'three/build/three.module.js') } })).outputFiles[0].text;
const main = await b('/src/view/main.js'), wk = await b('/src/view/worker.js'), tex = Object.fromEntries(fs.readdirSync(root + '/assets').filter(f => f.endsWith('.webp')).map(f => [f.slice(0, -5), 'data:image/webp;base64,' + fs.readFileSync(`${root}/assets/${f}`, 'base64')]));
const safe = (s) => s.replace(/<\/script/g, '<\\/script'), js = (o) => safe(JSON.stringify(o)), lic = '/*! three.js r180 (c) 2010-2025 three.js authors, MIT License */\n';
const html = fs.readFileSync(root + '/src/view/page.html', 'utf8').replace('<!--CODE-->', () => `<script>${safe(fs.readFileSync(root + '/src/view/controls-v1.js', 'utf8'))}</script><script>window.ROAD_TEX=${js(tex)};window.ROAD_WORKER=${js(wk)}</script><script>${lic}${safe(main)}</script>`);
fs.writeFileSync(root + '/index.html', html); console.log('index.html', (html.length / 1e6).toFixed(2), 'MB');
