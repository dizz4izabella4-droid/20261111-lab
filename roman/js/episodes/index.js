// [2026-12-16] 各話の入口（始め方）を、話ごとに1ファイルへ分けている途中。
// ・どのファイルも同じ形：export const EPISODE（episodes.js の id）と export function enter(g)。
// ・ここの表は episodes.js の start（始め方）→ そのファイルの enter。main.js の epGo がこの表を先に見る。
// ・表にない始め方は、まだ main.js の中に入口がある。
// ・g：main.js が渡す共有の道具。S、$、audio、bgm、input、hud、fade、epOpen、enterOnce、setupLaunch、setupRange、startDest、dscPreload、
//   tut・mission（作られた後のものを返す）、DEST_Q（?dest= の行き先）。
import * as firstFeather from './first_feather.js';
import * as spearpoint from './spearpoint.js';
import * as steelGarden from './steel_garden.js';
import * as millstone from './millstone.js';
import * as whiteVein from './white_vein.js';
import * as coldWake from './cold_wake.js';
import * as ironTide from './iron_tide.js';
import * as azureSpan from './azure_span.js';
import * as longLine from './long_line.js';
import * as drydock from './drydock.js';
import * as starmine from './starmine.js';
import * as perihelion from './perihelion.js';
import * as fullsail from './fullsail.js';
import * as emberLine from './ember_line.js';
import * as noOrders from './no_orders.js';

export const EP_ENTRY = {
  tut: firstFeather,
  m1: spearpoint,
  icarus: steelGarden,
  millring: millstone,
  canyon: whiteVein,
  comet: coldWake,
  landship: ironTide,
  ocean: azureSpan,
  tether: longLine,
  drydock: drydock,
  starmine: starmine,
  perihelion: perihelion,
  fullsail: fullsail,
  descent: emberLine,
  free: noOrders,
};
