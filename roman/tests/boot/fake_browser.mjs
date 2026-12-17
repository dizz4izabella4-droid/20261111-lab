// 起動の通し（t_boot.mjs）用の最小の偽ブラウザ。画面は描かない。fetch はローカルのファイルを読む  [2026-12-17]
// 環境変数：ROMAN（roman フォルダー）、SEARCH（URL の ?以降、既定 ?q=low）、PHONE（1 でスマホの UA）
import fs from 'node:fs'; import path from 'node:path';
const R = process.env.ROMAN, SEARCH = process.env.SEARCH || '?q=low';
const errs = globalThis.__errs = [];
const mkU = () => { const f = function () {}; const h = { get(t, k) { if (k === Symbol.toPrimitive) return () => 0; if (k === 'then' || k === Symbol.iterator || k === Symbol.asyncIterator) return undefined; if (k === 'length') return 0; if (k === 'toString') return () => ''; return U; }, set() { return true; }, apply() { return U; }, construct() { return U; }, has() { return true; } }; const U = new Proxy(f, h); return U; };
const U = globalThis.__U = mkU();
class ClassList { constructor() { this.s = new Set(); } add(...a) { a.forEach(x => this.s.add(x)); } remove(...a) { a.forEach(x => this.s.delete(x)); } toggle(x, f) { const on = f === undefined ? !this.s.has(x) : f; on ? this.s.add(x) : this.s.delete(x); return on; } contains(x) { return this.s.has(x); } }
function ctx2d(cv) {
  const base = { canvas: cv, fillStyle: '#000', strokeStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1, font: '10px sans-serif', textAlign: 'left', textBaseline: 'alphabetic', filter: 'none', imageSmoothingEnabled: true, shadowBlur: 0, shadowColor: '', lineCap: 'butt', lineJoin: 'miter',
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }),
    createImageData: (w, h) => (typeof w === 'object' ? { width: w.width, height: w.height, data: new Uint8ClampedArray(w.width * w.height * 4) } : { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    measureText: (t) => ({ width: String(t).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), createConicGradient: () => ({ addColorStop() {} }), createPattern: () => ({ setTransform() {} }),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), isPointInPath: () => false, getLineDash: () => [] };
  return new Proxy(base, { get(t, k) { if (k in t) return t[k]; return () => {}; }, set(t, k, v) { t[k] = v; return true; } });
}
const els = new Map();
function El(tag = 'div', id = '') {
  const kids = [];   // [2026-12-17] el.children[3] のように子を決め打ちで読む所があるので、足りない子は作る（自動操縦の通し試験）。innerHTML のタグも子にする
  const e = { tagName: String(tag).toUpperCase(), nodeName: String(tag).toUpperCase(), id, children: new Proxy(kids, { get(t, k) { if (typeof k === 'string' && /^\d+$/.test(k) && +k >= t.length && +k < 16) { while (t.length <= +k) { const c = El('span'); c.parentNode = e; t.push(c); } } return t[k]; } }), childNodes: [], style: new Proxy({ setProperty() {}, removeProperty() {}, getPropertyValue: () => '' }, { get(t, k) { return k in t ? t[k] : ''; }, set(t, k, v) { t[k] = v; return true; } }), classList: new ClassList(), dataset: {}, attributes: {},
    _ls: {}, textContent: '', innerText: '', value: '', checked: false, disabled: false, hidden: false, width: 300, height: 150, clientWidth: 1280, clientHeight: 720, offsetWidth: 1280, offsetHeight: 720, scrollTop: 0, scrollHeight: 0, parentNode: null, parentElement: null,
    set innerHTML(v) { this._html = v; kids.length = 0; for (const tg of String(v).match(/<[a-z][a-z0-9]*/gi) || []) { const n = tg.slice(1); if (!/^(br|img|input|hr)$/i.test(n)) this.appendChild(El(n)); } }, get innerHTML() { return this._html || ''; },
    get firstChild() { return this.children[0]; }, get firstElementChild() { return this.children[0]; }, get lastElementChild() { return kids[kids.length - 1] || null; }, get lastChild() { return kids[kids.length - 1] || null; }, appendChild(c) { this.children.push(c); if (c) { c.parentNode = this; c.parentElement = this; } return c; }, append(...c) { c.forEach(x => typeof x === 'object' && this.appendChild(x)); }, prepend(...c) { c.forEach(x => typeof x === 'object' && this.appendChild(x)); }, insertBefore(c) { return this.appendChild(c); }, removeChild(c) { const i = kids.indexOf(c); if (i >= 0) kids.splice(i, 1); return c; }, replaceChildren() { kids.length = 0; }, remove() { if (this.parentNode) this.parentNode.removeChild(this); }, replaceWith() {}, insertAdjacentHTML() {}, insertAdjacentElement(p, c) { return this.appendChild(c); },
    addEventListener(t, f) { (this._ls[t] = this._ls[t] || []).push(f); }, removeEventListener() {}, dispatchEvent() { return true; },
    setAttribute(k, v) { this.attributes[k] = v; if (k === 'id') this.id = v; }, getAttribute(k) { return this.attributes[k] ?? null; }, removeAttribute(k) { delete this.attributes[k]; }, hasAttribute(k) { return k in this.attributes; }, toggleAttribute() {},
    _qc: {}, querySelectorAll(sel) { const out = [], m = (c) => sel[0] === '.' ? (String(c.className || '').split(/\s+/).includes(sel.slice(1)) || c.classList.contains(sel.slice(1))) : (sel[0] === '#' ? c.id === sel.slice(1) : c.tagName === sel.toUpperCase()); const walk = (e) => { for (const c of e.children) { if (c && c.children) { if (m(c)) out.push(c); walk(c); } } }; walk(this); return out; },
    querySelector(sel) { const f = this.querySelectorAll(sel)[0]; if (f) return f; if (!this._qc[sel]) { const t = /^[a-z]+$/i.test(sel) ? sel : 'div'; const e = El(t); if (sel[0] === '.') e.className = sel.slice(1); this._qc[sel] = e; this.appendChild(e); } return this._qc[sel]; }, getElementsByTagName: () => [], getElementsByClassName: () => [], closest: () => null, matches: () => false, contains: () => false,
    getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 720, width: 1280, height: 720 }), getClientRects: () => [],
    focus() {}, blur() {}, click() {}, scrollIntoView() {}, scrollTo() {}, requestPointerLock() {}, requestFullscreen() { return Promise.resolve(); }, setPointerCapture() {}, releasePointerCapture() {}, animate: () => ({ finished: Promise.resolve(), cancel() {} }),
    getContext(k) { if (k === '2d') return (this._c2 = this._c2 || ctx2d(this)); return null; }, toDataURL: () => 'data:,', toBlob(cb) { cb && cb(null); }, captureStream: () => U, transferControlToOffscreen: () => U,
    play() { return Promise.resolve(); }, pause() {}, load() {}, cloneNode() { return El(tag); }, contentEditable: 'false', isConnected: true };
  return e;
}
const body = El('body'), head = El('head'), docEl = El('html');
const winLs = {}; const winL = globalThis.__winL = {};
globalThis.__fireWin = (t, ev) => { for (const f of [...(winL[t] || [])]) f(Object.assign({ preventDefault() {}, stopPropagation() {}, repeat: false, type: t }, ev)); };
globalThis.__fireEl = (el, t, ev) => { for (const f of [...(el._ls[t] || [])]) f(Object.assign({ preventDefault() {}, stopPropagation() {}, type: t, target: el }, ev)); };
const loc = new URL('http://localhost/roman/index.html' + SEARCH);
Object.assign(globalThis, {
  window: globalThis, self: globalThis, top: globalThis, parent: globalThis,
  document: { body, head, documentElement: docEl, readyState: 'complete', visibilityState: 'visible', hidden: false, fullscreenElement: null, pointerLockElement: null, activeElement: body, fonts: { ready: Promise.resolve(), load: () => Promise.resolve([]), check: () => true },
    getElementById(id) { if (!els.has(id)) els.set(id, El(id === 'c' ? 'canvas' : 'div', id)); return els.get(id); },
    createElement: (t) => El(t), createElementNS: (n, t) => (process.env.IMGLOAD && String(t).toLowerCase() === 'img' ? new globalThis.Image() : El(t)), createTextNode: (t) => ({ textContent: t }), createDocumentFragment: () => El('frag'),
    querySelector: (s) => (s && s[0] === '#' ? globalThis.document.getElementById(s.slice(1)) : El()), querySelectorAll: () => [], getElementsByTagName: () => [], getElementsByClassName: () => [],
    addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; }, exitPointerLock() {}, exitFullscreen() { return Promise.resolve(); }, hasFocus: () => true, execCommand() {}, cookie: '' },
  location: { href: loc.href, search: loc.search, hash: '', pathname: loc.pathname, origin: loc.origin, host: loc.host, hostname: loc.hostname, protocol: 'http:', reload() {}, replace() {}, assign() {} },
  history: { replaceState() {}, pushState() {}, back() {} },
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, screen: { width: 1280, height: 720, orientation: { type: 'landscape-primary', angle: 0, addEventListener() {}, lock: () => Promise.resolve() } },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
  localStorage: { getItem: (k) => (k in winLs ? winLs[k] : null), setItem: (k, v) => { winLs[k] = String(v); }, removeItem: (k) => { delete winLs[k]; }, clear() {}, key: () => null, get length() { return 0; } },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  addEventListener(t, f) { (winL[t] = winL[t] || []).push(f); }, removeEventListener(t, f) { if (winL[t]) winL[t] = winL[t].filter(x => x !== f); }, dispatchEvent() { return true; },
  getComputedStyle: () => new Proxy({}, { get: (t, k) => (k === 'getPropertyValue' ? () => '' : '') }),
  ResizeObserver: class { observe() {} disconnect() {} unobserve() {} }, IntersectionObserver: class { observe() {} disconnect() {} }, MutationObserver: class { observe() {} disconnect() {} },
  Image: class { constructor() { this.width = 0; this.height = 0; this.complete = false; } set src(v) { this._src = v; } get src() { return this._src; } decode() { return Promise.resolve(); } addEventListener(t, f) { ((this._ils = this._ils || {})[t] = this._ils[t] || []).push(f); } removeEventListener() {} },
  Audio: class { constructor() {} play() { return Promise.resolve(); } pause() {} load() {} addEventListener() {} },
  HTMLCanvasElement: class {}, HTMLElement: class {}, HTMLImageElement: class {}, HTMLVideoElement: class {}, ImageBitmap: class {}, OffscreenCanvas: class { constructor(w, h) { const e = El('canvas'); e.width = w; e.height = h; return e; } },
  createImageBitmap: () => Promise.resolve({ width: 1, height: 1, close() {} }),
  AudioContext: class { constructor() { return U; } }, webkitAudioContext: undefined, OfflineAudioContext: class { constructor() { return U; } },
  MediaRecorder: class { static isTypeSupported() { return false; } }, VideoEncoder: undefined, Blob: globalThis.Blob, FileReader: class {},
  speechSynthesis: undefined, PointerEvent: class {}, KeyboardEvent: class { constructor(t, o) { Object.assign(this, o, { type: t }); } }, Event: globalThis.Event, CustomEvent: globalThis.CustomEvent || class {},
  requestIdleCallback: (f) => setTimeout(() => f({ timeRemaining: () => 10, didTimeout: false }), 1), cancelIdleCallback: clearTimeout,
});
try { Object.defineProperty(globalThis, 'navigator', { value: { userAgent: process.env.PHONE ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile' : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: process.env.PHONE ? 'iPhone' : 'MacIntel', maxTouchPoints: process.env.PHONE ? 5 : 0, hardwareConcurrency: 8, deviceMemory: 8, language: 'ja', languages: ['ja'], getGamepads: () => [], vibrate: () => false, userActivation: { isActive: true, hasBeenActive: true }, mediaDevices: U, clipboard: { writeText: () => Promise.resolve() }, onLine: true, connection: null, storage: { estimate: () => Promise.resolve({}) } }, configurable: true }); } catch (e) {}
// requestAnimationFrame は手で回す
const rafQ = globalThis.__raf = new Map(); let rafId = 0;
globalThis.requestAnimationFrame = (f) => { rafQ.set(++rafId, f); return rafId; };
globalThis.cancelAnimationFrame = (id) => rafQ.delete(id);
// fetch：ローカルのファイルを読む（無ければ 404）
const miss = globalThis.__miss = [];
globalThis.fetch = async (u) => {
  const s0 = String(u).split('?')[0]; const s = s0.startsWith('file://') ? path.relative(R, new URL(s0).pathname) : s0.replace(/^https?:\/\/localhost\/roman\//, '').replace(/^\.\//, '');
  if (/^https?:/.test(s)) { miss.push('外部 ' + s); return { ok: false, status: 0, json: async () => ({}), text: async () => '', arrayBuffer: async () => new ArrayBuffer(0), blob: async () => new Blob([]) }; }
  const p = path.join(R, decodeURIComponent(s));
  if (!fs.existsSync(p)) { miss.push(s); return { ok: false, status: 404, json: async () => { throw new Error('404 ' + s); }, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) }; }
  const b = fs.readFileSync(p);
  return { ok: true, status: 200, json: async () => JSON.parse(b.toString('utf8')), text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), blob: async () => new Blob([b]) };
};
// Image の src：ファイルがあるか控える（読み込みは起こさない。IMGLOAD=1 のときは 4×4 の絵として読み込み済みにする：地上ステージの読み込み待ちを抜けるため [2026-12-17]）
const imgMiss = globalThis.__imgMiss = [];
const IP = globalThis.Image.prototype; Object.defineProperty(IP, 'src', { set(v) { this._src = v; const s = String(v).split('?')[0]; const miss = !/^(data:|blob:|https?:)/.test(s) && !fs.existsSync(path.join(R, s)); if (miss) imgMiss.push(s);
  if (process.env.IMGLOAD) setTimeout(() => { this.width = this.naturalWidth = 4; this.height = this.naturalHeight = 4; this.complete = true; const f = miss ? this.onerror : this.onload; if (f) f.call(this, { type: miss ? 'error' : 'load', target: this }); for (const g of (this._ils || {})[miss ? 'error' : 'load'] || []) g.call(this, { type: 'load', target: this }); }, 1); }, get() { return this._src; } });
process.on('unhandledRejection', (e) => errs.push('unhandled ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)));
const ce = console.error; console.error = (...a) => { errs.push('console.error ' + a.map(x => (x && x.stack) ? x.stack.split('\n').slice(0, 3).join(' | ') : String(x)).join(' ')); };
console.warn = () => {};
