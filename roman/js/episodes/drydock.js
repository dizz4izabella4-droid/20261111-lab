// DRYDOCK（drydock）＝建造ドックで乗っ取られた巨大艦を止める宇宙ステージ。episodes.js の start: 'drydock'（開発者モードのときだけ各話選択に出る）
// [2026-12-16] main.js の startStageEp('drydock') の分をここへ移した。入口の中身は stage_entry.js（ステージの話で共通）
// この話の中身があるところ：js/stage/drydock/、台詞 conversation/stage_drydock_lines.json。共通の部品は js/stage/stage_*.js
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'drydock';
export function enter(g) { stageEnter(g, 'drydock'); }
