// 3つの仮区画の読み込み・表示・解放。3方式の違いは MODES と need() だけで、景色・移動・通信口・描画はすべて同じ。
import * as THREE from 'three';
import { createStore } from './store.js';
import { makeKinds, openMesh, surface, FLAT } from './parts.js';
import { L, N, LEN, IDS, STYLE, cx, height, interval, layout, ss, vn } from './world.js';

export const MODES = {
  pack:  { name: '個別パック',         note: '区画ごとに1つの包み。同じ木や石も包みごとに入っている' },
  url:   { name: '部品は共通・GPUは別', note: '通信と保存だけ共有し、GPUへは区画ごとに送る' },
  store: { name: '共通ストア',         note: '同じ中身は1回だけ用意し、区画は参照する' },
};
export const TUNE = { ahead: 30, lead: 1.5, back: 26, hyst: 12, fade: 0.5, idleMs: 3000, idleBytes: 48 << 20 }; // 先読み距離 = ahead + 速さ×lead、離れて back+hyst で解放（m）
const LAYERS = { // 層 → [形の部品, 必要な絵]
  oak0: ['tree.oak0', 'bark', 'bark_n'], oak1: ['tree.oak1', 'bark', 'bark_n'], birch0: ['tree.birch0', 'bark', 'bark_n'], fir0: ['tree.fir0', 'bark', 'bark_n'], rocks: ['rock', 'rock', 'rock_n'], wall: ['wallstone', 'rock', 'rock_n'], grass: ['grass'], flowers: ['daisy'], gate: ['gate', 'wood'], house: ['house', 'wood', 'rubble', 'shingle'], arch: ['arch', 'rubble'] };
const MARK = [[.95, .35, .2], [.2, .55, .95], [.95, .75, .1]];

