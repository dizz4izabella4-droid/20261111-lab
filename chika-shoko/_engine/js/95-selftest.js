/* selftest.js — 確かめ用。URL の末尾に #selftest を付けて開いたときだけ動く（ふだんは何もしない）。
 * 文字を一瞬で出して最初から最後まで送り、各文章の時点で「人物欄・特徴・資料が、そこまでに出たものだけか」を数え、
 * 資料の窓の開閉・右欄のクリック・窓を開いたままの Enter で本文の位置が変わらないかを確かめて、結果を画面に出す。 */
(function () {
  'use strict';
  PN.selftest = function () {
    var P = PN.player, V = PN.view, out = [], ng = 0, flat = P.flatten(window.__CHIKA_GAME);
    function ok(c, msg) { if (!c) ng++; out.push((c ? 'OK  ' : 'NG  ') + msg); }
    function snap() { var o = window.CHIKA.snapshot(); o.rect = rect(); return o; }
    function rect() { var r = document.getElementById('page').getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.top); }
    function same(a, b) { return a.pc === b.pc && a.pageText === b.pageText && a.scrollTop === b.scrollTop && a.ended === b.ended && a.rect === b.rect; }
    function key(k) { document.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); }
    PN.sys.config.charMs = 0;
    P.start();
    /* 期待値はシナリオを頭から読んで独立に数える */
    var exp = { cast: [], learned: {}, owned: [] }, steps = 0, texts = 0, bad = [], itemChecks = 0, sceneCast = {};
    var pcSeen = {}, guard = 0;
    function expectAt(pc) {   /* pc 番目までの命令を実行した後の、あるべき状態 */
      var e = { cast: [], learned: {}, owned: [] };
      for (var i = 0; i < pc; i++) {
        var c = flat[i];
        if (c.type === 'CAST') e.cast = c.ids.slice();
        if (c.type === 'LEARN') (e.learned[c.id] = e.learned[c.id] || []).push(c.text);
        if (c.type === 'ITEM' && e.owned.indexOf(c.id) < 0) e.owned.push(c.id);
      }
      return e;
    }
    while (!snap().ended && guard++ < 500) {
      var s = snap();
      if (!pcSeen[s.pc]) {
        pcSeen[s.pc] = 1; texts++;
        var e = expectAt(s.pc);
        var shown = Array.prototype.map.call(document.querySelectorAll('#cast-list .person'), function (li) { return li.getAttribute('data-id'); });
        var shownTraits = document.querySelectorAll('#cast-list .traits li').length;
        var expTraits = e.cast.reduce(function (n, id) { return n + (e.learned[id] || []).length; }, 0);
        var shownItems = Array.prototype.map.call(document.querySelectorAll('#item-list .item-btn'), function (b) { return b.getAttribute('data-id'); });
        if (JSON.stringify(shown) !== JSON.stringify(e.cast)) bad.push(s.scene + ' 文章' + texts + ': 人物欄 ' + shown + ' / あるべき ' + e.cast);
        if (shownTraits !== expTraits) bad.push(s.scene + ' 文章' + texts + ': 特徴 ' + shownTraits + '件 / あるべき ' + expTraits + '件');
        if (JSON.stringify(shownItems) !== JSON.stringify(e.owned)) bad.push(s.scene + ' 文章' + texts + ': 資料 ' + shownItems + ' / あるべき ' + e.owned);
        sceneCast[s.scene] = shown.join(',');
        /* 資料があれば、開閉・窓の中のクリック・Enter で本文が動かないか */
        if (shownItems.length) {
          var before = snap();
          if (V.tabsShown()) document.getElementById('tab-items').click();   /* スマホ縦では資料タブに切り替えてから */
          document.querySelector('#item-list .item-btn').click();
          var opened = V.itemOpen();
          key('Enter'); key(' '); key('ArrowRight');
          document.getElementById('viewer-body').click();
          document.getElementById('scrim').click();          /* 背景クリックは窓を閉じるだけ */
          var closedByScrim = !V.itemOpen();
          document.querySelector('#item-list .item-btn').click();
          document.getElementById('viewer-close').click();
          document.querySelector('.cast h2').click();
          if (V.tabsShown()) { document.getElementById('tab-cast').click(); document.getElementById('tab-items').click(); document.getElementById('tab-cast').click(); }
          var after = snap();
          itemChecks++;
          if (!opened || !closedByScrim || !same(before, after)) bad.push(s.scene + ' 文章' + texts + ': 資料の開閉で本文が動いた／開かない（開=' + opened + ' 背景で閉=' + closedByScrim + ' 位置同じ=' + same(before, after) + '）');
        }
      }
      document.getElementById('stage').click();   /* 本文送り（実際のクリックと同じ経路） */
      steps++;
    }
    var end = snap();
    /* 配置の切り替え：途中の文で PC→スマホ→自動→元 と切り替えても、本文・人物・資料が変わらないか。小窓の外のクリックで本文が進まないか */
    var layOk = true, layMsg = [];
    document.getElementById('btn-endback').click();
    var l0 = snap(), m0 = PN.layout.mode();
    ['pc', 'phone', 'auto', m0].forEach(function (m) {
      document.getElementById('lay-btn').click();
      var pb = document.querySelector('#lay-pop button[data-lay="' + m + '"]'); pb.click();
      var cls = document.getElementById('app').classList.contains('lay-phone') ? 'phone' : 'pc';
      var l1 = snap();
      if (l1.pc !== l0.pc || l1.pageText !== l0.pageText || JSON.stringify(l1.cast) !== JSON.stringify(l0.cast) || JSON.stringify(l1.owned) !== JSON.stringify(l0.owned)) { layOk = false; layMsg.push(m + ' で状態が変わった'); }
      if (m !== 'auto' && cls !== m) { layOk = false; layMsg.push(m + ' を選んだのに ' + cls); }
    });
    document.getElementById('lay-btn').click();
    var beforePop = snap(); document.getElementById('stage').click(); var afterPop = snap();
    if (afterPop.pc !== beforePop.pc || PN.layout.popOpen()) { layOk = false; layMsg.push('小窓を開いたまま本文を押すと進んだ／閉じない'); }
    ok(layOk, '配置を PC→スマホ→自動 と切り替えても本文・人物・資料はそのまま。配置の小窓の外を押しても本文は進まない' + (layMsg.length ? '（' + layMsg.join(' / ') + '）' : ''));
    while (!snap().ended) document.getElementById('btn-next').click();
    end = snap();
    /* 戻る：最後から3回戻って、各時点の本文・人物・資料が「そこまでに出たもの」と一致するか */
    var backOk = true, backMsg = [];
    document.getElementById('btn-endback').click();
    for (var bi = 0; bi < 3; bi++) {
      var b0 = snap(); document.getElementById('btn-back').click(); var b1 = snap();
      var eb = expectAt(b1.pc);
      var shownB = Array.prototype.map.call(document.querySelectorAll('#cast-list .person'), function (li) { return li.getAttribute('data-id'); });
      if (b1.shown !== b0.shown - 1 || JSON.stringify(shownB) !== JSON.stringify(eb.cast) || JSON.stringify(b1.owned) !== JSON.stringify(eb.owned)) { backOk = false; backMsg.push('戻る ' + (bi + 1) + ' 回目: 文章 ' + b0.shown + '→' + b1.shown); }
    }
    var fwd = snap(); document.getElementById('btn-next').click(); var fwd2 = snap();
    ok(backOk && fwd2.shown === fwd.shown + 1, '「戻る」で一つずつ前の文に戻り、人物・資料もその時点に戻る。「次へ」で再び進む' + (backMsg.length ? '（' + backMsg.join(' / ') + '）' : ''));
    while (!snap().ended) document.getElementById('btn-next').click();
    ok(end.ended && !document.getElementById('cover-end').hidden, '最後まで進んだ（クリック ' + steps + ' 回、文章 ' + texts + ' 件、終わりの画面が出た）');
    ok(bad.length === 0, '各文章の時点で、人物欄・特徴・資料がそこまでに出たものだけ（違い ' + bad.length + ' 件）');
    bad.slice(0, 10).forEach(function (b) { out.push('    ' + b); });
    ok(itemChecks > 0 && !bad.some(function (b) { return b.indexOf('資料の開閉') >= 0; }), '資料を開閉・窓の中をクリック・Enterを押しても本文の位置は同じ（' + itemChecks + ' 回確認）');
    Object.keys(sceneCast).forEach(function (k) { out.push('    ' + k + ' の人物欄: ' + (sceneCast[k] || '（なし）')); });
    out.push('    最後に持っていた資料: ' + end.owned.join(', '));
    var eff = document.getElementById('app').classList.contains('lay-phone') ? (V.tabsShown() ? 'スマホ配置・タブ切り替え' : 'スマホ配置・人物と資料を並べて表示') : 'PC配置';
    var tb = document.getElementById('textbox').getBoundingClientRect(), bn = document.getElementById('btn-next').getBoundingClientRect(), bb = document.getElementById('btn-back').getBoundingClientRect();
    var fs = parseFloat(getComputedStyle(document.getElementById('page')).fontSize);
    var lines = Math.floor(document.getElementById('page-wrap').clientHeight / (fs * 1.85));
    var visible = bn.bottom <= innerHeight && bb.bottom <= innerHeight && bn.top >= 0 && bn.width > 0;
    ok(visible, '「戻る」「次へ」が画面内に見えている');
    ok(fs >= 15 && lines >= 4, '本文の文字 ' + fs + 'px、本文欄に約 ' + lines + ' 行入る（15px 以上・4 行以上で合格）');
    out.unshift('画面 ' + innerWidth + '×' + innerHeight + '／配置の選択：' + ({auto:'自動',pc:'PC配置',phone:'スマホ配置'})[PN.layout.mode()] + '／いまの配置：' + eff);
    out.unshift(ng ? '自己確認: NG ' + ng + ' 件' : '自己確認: すべて OK');
    var box = document.createElement('pre');
    box.id = 'selftest-result';
    box.style.cssText = 'position:fixed;left:10px;top:10px;right:10px;z-index:99;background:#0b0c0e;color:#e8eaee;padding:12px;font-size:13px;white-space:pre-wrap;border:1px solid #555;max-height:90vh;overflow:auto';
    box.textContent = out.join('\n');
    document.body.appendChild(box);
    PN.sys.config.charMs = (window.__CHIKA_GAME.config.text || {}).charMs;
  };
})();
