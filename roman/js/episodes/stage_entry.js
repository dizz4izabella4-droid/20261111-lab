// [2026-12-16] ステージの話（MILLSTONE・WHITE VEIN・COLD WAKE・IRON TIDE・AZURE SPAN・LONG LINE・DRYDOCK）の共通の入口。
// main.js の startStageEp をここへ移した（中身・順番は同じ）。[STAGE G14] G15〜G17地上ステージへの共通入口
// id：行き先の名前（episodes.js の start。warp.js の DESTS にある）
export function stageEnter(g, id) {
  if (!g.enterOnce()) return;
  g.audio.init(); g.bgm.set('launch'); g.input.requestLock(); g.fade(true);
  setTimeout(() => { g.epOpen(false); g.$('title').classList.add('hidden'); g.S.title = false;
    if (!g.startDest(id)) { g.setupLaunch(); g.fade(false); } else g.bgm.set(id === 'canyon' ? 'canyon' : 'flight');   // [2026-12-14] 同上。[2026-12-15] 氷の峡谷は Hjärta av stål
    g.hud.show(true); }, 650);
}
