// [2026-12-13] 本人「字幕の位置を調整できるようにして、サイズやら位置やら。ポーズメニューで」
// 無線の字幕（#subs）の大きさ・上下・左右を一時停止画面から変える。端末に保存（localStorage 'roman.subs'）。
// 一時停止中は見本の字幕を出して、変えた結果をその場で見られる。
const KEY = 'roman.subs';
const DEF = { s: 1, x: 0, y: 16 };            // 大きさ（倍）・左右（画面幅の%、右が＋）・下からの高さ（画面の高さの%）
const LIM = { s: [0.6, 2.0, 0.1], x: [-40, 40, 5], y: [2, 82, 4] };
const SAMPLE = { who: 'SAMPLE  ·  字幕の見本', ja: '字幕の大きさと位置をここで確かめられます', en: 'Subtitle size and position preview' };

export function subsButtons(el, pauseEl, radio) {   // radio：[2026-12-14] 僚機のセリフを切る切り替え
  const subs = document.getElementById('subs'); if (!el || !subs) return;
  let v = { ...DEF };
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) for (const k in DEF) if (isFinite(o[k])) v[k] = +o[k]; } catch (_) { /* */ }
  const clamp = (k, x) => { const [a, b] = LIM[k]; return Math.round(Math.min(b, Math.max(a, x)) * 100) / 100; };
  const apply = () => {
    for (const k in DEF) v[k] = clamp(k, v[k]);
    subs.style.setProperty('--subS', v.s); subs.style.setProperty('--subX', v.x + 'vw'); subs.style.setProperty('--subY', v.y + 'vh');
    const t = el.querySelector('.sv'); if (t) t.textContent = `${Math.round(v.s * 100)}%`;
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) { /* */ } };
  el.innerHTML = '<span>字幕：</span><button type="button" data-a="s-">小</button><b class="sv"></b><button type="button" data-a="s+">大</button>'
    + '<button type="button" data-a="y+">上</button><button type="button" data-a="y-">下</button>'
    + '<button type="button" data-a="x-">左</button><button type="button" data-a="x+">右</button><button type="button" data-a="def">標準</button>'
    + (radio && radio.setWingCut ? '<button type="button" data-a="wing" class="wcut"></button>' : '');   // [2026-12-14] 僚機のセリフ：あり／なし
  el.addEventListener('click', (e) => e.stopPropagation());   // 一時停止画面：触っても再開しない
  el.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => {
    e.stopPropagation(); const a = b.dataset.a;
    if (a === 'wing') { radio.setWingCut(!radio.wingCut); wingLabel(); return; }
    if (a === 'def') v = { ...DEF }; else { const k = a[0]; v[k] += (a[1] === '+' ? 1 : -1) * LIM[k][2]; }
    apply(); save(); preview(true);
  }));
  // 一時停止中の見本：字幕が出ていなければ見本の文を入れて見せる。再開したら元に戻す
  let shown = false;
  const parts = () => ({ who: subs.querySelector('.who'), ja: subs.querySelector('.ja'), en: subs.querySelector('.en') });
  const preview = (on) => {
    const p = parts();
    if (on && !shown && !subs.classList.contains('on')) {
      shown = true; subs.classList.add('subsPrev');
      p.who.textContent = SAMPLE.who; p.who.style.color = '#7fd'; p.ja.textContent = SAMPLE.ja; p.en.textContent = SAMPLE.en;
    } else if (!on && shown) {
      shown = false; subs.classList.remove('subsPrev');
      if (!subs.classList.contains('on')) { p.who.textContent = ''; p.ja.textContent = ''; p.en.textContent = ''; }
    }
  };
  if (pauseEl) new MutationObserver(() => preview(!pauseEl.classList.contains('hidden'))).observe(pauseEl, { attributes: true, attributeFilter: ['class'] });
  const wingLabel = () => { const b = el.querySelector('.wcut'); if (b && radio) b.textContent = radio.wingCut ? '僚機のセリフ：なし' : '僚機のセリフ：あり'; };
  wingLabel();
  apply();
}
