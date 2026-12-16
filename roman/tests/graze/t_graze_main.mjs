// 使い方: node tests/graze/t_graze_main.mjs <three を解決できる roman のコピー>（例 /tmp/rt/roman）  [2026-12-16] すれすれコンボ
const R = process.argv[2]; const fs = await import('fs');
const src = fs.readFileSync(R + '/js/main.js', 'utf8');
const nm = src.slice(src.indexOf('  function nearMiss('), src.indexOf('  function hitPlayer('));
const brk = src.split('\n').find(l => l.includes("src === 'collision' && S.time - S.score.lastT < GRAZE.window"));
const upd = src.split('\n').find(l => l.includes('const gEnd = graze.update('));
const wb = src.split('\n').find(l => l.includes("(!bx.graze && p.y >= b[4] - 1)"));
const mk = () => ({ style: { setProperty() {} }, classList: { s: new Set(), add(...c) { c.forEach(x => this.s.add(x)); }, remove(...c) { c.forEach(x => this.s.delete(x)); }, toggle(c, on) { on ? this.s.add(c) : this.s.delete(c); }, has(c) { return this.s.has(c); } }, textContent: '', offsetWidth: 0, appendChild() {}, querySelector: () => mk() });
globalThis.document = { createElement: mk };
const { GrazeCombo, GRAZE } = await import(R + '/js/graze.js');
const snd = []; const audio = { whoosh() {}, graze: (n) => snd.push('g' + n), grazeEnd: (n) => snd.push('E' + n), grazeBreak: () => snd.push('B') };
const said = []; const grazeSay = (k, p = 1) => said.push(k + (p < 1 ? '?' : ''));
const env = { grazeSay, S: { time: 0, score: { cc: 0, chain: 0, pts: 0, lastT: -99 } }, player: { speed: 300 }, hud: { nearMiss() {} }, mlog() {}, flog: { event() {} }, shake: { add() {} }, ace: { kick() {} }, director: { notify() {} }, audio, graze: new GrazeCombo(null), GRAZE, ember: { autoOn: false }, descent: { autoOn: false }, cine: { locked: false } };
const f = new Function(...Object.keys(env), `${nm}\n return { nearMiss, brk(src){ ${brk}
 }, upd(dt){ ${upd}
 } };`)(...Object.values(env));
const { S, graze } = env; let ok = true; const ck = (c, m) => { console.log(c ? 'ok' : 'FAIL', m); if (!c) ok = false; };
const run = (sec) => { for (let t = 0; t < sec; t += 1 / 60) { S.time += 1 / 60; f.upd(1 / 60); } };
for (let i = 0; i < 6; i++) { f.nearMiss(3, 0, 17); run(1.5); }
ck(S.score.chain === 6 && graze.n === 6 && graze.state === 'on', 'chain of 6 counted');
ck(snd.includes('E5'), 'tier up sound at 5');
ck(said.includes('gz_hot') && said.filter(x => x === 'gz_near?').length >= 3, '×5 で gz_hot、ほかは gz_near を確率で（' + said.join(' ') + '）');
run(3); ck(said.includes('gz_end'), '終わりで gz_end'); ck(graze.state === 'res' && snd.includes('E6'), 'natural end -> result + end chord');
run(3); ck(graze.state === 'off', 'result hides');
f.nearMiss(3, 0, 17); run(1); f.nearMiss(1, 0, 17); run(1);
f.nearMiss(1, 0, 17); ck(said[said.length - 1] === 'gz_razor?', 'とても近いと gz_razor を確率で');
const sb = snd.length; f.brk('collision'); ck(said[said.length - 1] === 'gz_broken', '切れて gz_broken'); ck(graze.state === 'broken' && S.score.chain === 0 && snd[sb] === 'B', 'collision breaks chain');
f.nearMiss(3, 0, 17); ck(S.score.chain === 1, 'restart at 1 after break');
f.brk('enemy_fire'); ck(graze.state === 'on', 'enemy fire does not break');
env.ember.autoOn = true; const cc = S.score.cc; f.nearMiss(3, 0, 17); ck(S.score.cc === cc, 'gated during forced flight');
// worldBoxes condition
const cond = new Function('sp', 'bx', 'b', 'p', `for(;;){ ${wb.replace('continue;', 'return "skip";')} 
 return "count"; }`);
ck(cond(200, { graze: true }, [0,0,0,10,100,10], { y: 150 }) === 'count', 'thin box counts even from above');
ck(cond(200, { graze: false }, [0,0,0,80,100,80], { y: 50 }) === 'count', 'big building wall-side counts');
ck(cond(200, { graze: false }, [0,0,0,80,100,80], { y: 101 }) === 'skip', 'rooftop skim not counted');
ck(cond(50, { graze: true }, [0,0,0,10,100,10], { y: 50 }) === 'skip', 'slow not counted');
console.log('ALL_PASSED=' + ok);
