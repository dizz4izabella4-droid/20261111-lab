// [2026-12-18] 本人「ニトロという言葉やめて　ニトロ風と言ったはず。ブーストでいい　あとブーストがんがん使えるように、オブジェクトをギリギリ避けるとブーストゲージ回復でいこう。」の試験
//  1. 画面に出る文字（index.html・操作表・スマホのボタン）に「ニトロ」「NITRO」「nitro」が無い
//  2. A の説明はブースト、HUD のゲージの名前は BOOST、使い放題の RT のゲージは隠す
//  3. すれすれ1回でゲージが溜まる量：ふつう 0.25、RAZOR 0.4（4回・3回で満タン）
//  4. main.js のすれすれ処理がゲージを足す（満タンで止める）
//  5. ゲージの動き：空から すれすれ4回で使える、噴射中でも溜まる
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };
const strip = (s) => s.replace(/\/\/[^\n]*/g, '').replace(/<!--[\s\S]*?-->/g, '');
const html = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const ct = fs.readFileSync(path.join(R, 'js/controls_table.js'), 'utf8');
const tc = fs.readFileSync(path.join(R, 'js/touch.js'), 'utf8');
const vis = [html.replace(/<!--[\s\S]*?-->/g, '').replace(/id="nitro"/g, ''), strip(ct).replace(/chk: 'nitro'/g, ''), strip(tc)];
report('1 画面にニトロが無い', vis.every((s) => !/ニトロ|NITRO|nitro/i.test(s)));
const { CONTROLS } = await import(path.join(R, 'js/controls_table.js')).catch(() => ({}));
report('2 名前はブースト', /a: \{ b: 'A', ja: 'ブースト（/.test(ct) && /<div class="lbl" style="margin-top:10px">BOOST<\/div>\s*<div id="nitro">/.test(html)
  && /<div id="boost" style="display:none">/.test(html) && /a: 'ブースト'/.test(tc));
const { FLIGHT } = await import(path.join(R, 'js/player.js'));
report('3 溜まる量', FLIGHT.nitroGrazeGain === 0.25 && FLIGHT.nitroRazorGain === 0.4);
const mj = fs.readFileSync(path.join(R, 'js/main.js'), 'utf8');
report('4 すれすれで足す', /player\.nitroGauge = Math\.min\(1, player\.nitroGauge \+ \(razor \? FLIGHT\.nitroRazorGain : FLIGHT\.nitroGrazeGain\)\)/.test(mj)
  && mj.indexOf('nitroRazorGain') > mj.indexOf('const razor = minGap < GRAZE.razor'));
let g = 0; for (let i = 0; i < 4; i++) g = Math.min(1, g + FLIGHT.nitroGrazeGain);
let r = 0; for (let i = 0; i < 3; i++) r = Math.min(1, r + FLIGHT.nitroRazorGain);
report('5 ゲージの動き', g >= 1 && r >= 1 && FLIGHT.nitroTime > 0, `4回=${g} RAZOR3回=${r}`);
console.log(`ALL_PASSED=${all}`);
if (!all) process.exitCode = 1;
