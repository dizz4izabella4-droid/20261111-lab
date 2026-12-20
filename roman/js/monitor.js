import * as THREE from 'three';

// 360度モニター上の計器群（試作表示）。モニター球の内側に、視界の縁へ貼り付く計器パネルを置く。
// 実測値: 姿勢・速度ベクトル・角速度・G・位置・ブースト・最寄り障害物までの距離・FPS・イベントログ
// 飾り値: REACTOR / COOLANT / CPU / データ流（本物の計測ではなく、雰囲気用に揺らしている）

const G = '#7dffc8', GD = 'rgba(125,255,200,0.40)', AMB = '#ffc15a', AMBD = 'rgba(255,193,90,0.40)', RED = '#ff5a5a', CY = '#7fd3ff';
// [2026-12-13] 軽い画質（低・最軽量）とスマホでは文字を太くし、パネルを不透明にする（解像度が下がっても読めるように）。main.js が切り替える
export const MON = { bold: false };
const FONT = (px) => `${MON.bold ? 'bold ' : ''}${px}px "Share Tech Mono", ui-monospace, Menlo, monospace`;
const R = 2.0;
const D2R = Math.PI / 180;

function makePanel(scene, w, h, yawDeg, pitchDeg, angW, scale = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const pw = 2 * R * Math.tan(angW * D2R / 2), ph = pw * h / w;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.92 }));
  m.renderOrder = 0;
  const y = yawDeg * D2R, p = pitchDeg * D2R;
  scene.add(m);
  const P = { c, ctx: c.getContext('2d'), tex, w, h, mesh: m, yaw: yawDeg, pitch: pitchDeg };
  placePanel(P, 1, 1);
  return P;
}

// [2026-12-16] 本人「操縦席の表示左右の表示　欠けてるよね」。パネルは真横 ±33°（外側の端は ±43°）に固定で、
//   横の見える範囲がそれより狭い画面（縦横比が 1.3 より縦長：小さめの窓・タブレット・スマホの縦持ち）では左右の端が切れていた。
//   画面の縦横比に合わせ、全部のパネルの向きと大きさを同じ割合 k で中央へ寄せて縮める（16:9 などの横長では k=1 で今までどおり）。
function placePanel(P, k, s) {
  const m = P.mesh, y = P.yaw * k * D2R, p = P.pitch * D2R;
  m.position.set(Math.sin(y) * Math.cos(p) * R, Math.sin(p) * R, -Math.cos(y) * Math.cos(p) * R);
  m.lookAt(0, 0, 0); // 前面が中心（頭）を向く
  m.scale.setScalar(k * s);
  m.updateMatrixWorld(true);
}
const FIT_FOV = 66;      // 操縦席の視野のいちばん狭いとき（72°、アサルトフォームで −6°）。加速で広がる分は余裕になる
const FIT_MARGIN = 0.94; // 画面の端から 3% 内側に収める（頭の揺れの分）
const _c = new THREE.Vector3();

const pad = (v, n, d = 0) => (v < 0 ? '-' : ' ') + Math.abs(v).toFixed(d).padStart(n, '0');
const hexs = () => Math.floor(Math.random() * 65535).toString(16).toUpperCase().padStart(4, '0');

