/* input.js — 入力。流用元 pc98-novel/_engine/js/90-input.js のキー割り当て（クリック・Enter・Space で文章送り、Esc で閉じる）を、
 * この試作の画面に合わせて書き直したもの。資料の窓が開いている間は、本文を送らない・戻さない。
 *   次へ: 本文の上のクリック・タップ／「次へ」ボタン／Enter・Space（ボタンの上にいないとき）・→・PageDown
 *   戻る: 「戻る」ボタン／←・PageUp    閉じる: Esc */
(function () {
  'use strict';
  PN.input = {
    init: function () {
      var stage = PN.$('stage'), V = PN.view, P = PN.player;
      function busy() { return V.itemOpen() || !PN.$('cover-title').hidden; }
      stage.setAttribute('role', 'button');
      stage.addEventListener('click', function (e) {
        if (e.target.closest('button') || busy()) return;
        if (PN.layout.popOpen()) { PN.layout.pop(false); return; }   /* 配置の小窓を開いているときは、閉じるだけで本文は送らない */
        P.advance();
      });
      PN.$('btn-next').addEventListener('click', function (e) { e.stopPropagation(); PN.layout.pop(false); if (!busy()) P.advance(); });
      PN.$('btn-back').addEventListener('click', function (e) { e.stopPropagation(); PN.layout.pop(false); if (!busy()) P.back(); });
      PN.$('btn-endback').addEventListener('click', function (e) { e.stopPropagation(); P.back(); });
      document.addEventListener('keydown', function (e) {
        var k = e.key;
        if (k === 'Escape') { if (V.itemOpen()) V.closeItem(); else if (PN.layout.popOpen()) PN.layout.pop(false); return; }
        if (PN.layout.popOpen()) return;
        if (busy()) return;
        var ended = !PN.$('cover-end').hidden;
        if ((k === 'ArrowLeft' || k === 'PageUp') && !e.repeat) { e.preventDefault(); P.back(); return; }
        if (ended) return;
        var onButton = e.target && e.target.closest && e.target.closest('button');
        var adv = k === 'ArrowRight' || k === 'PageDown' || ((k === 'Enter' || k === ' ') && !onButton);
        if (!adv) return;
        e.preventDefault();
        if (!e.repeat) P.advance();
      });
    }
  };
})();
