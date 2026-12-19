/* view.js — 画面の部品（背景・人物欄・資料欄・資料の窓・狭い画面の開閉）。地下書庫の試作で新しく書いたもの */
(function () {
  'use strict';
  var V = PN.view = {}, $ = PN.$, G;

  var TONES = {   /* 仮の背景の色（絵が届くまでのつなぎ。読みやすさを確かめるため、明暗のある模様にしている） */
    morning: ['#9fb4c4', '#d8c7a6', '#6d7f8c'], evening: ['#c98d5e', '#6c4b5c', '#2e2f45'],
    night: ['#3a3f52', '#1f2230', '#7a6a4a'], dawn: ['#b7c3c9', '#e2d6bd', '#7d8b93']
  };
  function placeholderBg(tone) {
    var c = TONES[tone] || TONES.night;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c[0] + '"/><stop offset="1" stop-color="' + c[2] + '"/></linearGradient></defs>' +
      '<rect width="160" height="90" fill="url(#g)"/>' +
      '<g fill="' + c[1] + '" opacity=".55"><rect x="8" y="30" width="22" height="60"/><rect x="34" y="22" width="16" height="68"/><rect x="104" y="26" width="20" height="64"/><rect x="128" y="34" width="26" height="56"/></g>' +
      '<g fill="#fff" opacity=".35"><rect x="12" y="36" width="5" height="7"/><rect x="21" y="36" width="5" height="7"/><rect x="38" y="30" width="4" height="6"/><rect x="108" y="32" width="5" height="7"/><rect x="133" y="40" width="5" height="7"/><rect x="143" y="40" width="5" height="7"/></g>' +
      '<path d="M0 90 L60 62 L100 62 L160 90 Z" fill="' + c[2] + '" opacity=".7"/></svg>';
    return 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
  }

  V.init = function (game) {
    G = game;
    $('title-text').textContent = G.config.title;
    $('title-sub').textContent = G.config.subtitle || '';
    $('viewer-close').addEventListener('click', function (e) { e.stopPropagation(); V.closeItem(); });
    $('scrim').addEventListener('click', function (e) { e.stopPropagation(); V.closeItem(); });
    $('viewer').addEventListener('click', function (e) { e.stopPropagation(); if (e.target === $('viewer')) V.closeItem(); });
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.addEventListener('click', function (e) { e.stopPropagation(); V.tab(t.getAttribute('data-pane')); });
    });
    /* 右欄（下段）・資料の窓・上の帯・操作ボタン列の中の操作は、本文送りへ伝えない */
    ['side', 'viewer', 'status', 'controls', 'lay-pop'].forEach(function (id) { $(id).addEventListener('click', function (e) { e.stopPropagation(); }); });
  };
  V.tab = function (name) {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      var on = t.getAttribute('data-pane') === name;
      t.classList.toggle('on', on); t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('pane-cast').classList.toggle('on', name === 'cast');
    $('pane-items').classList.toggle('on', name === 'items');
    if (name === 'items') { unseenTabbed = true; paintBadge(); }
  };
  V.tabsShown = function () { return getComputedStyle(document.querySelector('.tabs')).display !== 'none'; };

  /* ---- 背景（2枚を重ねて入れ替える＝シーン切り替え） ---- */
  var bgFront = 'bg-a';
  V.bg = function (id) {
    var d = G.backgrounds[id] || {}, back = bgFront === 'bg-a' ? 'bg-b' : 'bg-a';
    var el = $(back);
    el.style.backgroundImage = d.image ? 'url("' + d.image + '")' : placeholderBg(d.tone);
    el.classList.add('on'); $(bgFront).classList.remove('on');
    bgFront = back;
    $('bg-label').textContent = d.image && !d.tentative ? '' : (d.label || ('背景は仮｜' + id));
  };
  V.status = function (s) {
    if (s.date !== undefined) $('st-time').textContent = s.date;
    if (s.place !== undefined) $('st-place').textContent = s.place;
    if (s.chapter !== undefined) $('st-scene').textContent = s.chapter;
  };

  /* ---- 人物欄（その場面にいる人だけ。特徴は判明した分だけ） ---- */
  V.cast = function (ids, learned) {
    var ul = $('cast-list');
    ul.textContent = '';
    ids.forEach(function (id) {
      var c = G.characters[id] || { name: id, role: '' };
      var li = PN.el('li', 'person'); li.setAttribute('data-id', id);
      var face = PN.el('div', 'face');
      if (c.face) face.style.backgroundImage = 'url("' + c.face + '")';
      else {
        face.style.background = c.color || '#555';
        face.textContent = Array.from(c.name || id)[0];
        face.appendChild(PN.el('span', 'tmp', '仮'));
      }
      var info = PN.el('div', 'info');
      info.appendChild(PN.el('div', 'nm', c.name || id));
      if (c.role) info.appendChild(PN.el('div', 'role', c.role + (c.roleTentative ? '（仮）' : '')));
      var tr = learned[id] || [];
      if (tr.length) {
        var tl = PN.el('ul', 'traits');
        tr.forEach(function (t) { tl.appendChild(PN.el('li', '', t)); });
        info.appendChild(tl);
      }
      li.appendChild(face); li.appendChild(info);
      ul.appendChild(li);
    });
    $('cast-empty').hidden = ids.length > 0;
  };

  /* ---- 資料欄（物語に出たものだけ。いつでも開ける） ---- */
  var lastId = null, unseen = {}, unseenTabbed = true;
  function paintBadge() {
    var n = Object.keys(unseen).length, bd = $('item-badge');
    bd.hidden = !n || (unseenTabbed && !V.tabsShown()); bd.textContent = n;
  }
  V.resetSeen = function () { unseen = {}; paintBadge(); };
  V.items = function (owned, justAdded, quiet) {
    var ul = $('item-list');
    ul.textContent = '';
    owned.forEach(function (id) {
      var it = G.items[id] || { title: id };
      var li = PN.el('li'), b = PN.el('button', 'item-btn' + (unseen[id] ? ' new' : ''));
      b.type = 'button'; b.setAttribute('data-id', id);
      b.appendChild(PN.el('span', 'kind', it.kind || '資料'));
      var t = PN.el('span', 'ttl');
      if (it.tentative) t.appendChild(PN.el('span', 'tagtmp', '【仮】'));
      t.appendChild(document.createTextNode(it.title || id));
      b.appendChild(t);
      b.addEventListener('click', function (e) { e.stopPropagation(); V.openItem(id, b); });
      li.appendChild(b); ul.appendChild(li);
    });
    $('item-empty').hidden = owned.length > 0;
    $('item-count').textContent = owned.length ? owned.length + '件' : '';
    if (justAdded && !quiet) {
      unseen[justAdded] = true; unseenTabbed = false;
      var it2 = G.items[justAdded] || { title: justAdded };
      var toast = $('toast');
      toast.textContent = '資料に追加：' + (it2.tentative ? '【仮】' : '') + (it2.title || justAdded);
      toast.classList.add('on');
      clearTimeout(V._tt); V._tt = setTimeout(function () { toast.classList.remove('on'); }, 3200);
      V.items(owned);   /* 「新しい」の印をつけて描き直す */
    }
    paintBadge();
  };
  V.openItem = function (id, from) {
    var it = G.items[id] || { title: id };
    lastId = id;
    delete unseen[id];
    $('viewer-kind').textContent = it.kind || '資料';
    $('viewer-title').textContent = (it.tentative ? '【仮】' : '') + (it.title || id);
    var img = $('viewer-img');
    if (it.image && it.image !== 'placeholder') { img.hidden = false; img.textContent = ''; img.style.background = 'center/contain no-repeat url("' + it.image + '")'; }
    else if (it.image === 'placeholder') { img.hidden = false; img.style.background = ''; img.textContent = '仮の写真枠（画像は本文受領後に差し替え）'; }
    else img.hidden = true;
    $('viewer-body').textContent = it.body || '';
    $('scrim').hidden = false; $('viewer').hidden = false; $('app').classList.add('item-open');
    $('viewer-close').focus({ preventScroll: true });
    PN.emit('item-open', id);
    V.items(PN.player.state.owned);
  };
  V.closeItem = function () {
    if (!V.itemOpen()) return;
    $('viewer').hidden = true; $('app').classList.remove('item-open');
    $('scrim').hidden = true;
    PN.emit('item-close');
    var b = document.querySelector('.item-btn[data-id="' + lastId + '"]');
    if (b) b.focus({ preventScroll: true });
  };
  V.itemOpen = function () { return !$('viewer').hidden; };

  V.sideOpen = function () { return false; };

  /* ---- 本文欄 ---- */
  V.clearPage = function () { $('page').textContent = ''; $('page-wrap').scrollTop = 0; };
  V.addPara = function (speakerName) {
    var p = PN.el('p');
    if (speakerName) p.appendChild(PN.el('span', 'who', speakerName));
    var body = PN.el('span', 'body');
    p.appendChild(body);
    $('page').appendChild(p);
    return body;
  };
  V.scrollEnd = function () { var tb = $('page-wrap'); tb.scrollTop = tb.scrollHeight; };
  V.next = function (on) { $('next').classList.toggle('on', !!on); };
  V.canBack = function (on) { $('btn-back').disabled = !on; };
  V.cover = function (name, on) { $('cover-' + name).hidden = !on; };
  V.errors = function (list) { var e = $('errors'); e.hidden = !list.length; e.textContent = list.join('\n'); };
})();
