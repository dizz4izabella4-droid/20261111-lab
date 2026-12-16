// MILLSTONE（millstone）＝回る採掘環の駆動部を止める宇宙ステージ。episodes.js の start: 'millring'（開発者モードのときだけ各話選択に出る）
// [2026-12-16] main.js の startStageEp('millring') の分をここへ移した。入口の中身は stage_entry.js（ステージの話で共通）
// この話の中身があるところ：js/stage/millring/。共通の部品は js/stage/stage_*.js
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'millstone';
export function enter(g) { stageEnter(g, 'millring'); }
