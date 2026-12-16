// FIRST FEATHER（first-feather）＝チュートリアル。episodes.js の start: 'tut'
// [2026-12-16] main.js の startTut をここへ移した（中身・順番は同じ）。
// この話の中身があるところ：tutorial.js（手順と台詞）、tut_targets.js（的）、range.js（岩のコース rock_slab と、終わった後のテスト場）
// g：main.js が渡す共有の道具（js/episodes/index.js の説明を見る）
export const EPISODE = 'first-feather';
export function enter(g) {
  if (!g.enterOnce()) return;
  g.audio.init(); g.bgm.set('course:rock_slab'); g.input.requestLock(); g.fade(true);
  setTimeout(() => { g.epOpen(false); g.$('title').classList.add('hidden'); g.S.title = false; g.setupRange(true, 'rock_slab'); g.hud.show(true); g.fade(false); g.tut.start(); }, 650);
}
