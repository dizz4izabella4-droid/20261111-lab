// starmine_config.js — STARMINE（花火の祭り）の数字だけ。舞台は millring（MILLSTONE の採掘環）をそのまま借りる。
// 座標は行き先の原点から（m）。採掘環：中心＝原点、輪は XY 面・内側の半径 1400、砲身は +Z へ 420〜1700。
export const SM = Object.freeze({
  // 遊覧の道（この点をなめらかにつなぐ）。岩の帯 → 環の正面 → スポークの間を抜けて裏へ → 核の裏を回る → 環の中へ戻る
  path: Object.freeze([
    [2420, 310, 7050], [2150, 330, 6250], [1600, 120, 5400], [1250, -130, 4500], [1520, 160, 3600],
    [1300, 520, 2700], [950, 520, 1700], [860, 330, 800], [820, 230, 0], [720, 60, -850],
    [150, -420, -1500], [-650, -300, -1350], [-930, 60, -650], [-860, 240, 0], [-720, 300, 750],
  ]),
  gates: 24, gateR: 105, gateTube: 4, gateIn: 112, gateMiss: 900,   // gateMiss：外を通ったときに「通り過ぎた」とみなす距離
  rockClear: 190,                         // 道のまわりに残す空き（この中の岩は、この行き先を組むときだけ置かない）
  shell: Object.freeze({ r: 24, look: 13, perGap: 1, cluster: 2, off: [95, 170], linkR: 210, linkDelay: 0.32 }),
  ringShells: 12, ringShellR: 1170, ringShellZ: 70, ringSec: 55,
  view: [760, 380, 3500], viewR: 800, viewSec: 25,
  big: Object.freeze({ n: 5, every: 3.6, z0: 1760, speed: 330, life: 5.2, r: 58, look: 34 }),
  star: Object.freeze({ sec: 11, everyMin: 0.2, everyMax: 0.46, spin: 3.2 }),
  resultSec: 6,
  chainSec: 7,
  bloom: Object.freeze({ gate: 250, shell: 210, ring: 260, big: 620, bigSelf: 360, chainGain: 0.035, chainMax: 18, life: 3.4 }),
  // 花火の色（外, 芯）
  colors: Object.freeze([
    [0xff5a4a, 0xffe0a0], [0xffb73a, 0xfff3d0], [0x5affa8, 0xe8ffd8], [0x59b8ff, 0xf0f8ff],
    [0xc77bff, 0xffd0f4], [0xff7fc4, 0xfff0c0], [0xffe08a, 0xffffff],
  ]),
  gateColor: Object.freeze({ wait: 0x5a4a2c, next: 0xffb84a, lit: 0xff7a3a, miss: 0x2a3038 }),
  ranks: Object.freeze([[0.95, '特等'], [0.8, '一等'], [0.55, '二等'], [0, '三等']]),
});
