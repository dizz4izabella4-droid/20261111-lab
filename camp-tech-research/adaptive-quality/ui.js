// 触って比べる画面：歩く・見回す・方式の切替・重さの追加・記録
import { drawChart } from './chart.js';
export async function start(A, { canvas, FC, hAt, PATHS, world, land, step }) {
  const $ = (s) => document.querySelector(s), { P, R, FULL, LOW, KNOBS, T } = A, Q = new URLSearchParams(location.search), names = Object.keys(KNOBS);
  // ── 起動時の自己計測：4通りの設定で描いて完了を待ち、画素と三角形の重さを知る（読み込み画面の裏で行う）──
  await step('この端末の速さを測っています');
  const raf = () => new Promise((r) => requestAnimationFrame(r)), gaps = []; let a = await raf(); for (let i = 0; i < 24; i++) { const b = await raf(); gaps.push(b - a); a = b; } const g = gaps.slice(4).sort((x, y) => x - y)[10], refresh = [1000 / 144, 1000 / 120, 1000 / 90, 1000 / 60, 1000 / 30].reduce((m, x) => Math.abs(x - g) < Math.abs(m - g) ? x : m);
  A.look(P); const samples = []; let spent = 0;
  for (const v of [FULL, { ...FULL, res: .6 }, { ...FULL, near: .45, veg: .48 }, LOW]) { A.draw(0, v); A.sync(); let best = 1e9; for (let i = 0; i < (spent > 1500 ? 1 : 4); i++) { const t = performance.now(); A.draw(0, v); A.sync(); const d = performance.now() - t; spent += d; best = Math.min(best, d); } samples.push({ ...A.load(v, 'here'), ms: best }); }
  const mkAuto = () => { const q = new A.AdaptiveQuality({ knobs: KNOBS, load: A.load, refreshMs: refresh }); q.calibrate(samples); return q; };
  // ── 方式 ──
  const MODES = { auto: '自動調整', full: '固定：満額', low: '固定：最低', steps: 'よくある段階切替' }, LOADS = { 0: 'なし', 14: '軽く', 26: '重く', heat: 'だんだん重く' };
  let mode = Q.get('mode') in MODES ? Q.get('mode') : 'auto', extra = Q.get('load') in LOADS ? Q.get('load') : '0', auto = mkAuto(), heatT = 0, V = { ...FULL }, walk = false, cmp = false, sWalk = 0, st = { i: 0, n: 0, s: 0, up: 0 };
  const press = (box, cur) => [...box.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === cur)); const fill = (box, o, get, set) => { for (const k in o) { const b = document.createElement('button'); b.textContent = o[k]; b.dataset.k = k; b.onclick = () => { set(k); press(box, get()); }; box.append(b); } press(box, get()); };
  fill($('#modes'), MODES, () => mode, (k) => { mode = k; if (k === 'auto') auto = mkAuto(); st = { i: 0, n: 0, s: 0, up: 0 }; }); fill($('#loads'), LOADS, () => String(extra), (k) => { extra = k; heatT = performance.now(); });
  const lock = (on) => { for (const b of [...$('#modes').children, ...$('#loads').children, $('#walk'), $('#cmp')]) b.disabled = on; };
  const tog = (id, f) => { const b = $(id); b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); f(on); canvas.focus(); }; }; tog('#walk', (on) => { walk = on; if (on) { let m = 1e9; for (let s = 0; s < A.LEN; s += 1) { const q = A.routePose(s), d = Math.hypot(q.x - P.x, q.z - P.z); if (d < m) { m = d; sWalk = s; } } } }); tog('#cmp', (on) => { cmp = on; $('#split').hidden = !on; });
  $('#open').onclick = () => { const h = $('#panel').hidden; $('#panel').hidden = !h; $('#open').setAttribute('aria-expanded', h); }; if (innerWidth > 900 || Q.has('panel')) $('#open').click();
  for (const n of names) { const l = document.createElement('span'), i = document.createElement('i'), b = document.createElement('b'), v = document.createElement('span'); l.textContent = KNOBS[n].label; i.append(b); $('#knobs').append(l, i, v); KNOBS[n].el = [b, v]; }
  // ── 操作 ──
  const keys = new Set(); let drag = null, tl = null; const clear = () => { keys.clear(); drag = null; }; addEventListener('blur', clear); document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); stop('別の画面へ切り替わったため、記録をやめました。'); } }); addEventListener('resize', () => stop('画面の大きさが変わったため、記録をやめました。'));
  const look = (dx, dy, k) => { if (rec) return; P.yaw -= dx * k; P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * k)); lookT = performance.now(); }; let lookT = 0, hintT = setTimeout(() => $('#hint').classList.add('off'), 8000);
  addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; keys.add(e.code); if (/^(Arrow|Space)/.test(e.code) && e.target === canvas) e.preventDefault(); }); addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointerdown', (e) => { canvas.focus(); if (e.pointerType === 'touch') { if (!tl && e.clientX < innerWidth * .42) { tl = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch { } } return; } drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') { if (tl && tl.id === e.pointerId) { look(e.clientX - tl.x, e.clientY - tl.y, .0045); tl.x = e.clientX; tl.y = e.clientY; } return; } if (drag) { look(e.clientX - drag.x, e.clientY - drag.y, .003); drag = { x: e.clientX, y: e.clientY }; } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, (e) => { if (tl && tl.id === e.pointerId) tl = null; if (e.pointerType !== 'touch') drag = null; }); canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const near = (p) => { let m = 1e9, q = null; for (const c of PATHS) for (const a of c.pts) { const d = (a.x - p.x) ** 2 + (a.z - p.z) ** 2; if (d < m) { m = d; q = a; } } return [Math.sqrt(m), q]; };
  function collide() { for (let it = 0; it < 3; it++) for (const [ax, az, bx, bz, r] of world.solids) { if (Math.abs(ax - P.x) > 12) continue; const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((P.x - ax) * dx + (P.z - az) * dz) / l)) : 0, X = P.x - ax - dx * t, Z = P.z - az - dz * t, d = Math.hypot(X, Z), q = r + .27; if (d < q && d > 1e-6) { P.x += X / d * (q - d); P.z += Z / d * (q - d); } } const [d, q] = near(P); if (d > 15) { P.x = q.x + (P.x - q.x) / d * 15; P.z = q.z + (P.z - q.z) / d * 15; } }
  function update(dt) {
    const c = FC.read(canvas, dt, {}), K = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0); let x = c.x + K('KeyD', 'ArrowRight') - K('KeyA', 'ArrowLeft'), z = c.z + K('KeyW', 'ArrowUp') - K('KeyS', 'ArrowDown'); const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; } if (c.lookX || c.lookY) look(c.lookX, c.lookY, .0045);
    if (n > 0) $('#hint').classList.add('off'); if (n > 0 && walk) $('#walk').click();
    if (walk) { sWalk = (sWalk + dt * 2.5) % (2 * A.LEN); const q = A.routePose(sWalk), y = P.y; const k = 1 - Math.exp(-dt * 3); P.vx = P.vz = 2; P.x += (q.x - P.x) * k * 2; P.z += (q.z - P.z) * k * 2; P.yaw += Math.atan2(Math.sin(q.yaw - P.yaw), Math.cos(q.yaw - P.yaw)) * k; P.pitch += (q.pitch - P.pitch) * k; P.y = y + (hAt(P.x, P.z) - y) * (1 - Math.exp(-dt * 14)); return true; }
    const sp = K('ShiftLeft', 'ShiftRight') ? 5.2 : 2.5, s = Math.sin(P.yaw), o = Math.cos(P.yaw), k = 1 - Math.exp(-dt * 9); P.vx += ((x * o - z * s) * sp - P.vx) * k; P.vz += ((-x * s - z * o) * sp - P.vz) * k; if (!n && Math.hypot(P.vx, P.vz) < .01) P.vx = P.vz = 0;
    const L = Math.hypot(P.vx, P.vz) * dt, m = Math.max(1, Math.ceil(L / .1)); if (L > 0) for (let i = 0; i < m; i++) { P.x += P.vx * dt / m; P.z += P.vz * dt / m; collide(); } P.y += (hAt(P.x, P.z) - P.y) * (1 - Math.exp(-dt * 14)); return L > 0 || performance.now() - lookT < 300;
  }
  // 行き先：歩く道の上なら9m先、自由に歩く時は進む向きの6m先
  const aheadPose = () => { if (walk) return A.routePose((sWalk + 9) % (2 * A.LEN)); const v = Math.hypot(P.vx, P.vz); return v > .5 ? { x: P.x + P.vx / v * 6, z: P.z + P.vz / v * 6, yaw: P.yaw } : null; };
  function steps(dt) { st.n++; st.s += dt; if (st.s >= 1000) { const f = st.n * 1000 / st.s; st.n = st.s = 0; if (f < 52) { st.i = Math.min(3, st.i + 1); st.up = 0; } else if (f > 57) { if (++st.up >= 3) { st.i = Math.max(0, st.i - 1); st.up = 0; } } else st.up = 0; } return { ...FULL, res: [1, .84, .68, .5][st.i] }; }
  // GPUの時間を読めるブラウザ（パソコン版Chromeなど）だけ、余力の見積もりに使う。Safariでは使えないので無くても動く
  const gl = R.getContext(), TQ = Q.has('notimer') ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2'), wait = []; let gpu = 0, open = null;
  const gBegin = () => { if (TQ && wait.length < 4) { open = gl.createQuery(); gl.beginQuery(TQ.TIME_ELAPSED_EXT, open); } }, gEnd = () => { if (open) { gl.endQuery(TQ.TIME_ELAPSED_EXT); wait.push(open); open = null; } gpu = 0; while (wait.length && gl.getQueryParameter(wait[0], gl.QUERY_RESULT_AVAILABLE)) { const w = wait.shift(); if (!gl.getParameter(TQ.GPU_DISJOINT_EXT)) gpu = gl.getQueryParameter(w, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(w); } };
  const hist = []; let last = 0, tt = 0, tabT = 0, moving = false, rec = null, uiT = 0, nF = 0, sF = 0, fps = 0, cpu = 0, burn = 0;
  function loop(now) {
    requestAnimationFrame(loop); if (document.hidden) { last = now; return; } if (mode === 'auto' && auto.pace === 2 && now - last < 25) return;
    const dt = Math.min(5000, now - last), d = Math.min(.05, dt / 1000); last = now; tt += d; moving = update(d);
    if (now - tabT > 250) { tabT = now; A.look(P, aheadPose()); }
    V = mode === 'auto' ? { ...auto.frame(now, dt, { moving, gpuMs: gpu ? Math.max(gpu, cpu) + burn : 0 }) } : mode === 'low' ? LOW : mode === 'steps' ? steps(dt) : FULL;
    const c0 = performance.now(); gBegin();
    if (cmp) { const w = innerWidth, h = innerHeight; R.setScissorTest(true); R.setScissor(0, 0, w / 2, h); R.setViewport(0, 0, w, h); A.draw(tt, FULL); R.setScissor(w / 2, 0, w / 2, h); A.draw(tt, V); R.setScissorTest(false); } else A.draw(tt, V);
    gEnd(); cpu = performance.now() - c0; burn = 0;
    const e = extra === 'heat' ? Math.min(30, Math.max(0, (now - heatT) / 1000 - 5) * 1.2) : +extra; if (e) { const x = A.load(V, 'here'), ms = e * (.1 + .4 * x.pix + .5 * x.tri), t = performance.now(); while (performance.now() - t < ms); burn = ms; }
    nF++; sF += dt; if (rec) { rec.rows.push([+(now - rec.t).toFixed(0), +dt.toFixed(1), ...names.map((n) => +V[n].toFixed(3)), +(mode === 'auto' ? auto.T : 1000 / 60).toFixed(2)]); rec.m += d * 2.5; }
    if (now - uiT > 250) { fps = nF * 1000 / Math.max(1, sF); nF = sF = 0; uiT = now; hist.push([fps, V.res, A.load(V, 'here').tri / A.load(FULL, 'here').tri]); if (hist.length > 160) hist.shift(); if (!$('#panel').hidden) show(); if (rec && now - rec.t > 60000) done(); }
  }
  const show = () => { $('#now').textContent = `${fps.toFixed(fps < 10 ? 1 : 0)}fps（目標 ${mode === 'auto' ? Math.round(1000 / auto.T) : 60}）　${(R.info.render.triangles / 1e4).toFixed(0)}万三角形${mode === 'auto' ? '　' + auto.state : ''}`; for (const n of names) { const [b, v] = KNOBS[n].el; b.style.transform = `scaleX(${V[n]})`; v.textContent = Math.round(V[n] * 100) + '%'; } drawChart($('#graph'), hist); };
  $('#lg').textContent = '線は直近40秒。橙＝fps、緑＝解像度、茶＝三角形の量';
  // ── 60秒の記録：実際に描いたコマを数える。条件が途中で変わらないよう、記録中は方式・重さ・比較・見回しを止める ──
  function stop(why) { if (!rec) return; rec = null; lock(false); $('#rec').textContent = '60秒歩いて記録'; $('#out').textContent = why; }
  $('#rec').onclick = () => {
    if (rec) return stop('記録をやめました。'); if (cmp) $('#cmp').click(); if (!walk) $('#walk').click(); sWalk = 0; if (mode === 'auto') auto = mkAuto(); st = { i: 0, n: 0, s: 0, up: 0 }; heatT = performance.now();
    rec = { t: performance.now(), mode, extra, rows: [], m: 0 }; lock(true); $('#copy').hidden = true; $('#rec').textContent = '記録をやめる'; $('#out').textContent = `「${MODES[mode]}」を記録中です。60秒かかります。終わるまで方式と重さは変えられません。`;
  };
  function done() {
    const R0 = rec.rows, n = names.length, d = R0.map((r) => r[1]).sort((a, b) => a - b), q = (p) => d[Math.floor((d.length - 1) * p)], all = d.reduce((a, b) => a + b, 0), pct = (f) => +(R0.filter(f).length / R0.length * 100).toFixed(1); let ch = 0;
    for (let i = 1; i < R0.length; i++) if (R0[i].slice(2, 2 + n).some((v, k) => Math.abs(v - R0[i - 1][k + 2]) > .02)) ch++;
    const late = { '60fps基準（20.8ms超）': pct((r) => r[1] > 1000 / 60 * 1.25), '30fps基準（41.7ms超）': pct((r) => r[1] > 1000 / 30 * 1.25), 'その時の目標fps基準': pct((r) => r[1] > r[2 + n] * 1.25) }, held = Math.round(R0.reduce((a, r) => a + (r[2 + n] > 25 ? r[1] : 0), 0) / all * 100);
    const sum = { 記録: '60秒・実際に描いたコマ', 方式: MODES[rec.mode], 足した重さ: LOADS[rec.extra], 描いたコマ数: R0.length, 平均fps: +(R0.length * 1000 / all).toFixed(1), コマ間隔ms: { 中央: q(.5), '95%': q(.95), '99%': q(.99) }, '遅れたコマの割合%': late, '30fpsを目標にした時間%': held, 歩いた距離m: +rec.m.toFixed(1), 一瞬で変わった回数: ch, 起動時の計測: samples.map((s) => +s.ms.toFixed(1)), 画面: `${canvas.width}×${canvas.height}`, 更新間隔ms: +refresh.toFixed(2), UA: navigator.userAgent };
    if (rec.mode === 'auto') { sum.調整の回数 = auto.log.length; sum.終わった時の状態 = auto.state; } window.AQ.result = { sum, rows: R0 }; const L = Object.values(late);
    stop(`平均${sum.平均fps}fps。遅れたコマは60fps基準で${L[0]}%、30fps基準で${L[1]}%${held ? `。この記録では${held}%の時間、30fpsを目標にしました` : ''}。`); $('#copy').hidden = false;
    $('#copy').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(sum, null, 1)); $('#out').textContent = '結果を写しました。'; } catch { $('#out').textContent = JSON.stringify(sum); } };
  }
  Object.assign(A, { samples, refresh, names, done }); Object.defineProperties(A, { auto: { get: () => auto, configurable: true }, V: { get: () => V, configurable: true } }); requestAnimationFrame((t) => { last = t; requestAnimationFrame(loop); });
}
