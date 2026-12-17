// t_episode_menu（2026-12-17）：各話選択（#episodes）がスマホでスライド・タップできる作りになっているか（画面なしで css と main.js を読む）。
//   本人「ステージ選ぶ画面をスライドできなかったり、選択して行く先が違う」（iPhone 横向き）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, '..', '..'));
let fails = 0; const check = (n, ok, i = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${i ? ' — ' + i : ''}`); if (!ok) fails++; };
const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const main = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
const touch = fs.readFileSync(path.join(root, 'js/touch.js'), 'utf8');
const rule = (sel) => [...css.matchAll(new RegExp(`(^|[}\\s])${sel.replace(/[#.]/g, (c) => '\\' + c)}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[2]).join(';');
const ep = rule('#episodes');
check('一覧が画面より高いとき上がはみ出さない（中央寄せにしない）', !/align-items:\s*center/.test(ep) && /align-items:\s*flex-start/.test(ep));
check('一覧が短いときは真ん中（margin:auto）', /margin:\s*auto 0/.test(rule('#episodes .epbox')));
check('一覧はスライドできる', /overflow-y:\s*auto/.test(ep));
check('一覧の端でスライドを後ろへ伝えない', /overscroll-behavior:\s*contain/.test(ep));
check('開いている間はタイトルをスライドさせない（css）', /overflow:\s*hidden/.test(rule('#title.epopen')));
check('開いている間はタイトルをスライドさせない（main.js）', /classList\.toggle\('epopen', on\)/.test(main) && /scrollTop = 0/.test(main));
check('行はタップした行の話へ行く（click の dataset.ep）', /addEventListener\('click', \(e\) => \{ e\.stopPropagation\(\); epGo\(b\.dataset\.ep\)/.test(main));
check('メニューのボタンの上では素早い2回目のタップを止めない', /closest\('button, #episodes'\)/.test(touch));
console.log(fails ? `FAILED=${fails}` : 'ALL_PASSED=true'); process.exit(fails ? 1 : 0);
