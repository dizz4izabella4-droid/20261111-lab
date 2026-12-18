// t_touch_map（2026-12-17）：スマホの画面ボタン（touch.js）が、今のパッドの操作（input.js・controls_table.js）と同じ意味になっているか。
//   1) 仮想パッド（virtual:true）でボタンを1つずつ押し、poll(form) の出力を確かめる（オービット・アサルト）
//   2) 本物のパッドがつながっていると input.realPad が true（main.js が画面ボタンを隠す）、画面タッチだけなら false
//   3) touch.js の画面ボタンが、使っているボタン番号・名前の表とそろっている（古いボタンが残っていない）
// 使い方：node tests/touch/t_touch_map.mjs [roman フォルダー]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, '..', '..'));
const js = path.join(root, 'js');
let fails = 0; const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${name}${info ? ' — ' + info : ''}`); if (!ok) fails++; };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't_touch_map_'));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
for (const f of ['input.js', 'util.js', 'keys.js', 'controls_table.js']) fs.copyFileSync(path.join(js, f), path.join(tmp, f));
const three = path.join(tmp, 'node_modules', 'three'); fs.mkdirSync(three, { recursive: true });
fs.writeFileSync(path.join(three, 'package.json'), '{"name":"three","type":"module","main":"index.js"}');
fs.writeFileSync(path.join(three, 'index.js'), 'export {};\n');

let realPads = [];
globalThis.addEventListener = () => {};
globalThis.document = { addEventListener() {}, pointerLockElement: null };
globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
const store = {}; globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => realPads }, configurable: true });
const { Input } = await import(pathToFileURL(path.join(tmp, 'input.js')).href);

const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, l3: 10, up: 12 };
function vpad(ids, axes = [0, 0, 0, 0]) {
  const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
  for (const id of ids) buttons[BTN[id]] = { pressed: true, value: 1 };
  return { connected: true, axes, buttons, virtual: true };
}
function poll(form, ids, axes) {
  realPads = [];
  const inp = new Input({ addEventListener() {} });
  const p = vpad(ids, axes);
  inp.touch = { active: true, pad: () => p };
  return { o: { ...inp.poll(form) }, inp };
}

// 1) オービット（巡航）
const C = (ids, axes) => poll('cruise', ids, axes).o;
check('OF ブースト（RT）＝ブースト', C(['rt']).boost === true);
check('OF ブースト（RT）は速さを決めない（右側の上下で決める）', C(['rt']).thrSet == null);
check('OF ブレーキ（LT）＝エアブレーキ', C(['lt']).brake === true);
check('OF ブースト（A）＝急加速', C(['a']).nitro === true);
check('OF ブースト（A）は攻撃②にならない', !C(['a']).laser && !C(['a']).atk2);
check('OF レーザー（B）＝レーザー', C(['b']).laser === true);
check('OF ミサイル（X）＝ミサイル', C(['x']).msl === true);
{ const o = C(['lb']); check('OF ◀横へ（LB）＝ロールオーバー左・横滑り左', o.barrel > 0 && o.side < 0 && o.yaw === 0, `barrel=${o.barrel} side=${o.side} yaw=${o.yaw}`); }
{ const o = C(['rb']); check('OF 横へ▶（RB）＝ロールオーバー右・横滑り右', o.barrel < 0 && o.side > 0 && o.yaw === 0, `barrel=${o.barrel} side=${o.side} yaw=${o.yaw}`); }
check('OF 変形（Y）', C(['y']).xform === true);
check('OF 着艦（十字上）', C(['up']).land === true);
check('OF L3 は何もしない（ドリフトは廃止）', C(['l3']).drift === false);
{ const o = C([], [0.6, 0, 0, 0]); check('OF 左スティック＝倒した方へ曲がる', o.steer === true && o.steerX > 0); }
{ const o = C([], [0, 0, 0, -0.6]); check('OF 右側の上下＝速さ', o.thrStick > 0 && o.lookY === 0); }

// アサルト（MS）
const M = (ids, axes) => poll('ms', ids, axes).o;
check('AF レーザー（RT）＝レーザー', M(['rt']).laser === true);
check('AF ミサイル（LT）＝ミサイル', M(['lt']).msl === true);
check('AF トリガーは左右スラスターにならない', M(['rt']).dash === 0 && M(['lt']).dash === 0);
{ const o = M(['a']); check('AF 上昇（A）＝上へ（地上はジャンプ）', o.mainThr === 1 && o.slideY === 1 && o.jump === true && !o.orb); }
{ const o = M(['a'], [0, 0.8, 0, 0]); check('AF 左を後ろへ＋上昇（A）＝後ろを向く', o.flip === true && o.mainThr === 0); }
check('AF ホーミング（B）＝ホーミング', M(['b']).orb === true && M(['b']).qb === false);
check('AF 拡散（X）＝拡散', M(['x']).ndl === true);
check('AF ⟲ロール（LB）', M(['lb']).roll > 0);
check('AF ロール⟳（RB）', M(['rb']).roll < 0);
{ const o = M([], [0, -1, 0, 0]); check('AF 左を前にいっぱい＝クイックブースト→ブースト', o.qb === true && o.boost === true); }
{ const o = M([], [0, 0, 0.6, 0]); check('AF 右側＝向き', o.yaw < 0); }

// 2) コントローラーがつながっているとき
{ realPads = [{ connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }];
  const inp = new Input({ addEventListener() {} }); inp.touch = { active: true, pad: () => vpad([]) }; inp.poll('cruise');
  check('コントローラーがつながっている＝realPad（画面ボタンを隠す）', inp.realPad === true); }
{ const { inp } = poll('cruise', []); check('画面タッチだけ＝realPad ではない', inp.realPad === false); }

// 3) touch.js の画面ボタンの表
const src = fs.readFileSync(path.join(js, 'touch.js'), 'utf8');
const used = [...src.matchAll(/data-b="(\w+)"/g)].map((m) => m[1]);
check('画面ボタンにドリフト（L3）がない', !used.includes('l3'));
for (const id of ['rt', 'lt', 'a', 'b', 'x', 'y', 'lb', 'rb', 'up']) check(`画面ボタンがある：${id}`, used.includes(id));
const lab = src.match(/const LABEL = \{([\s\S]*?)\n\};/)[1];
for (const f of ['cruise', 'ms']) {
  const row = lab.match(new RegExp(`${f}:\\s*\\{([^}]*)\\}`))[1];
  for (const k of ['rt', 'lt', 'a', 'lb', 'rb']) check(`名前の表 ${f}：${k} がある`, new RegExp(`\\b${k}:\\s*'[^']+'`).test(row));
  check(`名前の表 ${f}：古い名前（ヨー・噴射・QB）がない`, !/ヨー|噴射|QB/.test(row));
}
check('攻撃②の名前は B のボタン（data-w="b"）', /data-b="b"[^>]*data-w="b"/.test(src));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(fails ? `FAILED=${fails}` : 'ALL_PASSED=true');
process.exit(fails ? 1 : 0);
