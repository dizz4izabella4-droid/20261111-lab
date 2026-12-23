// 境界の見え方：①地面に穴が開かないか（空を赤紫にして下向きで数える）②近中の切り替わりで絵が跳ねないか ③同じ瞬間の実画
import fs from 'node:fs'; import path from 'node:path'; import { serve, open, go } from './lib.mjs';
// 対照：fade=0（一瞬で差し替え）なら②が跳ね、区画の面を消せば①が穴を数える。効かない検査で合格にしないため
const V = { 溶け込みあり: '', 対照_一瞬で差し替え: '&tune=' + encodeURIComponent(JSON.stringify({ fade: 0.0001 })) };
const out = process.env.SHOTS || '/tmp/shots'; fs.mkdirSync(out, { recursive: true }); const res = {};
await Promise.all(Object.entries(V).map(async ([m, extra]) => {
  const sv = await serve({ mbps: 20, rtt: 60 }), { b, p, errors } = await open({ view: { width: 320, height: 180 } }); await go(p, sv.url + `index.html?measure&manual&vw=320&vh=180&mode=full${extra}`);
  res[m] = await p.evaluate(async () => {
    const g = ST.renderer.getContext(), W = 320, H = 180, buf = [new Uint8Array(W * H * 4), new Uint8Array(W * H * 4)], sky = ST.scene.children.find((o) => o.material?.isShaderMaterial), nap = (ms) => new Promise((r) => setTimeout(r, ms));
    const run = async (a, z, sp, hole) => { await ST.settle(a); let k = 0; ST.P.s = a; ST.P.yaw = z < a ? Math.PI : 0; ST.trip(sp); if (z < a) ST.S.auto.dir = -1; const jump = []; let holes = 0, n = 0; if (hole) { sky.visible = false; ST.renderer.setClearColor(0xff00ff, 1); }
      while (ST.S.auto && (z > a ? ST.P.s < z : ST.P.s > z)) { const w = performance.now(); ST.step(1 / 30); if (hole) { ST.camera.rotation.x = -0.75; ST.renderer.render(ST.scene, ST.camera); } g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, buf[k & 1]);
        const c = buf[k & 1], q = buf[1 - (k & 1)]; if (hole) for (let i = 0; i < c.length; i += 4) if (c[i] > 200 && c[i + 1] < 60 && c[i + 2] > 200) holes++; if (k > 45) { let d = 0; for (let i = 0; i < c.length; i += 4) d += Math.abs(c[i] - q[i]) + Math.abs(c[i + 1] - q[i + 1]) + Math.abs(c[i + 2] - q[i + 2]); jump.push(d / (W * H * 3)); } k++; n++; await nap(Math.max(0, 33 - (performance.now() - w))); }
      let ctl = 0; if (hole) { const vis = ST.scene.children.filter((o) => o.isMesh && o.visible && o !== sky); vis.forEach((o) => (o.visible = false)); ST.renderer.render(ST.scene, ST.camera); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, buf[0]); for (let i = 0; i < W * H * 4; i += 4) if (buf[0][i] > 200 && buf[0][i + 1] < 60 && buf[0][i + 2] > 200) ctl++; vis.forEach((o) => (o.visible = true)); ST.renderer.setClearColor(0, 1); }
      ST.S.auto = null; sky.visible = true; jump.sort((a, b) => a - b); return { コマ: n, ...(hole ? { 穴の画素: holes, 対照_面を消したときの画素: ctl } : {}), 隣のコマとの差: { 中央: +jump[jump.length >> 1].toFixed(2), 最大: +jump.at(-1).toFixed(2) } }; };
    // ②：立ち止まったまま、近の区画だけを中から近へ替える（歩く動きに紛れないように）
    const pop = async (at, back) => { await ST.settle(at); ST.P.yaw = 0; const c = ST.stream.ch[Math.floor(at / 32) + back]; c.wN = 0; ST.step(0); ST.step(0); const snap = (b) => g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, b); snap(buf[0]); let mx = 0, sum = 0; for (let k = 1; k <= 24; k++) { ST.step(1 / 30); snap(buf[k & 1]); let d = 0; for (let i = 0; i < W * H * 4; i++) d += Math.abs(buf[0][i] - buf[1][i]); d /= W * H * 3; mx = Math.max(mx, d); sum += d; } return { 一コマの最大変化: +mx.toFixed(2), 合計: +sum.toFixed(2) }; };
    const pops = { '次の区画_10m先': await pop(118, 1), '次の区画_25m先': await pop(103, 1), 足元の区画: await pop(112, 0) };
    return { 立ち止まって差し替え: pops, 行き: await run(90, 170, 8, false), 帰り: await run(170, 90, 8, false), 下向き行き: await run(90, 170, 8, true), 下向き帰り: await run(170, 90, 8, true) };
  }); res[m].errors = errors; await b.close(); sv.close(); }));
fs.writeFileSync('tests/seam.json', JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1));
// 走っている最中の同じ地点を、方式ごとに撮る
await Promise.all(['onsite', 'full'].map(async (m) => { const sv = await serve({ mbps: 20, rtt: 60 }), { b, p } = await open({ view: { width: 960, height: 540 } }); await go(p, sv.url + `index.html?measure&vw=960&vh=540&mode=${m}`);
  for (const tint of [0, 1]) { const im = await p.evaluate(async (tint) => { ST.setTint(!!tint); document.getElementById('start').hidden || ST.begin(); await ST.settle(60); ST.trip(12); const o = [], at = [129.5, 133, 161.5]; while (at.length) { await new Promise((r) => requestAnimationFrame(r)); if (ST.P.s >= at[0]) { at.shift(); o.push([+ST.P.s.toFixed(1), document.getElementById('view').toDataURL('image/png')]); } } ST.S.auto = null; return o; }, tint); im.forEach(([s, d], k) => { fs.writeFileSync(path.join(out, `run-${m}-${tint}-${k}.png`), Buffer.from(d.split(',')[1], 'base64')); console.log(m, tint, s); }); }
  await b.close(); sv.close(); }));
