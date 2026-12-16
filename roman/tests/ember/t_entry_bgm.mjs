// [2026-12-16] 本人「大気圏突入時　BGMカット」：突入（shake）で曲を消す・突入の曲は流さない・ガタガタ音は残す・抜けたら曲を戻す
// 使い方: node tests/ember/t_entry_bgm.mjs（roman フォルダから）
import fs from 'node:fs';
const s = fs.readFileSync(new URL('../../js/ember/ember_line.js', import.meta.url), 'utf8');
let ok = true; const ck = (c, m) => { console.log(c ? 'ok' : 'FAIL', m); if (!c) ok = false; };
const shake = s.split('\n').find(l => l.includes("this.say('shake')")) || '', exit = s.split('\n').find(l => l.includes("this.say('fire_exit')")) || '';
ck(shake.includes('c.bgm.fadeTo?.(0, 1.2)') && shake.includes('c.bgm.hold?.(true)'), '突入：曲を消して、そのまま止めておく');
ck(!shake.includes("set?.('entry')"), '突入の曲（entry）は流さない');
ck(shake.includes('c.audio.entry?.(1, 1.5)'), 'ガタガタ音・低いブースト音は残す');
ck(exit.includes('c.bgm.hold?.(false)') && exit.includes('c.bgm.fadeTo?.(1, 3)'), '突入を抜けたら曲を戻す');
console.log('ALL_PASSED=' + ok);
