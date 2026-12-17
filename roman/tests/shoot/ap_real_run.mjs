// 自動操縦の実地試験の子プロセス（t_autopilot_real.mjs から呼ぶ）  [2026-12-17]
// 偽ブラウザで main.js を本当に動かし、撮影モードの自動操縦（?shoot=demo）で SECS 秒飛ばして、
// 構造物・地面への接触、すれすれの通過、技の切り替えを数えて最後に1行の JSON を出す。
// env: ROMAN（roman フォルダー）, SEARCH（?q=low&shoot=demo&scene=…）, SEED, SECS
import './../boot/fake_browser.mjs';
const R = process.env.ROMAN;
{ let a = +(process.env.SEED || 1) >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
globalThis.__noRender = true;
await import(R + '/js/main.js');
let T = 1000, err = null;
const tick = async (k) => { for (let i = 0; i < k; i++) { await new Promise((r) => setImmediate(r)); const q = [...globalThis.__raf.entries()]; globalThis.__raf.clear(); for (const [, f] of q) { try { T += 1000 / 60; f(T); } catch (e) { err = err || e; } } } };
for (let i = 0; i < 2000; i++) { await tick(1); await new Promise((r) => setTimeout(r, 2)); if (/READY/.test(document.getElementById('loadmsg').textContent)) break; }
const G = window.__game, THREE = await import('three');
const SECS = +(process.env.SECS || 30), PR = 6.5;
const ENEMY = new Set(['ram', 'drone', 'enemy_fire', 'missile', 'bolt', 'slug']);   // 敵の体当たり・弾は数えない（避ける相手は構造物と地面）
const NR = []; for (let a = 0; a < 8; a++) for (const e of [-0.9, -0.45, 0, 0.45, 0.9]) NR.push(new THREE.Vector3(Math.cos(a / 8 * 6.283) * Math.cos(e), Math.sin(e), Math.sin(a / 8 * 6.283) * Math.cos(e))); NR.push(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0));
const gY = (q) => { const S = G.S, D = S.dest; if (!D || !D.base) return -1e9; const lx = q.x - D.base.x, lz = q.z - D.base.z, ly = q.y - D.base.y; const sh = S.stageHost ? S.stageHost.groundAt(lx, lz, ly) : null, gh = D.ground ? D.ground(lx, lz, ly) : null; const h = (sh != null && (gh == null || sh >= gh)) ? sh : gh; return h == null ? -1e9 : D.base.y + h; };
let started = -1, lastHitT = -99, hitN0 = 0, cc0 = 0, t0 = 0, onG = false, nearOn = false, nearMin = 1e9, nearN = 0;
const hits = {};
const q = new THREE.Vector3();
for (let i = 0; i < 60 * (SECS + 60); i++) {
  await tick(1);
  if (i % 30 === 0) await new Promise((r) => setTimeout(r, 1));
  const S = G.S;
  if (started < 0 && S.mode === 'flight' && !S.destLoading && !S.title) { started = i; hitN0 = S.hitN || 0; cc0 = S.score.cc; t0 = S.time; }
  if (started < 0) continue;
  // 接触は「当たった回」で数える（ゲームは押し付けている間 0.25 秒ごとに被弾を出すので、1秒以内の続きは同じ回）
  if ((S.hitN || 0) !== hitN0) { hitN0 = S.hitN; if (!ENEMY.has(S.hitSrc)) { if (S.time - lastHitT > 1) hits[S.hitSrc] = (hits[S.hitSrc] || 0) + 1; lastHitT = S.time; } }
  // 地面（行き先の地形・甲板）に機体の半径＋1.5m より近づいたら1回
  { const p = G.player.pos, g = gY(p); if (g > -1e8 && !S.stick) { const gap = p.y - (g + PR + 1.5); if (gap < 0.6) { if (!onG) { onG = true; hits.ground = (hits.ground || 0) + 1; } } else if (gap > 5) onG = false; } }
  // すれすれの通過：ゲームのかすめの幅（7m＋速さ×0.035）より内側へ入って、当たらずに出たら1回（構造物・地形も含める）
  { const p = G.player.pos, sp = G.player.vel.length(), th = 7 + sp * 0.035, LL = PR + th + 6; let g = 1e9;
    for (const d of NR) { let r = G.rayObstacle(p, d, LL); const sh = S.stageHost; if (sh && sh.aiRay) r = Math.min(r, sh.aiRay(p, d, Math.min(r, LL)));
      if (d.y > -0.5 && S.dest && S.dest.base) { const L2 = Math.min(r, LL); for (const k of [0.25, 0.5, 0.75, 1]) { q.copy(p).addScaledVector(d, L2 * k); if (q.y < gY(q)) { r = Math.min(r, L2 * k); break; } } }
      g = Math.min(g, r - PR); }
    if (g < th && sp > 60) { if (!nearOn) { nearOn = true; nearMin = g; } else nearMin = Math.min(nearMin, g); } else if (nearOn && g > th + 3) { nearOn = false; if (nearMin > 0.3) nearN++; } }
  if (S.time - t0 > SECS) break;
}
const S = G.S, ap = G.shoot && G.shoot.autopilot, st = ap && ap.stats ? ap.stats.styles : [];
let maxRun = 0; for (let k = 0; k < st.length; k++) { const a = st[k][0], b = k + 1 < st.length ? st[k + 1][0] : (ap ? ap.t : a); maxRun = Math.max(maxRun, b - a); }
console.log('APRESULT ' + JSON.stringify({ started: started >= 0, secs: started >= 0 ? +(S.time - t0).toFixed(1) : 0, hits, grazes: S.score.cc - cc0, near: nearN,
  switches: st.length, kinds: new Set(st.map((x) => x[1])).size, maxRun: +maxRun.toFixed(1), errors: globalThis.__errs.length + (err ? 1 : 0), err: err ? String(err).slice(0, 200) : (globalThis.__errs[0] || '').slice(0, 200) }));
process.exit(0);
