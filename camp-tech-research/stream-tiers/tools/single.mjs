// 1枚版を作る：node tools/single.mjs 出力.html （esbuild が要る。環境変数 ESBUILD で場所を渡せる）
// 素材も部品も1つの HTML に入れるので、ダブルクリックだけで開ける。
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const R = path.resolve(new URL('..', import.meta.url).pathname), es = createRequire(import.meta.url)(process.env.ESBUILD || 'esbuild'), out = process.argv[2];
const pack = async (f) => (await es.build({ entryPoints: [path.join(R, f)], bundle: true, format: 'iife', write: false, minify: true, charset: 'utf8', alias: { three: path.join(R, 'vendor/three.module.min.js') }, logOverride: { 'empty-import-meta': 'silent' } })).outputFiles[0].text;
const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const files = Object.fromEntries(fs.readdirSync(path.join(R, 'assets')).map((f) => [f, fs.readFileSync(path.join(R, 'assets', f)).toString('base64')]));
const worker = await pack('worker.js'), app = await pack('app.js'); let h = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const lic = fs.readFileSync(path.join(R, 'vendor/three-LICENSE.txt'), 'utf8');
const boot = `const A=${JSON.stringify(files)};window.__pack=async n=>{if(!A[n])throw new Error(n+' がありません');return (await fetch('data:application/octet-stream;base64,'+A[n])).arrayBuffer()};window.__workerUrl=URL.createObjectURL(new Blob([${safe(JSON.stringify(worker))}],{type:'text/javascript'}));`;
h = h.replace(/<script type="importmap">[\s\S]*<\/body>/, () => `<!--\n${lic}\n-->\n<script>${safe(fs.readFileSync(path.join(R, 'vendor/controls-v1.js'), 'utf8'))}</script>\n<script>${boot}</script>\n<script>${safe(app)}</script>\n</body>`);
h = h.replace(/<p id="rep"[\s\S]*?<\/p>/, ''); // 1枚版には報告を同梱しない
h = h.replace(/<a class="back"[\s\S]*?<\/a>/g, ''); // 単体では戻り先の研究一覧がない
fs.writeFileSync(out, h); console.log(out, (h.length / 1048576).toFixed(1) + 'MB');
