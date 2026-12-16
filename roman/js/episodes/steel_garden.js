// STEEL GARDEN（steel-garden）＝イカロスの街の空から直接始まる話（いまは各話選択に出さない。?dest=icarus は残す）。episodes.js の start: 'icarus'
// [2026-12-16] main.js の startIcarusEp をここへ移した（中身・順番は同じ）。
// この話の中身があるところ：js/dest/ のイカロスの街（行き先 icarus）、warp.js（行き先の一覧と読み込み）
export const EPISODE = 'steel-garden';
export function enter(g) {
  if (!g.enterOnce()) return;
  g.audio.init(); g.bgm.set('launch'); g.input.requestLock(); g.fade(true);
  setTimeout(() => { g.epOpen(false); g.$('title').classList.add('hidden'); g.S.title = false;
    if (!g.startDest('icarus')) { g.setupLaunch(); g.fade(false); } else g.bgm.set('flight');   // [2026-12-14] 行き先のときは startDest が読み込み後に暗転を明ける
    g.hud.show(true); }, 650);
}
