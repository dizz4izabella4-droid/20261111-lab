// COLD WAKE（cold-wake）＝彗星の尾の霧の中で、核の装置を止める宇宙ステージ。episodes.js の start: 'comet'（開発者モードのときだけ各話選択に出る）
// [2026-12-16] main.js の startStageEp('comet') の分をここへ移した。入口の中身は stage_entry.js（ステージの話で共通）
// この話の中身があるところ：js/stage/comet/、台詞 conversation/stage_comet_lines.json。共通の部品は js/stage/stage_*.js
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'cold-wake';
export function enter(g) { stageEnter(g, 'comet'); }
