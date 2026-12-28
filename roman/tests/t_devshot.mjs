// 試し撮り（js/devtools/devshot.js ＋ tools/devshot/server.mjs）の試験  [2026-12-17]
// 1. 開発者モードがオフなら何もしない（撮らない・問い合わせない）
// 2. オンなら遊んでいる間だけ 4〜14 秒おきに自動、R3／F8 はいつでも 1 枚。描いた直後のコマを JPEG で
// 3. 控え（位置・向き・場面）。向きは three の YXZ と同じ
// 4. 受け取り役：ゲームを配る・.git や外は出さない・写真と控えを日時フォルダへ（ビルドのコミット付き）・JPEG 以外は断る
// 5. main.js のつなぎ・ダブルクリックで起動するファイル
// 使い方：node tests/t_devshot.mjs <roman フォルダー>
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const { createDevShot, DEVSHOT } = await import(path.join(R, 'js/devtools/devshot.js'));

function rig(dev, phone = false) {
  const S = { title: false, paused: false, mode: 'flight', episode: 'azure-span', dest: { gate: { d: { id: 'ocean' } } }, perf: { fps: 60, calls: 120 } };
  const player = { pos: new THREE.Vector3(10, 20, 30), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, 1.1, -0.4, 'YXZ')), form: 'cruise' };
  const camera = new THREE.PerspectiveCamera(70); camera.position.set(1, 2, 3);
  const keys = new Set(); const input = { hit: (c) => keys.has(c), gpHit: {} };
  const fetches = [], files = [], blobs = [], dlBlobs = [];
  const canvas = { width: 1280, height: 720, toBlob: (cb, type, q) => { blobs.push([type, q]); cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type })); } };
  const d = { on: dev };
  const shot = createDevShot({ canvas, isDevMode: () => d.on, S, player, camera, input, quality: { level: 'high' }, phone, fetch: (u) => { fetches.push(u); return Promise.reject(new Error('x')); }, random: () => 0.5, dlGap: 0, download: (b, n) => { files.push(n); dlBlobs.push(b); }, now: () => '2026-12-17T13:00:00.000Z' });
  return { S, player, input, keys, fetches, files, blobs, dlBlobs, shot, d };
}
// 1
{ const r = rig(false); r.keys.add('F8'); r.input.gpHit.r3 = true;
  for (let i = 0; i < 1200; i++) { r.shot.frame(1 / 60); r.shot.afterRender(); }
  check('オフ：撮らない・問い合わせない', r.blobs.length === 0 && r.fetches.length === 0 && r.files.length === 0); }
// 1b [2026-12-28] スマホ：開発者モードがオンでも、自動・R3・F8 のどれでも撮らない
{ const r = rig(true, true);
  for (let i = 0; i < 60 * 60; i++) { r.shot.frame(1 / 60); r.shot.afterRender(); }
  r.keys.add('F8'); r.shot.frame(1 / 60); r.shot.afterRender(); r.keys.clear(); r.input.gpHit.r3 = true; r.shot.frame(1 / 60); r.shot.afterRender();
  await r.shot.flush();
  check('スマホ：開発者モードでも撮らない・問い合わせない・落とさない', r.blobs.length === 0 && r.fetches.length === 0 && r.files.length === 0); }
// 2
{ const r = rig(true);   // node なので location が無い＝受け取り役なし → ダウンロード
  const gap = DEVSHOT.autoMin + 0.5 * (DEVSHOT.autoMax - DEVSHOT.autoMin);
  let firstAt = -1; for (let i = 0; i < 60 * 20 && firstAt < 0; i++) { r.shot.frame(1 / 60); r.shot.afterRender(); if (r.blobs.length) firstAt = i / 60; }
  check('自動：ランダムな間隔（4〜14 秒）で撮る', firstAt > gap - 0.1 && firstAt < gap + 0.2, `${firstAt.toFixed(2)} 秒`);
  await r.shot.flush();
  const { readMeta } = await import(path.join(R, 'js/devtools/devshot.js'));
  const a0 = r.dlBlobs[0] ? new Uint8Array(await r.dlBlobs[0].arrayBuffer()) : new Uint8Array();
  const m0 = readMeta(a0);
  check('[2026-12-18] 1 枚につき JPEG 1 つだけ落とし、控えは JPEG の中（同時に 2 つ落とすと JPEG が捨てられていた）', r.blobs[0][0] === 'image/jpeg' && r.files.length === 1 && /\.jpg$/.test(r.files[0]) && r.files[0].includes('_ocean_auto')
    && a0[0] === 0xff && a0[1] === 0xd8 && a0[a0.length - 2] === 0xff && a0[a0.length - 1] === 0xd9 && m0 && m0.stage === 'ocean' && m0.reason === 'auto', r.files.join(' '));
  r.S.paused = true; const n0 = r.blobs.length; for (let i = 0; i < 60 * 20; i++) { r.shot.frame(1 / 60); r.shot.afterRender(); }
  check('一時停止中は自動で撮らない', r.blobs.length === n0);
  r.input.gpHit.r3 = true; r.shot.frame(1 / 60); r.input.gpHit.r3 = false; r.shot.afterRender();
  r.keys.add('F8'); r.shot.frame(1 / 60); r.keys.clear(); r.shot.afterRender();
  await r.shot.flush();
  check('R3・F8 は一時停止中でも 1 枚ずつ', r.blobs.length === n0 + 2 && r.files.some((f) => f.endsWith('_r3.jpg')) && r.files.some((f) => f.endsWith('_f8.jpg')));
  r.S.paused = false; r.S.title = true; const n1 = r.blobs.length; for (let i = 0; i < 60 * 20; i++) { r.shot.frame(1 / 60); r.shot.afterRender(); }
  check('タイトル画面では自動で撮らない', r.blobs.length === n1);
  r.S.title = false; r.d.on = false; r.input.gpHit.r3 = true; r.shot.frame(1 / 60); r.shot.afterRender();
  check('途中でオフにしたら止まる', r.blobs.length === n1); }
