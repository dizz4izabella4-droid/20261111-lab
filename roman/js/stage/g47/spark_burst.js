// [2026-12-17] Gemini G47 の code/spark_burst.js（納品のまま。決まった種から、+Y 向きの円すい状に散る火花の向き・速さ・寿命を作る）
// Deterministic conical spark burst generator around +Y for ORBITAL
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sparkBurst({ seed, count, speed, spread, life }) {
  if (!(count > 0)) {
    return [];
  }

  const rand = mulberry32(seed | 0);
  const clampedSpread = Math.max(0, Math.min(Math.PI, spread));
  const cosMax = Math.cos(clampedSpread);
  const result = [];

  for (let i = 0; i < count; i++) {
    let dx = 0;
    let dy = 1;
    let dz = 0;

    if (clampedSpread > 0) {
      // Uniform distribution over spherical cap of half-angle spread around +Y
      const cosTheta = cosMax + rand() * (1 - cosMax);
      const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
      const phi = rand() * 2 * Math.PI;
      dx = sinTheta * Math.cos(phi);
      dy = cosTheta;
      dz = sinTheta * Math.sin(phi);
    }

    const v = speed * (0.5 + rand() * 0.5);
    const particleLife = life * (0.5 + rand() * 0.5);

    result.push({ dx, dy, dz, v, life: particleLife });
  }

  return result;
}
