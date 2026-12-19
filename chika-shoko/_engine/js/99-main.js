/* main.js — 起動 */
(function () {
  'use strict';
  function boot() {
    var game;
    try { game = JSON.parse(PN.$('game-data').textContent); }
    catch (e) { PN.view && PN.view.errors(['データを読めません: ' + e.message]); return; }
    PN.view.init(game);
    var errs = PN.player.validate(game);
    if (errs.length) { PN.view.errors(errs); return; }
    PN.player.init(game);
    PN.input.init();
    PN.$('btn-start').addEventListener('click', function (e) { e.stopPropagation(); PN.player.start(); });
    PN.$('btn-restart').addEventListener('click', function (e) { e.stopPropagation(); PN.player.start(); });
    PN.$('btn-start').focus();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
