// 共有資産ストア：同じ中身（SHA-256）の部品を1回だけ用意し、使う区画を台帳に記録し、誰も使わなくなったら片づける。
// three.js も fetch も知らない。種類ごとの「開く・GPUへ送る・捨てる」は kinds、バイト列の入手は source に任せる（だから Node だけで試験できる）。
//
//   状態： fetch → decoded → ready →（参照0）idle → 破棄    失敗したら failed → 自動で再試行
//   参照は「数」ではなく「持ち主の名前の集合」。二重の取得・二重の返却・返し忘れが数の狂いにならない。
export function createStore({ source, kinds, idleMs = 3000, idleBytes = 48 << 20, maxFetch = 6, now = () => performance.now(), log = () => {} }) {
  const map = new Map(), queue = []; let active = 0;
  const stat = { fetches: 0, decodes: 0, uploads: 0, hits: 0, joins: 0, revives: 0, disposes: 0, cancels: 0, fails: 0, uploadedBytes: 0 };
  const use = (e) => e.refs.size > 0;

  // 使い始める。ready(res) は用意できた時（済みならその場で）、failed(err) は失敗した時に呼ぶ。失敗後に取り直せたら ready が後から来る
  function acquire(asset, owner, { ready, failed, priority = 0, salt = '' } = {}) {
    const key = salt + asset.sha256; let e = map.get(key);
    if (!e) { e = { key, asset, refs: new Map(), st: 'queued', res: null, cpu: null, tries: 0, retryAt: 0, idleAt: 0, ac: null, priority }; map.set(key, e); queue.push(e); }
    else if (e.st === 'ready') use(e) ? stat.hits++ : stat.revives++; else if (!e.refs.has(owner)) stat.joins++;
    e.refs.set(owner, { ready, failed }); e.idleAt = 0; e.priority = Math.min(e.priority, priority);
    if (e.st === 'ready') ready?.(e.res); else if (e.st === 'failed') failed?.(e.err);
    pump(); return key;
  }
  // 持ち主ごと返す。必ず「画面から外した後」に呼ぶ。実際の破棄は tick() まで遅らせるので、描画の途中で消えることはない
  function release(owner) { let n = 0; for (const e of map.values()) if (e.refs.delete(owner)) { n++; if (!use(e)) e.idleAt = now(); } return n; }

  function pump() {
    queue.sort((a, b) => a.priority - b.priority);
    while (active < maxFetch && queue.length) { const e = queue.shift(); if (map.get(e.key) !== e || e.st !== 'queued') continue; active++; load(e).finally(() => { active--; pump(); }); }
  }
  async function load(e) {
    e.st = 'fetch'; e.ac = new AbortController(); stat.fetches++; const alive = () => map.get(e.key) === e && !e.ac.signal.aborted;
    try {
      const bytes = await source(e.asset, e.ac.signal, e); if (!alive()) return;
      const cpu = await kinds[e.asset.kind].decode(bytes, e.asset); stat.decodes++;
      if (!alive()) { kinds[e.asset.kind].drop?.(cpu); return; } // 待っている間に不要になった
      e.cpu = cpu; e.st = 'decoded';
    } catch (err) {
      if (!alive()) return; e.st = 'failed'; e.err = err; e.tries++; stat.fails++; e.retryAt = now() + Math.min(30000, 1000 * 2 ** e.tries); log('fail', { id: e.asset.file, msg: String(err.message || err), tries: e.tries });
      for (const r of [...e.refs.values()]) r.failed?.(err);
    }
  }
  function drop(e, why) { // 台帳から外してから捨てる（捨てた物を誰かが掴む隙間を作らない）
    if (use(e)) throw new Error('使用中の部品は捨てられない: ' + e.asset.file);
    map.delete(e.key); const K = kinds[e.asset.kind];
    if (e.st === 'ready') { K.dispose(e.res); stat.disposes++; } else { e.ac?.abort(); if (e.cpu) K.drop?.(e.cpu); stat.cancels++; }
    e.res = e.cpu = null; e.st = 'gone'; log('drop', { id: e.asset.file, why });
  }
  // 毎フレーム1回、描画の前に呼ぶ。GPU へ送るのは1コマ ms / bytes まで（部品1つは分割しない）。戻り値は送ったバイト数
  function tick({ ms = 4, bytes = 4 << 20 } = {}) {
    const t0 = now(), t = t0; let sent = 0;
    const idle = []; for (const e of [...map.values()]) {
      if (!use(e)) { if (e.st !== 'ready') drop(e, '取り消し'); else if (t - e.idleAt >= idleMs) drop(e, '不要'); else idle.push(e); }
      else if (e.st === 'failed' && t >= e.retryAt) { e.st = 'queued'; queue.push(e); }
    }
    let sum = idle.reduce((s, e) => s + (e.asset.gpuBytes || 0), 0); idle.sort((a, b) => a.idleAt - b.idleAt); while (sum > idleBytes) { const e = idle.shift(); sum -= e.asset.gpuBytes || 0; drop(e, '控えの上限'); }
    const up = [...map.values()].filter((e) => e.st === 'decoded').sort((a, b) => a.priority - b.priority);
    for (const e of up) {
      const size = e.asset.gpuBytes || 0; if (sent && (sent + size > bytes || now() - t0 > ms)) break;
      e.res = kinds[e.asset.kind].upload(e.cpu, e.asset); e.cpu = null; e.st = 'ready'; e.tries = 0; sent += size; stat.uploads++; stat.uploadedBytes += size;
      for (const r of [...e.refs.values()]) r.ready?.(e.res);
    }
    pump(); return sent;
  }
  // 点検：台帳と「いま画面にいる持ち主」が一致するか。ずれは漏れ（leak）か、早すぎる返却（missing）
  function audit(expected) { // expected: Map(owner → [key…])
    const bad = []; for (const e of map.values()) for (const o of e.refs.keys()) if (!expected.get(o)?.includes(e.key)) bad.push({ leak: e.asset.file, owner: o });
    for (const [o, ks] of expected) for (const k of ks) if (!map.get(k)?.refs.has(o)) bad.push({ missing: k, owner: o }); return bad;
  }
  const table = () => [...map.values()].map((e) => ({ key: e.key, file: e.asset.file, st: e.st === 'ready' && !use(e) ? 'idle' : e.st, refs: [...e.refs.keys()], bytes: e.asset.gpuBytes || 0 }));
  function clear() { for (const e of map.values()) e.refs.clear(); for (const e of [...map.values()]) drop(e, '終了'); queue.length = 0; }
  return { acquire, release, tick, audit, table, stat, clear, get size() { return map.size; } };
}
