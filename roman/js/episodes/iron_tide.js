// IRON TIDE（iron-tide）＝砂漠の巨大陸上艦を攻略する地上ステージ。episodes.js の start: 'landship'（開発者モードのときだけ各話選択に出る）
// [2026-12-16] main.js の startStageEp('landship') の分をここへ移した。入口の中身は stage_entry.js（ステージの話で共通）
// この話の中身があるところ：js/stage/landship/、台詞 conversation/stage_landship_lines.json。共通の部品は js/stage/stage_*.js
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'iron-tide';
export function enter(g) { stageEnter(g, 'landship'); }
