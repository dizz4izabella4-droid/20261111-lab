// [2026-12-16] 操作記録（撮影モード）。本人「オービタルでは操作記録を保存。別ツールで、操作記録から動画に録画」
// 1コマごとに：経過時間・自機の位置・向き・速さ・形・目線、と入力（input.out の変わった所だけ）を控える。
// 記録は「場面に入って動き始めたところ」から（開発者モードのときだけ）。保存は同じ形のファイル（自動操縦のお手本も、自分の飛行も）。
// 再生（js/shoot/shoot_game.js）は同じ場面に入り直し、入力を流しつつ自機の位置・向きを記録どおりに置く。
// DOM・three.js を使わない（node の試験でも動く）。保存先は IndexedDB（同じサイトの撮影ツール shoot.html からも読める）。

export const REC_VERSION = 1;
export const F = 15;   // 1コマの数：dt, 位置3, 向き4, 速さ3, 目線の左右・上下, 形(0巡航/1人型), ブースト(0/1)
export const MAX_SEC = 15 * 60;   // 1本は場面に入ってから15分まで（それより前は捨てる）

/** 入力のうち記録する値（数・真偽・小さな物）。毎コマ全部ではなく変わった所だけ */
function snapInput(out) {
  const o = {};
  for (const k in out) {
    const v = out[k];
    if (v == null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') o[k] = v;
    else if (typeof v === 'object' && !Array.isArray(v)) { try { o[k] = JSON.parse(JSON.stringify(v)); } catch (_) { /* 写せない物は記録しない */ } }
  }
  return o;
}
const same = (a, b) => a === b || (a && b && typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b));

export class FlightRecorder {
  constructor({ fps = 60 } = {}) { this.cap = Math.ceil(MAX_SEC * fps * 1.1); this.reset(null); }
  reset(ctx) {
    this.ctx = ctx; this.buf = new Float32Array(Math.min(this.cap, 4096) * F); this.n = 0; this.t = 0;
    this.ev = []; this.prev = {}; this.marks = []; this.notes = []; this.seed = (Math.random() * 2 ** 31) >>> 0; this.dropped = 0;
  }
  get on() { return !!this.ctx; }
  get seconds() { return this.t; }
  /** 1コマ記録。p＝{pos,quat,vel,form,boosting}、look＝{yaw,pitch}、out＝input.out */
  push(dt, p, look, out) {
    if (!this.ctx) return;
    if (this.n >= this.cap) this._dropFront(Math.floor(this.cap * 0.1));
    if ((this.n + 1) * F > this.buf.length) { const b = new Float32Array(Math.min(this.cap * F, this.buf.length * 2)); b.set(this.buf); this.buf = b; }
    const o = this.n * F, B = this.buf;
    B[o] = dt; B[o + 1] = p.pos.x; B[o + 2] = p.pos.y; B[o + 3] = p.pos.z;
    B[o + 4] = p.quat.x; B[o + 5] = p.quat.y; B[o + 6] = p.quat.z; B[o + 7] = p.quat.w;
    B[o + 8] = p.vel.x; B[o + 9] = p.vel.y; B[o + 10] = p.vel.z;
    B[o + 11] = look ? look.yaw || 0 : 0; B[o + 12] = look ? look.pitch || 0 : 0;
    B[o + 13] = p.form === 'ms' ? 1 : 0; B[o + 14] = p.boosting ? 1 : 0;
    if (out) {
      const s = snapInput(out), d = {}; let any = false;
      for (const k in s) if (!same(s[k], this.prev[k])) { d[k] = s[k]; any = true; }
      for (const k in this.prev) if (!(k in s)) { d[k] = null; any = true; }
      if (any) { this.ev.push([this.n, d]); this.prev = s; }
    }
    this.n++; this.t += dt;
  }
  /** 印（「いまの飛行よかった」など）。秒は記録の始めから */
  mark(label) { if (this.ctx) this.marks.push({ t: this.t, label: String(label || '') }); }
  note(t, kind, data) { if (this.ctx) this.notes.push([this.t, kind, data == null ? null : data]); }
  _dropFront(k) {
    let cut = 0; for (let i = 0; i < k; i++) cut += this.buf[i * F];
    // 捨てる所までの入力を、最初の1件にまとめる（そこから再生しても入力がそろう）
    const base = {}, keep = [];
    for (const [i, d] of this.ev) { if (i < k) Object.assign(base, d); else keep.push([i - k, d]); }
    for (const x in base) if (base[x] === null) delete base[x];
    if (keep.length && keep[0][0] === 0) { const d = keep.shift()[1]; for (const x in d) { if (d[x] === null) delete base[x]; else base[x] = d[x]; } }
    this.ev = [[0, base], ...keep];
    this.buf.copyWithin(0, k * F, this.n * F); this.n -= k; this.t -= cut; this.dropped += cut;
    this.marks = this.marks.map((m) => ({ ...m, t: m.t - cut })).filter((m) => m.t >= 0);
    this.notes = this.notes.map((x) => [x[0] - cut, x[1], x[2]]).filter((x) => x[0] >= 0);
  }
  /** 保存する形（そのまま JSON にできる） */
  toRecord(name, extra = {}) {
    const f = this.buf.slice(0, this.n * F);
    return { kind: 'orbital-flight', v: REC_VERSION, name: String(name || '操作記録'), created: new Date().toISOString(),
      ctx: this.ctx, seed: this.seed, n: this.n, sec: +this.t.toFixed(3), f: b64(new Uint8Array(f.buffer)), ev: this.ev.slice(), marks: this.marks.slice(), notes: this.notes.slice(), ...extra };
  }
}

