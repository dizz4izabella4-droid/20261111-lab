#!/usr/bin/env node
// controls_check（2026-12-16）
// 操作表（js/controls_table.js）と、実際の操作の読み取り（js/input.js）がずれていないかを確かめる。
// input.js を書き換えずにそのまま読み込み、仮の Xbox パッドで表のボタンを 1 つずつ押して、
// poll(form) の出力が表の chk と合うかを見る。合わない行を一覧に出し、1 つでもあれば終了コード 1。
//
// 使い方（roman/ で）：node tools/controls_check/controls_check.mjs [roman フォルダー]
// Node.js 18 以上。外部パッケージ・通信なし。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, '..', '..'));
const js = path.join(root, 'js');
for (const f of ['input.js', 'util.js', 'keys.js', 'controls_table.js']) {
  if (!fs.existsSync(path.join(js, f))) { console.error(`見つからない：js/${f}（roman フォルダーを渡してください）`); process.exit(2); }
}

// 作業用のフォルダーに写して ES モジュールとして読む（three は使わないので空の代わりを置く）
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'controls_check_'));
try {
  fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
  for (const f of ['input.js', 'util.js', 'keys.js', 'controls_table.js']) fs.copyFileSync(path.join(js, f), path.join(tmp, f));
  const three = path.join(tmp, 'node_modules', 'three');
  fs.mkdirSync(three, { recursive: true });
  fs.writeFileSync(path.join(three, 'package.json'), '{"name":"three","type":"module","main":"index.js"}');
  fs.writeFileSync(path.join(three, 'index.js'), 'export {};\n');

  // ブラウザの代わり（input.js が触るものだけ）
  let pad = null;
  globalThis.addEventListener = () => {};
  globalThis.document = { addEventListener() {}, pointerLockElement: null };
  globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
  globalThis.performance = globalThis.performance || { now: () => Date.now() };
  const store = {};
  globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });

  const { Input } = await import(pathToFileURL(path.join(tmp, 'input.js')).href);
  const { GUIDE } = await import(pathToFileURL(path.join(tmp, 'controls_table.js')).href);
  const { ACTIONS } = await import(pathToFileURL(path.join(tmp, 'keys.js')).href);
  const actionIds = new Set(ACTIONS.map((a) => a[0]));

  // Xbox の標準の並び（input.js と同じ）
  const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 };
  const STICK = { ls: 1, rs: 3 };   // スティックは縦軸を半分倒す
  const FIELDS = ['laser', 'msl', 'ndl', 'orb', 'pitch', 'yaw', 'roll', 'throttleDelta', 'boost', 'brake', 'slideX', 'slideY', 'fwd', 'rev', 'dash',
    'qb', 'flip', 'barrel', 'xform', 'drift', 'land', 'nitro', 'mainThr', 'jump', 'side', 'lookX', 'lookY', 'steerX'];
  const on = (v) => v === true || (typeof v === 'number' && v !== 0);

  function press(form, id) {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
    const axes = [0, 0, 0, 0];
    if (id in BTN) buttons[BTN[id]] = { pressed: true, value: 1 };
    if (id in STICK) axes[STICK[id]] = 0.5;
    pad = id ? { connected: true, buttons, axes } : null;
    const inp = new Input({ addEventListener() {} });
    const o = { ...inp.poll(form) };
    return { o, hit: inp.gpHit };
  }

  const rows = [];
  let bad = 0;
  for (const form of Object.keys(GUIDE)) {
    for (const [id, r] of Object.entries(GUIDE[form])) {
      const { o, hit } = press(form, id);
      const lit = FIELDS.filter((f) => on(o[f]));
      let ok, got = lit.join(', ') || '（なし）';
      const chk = r.chk || '';
      if (chk === '—') ok = lit.length === 0;
      else if (chk.startsWith('@')) { ok = !!hit[chk.slice(1)]; got = ok ? 'main.js が読むボタン' : '押した扱いにならない'; }
      else {
        const m = /^(\w+)(>0|<0)?$/.exec(chk);
        if (!m) ok = false;
        else { const v = o[m[1]]; ok = m[2] === '>0' ? v > 0 : m[2] === '<0' ? v < 0 : on(v); }
      }
      const unknown = [...(r.key || '').matchAll(/\{(\w+)\}/g)].map((x) => x[1]).filter((k) => !actionIds.has(k));
      const notes = [];
      if (!ok) notes.push('表と合わない');
      if (unknown.length) notes.push(`キーの行動名がない：${unknown.join('・')}`);
      if (notes.length) bad++;
      rows.push(`| ${form === 'ms' ? 'AF' : 'OF'} | ${r.b} | ${r.ja} | ${chk} | ${got} | ${notes.length ? '**' + notes.join('／') + '**' : '合う'} |`);
    }
  }

  console.log('# 操作表の点検\n');
  console.log(bad ? `合わない行：${bad}\n` : '合わない行：なし\n');
  console.log('| 形態 | ボタン | 表の意味 | 確かめる値 | 押したときに動いた値 | 結果 |');
  console.log('|---|---|---|---|---|---|');
  for (const r of rows) console.log(r);
  process.exitCode = bad ? 1 : 0;
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
