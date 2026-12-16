// [2026-12-16] 地上の舞台の地平の帯（Gemini G44：砂漠・雪原・雲の層）の表。js/stage/stage_kit.js の bands に渡す。
//   しくみは EMBER LINE と同じ js/ember/horizon_band.js（横一周の絵を、カメラを囲む円筒に貼る）。
//   画像は textures/stage/bands/{pc,sp}/band_<key>.webp。作り方は tools/bands/make_bands.py（元の絵の確かめも同じ道具でする）。
//   on: false のあいだは何も作らない（画像が届くまで 404 を出さない）。届いて確かめが済んだら、
//   make_bands.py が出す bands.json の w・h・v0・v1 を写して on: true にする。
//   rf：見える遠さ far に対する半径の割合。空の地平の輪（far の 0.8）の外、空の丸天井（0.9）の内に置く。
//   k：一周に何回くり返すか。a：濃さ。fog：もやへ沈める割合。skirt：地平線の下に見せる角度（度）。order：奥ほど小さく。
//   今の見た目は残して上に足す（「いまのままでも十分なんだけどね。ブラッシュアップ」）。濃さは控えめから始める。

export const STAGE_BAND_BASE = 'textures/stage/bands/';

export const STAGE_BANDS = Object.freeze({
  // IRON TIDE（砂漠）：遠いメサの稜線＋中くらいの砂丘と岩＋上の雲の層
  //   2026-12-16：D1・D2 を組み込み（Gemini G44 の PNG とマスク）。E1（夕焼け色の層雲）は昼の白い雲に塗り直して g44_e1d として足した
  //   （make_bands.py の recolor・lumalpha。雲のすき間の空は薄く）。
  desert: Object.freeze({
    on: true, base: STAGE_BAND_BASE, amt: 0.85,
    layers: Object.freeze([
      Object.freeze({ key: 'g44_e1d', w: 4096, h: 341, v0: 0.3955, v1: 0.7285, k: 3, rf: 0.88, a: 0.55, fog: 0.35, skirt: 0.8, order: -40 }),
      Object.freeze({ key: 'g44_d1', w: 4096, h: 131, v0: 0.6006, v1: 0.7285, k: 3, rf: 0.86, a: 0.80, fog: 0.45, skirt: 0.8, order: -39 }),
      Object.freeze({ key: 'g44_d2', w: 4096, h: 250, v0: 0.4844, v1: 0.7285, k: 4, rf: 0.83, a: 0.85, fog: 0.30, skirt: 0.8, order: -38, pcOnly: true }),
    ]),
  }),
  // WHITE VEIN（雪原）：遠い雪山の稜線＋中くらいの尾根＋上の雲の層
  //   2026-12-16：S1・S2 を組み込み（Gemini G44 の PNG とマスク。S1 のマスクは縁のとげ・四角い欠けをならした）。E1 は青白い昼の雲に塗り直して g44_e1s として足した。
  snow: Object.freeze({
    on: true, base: STAGE_BAND_BASE, amt: 0.85,
    layers: Object.freeze([
      Object.freeze({ key: 'g44_e1s', w: 4096, h: 341, v0: 0.3955, v1: 0.7285, k: 3, rf: 0.88, a: 0.50, fog: 0.40, skirt: 0.8, order: -40 }),
      Object.freeze({ key: 'g44_s1', w: 4096, h: 268, v0: 0.4668, v1: 0.7285, k: 3, rf: 0.86, a: 0.80, fog: 0.45, skirt: 0.8, order: -39 }),
      Object.freeze({ key: 'g44_s2', w: 4096, h: 191, v0: 0.542, v1: 0.7285, k: 4, rf: 0.83, a: 0.85, fog: 0.30, skirt: 0.8, order: -38, pcOnly: true }),
    ]),
  }),
  // AZURE SPAN（明るい洋上）：地平に並ぶ遠い積雲の壁＋かすむ遠い島影＋上の薄い雲。水面は描かせない（「海こわいから」）
  //   2026-12-16：O1（積雲の壁）・O2（遠い島影、PC のみ）を組み込み（Gemini G45）。O1 のマスクは四角い段があるので太らせて外枠にだけ使い、
  //   雲の形は白さ（彩度の低さ）で青空から抜いた（make_bands.py の whitekey）。同日、上の薄い雲 O3 も足した
  //   （マスクが薄い筋を拾い切れていないので太らせて外枠にし、その高さの空との彩度の比で抜いた：whitekey＋whiterel）。
  ocean: Object.freeze({
    on: true, base: STAGE_BAND_BASE, amt: 0.8,
    layers: Object.freeze([
      Object.freeze({ key: 'g45_o3', w: 4096, h: 346, v0: 0.3906, v1: 0.7285, k: 3, rf: 0.88, a: 0.45, fog: 0.35, skirt: 0.8, order: -40 }),
      Object.freeze({ key: 'g45_o1', w: 4096, h: 319, v0: 0.417, v1: 0.7285, k: 3, rf: 0.86, a: 0.80, fog: 0.40, skirt: 0.8, order: -39 }),
      Object.freeze({ key: 'g45_o2', w: 4096, h: 287, v0: 0.4482, v1: 0.7285, k: 4, rf: 0.83, a: 0.75, fog: 0.50, skirt: 0.8, order: -38, pcOnly: true }),
    ]),
  }),
});

/** 舞台の名前から stage_kit の bands に渡すもの（on でなければ undefined） */
export function stageBandsFor(name) {
  const b = STAGE_BANDS[name];
  return b && b.on ? b : undefined;
}
