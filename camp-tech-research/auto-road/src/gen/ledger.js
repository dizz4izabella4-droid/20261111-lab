// 制作側の台帳：拠点・口・街道・仮区画。検査、隣接の判定、差し替え、確定した道の保管
import { ss, clamp, lerp, angDiff, dirOf, yawOf, hashStr, r3 } from './util.js';
import { World } from './world.js';
import { planEdge, RULE, CLIMATE, portOut } from './route.js';
import { placeMarks } from './marks.js';
export const GEN = 'auto-road/1';
const rot = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c + z * s, -x * s + z * c]; }; // yaw と同じ向きの回転
export const toWorld = (n, p) => { const [x, z] = rot(p.x, p.z, n.yaw || 0); return { ...p, x: r3(n.x + x), z: r3(n.z + z), y: r3(n.y + (p.y || 0)), yaw: r3(angDiff(p.yaw + (n.yaw || 0), 0)) }; };

// 拠点の定義（自分の座標で書いた口）→ 世界に置いた拠点
export function placeNode(d) { const n = { ring: 40, yaw: 0, ...d }; n.ports = d.ports.map(p => toWorld(n, p)); n.inner = (d.inner || []).map(L => L.map(([x, y, z, w]) => { const q = toWorld(n, { x, y, z, yaw: 0 }); return [q.x, q.y, q.z, w]; })); return n; }
export function checkNode(d) { // 書き方の検査
  const e = []; if (!d.id) e.push('id がない'); if (!(d.r > 0)) e.push('敷地の半径 r がない'); if (!d.ports?.length) e.push('口（ports）がない'); for (const p of d.ports || []) { const q = Math.hypot(p.x, p.z); if (!(p.width > .8)) e.push(`口 ${p.id}：道幅が狭すぎる`); if (Math.abs(q - d.r) > 6) e.push(`口 ${p.id}：敷地の縁（半径${d.r}m）から ${(Math.abs(q - d.r)).toFixed(1)}m ずれている`); const [x, z] = dirOf(p.yaw); if ((x * p.x + z * p.z) / (q || 1) < .5) e.push(`口 ${p.id}：向きが敷地の外を向いていない`); } if (d.climate) for (const k of ['T', 'M']) if (!(d.climate[k] >= 0 && d.climate[k] <= 1)) e.push(`気候 ${k} は 0〜1 で書く`); return e;
}
// 隣り合わせてよいか：距離・高低差・気候差から必要な道のりを出す
export function adjacency(a, b, kind = 'road') {
  const R = RULE[kind], D = Math.max(0, Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r), dy = Math.abs(a.y - b.y), dT = Math.abs((a.climate?.T ?? .5) - (b.climate?.T ?? .5)), dM = Math.abs((a.climate?.M ?? .5) - (b.climate?.M ?? .5)), need = { 勾配: dy / (R.grade * .8), 寒暖: dT / CLIMATE.T, 乾湿: dM / CLIMATE.M }, worst = Object.entries(need).sort((p, q) => q[1] - p[1])[0], ring = (a.ring || 40) + (b.ring || 40);
  const k = need[worst[0]] / Math.max(1, D); let verdict = '良', advice = ''; if (D < ring * .6) { verdict = '不可'; advice = `敷地と余白が重なる。あと ${(ring * .6 - D).toFixed(0)}m 離す`; } else if (dT > .6) { verdict = '不可'; advice = `寒暖が両極端。隣には置かず、間に${midClimate(a, b)}の拠点を1つ以上はさむ`; } else if (k > (worst[0] === '勾配' ? 3.4 : 1.6)) { verdict = '不可'; advice = worst[0] === '勾配' ? '高低差が大きい。中間の拠点か、谷や洞窟を通る形にする' : `${worst[0]}の差が大きい。間に${midClimate(a, b)}の拠点を置くか、${(worst[1]).toFixed(0)}m 以上離す`; } else if (k > 1) { verdict = '注意'; advice = `${worst[0]}のため道のりが約 ${worst[1].toFixed(0)}m 要る（直線 ${D.toFixed(0)}m）。${worst[0] === '勾配' ? 'つづら折りか迂回になる' : `間に${midClimate(a, b)}を広く取る`}`; } else if (D > 420) { verdict = '注意'; advice = '遠い。途中に仮区画を1つ置く'; }
  return { a: a.id, b: b.id, distance: r3(D), need: Object.fromEntries(Object.entries(need).map(([q, v]) => [q, Math.round(v)])), verdict, advice, score: r3(D * Math.max(1, k)) };
}
export const biomeName = (T, M, K = 0) => K > .5 ? '畑と牧草地' : T < .3 ? '高山の草地' : T < .46 ? (M > .42 ? '針葉樹林' : '乾いた松の疎林') : T < .64 ? (M > .5 ? '混交林' : '草地と疎林') : M > .55 ? '広葉樹林' : M < .25 ? '乾いた草原' : '明るい草地';
const midClimate = (a, b) => { const g = (n, k) => n.climate?.[k] ?? .5; return biomeName((g(a, 'T') + g(b, 'T')) / 2, (g(a, 'M') + g(b, 'M')) / 2); };
export function recommend(nodes) { // 間に別の拠点が挟まらない組だけを候補にする（ガブリエルグラフ）
  const o = []; for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const a = nodes[i], b = nodes[j], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, R = Math.hypot(a.x - b.x, a.z - b.z) / 2; if (nodes.some(c => c !== a && c !== b && Math.hypot(c.x - mx, c.z - mz) < R * .98)) continue; o.push(adjacency(a, b)); } return o.sort((p, q) => p.score - q.score); }

