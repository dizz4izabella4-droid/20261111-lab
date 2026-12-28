// mini_brief.js — ミニゲームの開始前の説明。話を選ぶとまずこれを出し、「はじめる」で始まる（main.js の epGo と ?dest= の入口が呼ぶ）。
// ミニゲームを足すときは、下の BRIEF に episodes.js の id で1件足す（無ければ説明なしでそのまま始まる）。操作の欄は全ミニゲーム共通。
import { keyName } from './keys.js';

export const BRIEF = {
  starmine: {
    goal: '採掘環のお祭り。花火にどんどん火をつけて、最後の連発を豪華にしよう。',
    steps: ['目印の「火の輪」を順にくぐって、火を運ぶ', '浮かんでいる花火玉をレーザーやミサイルで撃つ。近くの玉にも火が移る', '大きな環の内側の「尺玉」を撃ち、目印の「観覧の位置」へ', '打ち上がる大玉5発を撃つと、フィナーレ'],
    tip: '輪を外しても先へ進めます。火をつけた数が多いほど、最後の花火が増えます。', time: '約2〜3分',
  },
  perihelion: {
    goal: '眠っている彗星を光で目覚めさせて、虹色の尾を咲かせよう。',
    steps: ['彗星に近づき、地表すれすれを飛ぶ。通った所から光が広がる', '目印の「凍った噴き口」を撃つと、光の柱が噴き上がり、まわりも一気に目覚める', '尾が生まれたら、その中を目印の方へ飛ぶ', '最後にふり返って、彗星を見る'],
    tip: '低く飛ぶほど光が広がります。地面にぶつかっても傷つきません。離れた所からレーザーで照らしても光ります。', time: '約2〜4分',
  },
  fullsail: {
    goal: '全長4kmの帆船に7枚の帆を張って、月へ送り出そう。',
    steps: ['目印の「帆の端」へ飛ぶ', '次の目印を追って、船のまわりをぐるっと回る。帆がついて来て開く', '先に見える光る「金具」を撃つと、帆がそこまで一気に走る', '7枚開いたら「船首の先」へ。ふり返って、出航する帆船を見送る'],
    tip: '金具は撃たなくても、回るだけで帆は開きます。「帆の端へ戻る」と出たら、目印へ向かえば続けられます。', time: '約2〜4分',
  },
};

/** 操作の欄：今使っている道具に合わせる（kind：'pad'｜'touch'｜'key'） */
export function controlsOf(kind, km) {
  const k = (id) => keyName(((km && km[id]) || [])[0]);
  if (kind === 'pad') return [['向き', '左スティック'], ['速く', 'RT'], ['ブレーキ', 'LT'], ['レーザー', 'B'], ['ミサイル', 'X 長押し→離す']];
  if (kind === 'touch') return [['向き', '左のスティック'], ['速く', '「加速」'], ['ブレーキ', '「ブレーキ」'], ['レーザー', '「レーザー」'], ['ミサイル', '「ミサイル」長押し→離す']];
  return [['向き', 'マウス'], ['速く', k('boost')], ['ブレーキ', k('space')], ['レーザー', `${k('attack2')}／マウス中`], ['ミサイル', `${k('attack')}／マウス左 長押し→離す`]];
}

let open = null;
/** 説明を出す。説明の無い話なら false（呼んだ側がそのまま始める） */
export function showBrief(ep, { kind = 'key', km = null, onStart, onBack } = {}) {
  const B = ep && ep.mini && BRIEF[ep.id]; if (!B || typeof document === 'undefined') return false; if (open) return true;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div'); root.id = 'miniBrief'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', `${ep.code} の遊び方`); const box = el('div', 'mbbox'), head = el('div', 'mbhead');
  head.append(el('b', '', ep.code), el('i', '', `${ep.kana}　${B.time}`)); const ol = el('ol'); B.steps.forEach(s => ol.append(el('li', '', s)));
  const ctl = el('div', 'mbctl'); for (const [a, b] of controlsOf(kind, km)) { const c = el('div'); c.append(el('span', '', a), el('b', '', b)); ctl.append(c); }
  const go = el('button', 'mbgo', 'はじめる'), back = el('button', 'mbback', '戻る'), row = el('div', 'mbrow'); go.type = back.type = 'button'; row.append(go, back);
  box.append(head, el('p', 'mbgoal', B.goal), ol, el('p', 'mbtip', B.tip), ctl, row); root.append(box); document.body.append(root);
  const close = () => { removeEventListener('keydown', key, true); root.remove(); open = null; };
  const start = () => { if (!open) return; close(); if (onStart) onStart(); }, cancel = () => { if (!open) return; close(); if (onBack) onBack(); };
  const key = (e) => {   // 後ろの各話選択へキーを渡さない
    e.stopImmediatePropagation(); if (e.repeat) { e.preventDefault(); return; }
    if (e.code === 'Escape') { e.preventDefault(); cancel(); }
    else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { e.preventDefault(); if (document.activeElement === back) cancel(); else start(); }
  };
  go.addEventListener('click', (e) => { e.stopPropagation(); start(); }); back.addEventListener('click', (e) => { e.stopPropagation(); cancel(); });
  addEventListener('keydown', key, true); open = root; if (go.focus) go.focus({ preventScroll: true }); return true;
}
