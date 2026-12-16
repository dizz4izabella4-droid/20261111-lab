// AZURE SPAN（azure-span）＝洋上の空で巨大な空中母艦と戦う。episodes.js の start: 'ocean'（開発者モードのときだけ各話選択に出る）
// [2026-12-16] main.js の startStageEp('ocean') の分をここへ移した。入口の中身は stage_entry.js（ステージの話で共通）
// この話の中身があるところ：js/stage/ocean/、台詞 conversation/stage_ocean_lines.json。共通の部品は js/stage/stage_*.js
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'azure-span';
export function enter(g) { stageEnter(g, 'ocean'); }
