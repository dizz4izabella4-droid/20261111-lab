// WHITE VEIN（white-vein）＝氷の峡谷を飛ぶ地上ステージ。episodes.js の start: 'canyon'（開発者モードのときだけ各話選択に出る）
// [2026-12-16] main.js の startStageEp('canyon') の分をここへ移した。入口の中身は stage_entry.js（ステージの話で共通）
// この話の中身があるところ：js/stage/canyon/、台詞 conversation/stage_canyon_lines.json。共通の部品は js/stage/stage_*.js
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'white-vein';
export function enter(g) { stageEnter(g, 'canyon'); }