export class Ledger {
  constructor(def, mode = 'C') { this.mode = mode; this.def = { edges: [], history: [], ...structuredClone(def) }; this.def.nodes = (def.nodes || []).map(placeNode); this.src = Object.fromEntries((def.nodes || []).map(d => [d.id, structuredClone(d)])); this.plans = structuredClone(def.plans || {}); this.W = new World(this.def, this.plans, mode); }
  node(id) { return this.def.nodes.find(n => n.id === id); }
  port(ref) { const [n, p] = ref.split('.'), q = this.node(n)?.ports.find(q => q.id === p); if (!q) throw new Error('口が見つからない：' + ref); return q; }
  // 街道の入力が同じなら同じ印になる。印が同じ間は、確定した道をそのまま使う
  key(e) { const f = (p) => [p.x, p.y, p.z, p.yaw, p.width]; return hashStr(JSON.stringify([GEN, this.mode, this.def.seed, e.id, e.kind, e.width, e.overrides || {}, f(this.port(e.from)), f(this.port(e.to))])); }
  rebuild() { this.W.def = this.def; this.W.setPlans(this.plans); }
  addNode(d) { const e = checkNode(d); if (e.length) return { ok: false, errors: e }; const n = placeNode(d), w = []; for (const m of this.def.nodes) { if (m.id === n.id) return { ok: false, errors: ['同じ id がある：' + n.id] }; if (Math.hypot(m.x - n.x, m.z - n.z) < m.r + n.r + 20) return { ok: false, errors: [`${m.name} と敷地が重なる`] }; }
    for (const p of Object.values(this.plans)) if (p.pts?.some(q => Math.hypot(q[0] - n.x, q[2] - n.z) < n.r + n.ring)) return { ok: false, errors: [`確定した街道 ${p.id} の上に敷地か余白がかかる。位置をずらすか、街道を仮区画の口へつなぎ替える`] };
    const h = this.W.natural(n.x, n.z); if (Math.abs(h - n.y) > n.ring * .3) w.push(`まわりの地面より ${(n.y - h).toFixed(1)}m 違う。余白 ${n.ring}m では斜面がきつい`); const [T, M] = this.W.climate(n.x, n.z); if (n.climate && Math.abs(T - n.climate.T) > .22) w.push(`まわりの寒暖（${T.toFixed(2)}）と ${Math.abs(T - n.climate.T).toFixed(2)} 違う。${n.climate.T > T ? '低い土地' : '高い土地'}へ移すほうが自然`);
    this.def.nodes.push(n); this.src[n.id] = structuredClone(d); this.log('拠点を登録', n.id); this.rebuild(); return { ok: true, warnings: w }; }
  connect(e, opt) { this.def.edges = this.def.edges.filter(q => q.id !== e.id); const p = this.make(e, opt); this.def.edges.push(e); if (p.ok) this.plans[e.id] = p; else delete this.plans[e.id]; this.log(p.ok ? '街道をつないだ' : '街道をつなげなかった', e.id); this.rebuild(); return p; }
  make(e, opt) { const k = this.key(e); if (this.plans[e.id]?.key === k) return this.plans[e.id]; const keep = { ...this.plans }; delete keep[e.id]; this.W.setPlans(keep); const p = planEdge(this.W, e, this.port(e.from), this.port(e.to), opt); p.key = k; if (p.ok) { this.W.setPlans({ ...keep, [e.id]: p }); p.marks = placeMarks(this.W, p, e, this.mode); } else p.suggest = this.suggest(e, p, opt); this.W.setPlans(this.plans); return p; }
  suggest(e, p, opt = {}) { // 代わりの案：道の種類を変える／口を付け替える／中間の仮区画
    const o = [], A = this.port(e.from), B = this.port(e.to), [na, nb] = [e.from, e.to].map(r => this.node(r.split('.')[0])); const keep = { ...this.plans }; delete keep[e.id]; this.W.setPlans(keep);
    if (p.reason !== 'water') for (const k of ['lane', 'trail']) if (RULE[k].grade > RULE[e.kind || 'road'].grade) { const q = planEdge(this.W, { ...e, kind: k }, A, B, opt); if (q.ok) { o.push({ do: `${RULE[k].label}に変える`, kind: k, length: q.metrics.length, verdict: q.verdict }); break; } }
    const used = new Set(this.def.edges.filter(q => q.id !== e.id).flatMap(q => [q.from, q.to])); for (const a of na.ports) for (const b of nb.ports) { if (o.length > 2 || (a === A && b === B) || used.has(na.id + '.' + a.id) || used.has(nb.id + '.' + b.id)) continue; const q = planEdge(this.W, e, a, b, opt); if (q.ok) o.push({ do: `口を付け替える（${na.name}「${a.name || a.id}」→${nb.name}「${b.name || b.id}」）`, from: na.id + '.' + a.id, to: nb.id + '.' + b.id, length: q.metrics.length, verdict: q.verdict }); }
    if (!o.length) { const mx = (na.x + nb.x) / 2, mz = (na.z + nb.z) / 2; o.push({ do: `中間（${mx.toFixed(0)}, ${mz.toFixed(0)}）付近に仮区画を置いて2本に分ける。または拠点の高さか位置を見直す` }); } return o; }
  // 仮区画（や既存の拠点）を新しいステージに入れ替える。id と口の名前は変えない
  fit(id, d) { // 新しいステージの口を、今の口に重ねる向きと位置（最小二乗）
    const n = this.node(id), pr = n.ports.map(p => [p, d.ports.find(q => q.id === p.id)]), miss = pr.filter(q => !q[1]).map(q => q[0].id), P = pr.filter(q => q[1]); if (miss.length) return { ok: false, errors: miss.map(m => `口 ${m} が新しいステージにない`) };
    const mc = (f) => P.reduce((s, q) => s + f(q), 0) / P.length, ax = mc(q => q[0].x), az = mc(q => q[0].z), bx = mc(q => q[1].x), bz = mc(q => q[1].z); let s = 0, c = 0; for (const [a, b] of P) { const X = a.x - ax, Z = a.z - az, x = b.x - bx, z = b.z - bz; c += x * X + z * Z; s += z * X - x * Z; } if (P.length < 2) { s = Math.sin(P[0][0].yaw - P[0][1].yaw); c = Math.cos(P[0][0].yaw - P[0][1].yaw); }
    const yaw = Math.atan2(s, c), [rx, rz] = rot(bx, bz, yaw), y = mc(q => q[0].y - (q[1].y || 0)), at = { ...d, climate: n.climate, stageClimate: d.climate, id, x: r3(ax - rx), z: r3(az - rz), y: r3(y), yaw: r3(yaw), ring: n.ring }; const m = placeNode(at), gap = P.map(([a]) => { const b = m.ports.find(q => q.id === a.id); return { id: a.id, dist: r3(Math.hypot(a.x - b.x, a.z - b.z)), turn: r3(Math.abs(angDiff(a.yaw, b.yaw))), dy: r3(Math.abs(a.y - b.y)), dw: r3(Math.abs(a.width - b.width)) }; }); return { ok: true, at, gap, snap: gap.map(g => g.dist < 1.6 && g.turn < .22 && g.dy < .45 && g.dw < .9) }; }
  replace(id, d) {
    const n = this.node(id); if (!n) return { ok: false, errors: ['仮区画がない：' + id] }; const e = checkNode(d); if (e.length) return { ok: false, errors: e }; const f = this.fit(id, d); if (!f.ok) return f; if (d.r > n.r + n.ring * .5) return { ok: false, errors: [`敷地 ${d.r}m が枠（半径 ${n.r}m＋余白 ${n.ring}m の半分）に入らない`] };
    const m = placeNode(f.at), warnings = []; if (d.climate) { const [T, M] = this.W.climate(n.x, n.z); if (Math.abs(T - d.climate.T) > .15) warnings.push(`新作の寒暖 ${d.climate.T} が、まわりの ${T.toFixed(2)} と合わない。まわりは変えずに入れた`); if (Math.abs(M - d.climate.M) > .25) warnings.push(`新作の乾湿 ${d.climate.M} が、まわりの ${M.toFixed(2)} と合わない。まわりは変えずに入れた`); } m.ports.forEach((p, i) => { const g = f.gap.findIndex(g => g.id === p.id); if (g >= 0 && f.snap[g]) { const o = n.ports.find(q => q.id === p.id); Object.assign(p, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, width: o.width }); } }); // 小さなずれは今の口に吸着させ、街道を動かさない
    const before = Object.fromEntries(this.def.edges.map(e => [e.id, this.plans[e.id]?.key])), old = this.def.nodes, oldPlans = this.plans; this.def.nodes = old.map(q => q.id === id ? m : q); this.plans = { ...oldPlans }; this.rebuild(); const redo = [], fail = [];
    for (const q of this.def.edges) if (this.key(q) !== before[q.id]) { const p = this.make(q); if (p.ok) { this.plans[q.id] = p; redo.push(q.id); } else fail.push(p); this.rebuild(); }
    if (fail.length) { this.def.nodes = old; this.plans = oldPlans; this.rebuild(); return { ok: false, errors: fail.map(p => `街道 ${p.id} をつなぎ直せない：${p.notes.join('、')}`), gap: f.gap }; } // 失敗したら元のまま
    this.src[id] = f.at; this.log('差し替え', id + ' → ' + d.name); return { ok: true, warnings, gap: f.gap, snap: f.snap, rerouted: redo, kept: this.def.edges.map(q => q.id).filter(q => !redo.includes(q)), box: [m.x, m.z, Math.max(n.r, m.r) + n.ring + 2, ...redo] };
  }
  // 場所の控え：座標でなく「どの道の何m」「どの拠点のどこ」で覚えるので、差し替えても行き先を失わない
  locate(x, z) { for (const n of this.def.nodes) if (Math.hypot(x - n.x, z - n.z) < n.r) { const [a, b] = rot(x - n.x, z - n.z, -n.yaw); return { node: n.id, x: r3(a), z: r3(b) }; } const q = this.W.index.near(x, z); return q && !q.plan.node ? { edge: q.plan.id, u: Math.round(q.s / (q.plan.pts.length - 1) * 1e6) / 1e6, off: r3(q.d * q.side) } : { x: r3(x), z: r3(z) }; }
  resolve(a) { if (a.node) { const n = this.node(a.node), [x, z] = rot(a.x, a.z, n.yaw); return [n.x + x, n.z + z]; } if (a.edge) { const p = this.plans[a.edge]; if (!p) return null; const f = a.u * (p.pts.length - 1), i = Math.min(p.pts.length - 2, f | 0), q = p.pts[i], r = p.pts[i + 1], t = f - i, dx = r[0] - q[0], dz = r[2] - q[2], l = Math.hypot(dx, dz) || 1; return [lerp(q[0], r[0], t) - dz / l * a.off, lerp(q[2], r[2], t) + dx / l * a.off]; } return [a.x, a.z]; }
  log(what, id) { this.def.history.push({ n: this.def.history.length + 1, what, id, gen: GEN }); }
  save() { return JSON.stringify({ format: 'camp-auto-road.v1', gen: GEN, seed: this.def.seed, relief: this.def.relief, rivers: this.def.rivers, lakes: this.def.lakes, nodes: this.def.nodes.map(n => this.src[n.id]), edges: this.def.edges, plans: this.plans, history: this.def.history }); }
}
