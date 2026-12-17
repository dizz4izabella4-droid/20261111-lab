// [2026-12-17] Gemini G47 の code/greeble_layout.js（納品のまま。決まった種から、重ならない小部品の並びを作る）
// Deterministic procedural greeble panel layout for ORBITAL
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function greebleLayout({ w, h, seed, density, minSize, maxSize }) {
  if (!(w > 0) || !(h > 0) || !(density > 0) || !(minSize > 0) || maxSize < minSize) {
    return [];
  }

  const rand = mulberry32(seed | 0);
  const avgSize = (minSize + maxSize) * 0.5;
  const targetCount = Math.max(0, Math.round((density * w * h) / (avgSize * avgSize)));
  if (targetCount === 0) {
    return [];
  }

  const rotations = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const placed = [];
  const boxes = [];
  const maxAttemptsPerPart = 40;

  for (let i = 0; i < targetCount; i++) {
    for (let attempt = 0; attempt < maxAttemptsPerPart; attempt++) {
      const sx = minSize + rand() * (maxSize - minSize);
      const sy = minSize + rand() * (maxSize - minSize);
      const sz = sx * (0.2 + rand() * 0.8);
      const rotIdx = Math.floor(rand() * 4);
      const rot = rotations[rotIdx];

      // Rotated axis-aligned half-extents for 90-degree multiples
      const isQuarterTurn = rotIdx === 1 || rotIdx === 3;
      const hx = (isQuarterTurn ? sy : sx) * 0.5;
      const hy = (isQuarterTurn ? sx : sy) * 0.5;

      if (hx > halfW || hy > halfH) {
        continue;
      }

      const x = -halfW + hx + rand() * (w - 2 * hx);
      const y = -halfH + hy + rand() * (h - 2 * hy);

      const minX = x - hx;
      const maxX = x + hx;
      const minY = y - hy;
      const maxY = y + hy;

      let overlaps = false;
      for (let j = 0; j < boxes.length; j++) {
        const b = boxes[j];
        if (minX < b.maxX && maxX > b.minX && minY < b.maxY && maxY > b.minY) {
          overlaps = true;
          break;
        }
      }

      if (!overlaps) {
        placed.push({ x, y, sx, sy, sz, rot });
        boxes.push({ minX, maxX, minY, maxY });
        break;
      }
    }
  }

  return placed;
}
