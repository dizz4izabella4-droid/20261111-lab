#!/usr/bin/env node
/* build.js — 地下書庫 試作のデータを検証し、1枚の index.html にまとめる（画像も中に入れるので、ファイル1つで動く）。
 * 流用元 pc98-novel/_engine/build.js の流れ（scenario.txt → JSON、素材の自動検出、1枚にまとめる）を、この試作用に書き直したもの。
 *
 *   node chika-shoko/_engine/build.js                        … chika-shoko/（仮置きの見本）から chika-shoko/index.html を作る
 *   node chika-shoko/_engine/build.js <作品フォルダ> [--out=パス] … <作品フォルダ>/data と assets から作る（既定の出力は <作品フォルダ>/index.html）
 *   node chika-shoko/_engine/build.js --check                … 検証だけ
 * 本文原案や採用絵は公開リポジトリに置かず、非公開の作品フォルダ（例 /mnt/project-files/chika-shoko/madogiwa/）に置いて、ここからビルドする。
 *
 * 素材: assets/background/<背景ID>.jpg|png|webp  assets/face/<人物ID>.jpg|png|webp  assets/item/<資料ID>.jpg|png|webp
 *       置けばデータを直さなくても差し替わる。 */
'use strict';
const fs = require('fs'), path = require('path');
const here = __dirname, argv = process.argv.slice(2);
const gameDir = path.resolve(argv.find(a => !a.startsWith('--')) || path.join(here, '..')), dataDir = path.join(gameDir, 'data');
const outArg = (argv.find(a => a.startsWith('--out=')) || '').slice(6);
const { parse } = require('./tools/scn-parse.js');
const checkOnly = process.argv.includes('--check');
const fail = m => { console.error('\n✖ ' + m); process.exit(1); };
const readJson = n => { try { const o = JSON.parse(fs.readFileSync(path.join(dataDir, n), 'utf8').replace(/^\uFEFF/, '')); delete o._note; return o; } catch (e) { fail(n + ': ' + e.message); } };

const game = { config: readJson('config.json'), characters: readJson('characters.json'), items: readJson('items.json'), backgrounds: readJson('backgrounds.json') };
const r = parse(fs.readFileSync(path.join(dataDir, 'scenario.txt'), 'utf8'), { characters: game.characters });
if (r.errors.length) fail('scenario.txt に誤りがあります（' + r.errors.length + '件）\n  ' + r.errors.join('\n  '));
game.scenario = r.scenario;

/* 素材の自動検出（データ URI にして埋め込む） */
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
function scan(dir) {
  const d = path.join(gameDir, 'assets', dir), o = {};
  if (!fs.existsSync(d)) return o;
  fs.readdirSync(d).forEach(f => { const m = /^(.+)\.(\w+)$/.exec(f); const t = m && MIME[m[2].toLowerCase()]; if (t) o[m[1]] = 'data:' + t + ';base64,' + fs.readFileSync(path.join(d, f)).toString('base64'); });
  return o;
}
let found = 0;
Object.entries(scan('background')).forEach(([id, uri]) => { if (game.backgrounds[id]) { game.backgrounds[id].image = uri; found++; } });
Object.entries(scan('face')).forEach(([id, uri]) => { if (game.characters[id]) { game.characters[id].face = uri; found++; } });
Object.entries(scan('item')).forEach(([id, uri]) => { if (game.items[id]) { game.items[id].image = uri; found++; } });
if (found) console.log('✔ 素材ファイルを ' + found + ' 件埋め込みました');

/* 検証は画面側と同じ関数で行う */
global.window = global; global.PN = { emit() {}, $: () => null };
require('./js/80-player.js');
const errs = PN.player.validate(game);
if (errs.length) fail('シナリオに誤りがあります（' + errs.length + '件）\n  ' + errs.join('\n  '));
const sc = game.scenario.scenes, nCmd = Object.values(sc).reduce((n, s) => n + s.commands.length, 0);
const nText = Object.values(sc).reduce((n, s) => n + s.commands.filter(c => c.type === 'TEXT').length, 0);
console.log('✔ 検証OK: ' + game.config.title + '  場面 ' + Object.keys(sc).length + ' / 命令 ' + nCmd + ' / 文章 ' + nText);
if (checkOnly) process.exit(0);

const read = f => fs.readFileSync(path.join(here, f), 'utf8');
const css = read('css/novel.css');
const js = fs.readdirSync(path.join(here, 'js')).filter(f => /^\d.*\.js$/.test(f)).sort()
  .map(f => '/* ======== ' + f + ' ======== */\n' + read('js/' + f)).join('\n');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const tpl = read('template.html');
const out = tpl.replace('/*@@TITLE@@*/', () => esc(game.config.title))
  .replace('/*@@CSS@@*/', () => css)
  .replace('/*@@DATA@@*/', () => JSON.stringify(game).replace(/</g, '\\u003c'))
  .replace('/*@@JS@@*/', () => js.replace(/<\/script>/g, '<\\/script>'));
const dst = outArg ? path.resolve(outArg) : path.join(gameDir, 'index.html');
fs.writeFileSync(dst, out);
console.log('✔ ' + path.relative(process.cwd(), dst) + '  ' + Math.round(out.length / 1024) + ' KB');
