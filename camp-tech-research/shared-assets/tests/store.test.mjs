// ストア単体の試験（ブラウザ不要）：node tests/store.test.mjs
import assert from 'node:assert/strict'; import { createStore } from '../src/store.js';
let T = 0; const live = new Set(), out = []; let doubleFree = 0, useAfter = 0, n = 0;
const kinds = { x: { decode: async (b) => b, upload: (c) => { const r = { id: ++n, c }; live.add(r); return r; }, dispose: (r) => { if (!live.delete(r)) doubleFree++; r.dead = true; }, drop() {} } };
const asset = (k, g = 1) => ({ sha256: 'h' + k, file: 'f' + k, kind: 'x', gpuBytes: g }); const nap = () => new Promise((r) => setImmediate(r));
const mk = (o = {}) => createStore({ kinds, now: () => T, idleMs: 100, source: async (a) => a.sha256, ...o });
const t = async (name, f) => { live.clear(); doubleFree = useAfter = 0; await f(); assert.equal(doubleFree, 0, name + ' 二重解放'); out.push(name); console.log('ok', name); };
const settle = async (s, k = 6) => { for (let i = 0; i < k; i++) { await nap(); s.tick(); } };

await t('同じ中身を3区画が同時に頼んでも、取得1回・GPU1個', async () => { let c = 0; const s = mk({ source: async (a) => (c++, a) }), got = []; for (const o of ['A', 'B', 'C']) s.acquire(asset(1), o, { ready: (r) => got.push(r) }); await settle(s); assert.equal(c, 1); assert.equal(live.size, 1); assert.equal(new Set(got).size, 1); assert.equal(got.length, 3); });
await t('最後の1人が返すまで捨てない。二重に返しても狂わない', async () => { const s = mk(); s.acquire(asset(1), 'A'); s.acquire(asset(1), 'A'); s.acquire(asset(1), 'B'); await settle(s); s.release('A'); s.release('A'); T += 1000; s.tick(); assert.equal(live.size, 1); s.release('B'); s.tick(); assert.equal(live.size, 1, '控えの間は残す'); T += 101; s.tick(); assert.equal(live.size, 0); });
await t('控えの間に戻れば、読み直さず復活', async () => { let c = 0; const s = mk({ source: async (a) => (c++, a) }); s.acquire(asset(1), 'A'); await settle(s); s.release('A'); T += 50; s.tick(); s.acquire(asset(1), 'A2'); T += 500; s.tick(); assert.equal(live.size, 1); assert.equal(c, 1); });
await t('読み込み中に全員やめたら中止、遅れて届いても載せない', async () => { let go, ab = 0; const s = mk({ source: (a, sig) => new Promise((r) => { go = r; sig.addEventListener('abort', () => ab++); }) }); s.acquire(asset(1), 'A'); await nap(); s.release('A'); s.tick(); go('late'); await settle(s); assert.equal(ab, 1); assert.equal(live.size, 0); assert.equal(s.size, 0); });
await t('中止の直後にまた頼むと、新しい取得だけが生きる', async () => { const go = []; const s = mk({ source: () => new Promise((r) => go.push(r)) }); let got = []; s.acquire(asset(1), 'A'); await nap(); s.release('A'); s.tick(); s.acquire(asset(1), 'B', { ready: (r) => got.push(r.c) }); await nap(); go[0]('old'); await settle(s); assert.equal(got.length, 0); go[1]('new'); await settle(s); assert.deepEqual(got, ['new']); assert.equal(live.size, 1); });
await t('失敗したら知らせ、時間をおいて取り直し、後から届く', async () => { let k = 0, f = 0, r = 0; const s = mk({ source: async (a) => { if (k++ < 2) throw new Error('x'); return a; } }); s.acquire(asset(1), 'A', { ready: () => r++, failed: () => f++ }); await settle(s); assert.equal(f, 1); T += 2001; await settle(s); assert.equal(f, 2); T += 4001; await settle(s); assert.equal(r, 1); assert.equal(live.size, 1); });
await t('控えの合計が上限を超えたら、古い物から捨てる', async () => { const s = mk({ idleMs: 1e9, idleBytes: 25 }); for (let i = 0; i < 5; i++) { s.acquire(asset(i, 10), 'o' + i); } await settle(s, 12); for (let i = 0; i < 5; i++) { T++; s.release('o' + i); } s.tick(); assert.deepEqual(s.table().map((e) => e.file), ['f3', 'f4']); });
await t('点検は、返し忘れと早すぎる返却の両方を見つける', async () => { const s = mk(); const k = s.acquire(asset(1), 'A'); assert.equal(s.audit(new Map([['A', [k]]])).length, 0); assert.ok(s.audit(new Map())[0].leak); s.release('A'); assert.ok(s.audit(new Map([['A', [k]]]))[0].missing); });
await t('乱数試験 20,000手：漏れ・二重解放・使用中の破棄が0、最後に空', async () => {
  let seed = 7; const R = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pend = []; let peak = 0; const s = mk({ idleBytes: 6, source: (a, sig) => new Promise((ok, ng) => { pend.push([ok, ng]); sig.addEventListener('abort', () => ng(Object.assign(new Error('a'), { name: 'AbortError' })), { once: true }); }) });
  const secs = new Map(); let g = 0; for (let i = 0; i < 20000; i++) { const q = R(); T += R() * 40;
    if (q < .28 && secs.size < 4) { const o = 'S' + ++g, ks = [], held = new Map(); secs.set(o, { ks, held }); for (let a = 0; a < 12; a++) if (R() < .5) ks.push(s.acquire(asset(a), o, { ready: (r) => { if (!secs.has(o)) useAfter++; held.set(a, r); } })); }
    else if (q < .52 && secs.size) { const o = [...secs.keys()][(R() * secs.size) | 0]; secs.delete(o); s.release(o); }
    else if (q < .8 && pend.length) { const [ok, ng] = pend.splice((R() * pend.length) | 0, 1)[0]; R() < .15 ? ng(new Error('net')) : ok('b'); if (R() < .3) await nap(); }
    else { s.tick({ bytes: 1 + R() * 3 }); await nap(); }
    for (const S of secs.values()) for (const r of S.held.values()) if (r.dead) useAfter++;
    assert.equal(s.audit(new Map([...secs].map(([o, S]) => [o, S.ks]))).length, 0); peak = Math.max(peak, live.size); assert.ok(live.size <= 12); }
  for (const o of secs.keys()) s.release(o); T += 1e6; for (let i = 0; i < 30; i++) { for (const [ok] of pend.splice(0)) ok('b'); await nap(); s.tick(); T += 1e5; } assert.equal(useAfter, 0); assert.equal(s.size, 0); assert.equal(live.size, 0); console.log('   区画の出入り', g, 'GPU最大', peak, JSON.stringify(s.stat)); });
console.log(`${out.length} 件すべて合格`);
