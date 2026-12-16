#!/usr/bin/env node
// ストーリーボードの点検機（2026-12-16）。storyboards/<名前>.json を読んで、知らない言葉・無い台詞・無い点・数の誤りを探す。
// 使い方（roman/ で）：node tools/storyboard/check_board.mjs [storyboards/xxx.json …]（何も書かなければ storyboards/ の全部。_ で始まるひな形は書き方だけ見る）
// 直す所が 1 つでもあれば終了コード 1。公開前の点検（tools/precheck）からも呼ばれる。使える言葉は js/story/board_vocab.js。
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '..', '..');

export async function checkBoard(file, root = ROOT) {
  const V = await import(pathToFileURL(path.join(root, 'js/story/board_vocab.js')).href);
  const problems = [], notes = [];
  const P = (m) => problems.push(m), N = (m) => notes.push(m);
  const template = path.basename(file).startsWith('_');
  let b;
  try { b = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { P(`JSON として読めない（${e.message}）`); return { problems, notes }; }
  for (const k of Object.keys(b)) if (!V.BOARD_KEYS.includes(k)) P(`知らない項目「${k}」（使えるのは ${V.BOARD_KEYS.join('・')}）`);
  if (!b.name) P('name が無い');
  else if (!template && b.name !== path.basename(file, '.json')) P(`name「${b.name}」がファイル名と違う`);
  // start：行き先（warp.js などの DESTS の id）
  if (b.start && !template) {
    const js = fs.readdirSync(path.join(root, 'js'), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n');
    if (!new RegExp(`id:\\s*'${b.start.replace(/[^a-z0-9_-]/gi, '')}'`).test(js)) P(`start「${b.start}」という行き先が見つからない`);
  }
  // 台詞ファイル
  let triggers = null;
  if (b.lines && !template) {
    try { const lf = JSON.parse(fs.readFileSync(path.join(root, b.lines), 'utf8')); triggers = new Set((lf.lines || []).map((l) => l.trigger)); }
    catch (e) { P(`台詞ファイル ${b.lines} が読めない（${e.message}）`); }
  }
  let scenes = [];
  try { const bg = fs.readFileSync(path.join(root, 'js/bgm.js'), 'utf8'); const m = bg.match(/SCENE_TRACK = \{([^}]*)\}/); scenes = m ? [...m[1].matchAll(/(\w+):/g)].map((x) => x[1]) : []; scenes.push('flight'); } catch { /* bgm.js が無いときは曲名を見ない */ }
  const pts = b.points || {};
  for (const [k, v] of Object.entries(pts)) if (!Array.isArray(v) || v.length !== 3 || !v.every((x) => typeof x === 'number')) P(`点「${k}」は [x, y, z] の数 3 つにする`);
  const pt = (name, where) => { if (!(name in pts)) P(`${where}：点「${name}」が points に無い`); };
  const isNum = (x) => typeof x === 'number' && isFinite(x);
  if (!Array.isArray(b.beats) || !b.beats.length) { P('beats（場面の並び）が無い'); return { problems, notes }; }
  const ids = new Set();
  b.beats.forEach((bt, i) => {
    const W = `場面${i + 1}${bt.id ? `「${bt.id}」` : ''}`;
    for (const k of Object.keys(bt)) if (!V.BEAT_KEYS.includes(k)) P(`${W}：知らない項目「${k}」`);
    if (!bt.id) P(`${W}：id が無い`); else if (ids.has(bt.id)) P(`${W}：id が重なっている`); else ids.add(bt.id);
    const w = bt.when || {};
    for (const k of Object.keys(w)) if (!(k in V.WHEN)) P(`${W}：きっかけに知らない言葉「${k}」（使えるのは ${Object.keys(V.WHEN).join('・')}）`);
    if (w.time != null && !(isNum(w.time) && w.time >= 0)) P(`${W}：time は 0 以上の秒`);
    if (w.near != null) pt(w.near, W);
    if (w.dist != null && !(isNum(w.dist) && w.dist > 0)) P(`${W}：dist は 0 より大きい m`);
    if (w.dist != null && w.near == null) P(`${W}：dist だけあって near が無い`);
    if (w.foesLeft != null && !(Number.isInteger(w.foesLeft) && w.foesLeft >= 0)) P(`${W}：foesLeft は 0 以上の整数`);
    if (w.press != null && !V.PRESS.includes(w.press)) P(`${W}：press は ${V.PRESS.join('・')} のどれか`);
    if (bt.setup) { for (const k of Object.keys(bt.setup)) if (k !== 'at') P(`${W}：setup に知らない項目「${k}」（at だけ）`); if (bt.setup.at) pt(bt.setup.at, W); }
    if (!Array.isArray(bt.do)) { P(`${W}：do（すること）が無い`); return; }
    bt.do.forEach((s, k) => {
      const S = `${W} の ${k + 1} 番目`;
      const verbs = Object.keys(s).filter((x) => x in V.DO);
      if (verbs.length !== 1) { P(`${S}：すること（${Object.keys(V.DO).join('・')}）を 1 つだけ書く`); return; }
      const v = verbs[0];
      if (v === 'say') { if (triggers && !triggers.has(s.say)) P(`${S}：台詞「${s.say}」が ${b.lines} に無い`); if (!b.lines && !template) P(`${S}：台詞を出すのに lines（台詞ファイル）が無い`); }
      if (v === 'bgm' && scenes.length && !scenes.includes(s.bgm)) P(`${S}：曲「${s.bgm}」は使えない（${scenes.join('・')}）`);
      if (v === 'fx') { const need = V.FX[s.fx]; if (!need) P(`${S}：演出「${s.fx}」は無い（${Object.keys(V.FX).join('・')}）`); else for (const x of Object.keys(s)) if (x !== 'fx' && !need.includes(x)) P(`${S}：${s.fx} に「${x}」は書けない（${need.join('・')}）`); }
      if (v === 'spawn') { if (typeof s.spawn !== 'string') P(`${S}：spawn は組の名前（文字）`); if (s.count != null && !(Number.isInteger(s.count) && s.count >= 1 && s.count <= 3)) P(`${S}：count は 1〜3`); if (s.at) pt(s.at, S); }
      if (v === 'wait') { const x = s.wait; if (!(isNum(x) && x >= 0) && x !== 'lineDone' && x !== 'shotDone' && !(x && Number.isInteger(x.foesLeft))) P(`${S}：wait は 秒・"lineDone"・"shotDone"・{"foesLeft":n} のどれか`); }
      if (v === 'shot') {
        if (!Array.isArray(s.shot) || !s.shot.length) { P(`${S}：shot はショットの並び`); return; }
        for (const x of Object.keys(s)) if (!['shot', 'letterbox', 'lock'].includes(x)) P(`${S}：shot と一緒に「${x}」は書けない（letterbox・lock）`);
        s.shot.forEach((sh, m) => {
          const C = `${S} のカメラ${m + 1}`;
          if (!(isNum(sh.dur) && sh.dur > 0)) P(`${C}：dur（秒）が無い`);
          if (sh.cut && !V.CUTS.includes(sh.cut)) P(`${C}：cut は ${V.CUTS.join('・')}`);
          if (sh.anchor && !V.ANCHORS.includes(sh.anchor)) pt(sh.anchor, C);
          for (const key of ['from', 'to', 'look', 'lookTo']) if (sh[key] != null && !(Array.isArray(sh[key]) && sh[key].length === 3)) P(`${C}：${key} は [x, y, z]`);
          for (const key of Object.keys(sh)) if (!V.SHOT_KEYS.includes(key)) N(`${C}：「${key}」は点検機の知らない項目（Cine が使うなら一覧に足す）`);
        });
      }
    });
  });
  N(`場面 ${b.beats.length} 個`);
  return { problems, notes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = path.join(ROOT, 'storyboards');
  const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => path.join(dir, f));
  let bad = 0;
  for (const f of files) {
    const r = await checkBoard(path.resolve(f));
    bad += r.problems.length;
    console.log(`## ${path.basename(f)}：${r.problems.length ? `直す所 ${r.problems.length}` : '合格'}`);
    for (const p of r.problems) console.log(`- ${p}`);
    for (const n of r.notes) console.log(`- お知らせ：${n}`);
  }
  process.exitCode = bad ? 1 : 0;
}
