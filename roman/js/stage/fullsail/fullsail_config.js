// fullsail_config.js — FULL SAIL（満帆）の数字だけ。舞台は drydock（DRYDOCK の建造ドックと建造中の巨大艦）をそのまま借りる。
// 座標は「艦の座標」（+X＝船首＝月の方角、原点＝艦の中心、m）。借りたドックと艦は scale 倍で置く（艦は全長 4km）。
export const FS = Object.freeze({
  scale: 2.5, bow: [-0.45, 0.32, -0.83], radius: 26000,
  spawn: [-3500, -700, 6000], startDist: 1500, approachSec: 30,
  n: 7, theta0: Math.PI / 2, hubX: 2150, r0: 820, mast: 5200,   // 帆柱7本。根元の輪の半径 r0、長さ 5.2km ＝ 帆の直径およそ 12km
  fold: 1.535, raised: -0.09, raiseSec: 3.4,                    // 帆柱の角度：たたむと艦に沿い、立てると真横（すこし前へ傾く）
  gripR: 2900, planeX: -380,                                    // 引いて回るときの目安の道：軸から gripR、帆の面より planeX（太陽の側）
  // 帆の端は、機体の少し先（lead rad）を機体といっしょに回る。rate・dash は1秒に進む帆の枚数
  haul: Object.freeze({ lead: 0.5, rate: 0.34, dash: 0.62, auto: 1.3, behind: 1.5, ahead: 1.7, rMin: 250, rMax: 9000, xMax: 4600 }),
  haulSec: 130, shotR: 170, targetAhead: 1.9,
  cloth: Object.freeze({ seg: [40, 44], segPhone: [22, 22], inner: 170, petal: 1550, billow: 520, billowFull: 1150, pushR: 620, push: 210, hole: 150 }),
  fillSec: 7, fillMax: 32, meet: [7200, 1150], meetDist: 1000,
  sail: Object.freeze({ acc: 42, v: 430, pass: 1400, maxSec: 46, farV: 1500, farAcc: 150, farMax: 24000 }),
  byeSec: 19, dockOpen: 620,
  motes: Object.freeze({ pc: 1500, phone: 450, box: 1500 }),
  fog: Object.freeze({ near: 26000, far: 90000, color: 0x070b18 }),
  notes: Object.freeze([261.63, 293.66, 329.63, 392, 440, 523.25, 659.25]),
  ranks: Object.freeze([[7, '満帆'], [5, '七分の帆'], [2, '半帆'], [0, '風まかせ']]),
});
