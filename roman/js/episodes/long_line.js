// LONG LINE（long-line）＝軌道エレベーターのリボンを守りながら地球へ下る宇宙ステージ。episodes.js の start: 'tether'（開発者モードのときだけ各話選択に出る）
// [2026-12-16] main.js の startStageEp('tether') の分をここへ移した。入口の中身は stage_entry.js（ステージの話で共通）
// この話の中身があるところ：js/stage/tether/。共通の部品は js/stage/stage_*.js
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'long-line';
export function enter(g) { stageEnter(g, 'tether'); }
