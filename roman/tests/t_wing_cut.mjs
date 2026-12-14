// [2026-12-14] 僚機のセリフを切る（radio.js）の試験。Node で実行：node roman/tests/t_wing_cut.mjs
const store = {};
globalThis.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
const mk = () => { const e = { textContent: '', style: {}, children: [], classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, contains(c) { return this.s.has(c); } },
  appendChild(c) { this.children.push(c); this.textContent += c.textContent || ''; }, insertBefore() {}, querySelector() { return mk(); }, setAttribute() {}, addEventListener() {} }; return e; };
const subs = mk(); const parts = { '.who': mk(), '.ja': mk(), '.en': mk() }; subs.querySelector = (q) => parts[q] || mk();
globalThis.document = { getElementById: () => subs, createElement: () => mk() };
globalThis.window = {}; globalThis.Image = class { };
const { Radio, LINES } = await import('../js/radio.js');
const audio = { squelch() {}, static() {}, voice() { return { play() { return Promise.resolve(); }, pause() {} }; } };
let ok = true; const t = (name, c) => { console.log((c ? 'PASS ' : 'FAIL ') + name); if (!c) ok = false; };
const r = new Radio(audio); r.showFace = () => {}; r.voiceOn = false;
const shown = []; const run = (sec) => { for (let i = 0; i < sec * 60; i++) { r.update(1 / 60); if (r.cur && r.cur.t === 1 / 60) shown.push(r.cur.spk); } };
t('default off', r.wingCut === false);
r.say('formation', 2, true); run(10); t('off: wing lines shown', shown.filter(s => s === 'L2' || s === 'L3').length === 2);
r.setWingCut(true); t('saved', store['roman.wingcut'] === '1');
shown.length = 0; parts['.ja'].textContent = '';
r.say('brief', 2, true); run(15); t('on: no wing line shown', !shown.some(s => s === 'L2' || s === 'L3')); t('on: captain still shown', shown.includes('CTRL'));
const ends = []; r.onStart = () => {}; r.onEnd = (n) => ends.push(n);
r.queue.push({ s: 'L2', ja: 'x', en: 'x', mid: 7, pri: 3 }); run(1); t('m1 progress not stalled', ends.includes(7));
parts['.ja'].textContent = ''; t('external wing returns true and shows nothing', r.external({ s: 'L3', ja: 'テスト', en: '' }, null, false) === true && parts['.ja'].textContent === '' && !r.cur);
const r2 = new Radio(audio); t('loaded from storage next time', r2.wingCut === true);
r.setWingCut(false); t('external wing shown when off', r.external({ s: 'L3', ja: 'テスト', en: '' }, null, false) === true && parts['.ja'].textContent === 'テスト');
console.log('ALL_PASSED=' + ok);
