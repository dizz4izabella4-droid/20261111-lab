// SPEARPOINT（spearpoint）＝初回任務。episodes.js の start: 'm1'
// [2026-12-16] main.js の startM1 をここへ移した（中身・順番は同じ）。
// この話の中身があるところ：mission_m1.js（任務の流れ・砲台戦・結果）、m1_nav.js（道案内）。main.js の中では inM1() で分かれている所がこの話の分
export const EPISODE = 'spearpoint';
export function enter(g) {
  if (!g.enterOnce()) return;
  g.audio.init(); g.bgm.set('launch'); g.input.requestLock(); g.fade(true);   // [2026-12-13] 初回任務のブリーフィング・出撃準備の曲
  setTimeout(() => { g.epOpen(false); g.$('title').classList.add('hidden'); g.S.title = false; g.mission.enter(); g.setupLaunch(); g.hud.show(true); g.fade(false); }, 650);
}

// ---------------------------------------------------------------- 話の途中の処理 [2026-12-16]
// main.js の同じ場所から呼ぶ（呼ぶ順番は変えていない）。中身は main.js にあったものをそのまま移した。

/** 極太の射線上の当たり（main.js の laserDestroy から、初回任務の間だけ）。
 *  砲は、見えているビームがどこかに当たれば崩れる（核に限らない）。極太でコロニーを撃つとゲームオーバー。
 *  hits は [箱, 距離] の一覧（砲の箱はここで外す）。ゲームオーバーにしたら true（呼んだ側はそこで止める） */
export function beamHits(g, hits, P, D, thin) {
  for (let i = hits.length - 1; i >= 0; i--) {
    const [bx, t] = hits[i], pn = g.world.partOf.get(bx);
    if (pn && pn.name === 'orbital_cannon') { if (!thin && !g.mission.cannonDown) g.mission.coreHit(P.clone().addScaledVector(D, t)); if (!thin && g.mission.cannonDown) continue; hits.splice(i, 1); continue; }
    if (!thin && pn && pn.name === 'colony_wings') { g.gameOver('colony', P.clone().addScaledVector(D, t)); return true; }
  }
  return false;
}
