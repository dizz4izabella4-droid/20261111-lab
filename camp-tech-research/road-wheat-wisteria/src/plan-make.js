import { Ledger } from 'gen:ledger'; import { natural, wheatRaw } from './ground.js';
import { YAW, COURT, PORT_W, PORT_C, c2w } from './frame.js';

const r3 = (v) => Math.round(v * 1000) / 1000;
export function make() {
  const out = (p, d) => [-Math.sin(p.yaw) * d, -Math.cos(p.yaw) * d], W = PORT_W, wy = r3(wheatRaw(W.x, W.z)), [ox, oz] = out(W, 34);
  const L = new Ledger({ seed: 20261223, relief: [[-512, -512, 0], [512, -512, 0], [-512, 512, 0], [512, 512, 0]] });
  L.W.natural = natural; L.W.stamp = (h) => h; // 地形は自動生成せず、麦の原本の起伏と中庭の平場をそのまま使う
  const add = (n) => { const r = L.addNode(n); if (!r.ok) throw new Error(r.errors.join()); return r; };
  add({ id: 'wheat', name: '麦穂と風車の巡礼路', x: W.x - ox, z: W.z - oz, y: wy, yaw: 0, r: 34, ring: 0, climate: { T: .80, M: .46, K: 1 }, ports: [{ id: 'north', name: '北口', x: ox, y: 0, z: oz, yaw: W.yaw, width: W.width }] });
  const C = PORT_C, [px, pz] = [40 * -Math.sin(C.yaw), 40 * -Math.cos(C.yaw)], [cxw, czw] = c2w(C.x - px, C.z - pz);
  add({ id: 'court', name: '藤花の白石中庭', x: cxw, z: czw, y: COURT.y, yaw: YAW, r: 40, ring: 0, climate: { T: .74, M: .52, K: .7 }, ports: [{ id: 'corner', name: '街角の口', x: px, y: 0, z: pz, yaw: C.yaw, width: C.width }] });
  const ham = c2w(-21, -90), e = { id: 'WC', from: 'wheat.north', to: 'court.corner', kind: 'road', width: 2.5, overrides: { via: [[9, -212], [23, -262], [3, -312]], avoid: [[37, -172, 12], [...ham, 27].map(r3)] } };
  const plan = L.connect(e); return { gen: 'auto-road/1', seed: 20261223, edge: e, nodes: L.def.nodes.map(({ id, name, x, z, y, yaw, r, ports }) => ({ id, name, x, z, y, yaw, r, ports })), plan };
}
export function profile({ plan: p }) { return p.pts.filter((_, i) => i % 7 === 0).map((q, i) => `${p.S[i * 7].toFixed(0).padStart(4)}m  x${q[0].toFixed(1)} z${q[2].toFixed(1)} y${q[1].toFixed(2)} 地${natural(q[0], q[2]).toFixed(2)} w${q[3].toFixed(2)}`); }
