// FULL SAIL（fullsail）＝建造ドックの巨大な帆船のまわりを飛び、直径12kmの帆を張って月へ送り出す遊覧のステージ。episodes.js の start: 'fullsail'（ミニゲームの札）
// この話の中身があるところ：js/stage/fullsail/（舞台は js/stage/drydock/ をそのまま借りる）。入口の中身は stage_entry.js（ステージの話で共通）
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'fullsail';
export function enter(g) { stageEnter(g, 'fullsail'); }