// 3
{ const r = rig(true); const m = r.shot._meta('r3'); const e = new THREE.Euler().setFromQuaternion(r.player.quat, 'YXZ'); const d = 180 / Math.PI;
  check('控え：場面・位置・向き（YXZ）', m.stage === 'ocean' && m.episode === 'azure-span' && m.mode === 'flight' && m.pos.join() === '10,20,30'
    && Math.abs(m.yaw - e.y * d) < 0.02 && Math.abs(m.pitch - e.x * d) < 0.02 && Math.abs(m.roll - e.z * d) < 0.02 && m.cam && m.cam.pos.join() === '1,2,3' && m.size.join() === '1280,720' && m.time === '2026-12-17T13:00:00.000Z', JSON.stringify([m.yaw, m.pitch, m.roll])); }
// 3b [2026-12-17] 行き先の外（母艦・宇宙）の写真は stage が space になる（試遊で16枚が空欄だった）
{ const src = fs.readFileSync(path.join(R, 'js/devtools/devshot.js'), 'utf8');
  check('行き先の外は stage=space', /S\.title \? 'title' : 'space'/.test(src)); }
// 4
{ const { createServer } = await import(path.join(R, 'tools/devshot/server.mjs'));
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'devshot_'));
  const root = path.dirname(R);
  const s = createServer({ root, out, quiet: true, build: { commit: 'abc1234', branch: 'stage/base', dirty: false } });
  await new Promise((res) => s.server.listen(0, '127.0.0.1', res)); const base = `http://127.0.0.1:${s.server.address().port}`;
  const g = async (p, init) => { const r = await fetch(base + p, init); return { status: r.status, type: r.headers.get('content-type') || '', text: await r.text() }; };
  const idx = await g(`/${path.basename(R)}/`);
  const js = await g(`/${path.basename(R)}/js/devtools/devshot.js`);
  check('ゲームを配る（html・js の種類つき）', idx.status === 200 && idx.type.startsWith('text/html') && js.status === 200 && js.type.startsWith('text/javascript'), `${idx.status} ${js.status}`);
  const bad = [await g('/.git/config'), await g('/%2e%2e/%2e%2e/etc/passwd'), await g(`/${path.basename(R)}/../../etc/passwd`)];
  check('.git や外は出さない', bad.every((b) => b.status === 403 || b.status === 404), bad.map((b) => b.status).join(' '));
  const ping = JSON.parse((await g('/__devshot/ping')).text);
  check('問い合わせに答える', ping.ok === true && ping.build.commit === 'abc1234');
  const jpg = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
  const meta = { seq: 1, reason: 'r3', stage: 'ocean/../x', pos: [1, 2, 3] };
  const post = await g('/__devshot/shot', { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'X-Devshot-Meta': encodeURIComponent(JSON.stringify(meta)) }, body: jpg });
  const files = fs.existsSync(s.dir) ? fs.readdirSync(s.dir).sort() : [];
  const j = files.find((f) => f.endsWith('.json')); const rec = j ? JSON.parse(fs.readFileSync(path.join(s.dir, j), 'utf8')) : {};
  check('写真と控えを日時フォルダへ（コミット付き・名前は安全に）', post.status === 200 && path.dirname(s.dir) === out && files.length === 3 && files.includes('index.jsonl')
    && files.some((f) => /^0001_\d{8}_\d{6}_oceanx_r3\.jpg$/.test(f)) && rec.build.commit === 'abc1234' && rec.pos.join() === '1,2,3', files.join(' '));
  const notJpg = await g('/__devshot/shot', { method: 'POST', body: 'hello' });
  check('JPEG 以外は断る', notJpg.status === 400);
  s.server.close(); fs.rmSync(out, { recursive: true, force: true }); }
