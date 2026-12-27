// PERIHELION（perihelion）＝眠る彗星を低く飛んで目覚めさせ、尾を咲かせる遊覧のステージ。episodes.js の start: 'perihelion'（開発者モードのときだけ各話選択に出る）
// この話の中身があるところ：js/stage/perihelion/（舞台は js/stage/comet/ をそのまま借りる）。入口の中身は stage_entry.js（ステージの話で共通）
import { stageEnter } from './stage_entry.js';
export const EPISODE = 'perihelion';
export function enter(g) { stageEnter(g, 'perihelion'); }
