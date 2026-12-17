// [2026-12-17] WHITE VEIN の時々のブリザード（G48 W3・W4 をもとに、ノラ「時折ブリザードがあってもいいかも」）
// ・75秒ごとに20秒（前後5秒で強まり・弱まる）、霧を濃く（PC ×3.2・スマホ ×2.6）、霧の色を白青 #DCE8F2 へ寄せ、
//   いまある雪の筋（Streaks）を濃くする。最初は出発から35秒後。
// ・新しい形は作らない（霧と雪の筋の強さを変えるだけ）。毎フレームの生成なし。
// ・dispose で霧と雪の筋を元の値に戻す。
export const BLIZ = Object.freeze({ first: 35, period: 75, len: 20, ramp: 5, fogMulPc: 3.2, fogMulSp: 2.6, streakMul: 2.2, color: 0xdce8f2 });

// 砂漠（IRON TIDE）の時々の砂嵐も同じ仕組み（G48 I3、ノラ「砂は砂嵐」）。霧を黄土色 #C69A62 へ、いまある風の筋を濃く。
export const SANDSTORM = Object.freeze({ first: 50, period: 90, len: 22, ramp: 6, fogMulPc: 3.0, fogMulSp: 2.4, streakMul: 2.4, color: 0xc69a62 });

export function blizzardAmount(t, T = BLIZ) {
  if (t < T.first) return 0;
  const u = (t - T.first) % T.period;
  if (u >= T.len) return 0;
  const a = Math.min(1, u / T.ramp, (T.len - u) / T.ramp);
  return a * a * (3 - 2 * a);
}

export class CanyonBlizzard {
  constructor(THREE, { fogU, streaks = null, pc = true, tune = BLIZ } = {}) {
    this.T = tune;
    this.fogU = fogU; this.streaks = streaks; this.t = 0; this.amount = 0;
    this.mul = pc ? tune.fogMulPc : tune.fogMulSp;
    this.d0 = fogU && fogU.density ? fogU.density.value : 0;
    this.c0 = fogU && fogU.fogColor ? fogU.fogColor.value.clone() : null;
    this.c1 = new THREE.Color(tune.color);
    const su = streaks && streaks.mat && streaks.mat.uniforms ? streaks.mat.uniforms.uOpacity : null;
    this.su = su; this.s0 = su ? su.value : 0;
  }
  update(dt) {
    this.t += dt;
    const b = blizzardAmount(this.t, this.T);
    this.amount = b;
    if (this.fogU && this.fogU.density) this.fogU.density.value = this.d0 * (1 + (this.mul - 1) * b);
    if (this.c0) this.fogU.fogColor.value.copy(this.c0).lerp(this.c1, b * 0.7);
    if (this.su) this.su.value = Math.min(1, this.s0 * (1 + (this.T.streakMul - 1) * b));
  }
  dispose() {
    if (this.fogU && this.fogU.density) this.fogU.density.value = this.d0;
    if (this.c0) this.fogU.fogColor.value.copy(this.c0);
    if (this.su) this.su.value = this.s0;
  }
}