// 5
{ const main = fs.readFileSync(path.join(R, 'js/main.js'), 'utf8');
  const a = main.indexOf('devShot.frame(raw)'), b = main.indexOf('input.poll(player.form)'), c = main.indexOf('composer.render();'), d = main.indexOf('devShot.afterRender()');
  check('main.js：入力の後に読み、描いた直後に取る', a > b && d > c && main.includes('createDevShot({'));
  const cmd = path.join(R, 'tools/devshot/start_mac.command'); const st = fs.statSync(cmd); const t = fs.readFileSync(cmd, 'utf8');
  check('ダブルクリックで起動するファイル（実行できる・stage/base に合わせる・ブラウザで開く）', (st.mode & 0o111) !== 0 && t.startsWith('#!/bin/bash') && t.includes('stage/base') && t.includes('server.mjs --open')); }
// 6. 本人「R3を撮影専用に」：開発者モードの間（r3Shot）は R3 でクイックターンしない。オフなら今まで通り
{ const { pathToFileURL } = await import('node:url');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 't_devshot_in_'));
  fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
  for (const f of ['input.js', 'util.js', 'keys.js', 'controls_table.js']) fs.copyFileSync(path.join(R, 'js', f), path.join(tmp, f));
  const th = path.join(tmp, 'node_modules', 'three'); fs.mkdirSync(th, { recursive: true });
  fs.writeFileSync(path.join(th, 'package.json'), '{"name":"three","type":"module","main":"index.js"}'); fs.writeFileSync(path.join(th, 'index.js'), 'export {};\n');
  const keep = { addEventListener: globalThis.addEventListener, document: globalThis.document, localStorage: globalThis.localStorage, navigator: Object.getOwnPropertyDescriptor(globalThis, 'navigator') };
  let pads = [];
  globalThis.addEventListener = () => {}; globalThis.document = { addEventListener() {}, pointerLockElement: null };
  const store = {}; globalThis.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => pads }, configurable: true });
  const { Input } = await import(pathToFileURL(path.join(tmp, 'input.js')).href);
  const flipWith = (shot, form) => { const inp = new Input({ addEventListener() {} }); inp.r3Shot = shot;
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })); pads = [{ connected: true, axes: [0, 0, 0, 0], buttons, id: 'pad', mapping: 'standard', index: 0 }];
    inp.poll(form); inp.endFrame(); buttons[11] = { pressed: true, value: 1 }; const o = inp.poll(form); return { flip: !!o.flip, r3: !!inp.gpHit.r3 }; };
  const off = flipWith(false, 'ms'), on = flipWith(true, 'ms');
  check('R3：開発者モードの間は撮るだけ（回らない）、オフなら今まで通りクイックターン', off.flip && off.r3 && !on.flip && on.r3, JSON.stringify({ off, on }));
  globalThis.addEventListener = keep.addEventListener; globalThis.document = keep.document; globalThis.localStorage = keep.localStorage;
  if (keep.navigator) Object.defineProperty(globalThis, 'navigator', keep.navigator); else delete globalThis.navigator;
  fs.rmSync(tmp, { recursive: true, force: true });
  const main = fs.readFileSync(path.join(R, 'js/main.js'), 'utf8');
  check('main.js：開発者モードで r3Shot、テスト場のやり直しも R3 では起きない', main.indexOf('input.r3Shot = devMode();') >= 0 && main.indexOf('input.r3Shot = devMode();') < main.indexOf('input.poll(player.form)') && main.includes("(input.gpHit.r3 && !input.r3Shot)")); }
// 6 [2026-12-18] 控えは JFIF の後ろに入り、ダウンロードは間を空けて 1 つずつ。読み出す道具がある
{ const { withMeta, readMeta } = await import(path.join(R, 'js/devtools/devshot.js'));
  const jfif = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x4a, 0x46, 0xff, 0xda, 0x00, 0x02, 0x11, 0xff, 0xd9]);
  const b = new Uint8Array(await (await withMeta(new Blob([jfif], { type: 'image/jpeg' }), { seq: 7, stage: 'canyon' })).arrayBuffer());
  const m = readMeta(b);
  check('控えは JFIF（APP0）の後ろ・元の中身はそのまま', b[2] === 0xff && b[3] === 0xe0 && b[8] === 0xff && b[9] === 0xfe && m && m.seq === 7 && m.stage === 'canyon' && b.length > jfif.length && b[b.length - 1] === 0xd9);
  const times = []; const S = { title: false, paused: false, dest: { id: 'ocean' } };
  const sh = createDevShot({ canvas: { width: 2, height: 2, toBlob: (cb, t) => cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: t })) }, isDevMode: () => true, S, player: null, camera: null, input: { hit: (c) => c === 'F8', gpHit: {} }, dlGap: 120, download: () => times.push(Date.now()) });
  sh.frame(0.016); sh.afterRender(); sh.frame(0.016); sh.afterRender(); await sh.flush();
  check('2 枚続けて撮っても、ダウンロードは間を空ける', times.length === 2 && times[1] - times[0] >= 110 && DEVSHOT.dlGapMs >= 1000, String(times[1] - times[0]));
  check('控えを読み出す道具（tools/devshot/read_meta.mjs）', fs.existsSync(path.join(R, 'tools/devshot/read_meta.mjs'))); }
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
