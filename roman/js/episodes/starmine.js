// STARMINE（starmine）＝採掘環を花火で飾る遊覧のステージ。episodes.js の start: 'starmine'（開発者モードのときだけ各話選択に出る）
// この話の中身があるところ：js/stage/starmine/（舞台は js/stage/millring/ をそのまま借りる）。入口の中身は stage_entry.js（ステージの話で共通）
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'starmine';
export function enter(g) { stageEnter(g, 'starmine'); }
