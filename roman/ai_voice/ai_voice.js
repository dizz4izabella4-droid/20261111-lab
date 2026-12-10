/* AIモジュール（機体AIの英語音声）。僚機モジュールとは独立。依存: manifest.js（window.AI_VOICE_DATA）
 * 使い方:  AIVoice.say({text, topic, lvl, idx, ctx, interrupt})   // AIDirector の onSay にそのまま渡す
 *          AIVoice.stop();  AIVoice.enabled=false;  AIVoice.idle()→Promise（再生が終わったら解決）
 * 仕組み: テンプレート（英語）を固定部分と空欄に分け、固定部分・数字・時計方向などの部品クリップをつないで再生する。
 *         部品が足りない時は fallback=true なら端末の合成音声（日本語の text）で読む。 */
(function (global) {
  'use strict';
  const D = global.AI_VOICE_DATA; if (!D) { console.warn('AI_VOICE_DATA がありません'); return; }
  const BASE = (function () { const s = document.currentScript; return s ? s.src.replace(/[^/]*$/, '') : ''; })();
  const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  const TENS = '_ _ twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
  const words = n => n < 20 ? ONES[n] : n === 100 ? 'one hundred' : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  const norm = s => s.replace(/^[\s,.;:!?]+/, '').trim();

  function segments(tpl) {
    const out = [];
    for (const part of tpl.split(/(\{\w+\})/)) {
      if (!part) continue;
      const m = /^\{(\w+)\}$/.exec(part);
      if (m) out.push({ v: m[1] });
      else { const n = norm(part); if (n) out.push({ s: n, lead: /^[\s]*[,.;:!?]/.test(part) }); }
    }
    return out;
  }
  function numTexts(str) {            // "78" / "0.9" / "1250" → 部品の並び
    let m = /^(\d+)(?:\.(\d+))?$/.exec(String(str)); if (!m) return null;
    const n = +m[1]; if (n > 9999) return null;
    const o = [];
    if (n >= 1000) o.push(words(Math.floor(n / 1000)) + ' thousand');
    const r = n % 1000;
    if (r >= 100) o.push(words(Math.floor(r / 100)) + ' hundred');
    if (r % 100 > 0 || n === 0) o.push(words(r % 100));
    if (m[2] !== undefined) { o.push('point'); for (const ch of m[2]) o.push(words(+ch)); }
    return o;
  }
  const UNIT = { 'キロ': 'kilometers', 'メートル毎秒': 'meters per second', 'メートル': 'meters' };
  function slot(name, val) {
    if (val === undefined || val === null || val === '') return null;
    if (name === 'clock') { const m = /^(\d+)時$/.exec(val); return m ? [words(+m[1]) + " o'clock"] : null; }
    if (name === 'habit') {
      let m; const h = D.dict.habit;
      if ((m = /ブースト枯渇が(\d+)回/.exec(val))) return expand(h.boostEmpty, { n: m[1] });
      if ((m = /ニアミスが(\d+)回/.exec(val))) return expand(h.near, { n: m[1] });
      if ((m = /変形は(\d+)回/.exec(val))) return expand(h.xform, { n: m[1] });
      return null;
    }
    if (name === 'close') return [D.dict.close];
    if (D.dict[name]) { const e = D.dict[name][val]; return e ? [e] : null; }
    const u = /^([\d.]+)(キロ|メートル毎秒|メートル)$/.exec(String(val));
    if (u) { const n = numTexts(u[1]); return n && n.concat([UNIT[u[2]]]); }
    return numTexts(val);
  }
  function expand(tpl, ctx) {          // 入れ子（habit）用。部品の文字列の並びを返す
    const out = [];
    for (const sg of segments(tpl)) { if (sg.s) out.push(sg.s); else { const r = slot(sg.v, ctx[sg.v]); if (!r) return null; out.push(...r); } }
    return out;
  }
  /** → [{text, gap}] か null */
  function compose(topic, lvl, idx, ctx) {
    const tpl = D.templates[topic] && D.templates[topic][lvl] && D.templates[topic][lvl][idx]; if (!tpl) return null;
    const out = []; let gap = 0;
    for (const sg of segments(tpl)) {
      if (sg.s) { out.push({ text: sg.s, gap: sg.lead ? 0.14 : 0.03 }); continue; }
      const r = slot(sg.v, ctx && ctx[sg.v]); if (!r) return null;
      r.forEach((t, i) => out.push({ text: t, gap: i === 0 ? 0.03 : 0.02, slot: sg.v }));   // slot: 字幕の組み立て用 [ゲーム側で追記 2026-12-09]
    }
    return out;
  }

  const AIVoice = { enabled: true, fallback: true, volume: 1, compose, words, _busy: false, _q: [], _cur: null, _stopFlag: false, _waiters: [] };
  const cache = {};
  function audioFor(text) {
    const f = D.clips[text]; if (!f) return null;
    if (AIVoice.makeAudio) return AIVoice.makeAudio(BASE + f, AIVoice.volume);   // [ゲーム側で追記 2026-12-09] Web Audio で鳴らす
    if (!cache[f]) { const a = new Audio(BASE + f); a.preload = 'auto'; cache[f] = a; }
    const a = cache[f].cloneNode(); a.volume = AIVoice.volume; return a;
  }
  AIVoice.missing = function (pieces) { return pieces.filter(p => !D.clips[p.text]).map(p => p.text); };
  function playPieces(pieces) {
    return new Promise(res => {
      let i = 0, done = false;
      // [ゲーム側で追記 2026-12-10] 停止（stop）でも必ず1回だけ終える。終わった後に古いタイマーが来ても何もしない
      const finish = () => { if (done) return; done = true; if (AIVoice._end === finish) AIVoice._end = null; AIVoice._cur = null; res(); };
      AIVoice._end = finish;
      const next = () => {
        if (done) return;
        if (AIVoice._stopFlag || i >= pieces.length) { finish(); return; }
        const p = pieces[i++], a = audioFor(p.text);
        if (!a) { next(); return; }
        AIVoice._cur = a;
        const go = () => { if (done) return; a.onended = () => setTimeout(next, p.gap * 1000); a.onerror = next; a.play().catch(next); };
        setTimeout(go, i === 1 ? 0 : 0);
      };
      next();
    });
  }
  function speakFallback(text) {
    return new Promise(res => {
      const s = global.speechSynthesis; if (!s) { res(); return; }
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; u.onend = res; u.onerror = res; s.speak(u);
    });
  }
  async function run() {
    if (AIVoice._busy) return; AIVoice._busy = true;
    while (AIVoice._q.length) {
      const m = AIVoice._q.shift(); AIVoice._stopFlag = false;
      const pieces = compose(m.topic, m.lvl, m.idx, m.ctx || {});
      if (pieces && AIVoice.missing(pieces).length === 0) await playPieces(pieces);
      else if (AIVoice.fallback && m.text) await speakFallback(m.text);
    }
    AIVoice._busy = false;
    const w = AIVoice._waiters.splice(0); w.forEach(f => f());
  }
  AIVoice.say = function (m) {
    if (!AIVoice.enabled) return false;
    if (m.interrupt) AIVoice.stop(true);
    if (AIVoice._q.length >= 2) AIVoice._q.shift();
    AIVoice._q.push(m); run(); return true;
  };
  AIVoice.stop = function (keepQueue) {
    AIVoice._stopFlag = true; if (!keepQueue) AIVoice._q.length = 0;
    if (AIVoice._cur) { try { AIVoice._cur.pause(); AIVoice._cur.onended = null; } catch (e) {} AIVoice._cur = null; }
    if (AIVoice._end) AIVoice._end();   // [ゲーム側で追記 2026-12-10] 再生中の待ちを終わらせる（以前は止めると以後ずっと busy のままだった）
    if (global.speechSynthesis) global.speechSynthesis.cancel();
  };
  AIVoice.isBusy = () => AIVoice._busy;
  AIVoice.clipUrls = () => Object.values(D.clips).map(f => BASE + f);   // [ゲーム側で追記 2026-12-09] 先読み用
  AIVoice.idle = () => AIVoice._busy ? new Promise(r => AIVoice._waiters.push(r)) : Promise.resolve();
  global.AIVoice = AIVoice;
})(typeof window !== 'undefined' ? window : globalThis);