export class MonitorHud {
  constructor(scene) {
    this.t = 0; this.timer = 0;
    this.tl = makePanel(scene, 512, 400, -33, 17, 20);
    this.tr = makePanel(scene, 512, 400, 33, 17, 20);
    this.tape = makePanel(scene, 768, 96, 0, 29, 36);
    this.left = makePanel(scene, 256, 512, -33, -4, 10);
    this.right = makePanel(scene, 256, 512, 33, -4, 10);
    this.hist = { spd: [], g: [], bst: [] }; this.logs = []; this.stream = [];
    for (let i = 0; i < 14; i++) this.stream.push(`${hexs()} ${hexs()} ${hexs()}`);
    this.deco = { reactor: 98, cool: 41, cpu: 22 };
  }
  /** [2026-12-20] 起動の段階：全周の画面が点くまでは表示も出さない（写真で、暗いはずの段階に左右の表示が見えていた） */
  setShown(on) {
    on = !!on; if (this.shown === on) return; this.shown = on;
    for (const p of [this.tl, this.tr, this.tape]) p.mesh.visible = on;
    for (const p of [this.left, this.right]) p.mesh.visible = on && !this.minimal;
  }
  // 最小UI: 飛行データ・推進系は小さく薄く、TLM・LOGは隠す
  setMinimal(on) {
    this.minimal = !!on;
    for (const p of [this.tl, this.tr]) p.mesh.material.opacity = on ? 0.5 : 0.92;
    for (const p of [this.left, this.right]) p.mesh.visible = !on;
    this.layout();
  }
  get panels() { return [this.tl, this.tr, this.tape, this.left, this.right]; }
  layout() {
    const k = this.fitK || 1;
    for (const P of this.panels) placePanel(P, k, this.minimal && (P === this.tl || P === this.tr) ? 0.7 : 1);
  }
  /** [2026-12-16] 画面の縦横比（main.js が画面の大きさが変わるたびに渡す）に合わせて、左右のパネルが画面の外へはみ出さない割合 k を決める */
  fit(aspect) {
    if (!(aspect > 0)) return this.fitK || 1;
    const tanH = Math.tan(FIT_FOV * D2R / 2) * aspect * FIT_MARGIN;   // 縦は縦横比で変わらず、元の配置で収まっている（上の帯で 31°）ので、横だけ見る
    const fits = (k) => {
      for (const P of this.panels) {
        placePanel(P, k, 1);
        const g = P.mesh.geometry.parameters;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          _c.set(sx * g.width / 2, sy * g.height / 2, 0).applyMatrix4(P.mesh.matrixWorld);
          if (_c.z >= 0 || Math.abs(_c.x / -_c.z) > tanH) return false;
        }
      }
      return true;
    };
    let k = 1;
    if (!fits(1)) { let lo = 0.2, hi = 1; for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (fits(mid)) lo = mid; else hi = mid; } k = lo; }
    this.fitK = k; this.layout();
    return k;
  }
  log(text, kind = 'i') { this.logs.push({ t: this.t, text, kind }); if (this.logs.length > 40) this.logs.shift(); }

  update(dt, d) {
    this.t += dt; this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 1 / 12;
    const ms = d.form === 'ms', C = ms ? AMB : G, CD = ms ? AMBD : GD;
    const h = this.hist; h.spd.push(d.speed); h.g.push(d.g); h.bst.push(d.boost);
    for (const k in h) if (h[k].length > 90) h[k].shift();
    const dc = this.deco;
    dc.reactor = Math.min(100, Math.max(60, dc.reactor + (Math.random() - 0.5) * 0.8 - (d.boosting ? 0.35 : -0.2)));
    dc.cool = Math.min(99, Math.max(25, dc.cool + (d.boosting ? 0.9 : -0.35) + (Math.random() - 0.5) * 0.4));
    dc.cpu = Math.min(97, Math.max(8, dc.cpu + (Math.random() - 0.5) * 6 + (d.xf ? 4 : 0)));
    if (Math.random() < 0.4) { this.stream.push(`${hexs()} ${hexs()} ${hexs()}`); this.stream.shift(); }
    this.drawFlight(this.tl, d, C, CD);
    this.drawProp(this.tr, d, C, CD);
    this.drawTape(this.tape, d, C, CD);
    this.drawTelemetry(this.left, d, C, CD);
    this.drawLog(this.right, d, C, CD);
    for (const p of [this.tl, this.tr, this.tape, this.left, this.right]) p.tex.needsUpdate = true;
  }

  box(p, title, C, CD, right = '') {
    const { ctx, w, h } = p; ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,12,10,0.34)'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = CD; ctx.lineWidth = 2; ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.strokeStyle = C; ctx.lineWidth = 4;
    for (const [x, y, dx, dy] of [[2, 2, 1, 1], [w - 2, 2, -1, 1], [2, h - 2, 1, -1], [w - 2, h - 2, -1, -1]]) { ctx.beginPath(); ctx.moveTo(x, y + dy * 22); ctx.lineTo(x, y); ctx.lineTo(x + dx * 22, y); ctx.stroke(); }
    ctx.font = FONT(20); ctx.fillStyle = C; ctx.fillText(title, 14, 28);
    if (right) { ctx.textAlign = 'right'; ctx.fillStyle = CD; ctx.fillText(right, w - 14, 28); ctx.textAlign = 'left'; }
    ctx.fillStyle = CD; ctx.fillRect(10, 36, w - 20, 1);
  }
  bar(ctx, x, y, w, h, v, col, back) { ctx.strokeStyle = back; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x + 2, y + 2, Math.max(0, (w - 4) * Math.min(1, Math.max(0, v))), h - 4); }

  // ---- 左上: 飛行データ
  drawFlight(p, d, C, CD) {
    const { ctx } = p; this.box(p, 'FLT DATA', C, CD, d.form === 'ms' ? 'AF' : 'OF');
    ctx.font = FONT(21);
    const row = (x, y, k, v, col = C) => { ctx.fillStyle = CD; ctx.fillText(k, x, y); ctx.fillStyle = col; ctx.fillText(v, x + 62, y); };
    row(14, 66, 'HDG', `${d.hdg.toFixed(1).padStart(5, '0')}°`);
    row(14, 94, 'PIT', `${pad(d.pit, 4, 1)}°`);
    row(14, 122, 'ROL', `${pad(d.rol, 4, 1)}°`);
    row(14, 150, 'SPD', `${d.speed.toFixed(0).padStart(4, ' ')} m/s`);
    row(14, 178, 'AOA', `${pad(d.aoa, 4, 1)}°`, d.aoa > 25 ? AMB : C);
    row(14, 206, 'SLP', `${pad(d.slip, 4, 1)}°`);
    row(262, 66, 'P', `${pad(d.rates.x, 5, 1)}°/s`);
    row(262, 94, 'Y', `${pad(d.rates.y, 5, 1)}°/s`);
    row(262, 122, 'R', `${pad(d.rates.z, 5, 1)}°/s`);
    row(262, 150, 'GX', `${pad(d.gl.x, 3, 1)}`);
    row(262, 178, 'GY', `${pad(d.gl.y, 3, 1)}`, Math.abs(d.gl.y) > 6 ? AMB : C);
    row(262, 206, 'GZ', `${pad(d.gl.z, 3, 1)}`);
    // local velocity bars
    const axes = [['VX', d.lv.x], ['VY', d.lv.y], ['VZ', -d.lv.z]];
    axes.forEach(([k, v], i) => {
      const y = 240 + i * 30; ctx.fillStyle = CD; ctx.fillText(k, 14, y + 16);
      ctx.strokeStyle = CD; ctx.lineWidth = 1.5; ctx.strokeRect(62, y, 330, 20);
      ctx.fillStyle = C; const f = Math.max(-1, Math.min(1, v / 600)); ctx.fillRect(227 + (f < 0 ? f * 163 : 0), y + 2, Math.abs(f) * 163, 16);
      ctx.strokeStyle = C; ctx.beginPath(); ctx.moveTo(227, y - 3); ctx.lineTo(227, y + 23); ctx.stroke();
      ctx.fillStyle = C; ctx.textAlign = 'right'; ctx.fillText(`${pad(v, 3, 0)}`, 498, y + 17); ctx.textAlign = 'left';
    });
    ctx.fillStyle = CD; ctx.font = FONT(17);
    ctx.fillText(`POS ${pad(d.pos.x, 6, 0)} ${pad(d.pos.y, 6, 0)} ${pad(d.pos.z, 6, 0)}`, 14, 354);
    ctx.fillStyle = d.prox < 25 ? AMB : C; ctx.font = FONT(21);
    ctx.fillText(`PROX ${d.prox < 9000 ? d.prox.toFixed(1).padStart(7, ' ') + ' m' : '   ---'}`, 14, 384);
    ctx.fillStyle = CD; ctx.font = FONT(17); ctx.fillText(`T+${d.time.toFixed(1)}`, 330, 384);
  }

  // ---- 右上: 推進系
  drawProp(p, d, C, CD) {
    const { ctx } = p; this.box(p, 'PROPULSION', C, CD, d.drift ? 'FA OFF' : 'FA ON');
    ctx.font = FONT(20);
    ctx.fillStyle = CD; ctx.fillText('MAIN', 14, 66); this.bar(ctx, 80, 50, 300, 20, d.thrust, C, CD);
    ctx.fillStyle = C; ctx.fillText(`${String(Math.round(d.thrust * 100)).padStart(3, ' ')}%`, 392, 66);
    ctx.fillStyle = d.boostLock ? RED : CD; ctx.fillText('BOOST', 14, 98);
    // segmented boost gauge
    for (let i = 0; i < 20; i++) { ctx.fillStyle = i / 20 < d.boost ? (d.boostLock ? RED : C) : 'rgba(255,255,255,0.08)'; ctx.fillRect(80 + i * 15, 82, 12, 20); }
    ctx.fillStyle = d.boostLock ? RED : C; ctx.fillText(`${String(Math.round(d.boost * 100)).padStart(3, ' ')}%`, 392, 98);
    ctx.fillStyle = CD; ctx.fillText('Q.B.', 14, 130);
    ctx.fillStyle = d.qbReady ? C : AMB; ctx.fillText(d.form !== 'ms' ? 'N/A' : d.qbReady ? 'READY' : 'CHARGE', 80, 130);
    ctx.fillStyle = CD; ctx.fillText('KICK', 232, 130); ctx.fillStyle = d.kick ? '#fff' : CD; ctx.fillText(d.kick ? 'LOCK' : '----', 296, 130);
    // thrusters
    const th = d.thr; const names = ['FWD', 'AFT', 'UP ', 'DWN', 'LFT', 'RGT', 'R+ ', 'R- '];
    ctx.font = FONT(18);
    names.forEach((n, i) => {
      const col = i % 2, rw = Math.floor(i / 2), x = 14 + col * 248, y = 156 + rw * 30;
      ctx.fillStyle = CD; ctx.fillText(n, x, y + 15); this.bar(ctx, x + 50, y, 140, 18, th[i], C, CD);
      ctx.fillStyle = C; ctx.fillText(String(Math.round(th[i] * 100)).padStart(3, ' '), x + 196, y + 15);
    });
    const dc = this.deco; ctx.font = FONT(18);
    const g = (k, v, y, warnAt) => { ctx.fillStyle = CD; ctx.fillText(k, 14, y); this.bar(ctx, 130, y - 15, 250, 18, v / 100, v > warnAt ? AMB : C, CD); ctx.fillStyle = v > warnAt ? AMB : C; ctx.fillText(`${v.toFixed(1).padStart(5, ' ')}`, 392, y); };
    g('REACTOR', dc.reactor, 300, 101); g('COOLANT', dc.cool, 330, 80); g('CPU LOAD', dc.cpu, 360, 90);
    ctx.fillStyle = CD; ctx.fillText(`THR.OUT ${(Math.hypot(th[0], th[1]) * 8.4 + d.speed * 0.011).toFixed(2)} MN`, 14, 388);
  }

  // ---- 上: 方位テープ
  drawTape(p, d, C, CD) {
    const { ctx, w, h } = p; ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,12,10,0.30)'; ctx.fillRect(0, 22, w, 52);
    ctx.strokeStyle = CD; ctx.lineWidth = 1.5; ctx.strokeRect(1, 22, w - 2, 52);
    const ppd = 7.2, cx = w / 2; ctx.font = FONT(18);
    for (let a = Math.floor(d.hdg - 55); a <= d.hdg + 55; a++) {
      if (a % 5) continue; const x = cx + (a - d.hdg) * ppd; const big = a % 10 === 0; ctx.strokeStyle = big ? C : CD;
      ctx.beginPath(); ctx.moveTo(x, 74); ctx.lineTo(x, big ? 56 : 64); ctx.stroke();
      if (big) { const n = ((a % 360) + 360) % 360; const lab = n === 0 ? 'N' : n === 90 ? 'E' : n === 180 ? 'S' : n === 270 ? 'W' : String(n).padStart(3, '0'); ctx.fillStyle = lab.length === 1 ? '#fff' : C; ctx.textAlign = 'center'; ctx.fillText(lab, x, 50); }
    }
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(cx, 22); ctx.lineTo(cx - 8, 8); ctx.lineTo(cx + 8, 8); ctx.fill();
    ctx.font = FONT(17); ctx.fillStyle = C; ctx.fillText(`PIT ${pad(d.pit, 4, 1)}°`, 10, 16); ctx.textAlign = 'right'; ctx.fillText(`HDG ${d.hdg.toFixed(1).padStart(5, '0')}°`, w - 10, 16); ctx.textAlign = 'left';
  }

  // ---- 左端: 履歴グラフ
  drawTelemetry(p, d, C, CD) {
    const { ctx, w, h } = p; this.box(p, 'TLM', C, CD);
    const chart = (title, arr, y0, hh, max, col, cur) => {
      ctx.font = FONT(15); ctx.fillStyle = CD; ctx.fillText(title, 12, y0 + 12); ctx.fillStyle = col; ctx.textAlign = 'right'; ctx.fillText(cur, w - 12, y0 + 12); ctx.textAlign = 'left';
      ctx.strokeStyle = CD; ctx.lineWidth = 1; ctx.strokeRect(10, y0 + 20, w - 20, hh);
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(10, y0 + 20 + hh * i / 4); ctx.lineTo(w - 10, y0 + 20 + hh * i / 4); ctx.globalAlpha = 0.25; ctx.stroke(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
      arr.forEach((v, i) => { const x = 10 + (w - 20) * i / 89, y = y0 + 20 + hh - Math.min(1, v / max) * hh; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
    };
    chart('SPD', this.hist.spd, 46, 100, 1000, C, `${d.speed.toFixed(0)}`);
    chart('G', this.hist.g, 182, 100, 12, d.g > 6 ? AMB : C, d.g.toFixed(1));
    chart('BST', this.hist.bst, 318, 100, 1, d.boostLock ? RED : CY, `${Math.round(d.boost * 100)}%`);
    ctx.font = FONT(14); ctx.fillStyle = CD;
    this.stream.slice(-3).forEach((s, i) => ctx.fillText(s.slice(0, 14), 12, 452 + i * 18));
  }

  // ---- 右端: ログ + 性能
  drawLog(p, d, C, CD) {
    const { ctx, w, h } = p; this.box(p, 'LOG', C, CD);
    ctx.font = FONT(14);
    const n = 15, rows = this.logs.slice(-n);
    rows.forEach((l, i) => {
      const y = 62 + i * 21, age = this.t - l.t; ctx.globalAlpha = Math.max(0.35, 1 - age / 40);
      ctx.fillStyle = l.kind === 'w' ? RED : l.kind === 'k' ? '#fff' : l.kind === 'g' ? CY : C;
      ctx.fillText(`${(l.t % 1000).toFixed(0).padStart(3, '0')} ${l.text}`.slice(0, 20), 12, y);
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = CD; ctx.fillRect(10, 384, w - 20, 1);
    ctx.font = FONT(15);
    for (let i = 0; i < 6; i++) { ctx.fillStyle = CD; ctx.fillText(this.stream[this.stream.length - 1 - i].slice(0, 14), 12, 408 + i * 0); }
    ctx.fillStyle = C; ctx.font = FONT(15);
    ctx.fillText(`FPS ${String(Math.round(d.perf.fps)).padStart(3, ' ')}`, 12, 408);
    ctx.fillText(`${d.perf.ms.toFixed(1)} ms`, 12, 428);
    ctx.fillText(`DRW ${d.perf.calls}`, 12, 448);
    ctx.fillText(`TRI ${d.perf.tris > 9999 ? (d.perf.tris / 1000).toFixed(0) + 'k' : d.perf.tris}`, 12, 468);
    ctx.fillStyle = CD; ctx.fillText(this.stream[this.stream.length - 1].slice(0, 14), 12, 492);
  }
}
