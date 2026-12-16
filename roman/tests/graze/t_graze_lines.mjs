// 使い方: node tests/graze/t_graze_lines.mjs <three を解決できる roman のコピー>  [2026-12-16] すれすれの僚機台詞：読み込みと、使い切るまで重複なし
const R = process.argv[2]; const fs = await import('fs');
const mk = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, querySelector: () => mk(), setAttribute() {}, addEventListener() {} });
globalThis.window = globalThis; globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.document = { getElementById: () => mk(), createElement: () => mk(), body: mk() };
globalThis.fetch = async (f) => { const p = R + '/' + f; return fs.existsSync(p) ? { ok: true, json: async () => JSON.parse(fs.readFileSync(p, 'utf8')) } : { ok: false }; };
globalThis.performance = globalThis.performance || { now: () => Date.now() };
const { Radio, LINES } = await import(R + '/js/radio.js');
const r = new Radio({ static() {} });
let ok = true; const ck = (c, m) => { console.log(c ? 'ok' : 'FAIL', m); if (!c) ok = false; };
ck(await r.loadData('conversation/'), 'loadData');
const want = { gz_near: 40, gz_razor: 24, gz_hot: 14, gz_wild: 12, gz_ace: 10, gz_end: 20, gz_broken: 20 };
for (const [k, n] of Object.entries(want)) {
  ck(LINES[k] && LINES[k].length === n, `${k} ${LINES[k] && LINES[k].length} 案`);
  const seen = []; let prev = null, back2back = 0;
  for (let i = 0; i < n * 3; i++) { r.cool = {}; r.queue = []; r.cur = null; r.say(k, 2, true); const id = r.queue[0] && r.queue[0].id; if (id === prev) back2back++; prev = id; seen.push(id); }
  const rounds = [0, 1, 2].map(j => new Set(seen.slice(j * n, (j + 1) * n)).size);
  ck(rounds.every(x => x === n) && back2back === 0, `${k}: 1周ごとに全部ちがう（${rounds}）、続けて同じ0（${back2back}）`);
}
ck(r.queue.every(l => l.key), 'key（表情）が付く');
const two = (() => { r.queue = []; r.cool = {}; for (let i = 0; i < 10; i++) { r.queue = []; r.say('gz_ace', 2, true); if (r.queue.length === 2) return true; } return false; })();
ck(two, '掛け合いは2行とも並ぶ');
// 既存の場面は今までどおり（順に回る）
r.queue = []; r.cool = {}; r.say('near', 2, true); ck(r.queue.length >= 1, '既存の near は鳴る');
// 1.5：話し中でも後ろに並ぶ・雑談は打ち切らない
r.queue = []; r.cool = {}; r.cur = { id: 'x' }; r.epId = 'ep1'; r.queue.push({ ep: true, id: 'e' });
ck(r.say('gz_hot', 1.5) && r.queue.length === 2 && r.epId === 'ep1', '1.5 は話し中でも並び、雑談は残る');
r.queue = []; r.cool = {}; r.cur = { id: 'x' }; ck(!r.say('gz_near', 1), '単発（1）は話し中なら言わない');
console.log('ALL_PASSED=' + ok);
