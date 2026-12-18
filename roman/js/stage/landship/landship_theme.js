// [2026-12-18] IRON TIDE の舞台の見た目（雪原／砂漠）。ノラ「陸上艦は雪原に移転」→ 既定は雪原（G48 W5・W6）。
//   W5 は開けた雪原の向こうに氷の崖が並ぶ絵なので、谷（WHITE VEIN）の中ではなく、この開けた地形のまま雪原にする。
//   砂漠の見た目（大岩・ワーム・サソリ・砂嵐・メサ）は消さずに残し、URL に ?landship=desert を付けると砂漠で遊べる。
//   変えるのは色・地面の画像・遠景・天気・小物だけ。地形の形・陸上艦・敵・流れ・台詞は同じ。
import { BLIZ, SANDSTORM } from '../canyon/canyon_blizzard.js';

export const LANDSHIP_THEMES = Object.freeze({
  desert: Object.freeze({
    name: 'desert',
    pbr: null,                                   // CONFIG.world.textures.pbr をそのまま（landship の砂・締まった砂・岩）
    horizon: null,                               // CONFIG.world.textures.mesas（メサ）
    sun: 0xFDEFDA, zenith: 0x5484B8, horizon_: 0xE5CEAE, fog: 0xE5CEAE, hemiSky: 0x5484B8, hemiGround: 0xC38E57,
    bands: 'desert',
    look: null,                                  // 材質は CONFIG.world.materials のまま
    windColor: null, plumeColor: null,
    weather: SANDSTORM, heatHaze: true, desertSet: true,
    desc: '砂漠の巨大陸上艦を攻略する地上ステージ',
  }),
  snow: Object.freeze({
    name: 'snow',
    // 地面は WHITE VEIN の雪と岩の画像を借りる（砂の名前に当てはめる）
    pbr: Object.freeze({ stage: 'canyon', map: Object.freeze({ sand: 'snow', sand_packed: 'snow', desert_rock: 'rock' }) }),
    horizon: Object.freeze({ stage: 'canyon', files: Object.freeze(['a07_ice_mountains_1.webp', 'a07_ice_mountains_2.webp', 'a07_ice_mountains_3.webp']) }),
    sun: 0xFFF6EA, zenith: 0x6A9ACC, horizon_: 0xDCE7F1, fog: 0xDDE6EE, hemiSky: 0x8FB4DC, hemiGround: 0xE6EDF4,
    bands: 'snow',
    look: Object.freeze({
      sandRipples: false, snowSparkle: true,
      rockColor: 0x7C8794, furrowColor: 0xB4C2D0, stormColor: 0xE4ECF4, stormSunColor: 0xF6F9FC,
    }),
    windColor: Object.freeze([0.93, 0.96, 0.99]), plumeColor: Object.freeze([0.90, 0.93, 0.97]),
    weather: BLIZ, heatHaze: false, desertSet: false,
    desc: '雪原の巨大陸上艦を攻略する地上ステージ',
  }),
});

/** 今の見た目の名前。既定は雪原、?landship=desert で砂漠 */
export function landshipThemeName(search) {
  const s = search != null ? search : (typeof location !== 'undefined' ? location.search : '');
  return /(?:^|[?&])landship=desert(?:&|$)/.test(s || '') ? 'desert' : 'snow';
}

export function landshipTheme(name) {
  return LANDSHIP_THEMES[name || landshipThemeName()] || LANDSHIP_THEMES.snow;
}
