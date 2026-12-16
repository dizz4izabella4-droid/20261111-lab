// 使い方: node tests/graze/t_graze_audio.mjs <three を解決できる roman のコピー>（例 /tmp/rt/roman）  [2026-12-16] すれすれコンボ
const P = () => new Proxy(function () {}, { get: (t, k) => k === 'value' ? 0 : P(), set: () => true, apply: () => P() });
const { AudioSys } = await import(process.argv[2] + '/js/audio.js');
const a = new AudioSys(); let ok = true;
a.graze(3); a.grazeEnd(3); a.grazeBreak();   // not ready: no-op
a.ready = true; a.ctx = P(); a.world = P(); Object.defineProperty(a, 't', { get: () => 1 });
try { for (let n = 1; n < 30; n++) { a.graze(n, n % 2 === 0, (n % 3) - 1); a.grazeEnd(n); } a.grazeBreak(); } catch (e) { ok = false; console.log(e); }
console.log('ALL_PASSED=' + ok);
