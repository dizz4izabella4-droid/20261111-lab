const cases = [
  ['Galaxy pen (pointer fine)', { fine: true }, 5, 'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36', true],
  ['Samsung Internet tablet', { fine: true }, 10, 'Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 SamsungBrowser/25.0 Chrome/121 Safari/537.36', true],
  ['iPhone', { coarse: true }, 5, 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', true],
  ['iPad desktop UA', { fine: true }, 5, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', true],
  ['Mac', { fine: true }, 0, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', false],
  ['Windows touch laptop', { fine: true }, 10, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', false],
];
let ok = true;
for (const [name, mq, tp, ua, want] of cases) {
  globalThis.matchMedia = (q) => ({ matches: (q === '(pointer: coarse)' && !!mq.coarse) || (q === '(any-pointer: coarse)' && !!mq.coarse) });
  Object.defineProperty(globalThis, 'navigator', { value: { maxTouchPoints: tp, userAgent: ua }, configurable: true });
  globalThis.localStorage = { getItem() { return null; }, setItem() {} };
  const m = await import('../../js/quality.js?' + name.replace(/\W/g, ''));
  const r = m.IS_PHONE === want; ok = ok && r; console.log(name, m.IS_PHONE, r ? 'ok' : 'FAIL');
}
console.log('ALL_PASSED=' + ok);
