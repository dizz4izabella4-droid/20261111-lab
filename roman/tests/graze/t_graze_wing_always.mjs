// [2026-12-21] 本人「ギリギリ音声　僚機なし設定以外は全部鳴るように」：grazeSay が任務・訓練で止めない／確率で止めない／僚機なし・消音では止める
// Run: node tests/graze/t_graze_wing_always.mjs <roman>
import fs from 'node:fs';
import path from 'node:path';
const R = path.resolve(process.argv[2] || '.');
const mj = fs.readFileSync(path.join(R, 'js/main.js'), 'utf8');
const i = mj.indexOf('function grazeSay('), body = mj.slice(i, mj.indexOf('\n  }', i));
let all = true; const rep = (n, ok) => { if (!ok) all = false; console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}`); };
rep('no_mission_or_training_block', i > 0 && !/inM1\(\)|S\.range|tut\s*&&/.test(body));
rep('no_random_chance', !/Math\.random|wingSay\(/.test(body));
rep('needs_wing_and_respects_quiet', /w\.state === 'formation'/.test(body) && /evtQuiet\(\)/.test(body) && /S\.mode !== 'flight'/.test(body));
rep('single_graze_every_time_not_stacked', /radio\.say\(key, 1\)/.test(body));
console.log(`ALL_PASSED=${all}`);
