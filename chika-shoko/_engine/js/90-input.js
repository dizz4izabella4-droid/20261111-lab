/* input.js — 入力。流用元 pc98-novel/_engine/js/90-input.js のキー割り当て（クリック・Enter・Space で文章送り、Esc で閉じる）を、
 * この試作の画面に合わせて書き直したもの。資料の窓や右欄が開いている間は、本文を送らない。 */
(function () {
  'use strict';
  PN.input = {
    init: function () {
      var stage = PN.$('stage'), V = PN.view, P = PN.player;
      stage.setAttribute('role', 'button');
      stage.addEventListener('click', function (e) {
        if (e.target.closest('button') || V.itemOpen()) return;
        if (V.sideOpen()) { V.side(false); return; }   /* 狭い画面で右欄を開いているときは、閉じるだけで本文は送らない */
        P.advance();
      });
      document.addEventListener('keydown', function (e) {
        var k = e.key;
        if (k === 'Escape') { if (V.itemOpen()) V.closeItem(); else if (V.sideOpen()) V.side(false); return; }
        if (V.itemOpen() || !PN.$('cover-title').hidden || !PN.$('cover-end').hidden) return;
        var onButton = e.target && e.target.closest && e.target.closest('button');
        var adv = k === 'ArrowRight' || k === 'PageDown' || ((k === 'Enter' || k === ' ') && !onButton);
        if (!adv) return;
        if (V.sideOpen()) return;
        e.preventDefault();
        if (!e.repeat) P.advance();
      });
    }
  };
})();
