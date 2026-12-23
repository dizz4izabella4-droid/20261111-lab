// 配置：石橋・岸の岩・白樺・花・水草・道しるべ
import * as T from 'three';
import { Kit, at, rngOf } from './kit.js';
import { hAt, sAt, PATHS, BR, WATER, vn } from './land.js';
import { Stones } from './stone.js';
import { Flora } from './flora.js';
import { Grove } from './trees.js';
import { bridge } from './bridge.js';
export function buildWorld(scene, mats, land, lite) {
  const kit = new Kit(), st = new Stones(lite), f = new Flora(lite), S = st.solids, r = rngOf(55), away = (x, z) => { const [s, c] = BR.at(x, z); return s < -2 || s > BR.L + 2 || Math.abs(c) > 2.3; };
  bridge(kit, st, lite);
  // ── 岸の岩：画角の手前は手で置き、あとは岸線に沿って群れで散らす ──
  for (const [x, z, w, h, d, a] of [[-2.9, -9.2, 1.5, .95, 1.1, .4], [-1.7, -9.9, .8, .5, .7, 1.2], [-4.0, -10.4, .9, .5, .8, 2], [.6, -9.3, .7, .5, .6, .4], [1.7, -11.0, 1.1, .7, .9, 1], [3.3, -12.9, .8, .55, .7, 2], [4.6, -15.4, 1.3, .9, 1.0, .3], [5.5, -17.2, .8, .6, .7, 1], [-1.3, -2.8, .55, .4, .45, 1], [-1.55, -3.5, .34, .24, .3, 2], [2.9, -4.6, .5, .34, .42, .2], [6.4, -11.0, .7, .5, .6, 1], [-6.5, -11.4, 1.2, .7, .9, .5], [12.6, -16.2, .9, .6, .7, 1], [8.6, -24.6, 1.4, .9, 1.1, .2], [10.2, -26.6, 1.0, .6, .8, 1], [-11.8, -34, 1.3, .8, 1.0, 1], [-15.4, -27.0, 1.2, .7, 1.0, 2]]) st.rock(x, z, w, h, d, a);
  for (let i = 0, n = 0; i < 9000 && n < (lite ? 230 : 420); i++) { const x = -70 + r() * 165, z = -130 + r() * 130, s = sAt(x, z); if (s > 1.5 || s < -5 || !away(x, z) || vn(x / 5 + 2, z / 5) < .50 || land.dist(x, z) < .5) continue; n++; const w = (s > -.8 ? .25 : .3) + Math.pow(r(), 2.4) * 1.15; st.rock(x, z, w, w * (.5 + r() * .25), w * (.65 + r() * .3), r() * 6, { far: w < .5 || r() < .35, sink: s < -.8 ? .18 : .24 }); }
  for (const P of PATHS) if (!P.bridge) for (let i = 2; i < P.pts.length; i++) { const p = P.pts[i], b = P.pts[i - 1]; if (r() > .42) continue; const dx = p.x - b.x, dz = p.z - b.z, l = Math.hypot(dx, dz), s = (r() + r() - 1) * .85, w = .2 + r() * .3; st.slab(p.x - dz / l * s, p.z + dx / l * s, w, w * (.6 + r() * .2), r() * 3); }
  // 湖を眺める石の腰かけ（西岸）
  { const x = -24.9, z = -52.6, y = hAt(x, z), a = 1.35; for (const q of [-.55, .55]) st.put('a' + (q > 0 ? 2 : 4), at(x + Math.cos(a) * q, y + .14, z - Math.sin(a) * q, a, 0, 0, [.34, .42, .42]), '#eee4d6'); st.put('a1', at(x, y + .42, z, a, 0, .01, [1.75, .20, .52]), '#fbf1e2'); S.push([x - Math.cos(a) * .7, z + Math.sin(a) * .7, x + Math.cos(a) * .7, z - Math.sin(a) * .7, .26]); }
  // ── 道しるべ（橋の手前の分かれ道）と、口ごとの石柱 ──
  { const x = 11.9, z = -18.9, y = hAt(x, z); kit.tube('wood', [[x, y - .2, z], [x + .03, y + 1.85, z]], .055, { k: 7, n: 1, taper: .85, color: '#9c7a5a' }); for (const [h, a, l] of [[1.62, 2.72, .8], [1.36, .52, .78], [1.10, -1.9, .7]]) kit.in(at(x, y + h, z, a), () => { const s = new T.Shape(); s.moveTo(.02, -.085); s.lineTo(l - .12, -.09); s.lineTo(l, 0); s.lineTo(l - .12, .09); s.lineTo(.02, .085); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .035, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }); g.translate(0, 0, .045); kit.add('wood', g, { color: '#b8906a' }); }); S.push([x, z, x + .01, z, .1]); }
  for (const [x, z] of [[.6, 46], [-69.4, -111.2], [77, -51.6]]) { st.put('a3', at(x, hAt(x, z) + .42, z, r() * 3, .03, .04, [.42, 1.15, .36]), '#f3e9db'); st.rock(x + .4, z + .2, .5, .34, .4, 1); S.push([x, z, x + .01, z, .24]); }
  // ── 白樺・トウヒ ──
  const g = new Grove(kit, scene, mats, land, lite); S.push(...g.solids);
  // ── 花と下草 ──
  const K = ['daisy', 'daisy1', 'yellow', 'lupin', 'lupin1', 'lace', 'lace1', 'pink', 'daisy'];
  for (const [k, ...p] of [['daisy', -1.35, -3.2, -1.55, -3.9, -1.9, -4.5, 2.7, -3.4, 3.2, -5.2], ['lupin', -2.1, -3.9, -2.4, -4.5, -1.8, -5.1, 3.1, -4.3, -2.7, -5.6], ['lupin1', -2.3, -3.2, 3.4, -5.9], ['lace', -2.7, -4.0, 2.9, -2.9, -1.4, -6.2], ['yellow', -1.25, -4.5, 2.5, -4.1], ['pink', -1.2, -2.5, -1.5, -2.7, 2.1, -2.5]]) for (let i = 0; i < p.length; i += 2) f.flower(k, p[i], p[i + 1]);
  for (const P of PATHS) if (!P.bridge) for (let i = 1; i < P.pts.length; i++) { const p = P.pts[i], b = P.pts[i - 1], dx = p.x - b.x, dz = p.z - b.z, l = Math.hypot(dx, dz); for (const s of [-1, 1]) { const dens = Math.max(0, vn(p.x * .2 + s * 9, p.z * .2) * 3.4 - 1.05) * (lite ? .55 : 1); for (let k = 0; k < dens; k++) { const o = P.w + .35 + r() * 1.7, x = p.x - dz / l * s * o + (r() - .5) * .9, z = p.z + dx / l * s * o + (r() - .5) * .9; if (land.dist(x, z) < .28 || sAt(x, z) < 1 || !away(x, z)) continue; f.flower(K[(vn(p.x * .35 + 40, p.z * .35 + s * 5) * 5 + r() * 4) | 0], x, z); } } }
  for (let i = 0, n = 0; i < 4000 && n < (lite ? 50 : 90); i++) { const x = -70 + r() * 160, z = -125 + r() * 175, d = land.dist(x, z); if (d < 2.4 || sAt(x, z) < 3 || vn(x / 8, z / 8 + 20) < .6 || Math.hypot(x, z + 6) < 9) continue; n++; f.bush(x, z, .5 + r() * .7, { c: ['#7a9a45', '#6c8f40', '#8aa64c'][(r() * 3) | 0] }); }
  // 水辺：葦と黄あやめは岸の浅いところに群れで。睡蓮は静かな入り江の左奥
  for (let i = 0, n = 0; i < 16000 && n < (lite ? 320 : 640); i++) { const x = -60 + r() * 135, z = -112 + r() * 110, s = sAt(x, z); if (s > .7 || s < -1.5 || vn(x / 4.2 + 60, z / 4.2) < .56 || !away(x, z)) continue; const a = Math.atan2(x, -z) * 57.3; if (Math.hypot(x, z) < 14 && a > -14 && a < 12) continue; n++; const k = r() < .13 ? 'iris' : 'reed', y = Math.max(hAt(x, z), WATER - .35); f.put(k, at(x, y - .03, z, r() * 6.28, 0, 0, .75 + r() * .5), '#ffffff', .12); }
  for (const [cx, cz, R, n] of [[-9.6, -14.6, 2.1, 26], [-13.5, -17.8, 2.6, 30], [-19, -46.5, 1.6, 0], [15.4, -31.6, 2.0, 18]]) for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), q = R * Math.sqrt((i + .5) / n), x = cx + Math.cos(a) * q * 1.3, z = cz + Math.sin(a) * q; if (sAt(x, z) > -.7) continue; const s = .13 + r() * .12; f.put('pad', at(x, WATER + .004, z, r() * 6.28, 0, 0, s), '#ffffff', .12); if (r() < .2) f.put('lily', at(x + s, WATER, z, r() * 6, 0, 0, .9 + r() * .4), '#ffffff', .03); }
  st.build(mats, scene, kit); kit.build(mats, scene, { cell: 34 }); f.build(mats, scene);
  return { flora: f, grove: g, solids: S };
}
