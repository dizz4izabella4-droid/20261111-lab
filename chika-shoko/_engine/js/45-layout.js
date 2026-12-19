/* layout.js — 配置の切り替え（PC配置／スマホ配置／自動）。地下書庫の試作で新しく書いたもの。
 *   PC配置: 左 3/4 本文、右 1/4 人物と資料。スマホ配置: 上 2/3 本文、下 1/3 人物と資料。
 *   自動: タッチ画面（指で操作する端末）で縦向きのときだけスマホ配置。それ以外は PC配置。
 *   選んだものはこのブラウザに保存する（localStorage の chikaShoko.layout）。確認用に URL の ?lay=pc|phone|auto で上書きできる。
 *   切り替えは見た目だけを変え、本文の位置・人物・資料には触れない。 */
(function () {
  'use strict';
  var L = PN.layout = {}, KEY = 'chikaShoko.layout', NAMES = { auto: '自動', pc: 'PC配置', phone: 'スマホ配置' };
  var mode = 'auto';
  try { mode = localStorage.getItem(KEY) || 'auto'; } catch (e) {}
  var q = /[?&]lay=(auto|pc|phone)\b/.exec(location.search);
  if (q) mode = q[1];
  if (!NAMES[mode]) mode = 'auto';

  function coarse() { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } }
  L.effective = function () {
    if (mode === 'pc' || mode === 'phone') return mode;
    return coarse() && innerHeight > innerWidth ? 'phone' : 'pc';
  };
  L.mode = function () { return mode; };
  L.apply = function () {
    var app = PN.$('app'), eff = L.effective(), wrap = PN.$('page-wrap');
    var keep = wrap ? wrap.scrollTop : 0;
    app.classList.toggle('lay-phone', eff === 'phone');
    app.classList.toggle('lay-pc', eff === 'pc');
    app.classList.toggle('narrow', innerWidth < 600);
    if (wrap) wrap.scrollTop = keep;
    if (PN.view && PN.view.scrollEnd && PN.player && PN.player.state && PN.player.state.shown) PN.view.scrollEnd();
    Array.prototype.forEach.call(document.querySelectorAll('.lay-choice button'), function (b) {
      var on = b.getAttribute('data-lay') === mode;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var note = mode === 'auto' ? '自動：いまは' + NAMES[eff] : '';
    Array.prototype.forEach.call(document.querySelectorAll('.lay-note'), function (n) { n.textContent = note; });
    PN.$('lay-btn').textContent = '配置：' + NAMES[mode];
    PN.emit('layout', eff);
  };
  L.set = function (m) {
    if (!NAMES[m]) return;
    mode = m;
    try { localStorage.setItem(KEY, m); } catch (e) {}
    L.apply();
  };
  L.popOpen = function () { return !PN.$('lay-pop').hidden; };
  L.pop = function (on) {
    PN.$('lay-pop').hidden = !on;
    PN.$('lay-btn').setAttribute('aria-expanded', on ? 'true' : 'false');
  };
  L.init = function () {
    Array.prototype.forEach.call(document.querySelectorAll('.lay-choice button'), function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        L.set(b.getAttribute('data-lay'));
        if (b.closest('#lay-pop')) L.pop(false);
      });
    });
    PN.$('lay-btn').addEventListener('click', function (e) { e.stopPropagation(); L.pop(!L.popOpen()); });
    PN.$('lay-pop').addEventListener('click', function (e) { e.stopPropagation(); });
    var t = 0;
    function re() { clearTimeout(t); t = setTimeout(L.apply, 80); }
    addEventListener('resize', re);
    addEventListener('orientationchange', re);
    L.apply();
  };
})();
