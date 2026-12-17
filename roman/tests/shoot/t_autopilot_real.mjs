// 自動操縦の実地試験  [2026-12-17]
// ノラ：「あと自動操縦　下手すぎて　障害物当たりまくってるよ」
//       「ただ当たらない飛行　ではなくて、ギリギリで避けまくる。これが全くできていない」
//       「できるだけ単調な動きとならないように、アクロバット的な動きにしてほしい。じぐざぐ走行など」
// 偽ブラウザで本物のゲームを撮影モードの自動操縦で飛ばし（ap_real_run.mjs）、各場面で確かめる：
//   1. 構造物・地面への接触が上限以下（ほとんどの場面は 0。敵の体当たり・弾は数えない）
//   2. すれすれの通過（ゲームのかすめ＋構造物・地形のすれすれ）が一定回数以上
//   3. 技（ジグザグ・横すべり・ロール等）が切り替わり続ける：切り替え回数・種類の数・同じ技の最長時間
// 動きは読み込みの順番で少し揺れる（種を決めても同じにならない）ので、各場面を5回飛ばし、
// 接触は「5回の中央値」と「1回の最多」、すれすれは5回の合計で見る。
// 上限は 2026-12-17 に各場面8〜11回ずつ測った値から決めた（街のオービット・ドック・彗星・峡谷はまだときどき触れる）。
// 使い方：node tests/shoot/t_autopilot_real.mjs <roman フォルダー（node_modules/three があること）>
import { spawn } from 'node:child_process';
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const R = path.resolve(process.argv[2] || path.join(here, '..', '..'));
if (!fs.existsSync(path.join(R, 'node_modules/three/build/three.module.js'))) { console.log('SKIP node_modules/three が無い'); process.exit(0); }
const SECS = 30;
// [場面, 開始地点, 接触の中央値の上限, 5回のすれすれの合計の下限]。1回の接触は 6 回まで
const SEEDS = ['1', '2', '3', '4', '5'], MAXONE = 6;
const CASES = [
  ['ace_of', '', 1, 35], ['ace_af', '', 1, 25], ['city_af', '', 1, 35], ['city_of', '', 1, 15],
  ['ace_of', 'drydock', 1, 4], ['ace_of', 'millring', 1, 4], ['ace_of', 'tether', 1, 4], ['ace_of', 'comet', 1, 0], ['ace_of', 'canyon', 2, 50],
];
const run = ([sc, at], seed) => new Promise((res) => {
  const search = `?q=low&shoot=demo&scene=${sc}${at ? '&at=' + at : ''}`;
  const ch = spawn(process.execPath, ['--import', path.join(here, '..', 'boot', 'boot_register.mjs'), path.join(here, 'ap_real_run.mjs')],
    { cwd: R, env: { ...process.env, ROMAN: R, SEARCH: search, SEED: seed, SECS: String(SECS), IMGLOAD: '1' } });
  let out = ''; ch.stdout.on('data', (d) => { out += d; }); ch.stderr.on('data', (d) => { out += d; });
  const to = setTimeout(() => ch.kill('SIGKILL'), 300000);
  ch.on('close', () => { clearTimeout(to); const m = out.match(/APRESULT (.*)/); res(m ? JSON.parse(m[1]) : { fail: out.split('\n').slice(-8).join('\n') }); });
});
const N = Math.max(1, Math.min(4, os.cpus().length));
const jobs = []; CASES.forEach((c, k) => SEEDS.forEach((sd) => jobs.push([k, sd])));
const results = CASES.map(() => []); let next = 0;
await Promise.all(Array.from({ length: N }, async () => { while (next < jobs.length) { const [k, sd] = jobs[next++]; results[k].push(await run(CASES[k], sd)); } }));
let ok = true;
CASES.forEach(([sc, at, maxHit, minNear], k) => {
  const rs = results[k], name = sc + (at ? '@' + at : '');
  const bad = rs.find((r) => r.fail); if (bad) { ok = false; console.log('FAIL ' + name + ': 動かなかった\n' + bad.fail); return; }
  const sum = (f) => rs.reduce((a, r) => a + f(r), 0);
  const per = rs.map((r) => Object.values(r.hits).reduce((a, b) => a + b, 0)), sorted = [...per].sort((a, b) => a - b), med = sorted[Math.floor(sorted.length / 2)], worst = sorted[sorted.length - 1];
  const gz = sum((r) => r.grazes), nr = sum((r) => r.near);
  const sw = Math.min(...rs.map((r) => r.switches)), kinds = Math.min(...rs.map((r) => r.kinds)), maxRun = Math.max(...rs.map((r) => r.maxRun)), errs = sum((r) => r.errors);
  const checks = [
    [rs.every((r) => r.started && r.secs >= SECS - 1), `飛行 ${rs.map((r) => r.secs).join('/')}秒`],
    [errs === 0, `エラー ${errs}${errs ? ' ' + (rs.find((r) => r.errors) || {}).err : ''}`],
    [med <= maxHit && worst <= MAXONE, `接触 ${per.join('/')}（中央値 ${med}・上限 ${maxHit}、1回の最多 ${worst}・上限 ${MAXONE}）`],
    [gz + nr >= minNear, `すれすれ ${gz + nr}（かすめ ${gz}＋構造物 ${nr}、下限 ${minNear}）`],
    [sw >= 6 && kinds >= 3 && maxRun <= 5, `技の切り替え 最少${sw}回・${kinds}種・同じ技の最長 ${maxRun}秒`],
  ];
  const pass = checks.every((c) => c[0]); if (!pass) ok = false;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}: ` + checks.map((c) => (c[0] ? '' : '✗') + c[1]).join(' / '));
});
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
