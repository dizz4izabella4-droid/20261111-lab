// EMBER LINE（ember-line）＝救難信号を追って、宇宙から無人の街へ降りる。episodes.js の start: 'descent'
// [2026-12-16] main.js の epGo の「descent なら dscPreload してから startFree」をここへ移した（中身・順番は同じ）。
// この話の中身があるところ：js/ember/（話の流れ・台詞の進み）、descent.js（降下の航路・突入の炎）、js/dest/icarus*.js（街）、js/rescue/（救出）
import { carrierEnter } from './carrier_entry.js';
export const EPISODE = 'ember-line';
export function enter(g) {
  g.dscPreload();   // 暗転の間から街を読み込み始める（甲板でも続ける）
  return carrierEnter(g);   // 母艦から発進
}
