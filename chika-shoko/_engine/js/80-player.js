/* player.js — 一本道の読み進め（命令を順に実行し、文章ごとにクリックを待つ）。
 * 流用元 pc98-novel/_engine/js/80-engine.js の「文章で止まり、表示途中のクリックは全文表示」の考え方を、
 * 分岐・セーブを持たない形で書き直したもの。選択肢・分岐・調べる・推理入力は扱わない（検証で止める）。 */
(function () {
  'use strict';
  var P = PN.player = {}, V, G, flat = [], td = null;
  var ALLOWED = { STATUS: 1, BG: 1, CAST: 1, LEARN: 1, ITEM: 1, TEXT: 1, PAGE: 1, END: 1, LABEL: 1, TEXT_STYLE: 1 };

  /* シーンを書かれた順に一本につなぐ（場面の切れ目には SCENE を入れて、本文欄を空にする） */
  P.validate = function (game) {
    var errs = [], sc = game.scenario.scenes, ids = Object.keys(sc);
    if (!ids.length) errs.push('シーンがありません');
    ids.forEach(function (sid) {
      (sc[sid].commands || []).forEach(function (c, i) {
        var at = sid + ' の ' + (i + 1) + '番目';
        if (!ALLOWED[c.type]) errs.push(at + ': この試作では使えない命令です（' + c.type + '）。選択肢・分岐・移動は入れない方針です');
        if (c.type === 'CAST') c.ids.forEach(function (id) { if (!game.characters[id]) errs.push(at + ': 人物 "' + id + '" が characters.json にありません'); });
        if (c.type === 'LEARN' && !game.characters[c.id]) errs.push(at + ': 人物 "' + c.id + '" が characters.json にありません');
        if (c.type === 'ITEM' && !game.items[c.id]) errs.push(at + ': 資料 "' + c.id + '" が items.json にありません');
        if (c.type === 'BG' && c.id !== 'none' && !game.backgrounds[c.id]) errs.push(at + ': 背景 "' + c.id + '" が backgrounds.json にありません');
      });
    });
    return errs;
  };
  P.flatten = function (game) {
    var sc = game.scenario.scenes, order = Object.keys(sc), out = [];
    var s = order.indexOf(game.scenario.start); if (s > 0) order = order.slice(s).concat(order.slice(0, s));
    order.forEach(function (sid, n) {
      out.push({ type: 'SCENE', id: sid, first: n === 0 });
      sc[sid].commands.forEach(function (c) { out.push(c); });
    });
    return out;
  };

  P.state = null;
  function fresh() { return { pc: 0, scene: null, cast: [], learned: {}, owned: [], pageHasText: false, ended: false, shown: 0 }; }
  var quiet = false;   /* 戻るときの再現中は、資料追加の知らせを出さない */

  P.init = function (game) {
    G = game; V = PN.view; flat = P.flatten(game);
    PN.sys = { config: G.config.text || {} };
    P.state = fresh();
  };
  P.start = function () {
    reset();
    if (V.resetSeen) V.resetSeen();
    P.advance();
  };
  function reset() {
    if (td) td.stop();
    td = null;
    P.state = fresh();
    V.clearPage(); V.cast([], {}); V.items([], null, true); V.next(false); V.canBack(false);
    V.cover('title', false); V.cover('end', false);
  }
  /* 戻る：一本道なので、最初から「ひとつ前の文章」まで文字を一瞬で出しながら進め直す（背景・人物・資料もその時点に戻る） */
  P.back = function () {
    var st = P.state;
    if (!st || st.shown <= 1) return;
    var target = st.ended ? st.shown : st.shown - 1;
    var cm = PN.sys.config.charMs, mode = PN.sys.config.textMode;
    quiet = true; PN.sys.config.charMs = 0; PN.sys.config.textMode = 'INSTANT';
    reset();
    while (P.state.shown < target && !P.state.ended) P.advance();
    quiet = false; PN.sys.config.charMs = cm; PN.sys.config.textMode = mode;
    V.next(true); V.canBack(P.state.shown > 1); V.scrollEnd();
  };

  /* クリック1回ぶん：表示途中なら全文を出す。そうでなければ次の文章まで命令を進める */
  P.advance = function () {
    var st = P.state;
    if (!st || st.ended) return;
    if (td && td.busy) { td.complete(); return; }
    V.next(false);
    while (st.pc < flat.length) {
      var c = flat[st.pc++];
      switch (c.type) {
        case 'SCENE': st.scene = c.id; if (st.pageHasText) { V.clearPage(); st.pageHasText = false; } break;
        case 'PAGE': if (st.pageHasText) { V.clearPage(); st.pageHasText = false; } break;
        case 'STATUS': V.status(c); break;
        case 'BG': V.bg(c.id); break;
        case 'CAST': st.cast = c.ids.slice(); V.cast(st.cast, st.learned); break;
        case 'LEARN': (st.learned[c.id] = st.learned[c.id] || []).push(c.text); V.cast(st.cast, st.learned); break;
        case 'ITEM': if (st.owned.indexOf(c.id) < 0) { st.owned.push(c.id); V.items(st.owned, c.id, quiet); } break;
        case 'TEXT': showText(c); return;
        case 'END': finish(); return;
        default: break;
      }
    }
    finish();
  };
  function showText(c) {
    var st = P.state, ch = c.speaker && G.characters[c.speaker];
    var name = c.speaker ? (ch ? ch.name : c.speaker) : '';
    var text = c.text;
    var el = V.addPara(name);
    st.pageHasText = true; st.shown++;
    V.canBack(st.shown > 1);
    td = new PN.TextDisplay(el);
    td.show(text, PN.textOptions(), function () { V.next(true); V.scrollEnd(); });
    V.scrollEnd();
    PN.emit('text', st.pc);
  }
  function finish() {
    var st = P.state; st.ended = true; V.next(false);
    if (quiet) return;
    V.cover('end', true);
    var b = PN.$('btn-restart'); if (b) b.focus({ preventScroll: true });
  }

  /* 確かめ用（本文の位置や持っている資料を外から読む。画面には何も出さない） */
  window.CHIKA = {
    snapshot: function () {
      var st = P.state || {};
      return { pc: st.pc, scene: st.scene, ended: st.ended, typing: !!(td && td.busy), cast: (st.cast || []).slice(),
        learned: JSON.parse(JSON.stringify(st.learned || {})), owned: (st.owned || []).slice(),
        shown: st.shown, pageText: PN.$('page').textContent, scrollTop: PN.$('page-wrap').scrollTop };
    },
    total: function () { return flat.length; }
  };
})();
