// EMBER LINE（ember-line）＝救難信号を追って、宇宙から無人の街へ降りる。episodes.js の start: 'descent'
// [2026-12-16] main.js の epGo の「descent なら dscPreload してから startFree」をここへ移した（中身・順番は同じ）。
// この話の中身があるところ：js/ember/（話の流れ・台詞の進み）、descent.js（降下の航路・突入の炎）、js/dest/icarus*.js（街）、js/rescue/（救出）
import { carrierEnter } from './carrier_entry.js';
export const EPISODE = 'ember-line';
export function enter(g) {
  g.dscPreload();   // 暗転の間から街を読み込み始める（甲板でも続ける）
  return carrierEnter(g);   // 母艦から発進
}

// ---------------------------------------------------------------- 話の途中の処理 [2026-12-16]
// main.js の同じ場所から呼ぶ（呼ぶ順番は変えていない）。中身は main.js にあったものをそのまま移した。

/** 飛行中の毎フレーム（main.js の updateGame、降下が動いている間だけ）：降下の案内 → 大気圏突入 → 街の空へ。
 *  prompt（画面下の案内の文）を受け取り、変えたものを返す */
export function descentStep(g, dt, prompt) {
  const S = g.S, descent = g.descent, ember = g.ember;
  if (S.dscFail && descent.phase === 'burn') descent.stop();
  const r = descent.update(dt, g.player, !!S.dscInfo && (!ember || ember.burnReady()));   // [EMBER 骨組み] 炎の会話が終わるまで炎を続ける
  if (r.prompt) prompt = r.prompt;
  if (r.go && !g.descentArrive()) descent.stop();
  if (r.burn > 0) g.dscBurnFx(dt, r.burn);
  if (descent.updateFx) descent.updateFx(dt, g.player, g.wing, g.camera, S.dest); // [EMBER G7]
  return prompt;
}
