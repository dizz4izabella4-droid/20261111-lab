// perihelion_config.js — PERIHELION（彗星の目覚め）の数字だけ。舞台は comet（COLD WAKE の彗星）をそのまま借りる。
// 座標は行き先の原点（彗星の核の中心）から（m）。すれすれを飛べる広さにするため、借りた彗星を scale 倍で置く（核はおよそ半径 1700〜3500）。尾は太陽の反対側へ伸びる。
export const PH = Object.freeze({
  scale: 2.6, relief: 26, detail: [26, 13], radius: 21000,
  look: Object.freeze({ crust: 0x0b1019, ice: 0x1b3350, crack: 0x04060a, rim: 0x3f7dff, rimK: 0.13, rock: 0x51688a }),   // 借りた核の色を、この行き先でだけ夜の氷にする
  spawn: [2700, 1450, 4500], approachAlt: 900, approachSec: 25,
  // 目覚めの広がり方。低く飛ぶほど広い。機体の下と、少し前（操縦席から見えるように）へ広がる
  wake: Object.freeze({ every: 0.1, altMin: 60, altMax: 900, rNear: 620, rFar: 260, ahead: 620, speed: 760, wingR: 300, beamThin: 480, beamThick: 800, beamEvery: 0.05, vent: 1050 }),
  awakenSec: 115, goal: 0.92,
  crystals: Object.freeze({ groves: 800, grovesPhone: 420, per: 7, perPhone: 4, spread: 120, size: [16, 88] }),
  vents: Object.freeze({ n: 14, r: 75, lift: 62, look: 58, height: 2100, bend: 1900, pc: 620, phone: 130, push: 70, pushR: 220 }),
  tail: Object.freeze({ len: 19000, growSec: 9, seg: 130, segPhone: 70, motes: 3200, motesPhone: 700, minAmt: 0.22 }),
  surgeSec: 11, rideSec: 42, rideGoal: 9500, rideFrom: 4200, haloSec: 20, haloR: 7600,
  floor: 16, rockClear: 520,
  fog: Object.freeze({ near: 6000, far: 26000, color: 0x0a1130 }),
  // 核の左右の位置で色が決まり、そのまま尾の色の並びになる
  palette: Object.freeze([0x2dffb0, 0x22d2ff, 0x4a7bff, 0x9a5cff, 0xff58c4, 0xff8a5a, 0xffd866]),
  notes: Object.freeze([392, 440, 523.25, 587.33, 659.25, 783.99, 880]),
  ranks: Object.freeze([[0.88, '大彗星'], [0.65, '明るい彗星'], [0.35, '尾をひく彗星'], [0, '小さな彗星']]),
});
