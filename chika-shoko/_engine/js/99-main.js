/* main.js — 起動 */
(function () {
  'use strict';
  function boot() {
    var game;
    try { game = JSON.parse(PN.$('game-data').textContent); }
    catch (e) { PN.view && PN.view.errors(['データを読めません: ' + e.message]); return; }
    PN.view.init(game);
    PN.layout.init();
    var errs = PN.player.validate(game);
    if (errs.length) { PN.view.errors(errs); return; }
    window.__CHIKA_GAME = game;
    PN.player.init(game);
    PN.input.init();
    PN.$('btn-start').addEventListener('click', function (e) { e.stopPropagation(); PN.player.start(); });
    PN.$('btn-restart').addEventListener('click', function (e) { e.stopPropagation(); PN.player.start(); });
    PN.$('btn-start').focus({ preventScroll: true });
    if (location.hash === '#selftest') setTimeout(PN.selftest, 50);
    /* 確認用: #goto8 で、8つ目の文章まで一瞬で進めた状態から始める（画面の見た目を確かめるため） */
    var g = /^#goto(\d+)$/.exec(location.hash);
    if (g) setTimeout(function () {
      var cm = PN.sys.config.charMs; PN.sys.config.charMs = 0; PN.player.start();
      for (var i = 1; i < +g[1]; i++) PN.player.advance();
      PN.sys.config.charMs = cm;
    }, 50);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
