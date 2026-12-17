// [2026-12-18] WHITE VEIN の重戦車ともくもく煙（G49 heavy_tank・smoke_puffs、G48 W7）
//   ノラ「氷のステージは、うーん　作りも硬めの戦車系かなぁ」「エンジンで動いてる感じのやつ　もくもく煙だして」
//   「まぁ雪でも降らせておけば　跡も消えやすいし　ずっと残さなくていいよね」→ 履帯の跡は付けない。
// ・谷の壁寄り（吹き溜まりより内側）を、出口側から自機のほうへゆっくり進む（2.5 m/s＝転輪の回り方と同じ速さ）。
// ・2本の排気管から、暗い煙と白い煙を交互に出す（煙は1つの塊で描画1回、PC 48・スマホ 16 個まで）。
// ・PC 4両・スマホ 2両。敵ではなく景色（撃てない・当たり判定なし、高さ約8m）。
// ・ダムのまわり（s 8350〜8900）と出発地点の近くには置かない。
import { createHeavyTank } from '../g49/heavy_tank.js';
import { createSmokePuffs } from '../g49/smoke_puffs.js';
import { S_END, cx, zOfS, canyonFloor, halfOpen } from './canyon_world_shape.js';

export const TANKS = Object.freeze({
  pc: Object.freeze([
    Object.freeze({ s: 1500, side: 1 }), Object.freeze({ s: 3400, side: -1 }),
    Object.freeze({ s: 5300, side: 1 }), Object.freeze({ s: 7200, side: -1 }),
  ]),
  sp: Object.freeze([Object.freeze({ s: 2300, side: 1 }), Object.freeze({ s: 6100, side: -1 })]),
  speed: 2.5, inset: 26, sMin: 600, skip: Object.freeze([8350, 8900]),
  puffEveryPc: 0.45, puffEverySp: 0.9, darkShare: 0.7,
  exhaust: Object.freeze([Object.freeze([-2.4, 7.2, 7.6]), Object.freeze([2.4, 7.2, 7.6])]),
});

/**
 * @param {object} THREE
 * @param {object} o { pc, fogU, applyFog }
 * @returns {{ group, tanks, smoke, update(dt), dispose() }}
 */
export function buildCanyonTanks(THREE, { pc = true, fogU = null, applyFog = null } = {}) {
  const group = new THREE.Group();
  group.name = 'canyon_tanks';
  const list = pc ? TANKS.pc : TANKS.sp;
  const tanks = list.map((d, i) => {
    const m = createHeavyTank(THREE, { pc, seed: 49 + i });
    m.group.name = `canyon_tank_${i}`;
    group.add(m.group);
    return { m, s: d.s, side: d.side, next: 0.13 * i, pipe: i & 1, n: i * 7 };
  });
  const smoke = createSmokePuffs(THREE, { pc, seed: 4949 });
  smoke.group.name = 'canyon_tank_smoke';
  group.add(smoke.group);
  if (fogU && applyFog) {
    const seen = new Set();
    group.traverse((o) => { if (o.material && !seen.has(o.material)) { seen.add(o.material); applyFog(o.material, fogU); } });
  }
  const v = new THREE.Vector3();
  let time = 0;
  const every = pc ? TANKS.puffEveryPc : TANKS.puffEverySp;

  function place(t) {
    const s = t.s;
    const z = zOfS(s), z2 = zOfS(s - 1);
    const off = t.side * Math.max(10, halfOpen(s, 1.5) - TANKS.inset);
    const x = cx(z) + off, x2 = cx(z2) + off;
    t.m.group.position.set(x, canyonFloor(s), z);
    t.m.group.rotation.set(0, Math.atan2(-(x2 - x), -(z2 - z)), 0);   // 正面（−Z）を s が減る向きへ
  }
  tanks.forEach(place);

  function update(dt) {
    const d = dt > 0 ? Math.min(dt, 0.1) : 0;
    time += d;
    for (const t of tanks) {
      t.s -= TANKS.speed * d;
      if (t.s < TANKS.sMin) t.s = Math.min(S_END - 800, TANKS.skip[0] - 50);   // 端まで来たら奥へ戻す（見えない所）
      if (t.s > TANKS.skip[0] && t.s < TANKS.skip[1]) t.s = TANKS.skip[0];
      place(t);
      t.m.update(d, time);
      t.next -= d;
      if (t.next <= 0) {
        t.next += every;
        const e = TANKS.exhaust[t.pipe];
        t.pipe ^= 1; t.n++;
        t.m.group.updateMatrix();
        v.set(e[0], e[1], e[2]).applyMatrix4(t.m.group.matrix);   // 戦車と煙は同じ親の中なので、親の座標で出す
        smoke.emit(v.x, v.y, v.z, ((t.n * 0.618) % 1) < TANKS.darkShare);
      }
    }
    smoke.update(d, time);
  }

  return {
    group, tanks, smoke, update,
    dispose() { for (const t of tanks) t.m.dispose(); smoke.dispose(); },
  };
}