export async function createStage({ scene, renderer, source, manifest, mode, lite, tune = {}, log = () => {}, unsafe = false }) {
  const T = { ...TUNE, ...tune }, camU = { value: new THREE.Vector3() }, grassU = { value: lite ? 20 : 30 }, kinds = makeKinds(renderer, { half: lite }); let M = manifest, dirty = true, mark = false;
  /* ---------- 方式の違いはここだけ ---------- */
  const packs = new Map(); // 個別パック：持ち主ごとに包みを1回読み、中の部品を切り出す
  function fromPack(asset, sig, e) {
    const [sec, gen] = e.key.split('|'), k = sec + '|' + gen; let p = packs.get(k);
    if (!p) { const ac = new AbortController(), S = secs[IDS.indexOf(sec)]; p = { ac, left: S.need.length, job: source.get(S.m.sections[sec].pack, ac.signal) }; packs.set(k, p); p.job.catch(() => packs.get(k) === p && packs.delete(k)); }
    return p.job.then((b) => { const n = new DataView(b).getUint32(0, true); p.list ??= JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); const it = p.list.find((x) => x.sha256 === asset.sha256); if (--p.left <= 0) packs.delete(k); return b.slice(4 + n + it.off, 4 + n + it.off + it.len); });
  }
  const store = createStore({ kinds, source: mode === 'pack' ? fromPack : (a, sig) => source.get(a, sig), idleMs: T.idleMs, idleBytes: T.idleBytes, log });
  const salt = (S) => (mode === 'store' ? '' : `${S.id}|${S.gen}|`); // 共有しない方式は、鍵に区画名を混ぜて別物扱いにする

  /* ---------- 常駐：地面・遠い姿（読み込みに失敗しても歩ける・木が立っている） ---------- */
  const far = await openMesh(await source.get(M.resident.far));
  function uniforms(id, i) { const st = STYLE[id]; return { uCam: camU, uGrass: grassU, uIn: { value: 0 }, uOut: { value: 0 }, uMark: { value: new THREE.Vector4(...MARK[i], 0) }, uMoss: { value: st.moss }, uLeaf: { value: new THREE.Vector3(...st.leaf) }, uGrassC: { value: new THREE.Vector3(...st.grass) } }; }
  function inst(geo, mat, list, f, shadow) { const me = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), o = new THREE.Object3D(), c = new THREE.Color(); me.count = list.length; list.forEach((t, k) => { f(t, o, c); o.updateMatrix(); me.setMatrixAt(k, o.matrix); me.setColorAt(k, c); }); me.castShadow = shadow; me.receiveShadow = true; me.frustumCulled = false; return me; }
  const treeAt = (t, o, c) => { o.position.set(t.x, t.y, -t.s); o.rotation.set(0, t.ry, 0); o.scale.setScalar(t.k); c.setRGB(t.c, t.c * (.86 + t.h * .24), t.c); }, plain = (t, o, c) => { treeAt(t, o, c); c.setScalar(1); };

  const secs = IDS.map((id, i) => makeSection(id, i));
  function makeSection(id, i) {
    const lay = layout(i), tex = {}, names = ['bark', 'bark_n', 'rock', 'rock_n', 'dirt', 'dirt_n', 'wood', 'rubble', 'shingle', 'litter']; for (const n of names) tex[n] = { t: { value: /_n$/.test(n) ? FLAT.n : FLAT.c }, k: { value: 0 }, st: '' };
    const S = { id, i, lay, tex, m: M, gen: 0, state: 'out', owner: null, keys: [], need: [], layers: {}, far: {}, t0: 0, readyMs: 0, failed: new Set(), got: new Set() };
    // 地面：道の近くほど細かい網。高さは式なので読み込みを待たない
    { const nx = 76, s0 = i * L - (i ? 0 : 26), s1 = (i + 1) * L + (i === N - 1 ? 40 : 0), nz = Math.round((s1 - s0) / .8), p = [], c = [], w = [], x = [], n = [], q = new THREE.Vector3(); for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) { const s = s0 + (s1 - s0) * b / nz, k = a / nx * 2 - 1, d = Math.sign(k) * (Math.abs(k) * 5 + Math.abs(k) ** 3 * 39), X = cx(s) + d, y = height(X, s); p.push(X, y, -s); q.set(height(X - .3, s) - height(X + .3, s), .6, height(X, s + .3) - height(X, s - .3)).normalize(); n.push(q.x, q.y, q.z); w.push(d, ss(-5, 8, s - 2 * L));
        const g = [0, 1, 2].map((j) => { const [A, B, C] = IDS.map((e) => STYLE[e].grass[j]), u = ss(-9, 9, s - L), v = ss(-9, 9, s - 2 * L); return (A * (1 - u) + B * u) * (1 - v) + C * v; }), z = .8 + .4 * vn(X * .12 + 40, s * .12); c.push(g[0] * z, g[1] * z, g[2] * z); if (a < nx && b < nz) { const o = b * (nx + 1) + a; x.push(o, o + 1, o + nx + 1, o + 1, o + nx + 2, o + nx + 1); } }
      const g = new THREE.BufferGeometry(); for (const [k, d, z] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['path', w, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(d, z)); g.setIndex(x); const me = new THREE.Mesh(g, surface('ground', tex, uniforms(id, i), { tex: 'dirt' })); me.receiveShadow = true; me.frustumCulled = false; S.ground = me; scene.add(me); }
    for (const k of new Set(lay.trees.map((t) => t.kind))) { const u = uniforms(id, i); u.uIn.value = 2; const m = inst({ oak0: far.oak, oak1: far.oak, birch0: far.birch, fir0: far.firm }[k], surface('leaf', tex, u), lay.trees.filter((t) => t.kind === k), treeAt, true); S.far[k] = { u, m }; scene.add(m); }
    return S;
  }
  // 遠くの丘と林（どの区画にも属さない背景）
  { const l = []; for (let k = 0; k < 420; k++) { const s = -20 + (k * 61.8) % (LEN + 60), d = (k % 2 ? 1 : -1) * (31 + (k * 7.3) % 24), x = cx(s) + d; l.push({ x, s, y: height(x, s) - .3, ry: k, k: .9 + (k % 7) * .09, c: .75 + (k % 5) * .09, h: (k % 9) / 9, v: ss(-14, 14, s - 2 * L + (k % 11) - 5) }); } for (const [n, list] of [['A', l.filter((t) => t.v < .5)], ['C', l.filter((t) => t.v >= .5)]]) { const u = uniforms(n, 0); u.uIn.value = 2; u.uLeaf.value.multiplyScalar(.78); scene.add(inst(far.oak, surface('leaf', {}, u), list, treeAt, false)); } }

  /* ---------- 区画の出入り ---------- */
  function build(S, k) { // 層を1つ組む。形は借り物、並べ方（行列と色）と材質は区画の持ち物
    const o = S.lay, res = S.res[LAYERS[k][0]], u = uniforms(S.id, S.i), out = [], tex = S.tex, st = STYLE[S.id]; const add = (m) => { out.push(m); scene.add(m); };
    if (S.far[k]) { const all = o.trees.filter((t) => t.kind === k), nr = all.filter((t) => t.near && !lite), md = all.filter((t) => !t.near || lite); if (nr.length) { add(inst(res.leaf, surface('leaf', tex, u), nr, treeAt, true)); add(inst(res.bark, surface('bark', tex, u, { tex: 'bark' }), nr, plain, true)); } if (md.length) add(inst(res.mid, surface('leaf', tex, u), md, treeAt, true)); }
    else if (k === 'rocks' || k === 'wall') { const list = o[k], mat = surface('rock', tex, u, { tex: 'rock' }); for (const v of new Set(list.map((t) => t.v))) add(inst(res['v' + v], mat, list.filter((t) => t.v === v), (t, q, c) => { q.position.set(t.x, t.y, -t.s); q.rotation.set(0, t.ry, 0); q.scale.set(t.w, t.h, t.dz); c.setRGB(...st.rock).multiplyScalar(t.c * 1.12); }, true)); }
    else if (k === 'grass' || k === 'flowers') { const a = o[k], n = Math.floor(a.length / 6 * (lite && k === 'grass' ? .5 : 1)), g = k === 'grass'; add(inst(g ? res.tuft : res.v0, surface(g ? 'grass' : 'leaf', tex, u), Array.from({ length: n }, (_, j) => j * 6), (j, q, c) => { q.position.set(a[j], a[j + 1], -a[j + 2]); q.rotation.set(0, a[j + 3], 0); q.scale.setScalar(a[j + 4]); g ? c.setScalar(a[j + 5]) : c.setScalar(1); }, false)); if (!g) u.uLeaf.value.set(1, 1, 1); }
    else { const P = { gate: [34, 0, 0], house: [34, 8.2, -Math.PI / 2 - .12], arch: [40, 0, 0] }[k], s = S.i * L + P[0], x = cx(s) + P[1], turn = Math.atan2(cx(s + .5) - cx(s - .5), 1); for (const [n, g] of Object.entries(res)) { const m = new THREE.Mesh(g, surface('uv', tex, u, { tex: n })); m.position.set(x, height(k === 'house' ? x - 2.2 : x, s) - .02, -s); m.rotation.y = P[2] - turn; if (k === 'gate') m.scale.setScalar(1.42); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; add(m); } }
    for (const m of out) { m.userData.k = k; } dirty = true; return { u, out, w: 0 };
  }
  function enter(S) {
    S.gen++; S.state = 'in'; S.stale = false; S.owner = `${S.id}#${S.gen}`; S.m = M; S.need = M.sections[S.id].need; S.keys = []; S.res = {}; S.failed.clear(); S.got.clear(); S.t0 = performance.now(); S.readyMs = 0; const me = S.owner, pr = S.i === Math.floor(lastS / L) ? 0 : 1;
    log('enter', { id: S.id, v: M.version });
    for (const id of S.need) S.keys.push(store.acquire(M.assets[id], me, { salt: salt(S), priority: pr,
      ready(r) { if (S.owner !== me) return; S.got.add(id); S.failed.delete(id); if (id.startsWith('tex.')) S.tex[id.slice(4)].t.value = r; else S.res[id] = r; settle(S); },
      failed(err) { if (S.owner !== me) return; S.failed.add(id); if (err?.gone) S.stale = true; settle(S); } }));
  }
  const settled = (S, id) => S.got.has(id) || S.failed.has(id);
  function settle(S) { if (!S.readyMs && S.need.every((id) => settled(S, id))) { S.readyMs = Math.max(.1, performance.now() - S.t0); /* 0 は「まだ」の意味。全部が控えにあると 0.0ms で終わる */ log('ready', { id: S.id, ms: Math.round(S.readyMs), failed: [...S.failed] }); } }
  function leave(S) { // ①画面から外す ②絵の参照を空に戻す ③ストアへ返す。この順を守る
    for (const y of Object.values(S.layers)) { const mats = new Set(); for (const m of y.out) { m.removeFromParent(); mats.add(m.material); m.isInstancedMesh && m.dispose(); } for (const m of mats) m.dispose(); }
    if (unsafe) for (const id of S.got) kinds[S.m.assets[id].kind].dispose(id.startsWith('tex.') ? S.tex[id.slice(4)].t.value : S.res[id]); // 対照試験用：ほかの区画が使っていても捨てる、参照管理のない作り
    S.layers = {}; for (const [n, t] of Object.entries(S.tex)) { t.t.value = /_n$/.test(n) ? FLAT.n : FLAT.c; t.k.value = 0; } S.res = {}; const o = S.owner; S.owner = null; S.keys = []; S.state = 'out'; dirty = true; packs.forEach((p, k) => { if (k === `${S.id}|${S.gen}`) { p.ac.abort(); packs.delete(k); } });
    store.release(o); log('leave', { id: S.id });
  }
  let lastS = 0;
  function update(dt, s, v, cam) {
    lastS = s; camU.value.copy(cam); const a = dt / T.fade;
    for (const S of secs) {
      const d = interval(S.i, s), ahead = (S.i + .5) * L > s ? v >= -.3 : v <= .3, reach = T.ahead + Math.abs(v) * T.lead, want = d < (ahead ? reach : T.back), keep = d < Math.max(reach, T.back) + T.hyst;
      if (S.state === 'out' && want) enter(S); else if (S.state === 'in' && !keep) S.state = 'fading'; else if (S.state === 'fading' && want) S.state = 'in';
      if (S.stale && M.version > S.m.version) S.state = 'fading'; // 古い目録の部品が配信から消えていて、新しい目録が届いた：入り直す
      if (S.state === 'out') continue; let vis = 0;
      for (const [k, need] of Object.entries(LAYERS)) { if (!S.need.includes(need[0])) continue; let y = S.layers[k]; if (!y && S.state === 'in' && S.res[need[0]] && need.slice(1).every((n) => settled(S, 'tex.' + n))) y = S.layers[k] = build(S, k); if (!y) continue; y.age = (y.age || 0) + 1; const to = S.state === 'in' && y.age > 1 ? 1 : 0; if (y.w !== to) { y.w += Math.max(-a, Math.min(a, to - y.w)); if (y.w === to) dirty = true; } y.u.uIn.value = y.w >= 1 ? 2 : y.w; y.u.uMark.value.w = mark ? .4 : 0; for (const m of y.out) m.visible = y.w > 0; if (S.far[k]) { S.far[k].u.uOut.value = y.w >= 1 ? 2 : y.w; S.far[k].m.visible = y.w < 1; } vis = Math.max(vis, y.w); }
      for (const [n, t] of Object.entries(S.tex)) { const to = S.state === 'in' && S.got.has('tex.' + n) ? 1 : 0; t.k.value += Math.max(-a, Math.min(a, to - t.k.value)); vis = Math.max(vis, t.k.value); }
      if (S.state === 'fading' && vis <= 0) leave(S);
    }
    return store.tick({ ms: 4, bytes: 6 << 20 });
  }
  return { mode, store, secs, update, get manifest() { return M; }, setManifest(m) { M = m; }, setMark(v) { mark = v; }, takeDirty() { const d = dirty; dirty = false; return d; },
    audit: () => store.audit(new Map(secs.filter((S) => S.owner).map((S) => [S.owner, S.keys]))),
    ready: (s) => secs.every((S) => { const d = interval(S.i, s); return d >= T.ahead || (S.readyMs > 0 && Object.values(S.layers).every((y) => y.w >= 1)); }),
    steady: () => secs.every((S) => S.state === 'out' || (S.state === 'in' && S.readyMs > 0 && Object.values(S.layers).every((y) => y.w >= 1) && Object.entries(S.tex).every(([n, t]) => t.k.value >= 1 || !S.got.has('tex.' + n)))),
    versions: () => Object.fromEntries(secs.filter((S) => S.owner).map((S) => [S.id, S.m.version])),
    dispose() { for (const S of secs) if (S.owner) leave(S); store.clear(); const mats = new Set(); for (const o of [...scene.children]) if (o.isMesh && !o.userData.keep) { o.removeFromParent(); mats.add(o.material); o.geometry.dispose(); o.isInstancedMesh && o.dispose(); } for (const m of mats) m.dispose(); kinds.end(); } };
}
