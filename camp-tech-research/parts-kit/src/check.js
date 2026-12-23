// 配置の解釈と検査（three.js なし。ブラウザの外でも動く）
import { terrain, segD } from './terrain.js';
export const part = (ledger, id) => { const p = ledger.parts.find(q => q.id === id); if (!p) throw Error('台帳に無い部品：' + id); return p; };
export const param = (p, item, k) => { const s = p.params[k], v = item.params?.[k] ?? s.default; if (v < s.min || v > s.max) throw Error(`${item.id}: ${k}=${v} は ${s.min}〜${s.max} の外`); return v; };
export const world = (item, scale, x, z) => { const a = (item.yaw || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [item.at[0] + (x * c + z * s) * scale, item.at[1] + (-x * s + z * c) * scale]; };
// "@部品.口" を座標に直し、つなぎの決まり（joinRules）に従って端をずらす
export function resolve(layout, ledger) {
  const by = Object.fromEntries(layout.items.map(i => [i.id, i])), done = {}, joins = [];
  const get = (id, trail = []) => { if (done[id]) return done[id]; if (trail.includes(id)) throw Error('つなぎが輪になっている：' + id); const it = by[id]; if (!it) throw Error('配置に無い：' + id); const p = part(ledger, it.part), o = { ...it, p };
    for (const k in it.params || {}) param(p, it, k);
    if (p.shape === 'line') { const pts = it.line.map((q) => { if (typeof q !== 'string') return [...q]; const [oid, port] = q.slice(1).split('.'), t = get(oid, [...trail, id]), e = t.p.end; let c; if (t.p.shape === 'line') c = t.pts[port === 'end' ? t.pts.length - 1 : 0]; else { const s = t.p.sockets[port]; if (!s) throw Error(`${oid} に口 ${port} は無い`); c = world(t, param(t.p, t, 'scale'), s.x, s.z); }
          const rule = ledger.joinRules[`${e}+${p.end}`] || ledger.joinRules[`${p.end}+${e}`]; if (!rule) throw Error(`つなぎ方が台帳に無い：${e}+${p.end}`); joins.push({ a: oid, b: id, port, at: [...c], rule: `${e}+${p.end}`, ...rule }); return { c, rule }; });
      for (const i of [0, pts.length - 1]) if (pts[i].c) { const n = pts[i ? i - 1 : 1], c = pts[i].c, l = Math.hypot(n[0] - c[0], n[1] - c[1]); pts[i] = [c[0] + (n[0] - c[0]) / l * pts[i].rule.offset, c[1] + (n[1] - c[1]) / l * pts[i].rule.offset]; }
      o.pts = pts; }
    return done[id] = o; };
  layout.items.forEach(i => get(i.id)); return { items: layout.items.map(i => done[i.id]), joins };
}
export const siteOf = (layout, ledger) => ({ ...layout.site, pads: layout.items.filter(i => part(ledger, i.part).pad).map(i => ({ x: i.at[0], z: i.at[1], r: part(ledger, i.part).pad })) });
export function validate(layout, ledger, rules = layout.rules || {}) { // 人が見る前に落とせる失敗だけを数える
  const out = [], bad = (id, m) => out.push(`${id}: ${m}`); let R; try { R = resolve(layout, ledger); } catch (e) { return [e.message]; } const T = terrain(siteOf(layout, ledger)), clear = rules.pathClear ?? .35, pts = [];
  for (const i of R.items) { const p = i.p;
    if (p.shape === 'line') { let len = 0; for (let k = 1; k < i.pts.length; k++) { const a = i.pts[k - 1], b = i.pts[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); len += l; const n = Math.max(2, Math.ceil(l / .5)); let mn = 1e9, sl = 0; for (let q = 0; q <= n; q++) { const x = a[0] + (b[0] - a[0]) * q / n, z = a[1] + (b[1] - a[1]) * q / n; mn = Math.min(mn, T.dist(x, z)); if (q) { const x0 = a[0] + (b[0] - a[0]) * (q - 1) / n, z0 = a[1] + (b[1] - a[1]) * (q - 1) / n; sl = Math.max(sl, Math.abs(T.h(x, z) - T.h(x0, z0)) / (l / n)); } } if (mn < clear) bad(i.id, `道に近すぎる（余裕 ${mn.toFixed(2)}m）`); if (sl > p.maxSlope) bad(i.id, `傾き ${sl.toFixed(2)} が上限 ${p.maxSlope} を超える`);
        if (k > 1) { const c = i.pts[k - 2], t = Math.abs(((Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.atan2(a[1] - c[1], a[0] - c[0])) * 180 / Math.PI + 540) % 360 - 180); if (t > p.maxBendDeg) bad(i.id, `曲がり ${t.toFixed(0)}度が上限 ${p.maxBendDeg}度を超える`); } } if (len < p.minLength) bad(i.id, `短すぎる ${len.toFixed(1)}m`); }
    else { const s = i.params?.scale ?? p.params.scale?.default ?? 1, r = p.footRadius * (p.kind === 'house' ? s : p.params.scale ? s : 1); if (T.dist(...i.at) < r + clear) bad(i.id, '道に近すぎる'); if (p.minViewDistance && T.dist(...i.at) < p.minViewDistance - p.footRadius) bad(i.id, `道から近すぎる（この部品は ${p.minViewDistance}m以上向け）`); pts.push([i, r]); } }
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) if (Math.hypot(pts[a][0].at[0] - pts[b][0].at[0], pts[a][0].at[1] - pts[b][0].at[1]) < pts[a][1] + pts[b][1] + (rules.treeGap ?? 1.5)) bad(pts[a][0].id, `${pts[b][0].id} と重なる`);
  for (const [i, r] of pts) for (const l of R.items) if (l.pts) for (let k = 1; k < l.pts.length; k++) if (segD(...i.at, l.pts[k - 1], l.pts[k]) < (i.p.kind === 'house' ? 0 : r + .35)) { bad(i.id, `${l.id} と重なる`); break; }
  // 線の部品が小屋の中を通らないこと（端の0.25mは壁に当てるので除く）
  for (const h of R.items) if (h.p.foot) { const sc = h.params?.scale ?? 1, a = (h.yaw || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), inside = (x, z) => { const dx = x - h.at[0], dz = z - h.at[1], u = (dx * c - dz * s) / sc, v = (dx * s + dz * c) / sc; return h.p.foot.some(([x0, z0, x1, z1]) => u > x0 - .1 && u < x1 + .1 && v > z0 - .1 && v < z1 + .1); };
    for (const l of R.items) if (l.pts) { let hit = false; for (let k = 1; k < l.pts.length; k++) { const A = l.pts[k - 1], B = l.pts[k], L = Math.hypot(B[0] - A[0], B[1] - A[1]); for (let d = k === 1 ? .25 : 0; d <= L; d += .1) if (inside(A[0] + (B[0] - A[0]) * d / L, A[1] + (B[1] - A[1]) * d / L)) hit = true; } if (hit) bad(l.id, `${h.id} の中を通っている`); } }
  return out;
}
