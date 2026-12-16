// NO ORDERS（no-orders）＝フリーフライト。母艦から発進して自由に飛ぶ。episodes.js の start: 'free'
// [2026-12-16] main.js の epGo の「どれにも当たらなければ startFree」の free の分をここへ。入口の中身は carrier_entry.js（母艦から発進で共通）
// この話の中身があるところ：main.js の自由飛行の部分（場の岩・漂う船・僚機のおしゃべり・ワープの門）、warp.js（行き先）
import { carrierEnter } from './carrier_entry.js';
export const EPISODE = 'no-orders';
export function enter(g) { return carrierEnter(g); }
