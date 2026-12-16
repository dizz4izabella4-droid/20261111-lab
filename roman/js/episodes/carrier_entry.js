// [2026-12-16] 母艦の甲板から発進して始まる話（EMBER LINE・NO ORDERS）の共通の入口。?dest=<id> で入ったときもここ。
// main.js の startFree をここへ移した（中身・順番は同じ）
export function carrierEnter(g) {
  if (!g.enterOnce()) return;
  g.audio.init(); g.bgm.set('launch');   // [2026-12-13] 出撃準備の間は「Steel Before The Launch」（以前は無音）
  g.input.requestLock();
  g.fade(true);
  setTimeout(() => {
    g.$('title').classList.add('hidden');
    g.S.title = false;
    g.epOpen(false);
    if (!(g.DEST_Q && g.startDest(g.DEST_Q))) { g.setupLaunch(); g.fade(false); } else g.bgm.set('flight');   // [2026-12-11] ?dest=<id>：その行き先へ直接（[2026-12-14] 暗転は startDest が読み込み後に明ける）
    g.hud.show(true);
  }, 650);
}
