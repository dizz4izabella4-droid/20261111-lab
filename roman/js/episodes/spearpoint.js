// SPEARPOINT（spearpoint）＝初回任務。episodes.js の start: 'm1'
// [2026-12-16] main.js の startM1 をここへ移した（中身・順番は同じ）。
// この話の中身があるところ：mission_m1.js（任務の流れ・砲台戦・結果）、m1_nav.js（道案内）。main.js の中では inM1() で分かれている所がこの話の分
export const EPISODE = 'spearpoint';
export function enter(g) {
  if (!g.enterOnce()) return;
  g.audio.init(); g.bgm.set('launch'); g.input.requestLock(); g.fade(true);   // [2026-12-13] 初回任務のブリーフィング・出撃準備の曲
  setTimeout(() => { g.epOpen(false); g.$('title').classList.add('hidden'); g.S.title = false; g.mission.enter(); g.setupLaunch(); g.hud.show(true); g.fade(false); }, 650);
}