// ---- 読む側（撮影ツール・再生）
export class FlightTrack {
  constructor(rec) {
    if (!rec || rec.kind !== 'orbital-flight') throw new Error('操作記録ではありません');
    this.rec = rec; this.n = rec.n | 0;
    const u8 = unb64(rec.f); this.f = new Float32Array(u8.buffer, u8.byteOffset, Math.floor(u8.byteLength / 4));
    if (this.f.length < this.n * F) this.n = Math.floor(this.f.length / F);
    this.ev = rec.ev || []; this.t0 = new Float64Array(this.n + 1);
    for (let i = 0; i < this.n; i++) this.t0[i + 1] = this.t0[i] + this.f[i * F];
  }
  get sec() { return this.t0[this.n]; }
  dt(i) { return this.f[i * F]; }
  /** i コマ目の値（コマの終わりの姿） */
  frame(i, o = {}) {
    const k = Math.max(0, Math.min(this.n - 1, i)) * F, f = this.f;
    o.dt = f[k]; o.px = f[k + 1]; o.py = f[k + 2]; o.pz = f[k + 3]; o.qx = f[k + 4]; o.qy = f[k + 5]; o.qz = f[k + 6]; o.qw = f[k + 7];
    o.vx = f[k + 8]; o.vy = f[k + 9]; o.vz = f[k + 10]; o.lookYaw = f[k + 11]; o.lookPitch = f[k + 12]; o.form = f[k + 13] ? 'ms' : 'cruise'; o.boost = !!f[k + 14];
    return o;
  }
  /** 秒 → コマ番号（その秒を含むコマ） */
  indexAt(t) { let lo = 0, hi = this.n; while (lo < hi) { const m = (lo + hi) >> 1; if (this.t0[m + 1] <= t + 1e-5) lo = m + 1; else hi = m; } return Math.min(this.n - 1, lo); }
  timeOf(i) { return this.t0[Math.max(0, Math.min(this.n, i))]; }
  /** i コマ目の入力（最初から i までの変化を重ねたもの）。st に続きから重ねると速い */
  inputAt(i, st) {
    if (!st || st.i > i) st = { i: -1, j: 0, out: {} };
    while (st.j < this.ev.length && this.ev[st.j][0] <= i) { const d = this.ev[st.j][1]; for (const k in d) { if (d[k] === null) delete st.out[k]; else st.out[k] = d[k]; } st.j++; }
    st.i = i; return st;
  }
  /** 速さの一覧（撮影ツールの帯に描く）。step 秒ごと */
  speedCurve(step = 0.25) {
    const out = []; let next = 0;
    for (let i = 0; i < this.n; i++) { const t = this.t0[i]; if (t < next) continue; next = t + step; const k = i * F; out.push([t, Math.hypot(this.f[k + 8], this.f[k + 9], this.f[k + 10])]); }
    return out;
  }
}

/** 決まった順の乱数（記録と再生で同じ並びにする）。mulberry32 */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- base64（大きな配列でも止まらないよう少しずつ）
function b64(u8) {
  if (typeof Buffer !== 'undefined') return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength).toString('base64');
  let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(s) {
  if (typeof Buffer !== 'undefined') { const b = Buffer.from(s, 'base64'); const u = new Uint8Array(b.length); u.set(b); return u; }
  const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
}

// ---- 保存（IndexedDB）。ゲームと撮影ツールで共通
const DB = 'roman-shoot', STORE = 'recs';
function db() {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') return rej(new Error('この環境では保存できません'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
const tx = async (mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode); const st = t.objectStore(STORE); const r = fn(st); t.oncomplete = () => res(r && 'result' in r ? r.result : undefined); t.onerror = () => rej(t.error); }); };
export async function saveRecord(rec) { if (!rec.id) rec.id = `r${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`; await tx('readwrite', (s) => s.put(rec)); return rec.id; }
export async function listRecords() { const all = await tx('readonly', (s) => s.getAll()); return (all || []).map((r) => ({ id: r.id, name: r.name, created: r.created, sec: r.sec, ctx: r.ctx, marks: r.marks || [] })).sort((a, b) => (a.created < b.created ? 1 : -1)); }
export async function getRecord(id) { return tx('readonly', (s) => s.get(id)); }
export async function deleteRecord(id) { return tx('readwrite', (s) => s.delete(id)); }
