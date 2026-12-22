// t_touch_lock（2026-12-22）：指で遊んでいるときにマウス固定（Pointer Lock）を頼まないか。
//   Galaxy（Samsung Internet・Android の Chrome 144〜）は固定が効いてしまい、タッチの位置が動かなくなって左スティックが出なかった。
// 使い方：node tests/touch/t_touch_lock.mjs [roman フォルダー]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const js = path.join(path.resolve(process.argv[2] || path.join(here, '..', '..')), 'js');
let fails = 0; const check = (n, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}`); if (!ok) fails++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't_touch_lock_'));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
for (const f of ['input.js', 'util.js', 'keys.js']) fs.copyFileSync(path.join(js, f), path.join(tmp, f));
const three = path.join(tmp, 'node_modules', 'three'); fs.mkdirSync(three, { recursive: true });
fs.writeFileSync(path.join(three, 'package.json'), '{"name":"three","type":"module","main":"index.js"}');
fs.writeFileSync(path.join(three, 'index.js'), 'export {};\n');
const on = {}; globalThis.addEventListener = (t, f) => { (on[t] = on[t] || []).push(f); };
globalThis.document = { addEventListener() {}, pointerLockElement: null };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { Input } = await import(pathToFileURL(path.join(tmp, 'input.js')).href);
let locks = 0; const input = new Input({ addEventListener() {}, requestPointerLock() { locks++; } });
const ptr = (type) => (on.pointerdown || []).forEach((f) => f({ pointerType: type }));
const lockAfter = (type) => { if (type) ptr(type); locks = 0; input.requestLock(); return locks; };
check('PC（画面ボタンなし）は今まで通り固定する', lockAfter('') === 1 && lockAfter('mouse') === 1);
input.touch = {}; input.ptrType = '';
check('スマホ：コントローラーで始めても固定しない', lockAfter('') === 0);
check('スマホ：指で始めたら固定しない', lockAfter('touch') === 0);
check('スマホ：ペンで始めたら固定しない', lockAfter('pen') === 0);
check('タッチ付きノートPC：マウスなら固定する', lockAfter('mouse') === 1);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `FAILED=${fails}` : 'ALL_PASSED=true'); process.exit(fails ? 1 : 0);
