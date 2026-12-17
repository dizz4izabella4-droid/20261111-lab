// [2026-12-18] IRON TIDE の虫型メカ（G49 worm_mech・scorpion_mech、G48 I4・I5・I6）
//   ノラ「ありがちなでかいサンドワームや　蠍型などのクリーチャー」「リアルより　ポリゴン丸出しの虫型メカもいいかも」
// ・ワーム：道（z≒0）から離れた所で、9秒ごとに砂から弧を描いて出ては潜る（その場で繰り返す）。PC 2匹・スマホ 1匹。
// ・サソリ：道の脇を x 方向へ歩く（6 m/s）。端まで行ったら反対の端へ戻す。PC 3匹・スマホ 1匹。
// ・敵ではなく景色（撃てない・当たり判定なし）。道の中心から 500m 以上離す。
import { createWormMech } from '../g49/worm_mech.js';
import { createScorpionMech } from '../g49/scorpion_mech.js';
import { groundH } from './landship_world_shape.js';

export const MECHS = Object.freeze({
  wormsPc: Object.freeze([Object.freeze({ x: -3500, z: -850 }), Object.freeze({ x: 3800, z: 900 })]),
  wormsSp: Object.freeze([Object.freeze({ x: -3500, z: -850 })]),
  scorpsPc: Object.freeze([
    Object.freeze({ x: -6000, z: 560, dir: 1 }), Object.freeze({ x: 1000, z: -620, dir: -1 }), Object.freeze({ x: 6000, z: 760, dir: 1 }),
  ]),
  scorpsSp: Object.freeze([Object.freeze({ x: -1000, z: 560, dir: 1 })]),
  speed: 6, xMin: -9000, xMax: 9000, sink: 0.5,
});

/**
 * @param {object} THREE
 * @param {object} o { pc, fogU, applyFog }
 * @returns {{ group, worms, scorps, update(dt), dispose() }}
 */
export function buildDesertMechs(THREE, { pc = true, fogU = null, applyFog = null } = {}) {
  const group = new THREE.Group();
  group.name = 'desert_mechs';
  const worms = (pc ? MECHS.wormsPc : MECHS.wormsSp).map((d, i) => {
    const m = createWormMech(THREE, { pc, seed: 31 + i });
    m.group.position.set(d.x, groundH(d.x, d.z) - MECHS.sink, d.z);
    m.group.rotation.set(0, -Math.PI / 2 + (i ? 0.5 : -0.4), 0);   // 弧を道と同じ向き寄りに（横から見える）
    m.group.name = `desert_worm_${i}`;
    group.add(m.group);
    return { m, t0: i * 4.1 };
  });
  const scorps = (pc ? MECHS.scorpsPc : MECHS.scorpsSp).map((d, i) => {
    const m = createScorpionMech(THREE, { pc, seed: 71 + i });
    m.group.name = `desert_scorpion_${i}`;
    m.group.rotation.set(0, d.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 0);   // 正面（−Z）を進む向きへ
    group.add(m.group);
    const s = { m, x: d.x, z: d.z, dir: d.dir, t0: i * 0.37 };
    m.group.position.set(s.x, groundH(s.x, s.z) - MECHS.sink, s.z);
    return s;
  });
  if (fogU && applyFog) {
    const seen = new Set();
    group.traverse((o) => { if (o.material && !seen.has(o.material)) { seen.add(o.material); applyFog(o.material, fogU); } });
  }
  let time = 0;
  function update(dt) {
    const d = dt > 0 ? Math.min(dt, 0.1) : 0;
    time += d;
    for (const w of worms) w.m.update(d, time + w.t0);
    for (const s of scorps) {
      s.x += s.dir * MECHS.speed * d;
      if (s.x > MECHS.xMax) s.x = MECHS.xMin;
      else if (s.x < MECHS.xMin) s.x = MECHS.xMax;
      s.m.group.position.set(s.x, groundH(s.x, s.z) - MECHS.sink, s.z);
      s.m.update(d, time + s.t0);
    }
  }
  return {
    group, worms, scorps, update,
    dispose() { for (const w of worms) w.m.dispose(); for (const s of scorps) s.m.dispose(); },
  };
}
