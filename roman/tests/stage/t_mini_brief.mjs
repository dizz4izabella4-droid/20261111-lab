// ミニゲームの開始前の説明：全部のミニゲームに中身があるか。使い方：node tests/stage/t_mini_brief.mjs
import { EPISODES } from '../../js/episodes.js';
import { BRIEF, controlsOf } from '../../js/mini_brief.js';
import { ACTIONS } from '../../js/keys.js';
let ok = true; const T = (n, c) => { if (!c) ok = false; console.log(`${c ? 'PASS' : 'FAIL'} ${n}`); };
const minis = EPISODES.filter(e => e.mini), km = Object.fromEntries(ACTIONS.map(([id, , d]) => [id, d]));
for (const e of minis) { const b = BRIEF[e.id]; T(`${e.code} の説明`, b && b.goal && b.tip && b.time && b.steps.length >= 3); }
T('一覧にない話の説明が残っていない', Object.keys(BRIEF).every(id => minis.some(e => e.id === id)));
for (const k of ['pad', 'touch', 'key']) T(`操作の欄（${k}）`, controlsOf(k, km).every(([a, b]) => a && b && !b.includes('—')));
console.log('ALL_PASSED=' + ok); process.exit(ok ? 0 : 1);
