// 中庭の配置。原画の消失点・接地点から逆算した寸法（単位 m、原画の視点 = 原点）
import * as T from 'three';
import { Kit, at, M, rngOf } from './kit.js';
import { Flora } from './flora.js';
import { MASK, SUN } from './mats.js';
export const YAW = 28.2 * Math.PI / 180, EYE = 1.55;
const F = { left: at(-8.3, 0, 0, Math.PI / 2), back: at(0, 0, -15.5), gate: at(0, 0, -16), right: at(0, 0, -15.6), east: at(4.2, 0, 0, -Math.PI / 2), diag: at(0, 0, 0, YAW).multiply(at(0, 0, -3.1)) };
const DW = 0.8, AC = .11, AX = 2.68, ASP = 2.45, ARY = 1.33; // 額縁アーチ
export const diag = (s, y, d) => new T.Vector3(s, y, -d).applyMatrix4(at(0, 0, 0, YAW)); // 原画カメラ基準（右, 高さ, 奥）

function mask(k, solidsAO) {
  const c = document.createElement('canvas'), S = MASK.px; c.width = MASK.w * S; c.height = MASK.h * S; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
  const X = x => (x - MASK.x) * S, Z = z => (z - MASK.z) * S;
  const blob = (x, z, rx, rz, v, rot = 0) => { g.save(); g.translate(X(x), Z(z)); g.rotate(-rot); g.scale(rx * S, rz * S); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1), n = Math.round(v * 255); q.addColorStop(0, `rgb(${n},0,0)`); q.addColorStop(.55, `rgb(${n * .82 | 0},0,0)`); q.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
  // 木もれ日の密度（足もと→中景の斜めの帯→噴水まわり）
  const p = diag(.2, 0, 4.6); blob(p.x, p.z, 5.4, 2.3, .56, YAW);
  const q = diag(2.6, 0, 7.4); blob(q.x, q.z, 3.0, 1.25, .56, YAW + .1); const q2 = diag(-2.6, 0, 6.6); blob(q2.x, q2.z, 2.0, 1.0, .38, YAW);
  blob(-9.2, -6.2, 2.0, 4.2, .42); blob(3.6, -13, 1.6, 2.8, .30); blob(-7.4, -2.6, 2.2, 2.2, .34); blob(-2.6, -18.5, 2.6, 1.3, .40); blob(-4.4, -23, 2.4, 1.5, .5);
  const t = diag(-1, 0, -2.6); blob(t.x, t.z, 6, 3.2, .6, YAW); blob(-9.3, -11.6, 1.5, 2.0, .30); blob(-6.2, -16.4, 2.2, 1.0, .4);
  // 接地の影（緑）
  g.filter = 'blur(5px)'; g.strokeStyle = g.fillStyle = 'rgb(0,235,0)'; g.lineCap = 'round';
  for (const s of solidsAO) { g.lineWidth = s[4] * 2 * S * 1.1 + 3; g.beginPath(); g.moveTo(X(s[0]), Z(s[1])); g.lineTo(X(s[2]) + .01, Z(s[3])); g.stroke(); }
  const x = new T.CanvasTexture(c); x.wrapS = x.wrapT = T.ClampToEdgeWrapping; x.generateMipmaps = false; x.minFilter = T.LinearFilter; return x;
}

export function buildCourt(lite) {
  const k = new Kit(), f = new Flora(lite), r = rngOf(4401), S = k.solids, V = (x, y, z) => new T.Vector3(x, y, z);
  const circ = (x, z, R) => S.push([x, z, x, z, R]), Y0 = ['#d6e8a6', '#b9d592'];
  const under = (y0, y1, d = .30) => (x, y) => 1 - d * T.MathUtils.smoothstep(y, y0, y1); // 軒下を沈める
  const wash = (x, y) => .94 + .06 * T.MathUtils.smoothstep(y, 0, .9);

  // ── 石畳 ──
  { const g = new T.PlaneGeometry(26, 34, 1, 1); g.rotateX(-Math.PI / 2); g.translate(-3, 0, -8); k.add('flag', g); 
    const s = new T.PlaneGeometry(44, 72); s.rotateX(-Math.PI / 2); s.translate(-10, -.012, -61); k.add('flag', s, { color: '#f7f0e4' }); }

  // ── 左の館（正面 +x） ──
  const L = k; k.in(F.left, () => {
    const arches = [[-.6, 1], [1.75, 1], [3.75, .62], [5.75, 1], [8.0, .72]], H = 7.1;
    const ops = arches.map(([x, w]) => ({ x, y: 0, w: w * 2, h: 2.1 + w, arch: w })), ups = [[.6, 4.75], [4.7, 4.75], [8.3, 4.75]];
    for (const [x, y] of ups) ops.push({ x, y, w: .92, h: 1.3 });
    k.wall('ashlar', -2, 10.9, H, .55, ops, { shade: (x, y) => under(6.2, 7.1, .26)(x, y) * wash(x, y) });
    k.wall('ashlar', -2, 10.9, 3.4, .3, [{ x: 5.62, y: 1.0, w: .95, h: 1.35 }, { x: 8.0, y: 0, w: 1.0, h: 2.45, arch: .5 }, { x: 1.75, y: 1.0, w: .95, h: 1.35 }], { m: at(0, 0, -.62), color: '#f4e9d6', shade: under(2.3, 3.4, .22) });
    k.box('ashlar', 12.9, .2, .4, 4.45, 3.3, -.6, { c: 0, color: '#cbb796' });
    k.in(at(0, 0, -.62), () => { k.window(5.62, 1.0, .95, 1.35, { shutters: 1, sw: .40, planter: 1, recess: .12 }); k.window(1.75, 1.0, .95, 1.35, { shutters: 1, sw: .40, planter: 1, recess: .12 }); });
    for (const [x, y] of ups) k.window(x, y, .92, 1.3, { shutters: 1, sw: .5, planter: 1 });
    // 扉
    k.in(at(8.0, 0, -.72), () => {
      const s = new T.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(.5, 1.95); s.absarc(0, 1.95, .5, 0, Math.PI, false); s.closePath(); k.add('wood', new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), { color: '#b57440' });
      for (let i = 0; i < 6; i++) { const x = -.415 + i * .166, h = 1.95 + Math.sqrt(Math.max(0, .23 - x * x)) - .02; k.box('wood', .155, h, .03, x, .01, .065, { color: '#c98750', tone: .12, c: .008 }); }
      for (const y of [.42, 1.72]) k.box('plain', .8, .045, .014, .04, y, .088, { color: '#3a3431', c: .004 }); k.add('plain', new T.TorusGeometry(.07, .013, 6, 16), { m: at(-.27, 1.12, .1), color: '#33302f' }); k.box('plain', .07, .2, .012, -.27, 1.05, .086, { color: '#33302f', c: .003 });
      k.arch(0, 1.95, .5, .5, .17, .16, .1, 9); for (const s2 of [-1, 1]) for (let i = 0; i < 5; i++) k.box('trim', .17, .384, .16, s2 * .585, i * .39, .1, { tone: .05 });
      k.box('trim', 1.5, .09, .6, 0, 0, .35, { c: .02 });
    });
    for (const [x, w] of arches) k.arch(x, 2.1, w, w, .24, .12, .012, w > .8 ? 13 : 9, { key: 1 });
    // 付け柱
    const col = (x, w = .5) => { k.box('trim', w + .10, .34, .34, x, 0, .10, { c: .025 }); k.box('trim', w + .04, .09, .30, x, .34, .09, { c: .03 }); k.lathe('trim', [[.0, 0], [.225, 0], [.215, .8], [.2, 1.5], [.0, 1.5]], x, .42, .06, { seg: 20 }); k.lathe('trim', [[.2, 0], [.25, .03], [.2, .06], [.2, .10], [.29, .2], [.29, .22]], x, 1.86, .06, { seg: 20 }); k.box('trim', w + .10, .12, .36, x, 2.02, .09, { c: .02 }); };
    for (const x of [.58, 2.95, 4.56, 7.02, 9.08]) col(x, .5);
    k.box('trim', 12.9, .15, .14, 4.45, 3.95, .03, { c: .03 }); k.box('trim', 13, .2, .1, 4.45, 0, .02, { c: .03 });
    for (let i = 0; i < 17; i++) k.box('trim', i % 2 ? .5 : .34, .405, .09, 10.9 - (i % 2 ? .25 : .17), i * .41 + .01, .0, { tone: .05 });
    // 雨どい
    k.tube('plain', [[10.72, 6.8, .3], [10.72, 6.55, .1], [10.72, 6.2, .08], [10.72, .1, .08]], .045, { color: '#4c5a70', n: 16 });
    // 石のベンチ
    k.box('trim', 1.75, .1, .46, 5.75, .45, .62, { c: .025 }); for (const s of [-.6, .6]) { k.box('trim', .22, .32, .34, 5.75 + s, .13, .62, { c: .05 }); k.box('trim', .30, .13, .4, 5.75 + s, 0, .62, { c: .03 }); }
    k.wallSolid(-2, -.1, 10.9, -.1, .2); k.wallSolid(4.9, .62, 6.6, .62, .22); k.wallSolid(10.9, 0, 10.9, -6, .2);
  });
  k.wall('ashlar', -14, -8.3, 7.1, .4, [], { m: at(0, 0, -10.9, Math.PI).multiply(at(22.3, 0, 0)), shade: under(6.2, 7.1) }); // 北の妻壁
  k.hip(-14.4, -8.3, -10.9, 2, 7.25, 4.2, { over: .42 });
  for (const [y, R] of [[7.13, .06]]) k.tube('plain', [[-7.86, y, 2], [-7.86, y, -11.3]], R, { color: '#5a6b86', n: 2 });

  // ── 奥の館と裏の壁 ──
  k.in(F.back, () => {
    k.wall('ashlar', -14, -5.5, 5.4, .4, [{ x: -6.5, y: 4.0, w: .62, h: .86 }], { shade: (x, y) => under(4.6, 5.4, .25)(x, y) * wash(x, y) }); k.window(-6.5, 4.0, .62, .86, { rows: 3 });
    for (let i = 0; i < 13; i++) k.box('trim', i % 2 ? .46 : .3, .405, .09, -5.5 - (i % 2 ? .23 : .15), i * .41 + .01, 0, { tone: .05 });
    k.box('trim', 8.5, .22, .1, -9.7, 0, .02, { c: .03 }); k.tube('plain', [[-5.72, 5.2, .3], [-5.72, 4.95, .1], [-5.72, 4.6, .08], [-5.72, .1, .08]], .042, { color: '#4c5a70', n: 16 });
    k.wallSolid(-14, -.1, -5.4, -.1, .2);
  });
  k.in(at(-10.7, 0, 0, Math.PI / 2), () => { k.wall('ashlar', 10.7, 15.6, 3.7, .35, [], { shade: wash }); k.box('trim', 4.9, .14, .56, 13.2, 3.7, -.17, { c: .04 }); k.wallSolid(10.7, -.1, 15.6, -.1, .2); }); f.vine(k, at(-10.7, 0, 0, Math.PI / 2), 13.2, 1.4, 3, { stems: 4, fl: 'white2', fr: .1, fs: 1.6 });
  k.in(at(-5.5, 0, 0, Math.PI / 2), () => { k.wall('ashlar', 15.5, 22, 5.4, .4, [], { shade: under(4.6, 5.4, .25) }); });
  { const [A, B] = k.hip(-14, -5.5, -22, -15.5, 5.5, 2.6, { over: .35, color: '#c08a66', inset: 2.4 });
    k.lathe('plain', [[.0, 0], [.13, 0], [.06, .16], [.05, .4], [.13, .5], [.17, .6], [.08, .7], [.03, .95], [0, .98]], B[0], B[1], B[2], { color: '#6d7c96', seg: 14 });
    k.box('ashlar', .85, 2.1, .7, -9.1, 7.5, -17.9, { c: .02 }); k.box('trim', 1.05, .14, .9, -9.1, 9.35, -17.9, { c: .03 }); k.box('trim', .95, .12, .8, -9.1, 9.6, -17.9, { c: .03 }); for (const s of [-.2, .2]) k.lathe('plain', [[.11, 0], [.09, .32], [.0, .32]], -9.1 + s, 9.7, -17.9, { color: '#c98f6b', seg: 10 }); }

  // ── 門 ──
  k.in(F.gate, () => {
    const cx = -3.05, w = 1.12;
    k.wall('ashlar', -5.5, -1.5, 4.0, .9, [{ x: cx, y: 0, w: w * 2, h: 2.3 + w, arch: w }], { shade: (x, y) => under(3.5, 4, .15)(x, y) * wash(x, y) });
    k.arch(cx, 2.3, w, w, .34, .16, .02, 15, { key: 1 }); k.arch(cx, 2.3, w + .34, w + .34, .07, .24, .02, 25); k.arch(cx, 2.3, w, w, .3, .14, -.9, 13);
    for (const s of [-1, 1]) for (const z of [.02, -.9]) { for (let i = 0; i < 5; i++) k.box('trim', .36, .40, .2, cx + s * (w + .17), .2 + i * .405, z, { tone: .05, c: .015 }); k.box('trim', .46, .22, .28, cx + s * (w + .17), 0, z, { c: .03 }); k.box('trim', .48, .13, .3, cx + s * (w + .17), 2.2, z, { c: .03 }); }
    k.box('trim', 4.0, .14, 1.12, -3.5, 3.94, -.45, { c: .03 });
    k.roof([-5.5, 4.08, .25], [-1.5, 4.08, .25], [-1.5, 4.86, -.45], [-5.5, 4.86, -.45]); k.roof([-1.5, 4.08, -1.15], [-5.5, 4.08, -1.15], [-5.5, 4.86, -.45], [-1.5, 4.86, -.45]); k.ridge([-5.5, 4.88, -.45], [-1.5, 4.88, -.45], { color: '#66789a' });
    // 破風と百合の浮き彫り
    const g = new T.Shape(); g.moveTo(-.92, 0); g.lineTo(.92, 0); g.lineTo(.92, .1); g.lineTo(0, .82); g.lineTo(-.92, .1); g.closePath(); k.add('trim', new T.ExtrudeGeometry(g, { depth: .5, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 1 }), { m: at(cx, 3.98, -.24) });
    for (const s of [-1, 1]) k.box('trim', 1.22, .1, .62, cx + s * .48, 4.47, -.02, { rz: -s * .665, c: .02 });
    const p = new T.Shape(); p.moveTo(0, .36); p.bezierCurveTo(.11, .2, .07, .05, .03, -.02); p.lineTo(.09, -.03); p.bezierCurveTo(.12, .1, .27, .12, .25, -.03); p.bezierCurveTo(.23, .03, .16, .02, .13, -.07); p.lineTo(.05, -.07); p.lineTo(.08, -.2); p.lineTo(0, -.15); p.lineTo(-.08, -.2); p.lineTo(-.05, -.07); p.lineTo(-.13, -.07); p.bezierCurveTo(-.16, .02, -.23, .03, -.25, -.03); p.bezierCurveTo(-.27, .12, -.12, .1, -.09, -.03); p.lineTo(-.03, -.02); p.bezierCurveTo(-.07, .05, -.11, .2, 0, .36);
    k.add('trim', new T.ExtrudeGeometry(p, { depth: .04, bevelEnabled: true, bevelSize: .008, bevelThickness: .014, bevelSegments: 1 }), { m: at(cx, 4.26, .27, 0, 0, 0, .95), color: '#fff2da' });
    k.wallSolid(-5.6, -.45, cx - w - .1, -.45, .42); k.wallSolid(cx + w + .1, -.45, -1.4, -.45, .42);
  });

  // ── 右の館 ──
  k.in(F.right, () => {
    k.wall('ashlar', -1.5, 7.5, 5.0, .4, [{ x: .72, y: 1.42, w: .85, h: 1.35 }, { x: 4.6, y: 1.42, w: .85, h: 1.35 }], { shade: (x, y) => under(4.2, 5, .25)(x, y) * wash(x, y) });
    k.window(.72, 1.42, .85, 1.35); k.window(4.6, 1.42, .85, 1.35); k.box('trim', 9, .22, .1, 3, 0, .02, { c: .03 });
    for (let i = 0; i < 12; i++) k.box('trim', i % 2 ? .46 : .3, .405, .09, -1.5 + (i % 2 ? .23 : .15), i * .41 + .01, 0, { tone: .05 });
    // 屋根窓
    for (const x of [.72, 4.6]) { k.wall('trim', x - .72, x + .72, 1.75, .1, [{ x, y: .35, w: .72, h: 1.15 }], { m: at(0, 4.62, .09) }); k.in(at(0, 4.62, .09), () => { k.window(x, .35, .72, 1.15, { recess: .1, frame: 0 }); k.box('trim', 1.5, .1, .24, x, .22, .05, { c: .02 }); for (const s of [-1, 1]) k.box('trim', .2, 1.42, .1, x + s * .55, .34, .05, { c: .02 }); k.box('trim', 1.66, .13, .3, x, 1.72, .02, { c: .03 }); k.box('wood', 1.0, .19, .22, x, .1, .2, { color: '#9a6a3f' });
        const g = new T.Shape(); g.moveTo(-.76, 0); g.lineTo(.76, 0); g.lineTo(0, .5); g.closePath(); k.add('trim', new T.ExtrudeGeometry(g, { depth: .16, bevelEnabled: false }), { m: at(x, 1.85, -.08) }); for (const s of [-1, 1]) k.box('trim', 1.04, .09, .3, x + s * .42, 2.05, .02, { rz: -s * .582, c: .02 }); });
      k.box('ashlar', 1.36, 1.75, 2.3, x, 4.62, -1.32, { c: 0 }); k.roof([x + .82, 6.44, .12], [x + .82, 6.44, -3], [x, 7.02, -3], [x, 7.02, .12]); k.roof([x - .82, 6.44, -3], [x - .82, 6.44, .12], [x, 7.02, .12], [x, 7.02, -3]); }
    k.tube('plain', [[-1.3, 4.8, .3], [-1.3, 4.55, .1], [-1.3, 4.2, .08], [-1.3, .1, .08]], .042, { color: '#4c5a70', n: 16 });
    k.wallSolid(-1.5, -.1, 7.5, -.1, .2);
  });
  k.in(at(-1.5, 0, 0, -Math.PI / 2), () => k.wall('ashlar', -21.6, -15.6, 5, .4, [], { shade: under(4.2, 5) }));
  { const [A] = k.hip(-1.5, 7.5, -21.6, -15.6, 5.1, 4.1, { over: .36, color: '#c08a66', inset: 1.9 }); k.lathe('plain', [[0, 0], [.13, 0], [.06, .16], [.05, .3], [.12, .4], [.05, .55], [0, .75]], A[0], A[1], A[2], { color: '#6d7c96', seg: 12 }); }

  // ── 東の塀（ばらの壁） ──
  k.in(F.east, () => { k.wall('ashlar', -15.6, -5.6, 3.3, .4, [{ x: -8.0, y: .9, w: 1.1, h: 1.6, arch: .55 }], { shade: wash }); k.arch(-8, 1.95, .55, .55, .2, .1, .02, 9, { key: 1 }); k.box('trim', 1.5, .1, .3, -8, .8, .02, { c: .02 }); k.box('trim', 10.1, .14, .62, -10.6, 3.3, -.2, { c: .04 }); for (const x of [-12.9, -10.3]) k.box('trim', .5, 3.3, .14, x, 0, .05, { c: .03, uv: 'box' }); k.wallSolid(-15.6, -.1, -5.4, -.1, .2);
    k.wall('ashlar', -8.6, -7.4, 3, .1, [], { m: at(0, 0, -.42), color: '#d9c7a8' }); });

  // ── 額縁の大アーチ（斜めの回廊壁） ──
  k.ghost = true; k.in(F.diag, () => {
    const H = 4.55, sides = [[-5.35, .72], [5.1, .72]];
    k.wall('ashlar', -7.7, 6.9, H, DW, [{ x: AC, y: 0, w: AX * 2, h: ASP + ARY, arch: ARY }, ...sides.map(([x, w]) => ({ x, y: 0, w: w * 2, h: 2.2 + w, arch: w }))], { shade: wash });
    k.arch(AC, ASP, AX, ARY, .46, DW + .14, -DW / 2, 19, { key: 1 }); k.arch(AC, ASP, AX + .46, ARY + .46, .09, DW + .24, -DW / 2, 31);
    for (const [x, w] of sides) { k.arch(x, 2.2, w, w, .26, DW + .1, -DW / 2, 11, { key: 1 }); for (const s of [-1, 1]) { k.box('trim', .3, .14, DW + .14, x + s * (w + .13), 2.1, -DW / 2, { c: .03 }); k.box('trim', .28, .3, DW + .14, x + s * (w + .13), 0, -DW / 2, { c: .03 }); } }
    for (const s of [-1, 1]) { const x = AC + s * (AX + .25), P = (w, h, d, y, c = .025) => k.box('trim', w, h, d, x, y, -DW / 2, { c, tone: .02, color: h < .09 ? '#efdfc8' : '#ffffff' });
      P(.84, .52, DW + .42, 0, .03); P(.76, .10, DW + .34, .52, .045); P(.66, .07, DW + .24, .62, .03); P(.50, .43, DW + .12, .68, .012); P(.50, .47, DW + .12, 1.115, .012); P(.50, .42, DW + .12, 1.59, .012); P(.62, .07, DW + .24, 2.01, .03); P(.53, .16, DW + .15, 2.08, .012); P(.64, .07, DW + .26, 2.24, .03); P(.74, .07, DW + .36, 2.31, .03); P(.88, .11, DW + .48, 2.38, .035); }
    k.box('trim', 14.7, .16, DW + .26, -.4, H, -DW / 2, { c: .05 }); k.roof([-7.7, H + .16, .2], [6.9, H + .16, .2], [6.9, H + .62, -DW / 2], [-7.7, H + .62, -DW / 2]); k.roof([6.9, H + .16, -DW - .2], [-7.7, H + .16, -DW - .2], [-7.7, H + .62, -DW / 2], [6.9, H + .62, -DW / 2]); k.ridge([-7.7, H + .63, -DW / 2], [6.9, H + .63, -DW / 2], { color: '#66789a' });
    const e = -DW / 2; for (const [a, b] of [[-7.7, -6.07], [-4.63, AC - AX], [AC + AX, 4.38], [5.82, 6.9]]) k.wallSolid(a - (a < -7 ? 1 : -.42), e, b + (b > 6 ? 1 : -.42), e, .44);
  });

  k.ghost = false;
  // ── テラス（原画の手前側） ──
  k.in(F.diag, () => {
    for (let i = 0; i < 42; i++) { const x = -8.2 + i * .38; k.lathe('trim', [[.07, 0], [.07, .05], [.045, .09], [.085, .26], [.05, .46], [.065, .52], [.065, .56]], x, .22, 8.6, { seg: 10 }); }
    k.box('trim', 16.2, .22, .3, -.4, 0, 8.6, { c: .03 }); k.box('trim', 16.2, .13, .34, -.4, .78, 8.6, { c: .04 }); for (const x of [-8.4, -3.1, 2.3, 7.6]) { k.box('trim', .46, 1.02, .46, x, 0, 8.6, { c: .03 }); k.box('trim', .58, .1, .58, x, 1.02, 8.6, { c: .04 }); k.lathe('trim', [[.0, 0], [.12, 0], [.08, .08], [.24, .3], [.27, .42], [.22, .42], [0, .36]], x, 1.12, 8.6, { seg: 16 }); }
    for (const s of [-1, 1]) { k.in(at(s * 7.6 - .4 * (s > 0 ? 0 : 1), 0, 0, -s * Math.PI / 2), () => { k.wall('ashlar', s > 0 ? 0 : -8.8, s > 0 ? 8.8 : 0, 1.5, .3); k.box('trim', 8.9, .12, .42, s * 4.4, 1.5, -.15, { c: .04 }); }); }
    k.wallSolid(-9, 8.6, 9, 8.6, .3); k.wallSolid(-8, 0, -8, 9, .3); k.wallSolid(7.6, 0, 7.6, 9, .3);
    k.box('trim', 1.75, .1, .46, 3.6, .45, 5.4, { c: .025, ry: -.5 }); for (const s of [-.6, .6]) k.box('trim', .28, .45, .38, 3.6 + s * .88, 0, 5.4 + s * .48, { c: .04, ry: -.5 }); k.wallSolid(3.1, 5.1, 4.1, 5.7, .26);
  });

  // ── 藤棚 ──
  const PX = -5, PZ = [-2.35, -5.73, -9.43, -12.65], wd = '#b98f6a', wd2 = '#a57c58';
  for (const [i, z] of PZ.entries()) {
    k.box('trim', .52, .52, .52, PX, 0, z, { c: .025 }); k.box('trim', .44, .06, .44, PX, .52, z, { c: .02 }); k.box('wood', .3, .12, .3, PX, .58, z, { color: wd, c: .02 }); k.box('wood', .23, 1.9, .23, PX, .7, z, { color: wd, c: .02 }); k.box('wood', .31, .12, .31, PX, 2.42, z, { color: wd2, c: .025 });
    const br = (dx, dz) => { const c = []; for (let q = 0; q <= 6; q++) { const a = q / 6 * Math.PI / 2; c.push([PX + dx * (.12 + .78 * (1 - Math.cos(a))), 1.72 + .86 * Math.sin(a), z + dz * (.12 + .78 * (1 - Math.cos(a)))]); } k.tube('wood', c, .066, { color: wd2, k: 5, n: 8 }); };
    br(0, 1); br(0, -1); br(-1, 0); if (i !== 1) circ(PX, z, .3);
    if (z > -10.9) k.box('trim', .22, .3, .22, -8.12, 2.28, z, { c: .03 }); else { k.box('trim', .46, .5, .46, -8.12, 0, z, { c: .025 }); k.box('wood', .2, 2.05, .2, -8.12, .5, z, { color: wd, c: .02 }); circ(-8.12, z, .27); }
  }
  k.box('wood', .17, .22, 12.4, PX, 2.54, -7.75, { color: wd }); k.box('wood', .15, .2, 12.4, -8.12, 2.56, -7.75, { color: wd });
  for (let z = -1.9; z > -13.9; z -= .78) { k.box('wood', 3.85, .16, .10, -6.45, 2.75, z, { color: wd2, tone: .1 }); }
  for (const x of [-5.7, -6.5, -7.3]) k.box('wood', .07, .07, 12.2, x, 2.92, -7.75, { color: wd, c: .008 });

  // ── 噴水 ──
  const FX = .95, FZ = -11.1;
  k.in(at(FX, 0, FZ), () => {
    k.lathe('trim', [[0, 0], [2.2, 0], [2.2, .13], [2.16, .16], [0, .16]], 0, 0, 0, { seg: 40 });
    const n = 14; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a0 = (i + j * .5) / n * 6.2832 + .006, a1 = (i + 1 + j * .5) / n * 6.2832 - .006, s = new T.Shape(); s.absarc(0, 0, 1.62, a0, a1, false); s.absarc(0, 0, 1.36, a1, a0, true); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .235, bevelEnabled: true, bevelSize: .01, bevelThickness: .01, bevelSegments: 1, curveSegments: 4 }); g.rotateX(-Math.PI / 2); g.translate(0, .17 + j * .26, 0); k.add('trim', g, { tone: .06 }); }
    for (let i = 0; i < 12; i++) { const s = new T.Shape(), a0 = i / 12 * 6.2832 + .004, a1 = (i + 1) / 12 * 6.2832 - .004; s.absarc(0, 0, 1.70, a0, a1, false); s.absarc(0, 0, 1.30, a1, a0, true); s.closePath(); const g = new T.ExtrudeGeometry(s, { depth: .09, bevelEnabled: true, bevelSize: .022, bevelThickness: .022, bevelSegments: 2, curveSegments: 5 }); g.rotateX(-Math.PI / 2); g.translate(0, .72, 0); k.add('trim', g, { tone: .04, color: '#fff6e6' }); }
    k.lathe('trim', [[1.36, .2], [1.36, .75]], 0, 0, 0, { seg: 32, color: '#9fc0cf' });
    k.lathe('trim', [[0, .2], [.36, .2], [.36, .60], [.30, .65], [.33, .70], [.24, .76], [.18, .85], [.16, .92], [.2, .97], [.26, 1.00], [.44, 1.06], [.57, 1.14], [.60, 1.19], [.62, 1.22], [.60, 1.26], [.55, 1.26], [.50, 1.20], [.2, 1.13], [.08, 1.13], [.07, 1.29], [.10, 1.33], [.05, 1.39], [0, 1.39]], 0, 0, 0, { seg: 32 });
  });
  circ(FX, FZ, 2.22);

  // ── 卓と椅子 ──
  k.in(at(-6.45, 0, -9.35, YAW), () => {
    for (let i = -4; i <= 4; i++) { const w = Math.sqrt(.56 * .56 - (i * .122) ** 2) * 2; k.box('wood', w, .035, .116, 0, .72, i * .122, { color: '#cf9c6c', tone: .08, c: .006 }); }
    for (const s of [-1, 1]) for (const z of [-.24, .24]) k.box('wood', .055, .96, .05, 0, -.13, z + s * .03, { color: '#b07c50', rz: s * .72, c: .006 }); k.box('wood', .05, .05, .6, 0, .34, 0, { color: '#b07c50' });
    for (const s of [-1, 1]) k.in(at(s * .80, 0, s * -.05, -s * Math.PI / 2 + .15 * s), () => {
      for (let i = 0; i < 5; i++) k.box('wood', .46, .025, .078, 0, .44, -.19 + i * .092, { color: '#cf9c6c', tone: .08, c: .005 });
      for (const x of [-.21, .21]) { k.box('wood', .035, .98, .045, x, .0, -.12, { color: '#b07c50', rx: -.30, c: .005 }); k.box('wood', .035, .58, .045, x * .86, -.02, 0, { color: '#b07c50', rx: .74, c: .005 }); }
      for (let i = 0; i < 5; i++) k.box('wood', .05, .36, .018, -.14 + i * .07, .56, -.285, { color: '#cf9c6c', rx: -.24, c: .004 }); k.box('wood', .5, .07, .03, 0, .92, -.335, { color: '#c08c5c', rx: -.24, c: .008 }); });
    k.lathe('plain', [[0, 0], [.07, 0], [.095, .1], [.075, .17], [.085, .19], [.07, .19], [0, .17]], 0, .755, 0, { color: '#f3efe8', seg: 16 }); f.bush(-6.45, 1.03, -9.35, .16, .12, .16, { n: 50, s: .6, fl: [['violet', 60, .9]] });
  });
  circ(-6.45, -9.35, .5); for (const s of [-1, 1]) circ(-6.45 + s * .80 * Math.cos(YAW), -9.35 - s * .80 * Math.sin(YAW), .18);

  // ── 鉢・植え込み ──
  const pot = (x, z, s, kind = 'lav') => { k.lathe('plain', [[0, 0], [.21, 0], [.25, .05], [.33, .24], [.35, .36], [.31, .47], [.30, .50], [.36, .52], [.37, .58], [.34, .60], [.31, .56], [0, .54]], x, 0, z, { color: '#e6b094', seg: 24, tone: .05, shade: (a, y) => .9 + .1 * Math.sin(y * 60) * .15 + .08 * (y > .5 * s) }); if (kind === 'lav') f.lavender(x, .5 * s, z, .55 * s, 130, 1.05 * s); else f.bush(x, .72 * s, z, .42 * s, .34 * s, .42 * s, { fl: [[kind, 40, 1.1]] }); circ(x, z, .36 * s); };
  pot(-6.6, -3.9, .86); pot(-5.05, -15.0, .82); pot(-1.0, -15.0, .82); pot(-7.86, -10.45, .7, 'white2'); pot(-7.75, -1.4, 1, 'violet'); pot(3.3, -7.5, .9);
  for (const [s, d, kd] of [[-2.9, -.2, 'lav'], [4.0, 1.0, 'violet'], [-6.4, 1.6, 'white2']]) { const p = diag(s, 0, d); pot(p.x, p.z, .95, kd); }
  const trough = (x, z, w, d, h, ry = 0) => { const n = Math.round(w / .42); k.in(at(x, 0, z, ry), () => { for (let j = 0; j < 2; j++) for (const s of [-1, 1]) { for (let i = 0; i < n; i++) k.box('trim', w / n - .008, h / 2 - .006, .16, -w / 2 + w / n * (i + .5), h / 2 * j, s * (d / 2 - .08), { tone: .07 }); k.box('trim', .16, h / 2 - .006, d - .33, s * (w / 2 - .08), h / 2 * j, 0, { tone: .07 }); } k.box('plain', w - .3, .05, d - .3, 0, h - .1, 0, { color: '#6b4f3a', c: 0 }); k.wallSolid(-w / 2 + d / 2, 0, w / 2 - d / 2 + .001, 0, d / 2); }); };
  trough(PX + .02, PZ[1] + .02, 1.05, 1.05, .46, 0); f.bush(PX + .02, .60, PZ[1] + .22, .48, .34, .44, { n: 60, fl: [['hydr', lite ? 17 : 26, .78]] });
  trough(PX, -11.05, .7, 1.5, .34, 0); f.bush(PX, .62, -11.05, .38, .42, .66, { n: 60, fl: [['white', 110, 1.0]] });
  
  // 噴水ぎわの白い花
  { const p = diag(5.35, 0, 7.55); f.bush(p.x, .26, p.z, .5, .4, .42, { n: 40, s: 1.15, fl: [['white', 46, 1.35]] }); circ(p.x, p.z, .45); f.bush(-1.35, .12, -10.3, .24, .24, .4, { s: .9, fl: [['white2', 12, .9]] }); circ(-1.35, -10.3, .15); f.bush(2.9, .25, -13.1, .5, .42, .5, { fl: [['violet', 40, 1.1]] }); }
  // 窓辺の花
  const wb = (fr, x, y, w, kd) => { const p = V(x, y, .24).applyMatrix4(fr), al = Math.abs(fr.elements[0]) > .5; f.bush(p.x, p.y, p.z, al ? w : .2, .24, al ? .2 : w, { n: 62, s: .8, fl: [[kd, 70, .95]] }); };
  for (const x of [.6, 4.7, 8.3]) wb(F.left, x, 4.82, .62, 'white'); const inn = F.left.clone().multiply(at(0, 0, -.62)); for (const x of [5.62, 1.75]) wb(inn, x, 1.06, .6, 'white'); wb(F.right, .72, 4.96, .56, 'violet'); wb(F.right, 4.6, 4.96, .56, 'violet');

  // ── つる ──
  f.vine(k, F.back, -9.9, 1.9, 2.6, { stems: 5, fan: 1.7, thick: 1.5, gap: .1 }); f.vine(k, F.back, -7.35, 1.1, 1.7, { stems: 3 }); f.vine(k, F.back, -5.75, .7, 4.2, { stems: 2, fan: .3, dens: 1.2 });
  f.vine(k, F.right, -.5, 1.15, 3.3, { stems: 4, fan: .9, thick: 1.3 }); f.vine(k, F.right, 2.15, 1.0, 3.2, { stems: 3, fan: .8, fl: 'rose', fr: .22, fs: 1.9 });
  f.vine(k, F.gate, -5.0, .6, 2.6, { stems: 2, fan: .5 });
  f.vine(k, F.left, 4.02, .18, 3.3, { stems: 2, fan: .15, dens: 1.3 }); f.vine(k, F.left, 10.2, .4, 4.0, { stems: 2, fan: .4 }); f.vine(k, F.left, -.9, 1.1, 5, { stems: 3 });
  f.vine(k, F.east, -14.2, 2.0, 2.9, { stems: 4, fl: 'rose', fr: .2, fs: 1.7 }); f.vine(k, F.east, -11.6, 2.0, 2.9, { stems: 4, fl: 'rose', fr: .22, fs: 1.7 }); f.vine(k, F.east, -9.6, 1.2, 2.6, { stems: 3, fl: 'white2', fr: .3, fs: 1.7 });
  const back = F.diag.clone().multiply(at(0, 0, -DW, Math.PI)); f.vine(k, back, -3.95, .35, 3.6, { stems: 2, fan: .2, fl: 'white2', fr: .1, fs: 1.6 }); f.vine(k, back, 3.85, .35, 3.8, { stems: 2, fan: .2, fl: 'rose', fr: .15, fs: 1.7 }); f.vine(k, F.diag, 3.95, .35, 3.6, { stems: 2, fan: .2 });

  // ── 藤：幹 ──
  const twist = (x, z, h, R, tn, ph, rad) => { const p = []; for (let i = 0; i <= 18; i++) { const u = i / 18, a = ph + u * tn; p.push([x + Math.cos(a) * R * (1 + .25 * Math.sin(u * 9 + ph)), .25 + u * h, z + Math.sin(a) * R * (1 + .2 * Math.cos(u * 7))]); } k.tube('wood', p, rad, { taper: .7, n: 60, k: 7, color: '#a98463' }); return p; };
  for (const [i, z] of PZ.entries()) { const main = i === 1; for (let q = 0; q < (main ? 3 : 1); q++) { const pts = twist(PX, z, 2.6, .20, main ? 7 : 5, q * 2.1 + i, main ? .042 : .026); for (const p of pts) if (r() < (main ? .75 : .5)) f.face('ivy' + (r() * 2 | 0), V(p[0] + (r() - .5) * .16, p[1], p[2] + (r() - .5) * .16), V(p[0] - PX + (r() - .5) * .1, .1, p[2] - z + (r() - .5) * .1), .62 + r() * .3, '#ffffff'); } }
  for (let i = 0; i < 6; i++) { const x = PX - .2 - i * .55, p = []; for (let z = -2; z >= -13.6; z -= .8) p.push([x + (r() - .5) * .5, 2.98 + r() * .12, z]); k.tube('wood', p, .030, { color: '#a98463', k: 5 }); }

  // ── 藤：棚の花と葉 ──
  const q = lite ? .62 : 1;
  for (let z = -1.75; z > -13.95; z -= .135 / q) { // 表の花房のカーテン
    const wv = .5 + .5 * Math.sin(z * 2.35 + 1.2) * Math.sin(z * .9 + .4); if (r() > .02 + wv * 1.25) continue; const L = .34 + wv * .52 + r() * .2;
    f.raceme(PX + .14 + (r() - .38) * .52, 2.94 - r() * .22, z + (r() - .5) * .1, L, .95 + r() * .2);
  }
  for (let i = 0; i < 120 * q; i++) { const x = PX - .5 - r() * 2.9, z = -2 - r() * 11.8; f.raceme(x, 2.76 + r() * .1, z, .42 + r() * .42); }
  for (let i = 0; i < 34 * q; i++) f.raceme(PX - 3.2 * r() + .3, 2.85, -13.85 + (r() - .5) * .3, .45 + r() * .45);
  for (let i = 0; i < 40 * q; i++) f.raceme(PX - 3.2 * r() + .3, 2.85, -1.75 + (r() - .5) * .3, .45 + r() * .4);
  const Y = ['#fffbd0', '#f4f7c8', '#dcebb0', '#c3dba0'];
  for (let i = 0; i < 200 * q; i++) if (r() < .5 + .5 * Math.sin(i * 1.7)) f.sprig(PX + .42 + r() * .16, 2.80 + r() * .28, -1.7 - r() * 12.3, .7 + r() * .4, Y[r() * 4 | 0], 1.3);
  for (let i = 0; i < 760 * q; i++) { const e = r(), x = e < .5 ? PX + .35 - r() * .8 : PX - 3.2 * r(), z = -1.7 - r() * 12.3; if (r() > .62 + .5 * Math.sin(z * 2.1 + x) * Math.sin(z * .77 + 1)) continue; f.sprig(x, 2.95 + r() * .34 * (e < .5 ? 1.25 : 1) * (1 + .5 * Math.sin(z * 1.3)), z, .85 + r() * .5, Y[r() * 4 | 0], .9); }

  // ── 藤：額縁アーチから垂れる主役の房（右,高さ,奥） ──
  const hang = (s, y, d, L, w) => { const p = diag(s, y, d); f.raceme(p.x, p.y, p.z, L, w); }, leafAt = (s, y, d, n, R, z = 1) => { for (let i = 0; i < n * (lite ? .75 : 1); i++) { const p = diag(s + (r() - .5) * R * 2, y + (r() - .5) * R * .9, d + (r() - .5) * .4); f.sprig(p.x, p.y, p.z, (.62 + r() * .4) * z, Y[r() * 4 | 0], 1.1); } };
  const rim = (s) => ASP + ARY * Math.sqrt(Math.max(0, 1 - ((s - AC) / AX) ** 2));
  for (const [s, L] of [[-.62, .62], [-.48, .78], [-.34, .95], [-.22, 1.12], [-.10, 1.02], [.02, .86], [.14, .92], [.26, .66], [.36, .5], [.46, .55]]) hang(s, 3.86 + (r() - .5) * .08, 4.18 + (r() - .5) * .34, L, 1.02);
  for (const [s, L] of [[1.12, .52], [1.24, .74], [1.36, .60], [1.48, .44]]) hang(s, 3.82, 4.2 + r() * .2, L, 1);
  for (const [s, L] of [[-2.28, .52], [-2.16, .66], [-2.05, .76], [-1.94, .84], [-1.84, .72], [-1.74, .84], [-1.65, .66], [-1.56, .50], [-2.4, .45]]) hang(s, rim(s) + .22, 4.2 + (r() - .5) * .3, L, 1.02);
  leafAt(-1.95, 3.55, 4.15, 14, .5); leafAt(-1.1, 3.78, 4.15, 16, .35); leafAt(0, 3.98, 4.2, 22, .8); leafAt(.72, 3.75, 4.15, 7, .22, .9); leafAt(1.35, 3.95, 4.2, 9, .4); leafAt(1.95, 3.62, 4.15, 9, .28); leafAt(2.86, 2.95, 4.1, 5, .12, .8);
  for (let i = 0; i < 90 * q; i++) { const s = (r() - .5) * 13 - .4; const p = diag(s, 4.6 + r() * .35, 3.9 + (r() - .5) * .5); f.sprig(p.x, p.y, p.z, .9 + r() * .4, Y[r() * 4 | 0], .9); }
  for (let i = 0; i < 26 * q; i++) { const s = (r() < .5 ? -1 : 1) * (3 + r() * 2.8); const p = diag(s, 4.55, 4.1); f.raceme(p.x, p.y, p.z, .4 + r() * .5); }
  // 左の柱を登る幹と、足もとの若葉
  { const T1 = (a, R) => k.tube('wood', a.map(([s, y, d]) => diag(s, y, d)), R, { taper: .5, k: 7, n: 40, color: '#80603f' }); T1([[-2.75, .1, 3.0], [-2.95, .9, 2.98], [-2.80, 1.7, 2.96], [-2.92, 2.5, 2.94], [-2.62, 3.1, 2.95], [-2.2, 3.6, 2.95], [-1.4, 4.05, 2.96], [-.2, 4.35, 2.98]], .034); T1([[-2.85, .1, 3.0], [-2.7, 1.1, 2.97], [-2.95, 2.1, 2.95], [-2.75, 2.9, 2.94], [-2.95, 3.4, 2.95], [-3.4, 4.2, 2.98]], .024);
    const nn = V(0, 0, 1).transformDirection(F.diag); for (const [s, y, n, R] of [[-2.55, 2.95, 9, .2], [-2.72, 2.62, 7, .16], [-2.35, 3.35, 9, .22], [-2.9, 1.9, 5, .14], [-3.2, 3.6, 10, .35], [-1.6, 4.0, 14, .35], [-.9, 4.2, 12, .4], [-.3, 4.32, 8, .3], [-2.9, 1.4, 6, .16], [-2.8, 2.3, 7, .16], [-2.9, .9, 5, .15]]) for (let i = 0; i < n; i++) f.face('ivy' + (r() * 2 | 0), diag(s + (r() - .5) * 2 * R, y + (r() - .5) * 2 * R, 2.92 - r() * .1), nn.clone().add(V((r() - .5) * .9, r() * .5, (r() - .5) * .9)), .62 + r() * .3, '#ffffff');
    const p = diag(-2.15, 0, 3.35); for (let i = 0; i < 9; i++) f.sprig(p.x + (r() - .5) * .34, .08 + r() * .36, p.z + (r() - .5) * .3, .5 + r() * .25, Y0[i % 2], .8); }

  // ── 散った花びら ──
  for (let i = 0; i < 1500 * q; i++) { const e = r(); let x, z; if (e < .6) { x = PX + .2 + (r() + r() - 1) * 1.1; z = -1.8 - r() * 12.4; } else if (e < .8) { x = PX - r() * 3.1; z = -2 - r() * 11.6; } else { const p = diag((r() - .5) * 5.4, 0, 4.2 + (r() - .5) * 1.8); x = p.x; z = p.z; } if (Math.abs(x - PX) < .55 && Math.abs(z - PZ[1]) < .55) continue; f.put('petal', at(x, .006, z, r() * 6.28, 0, 0, .026 + r() * .022), r() < .5 ? '#b48be6' : '#d6b9f5', .12); }

  street(k, f, r, lite, circ);
  // ── まわりの木立 ──
  for (const [x, z, h, R, c] of [[-10.6, -25, 9.5, 2.6, '#b5d04e'], [-11.6, -30, 8.2, 2.2, '#c2d85a'], [.4, -25.5, 10.8, 2.8, '#c3da56'], [3.6, -30, 9.4, 2.4, '#b0cc4c'], [7.6, -11, 7.4, 2.4, '#bcd652'], [7.8, -6.5, 6.8, 2.2, '#a9c948'], [-17, -8, 9, 3, '#a4c44a'], [9.4, -14.5, 9.4, 2.7, '#b2cd50']]) f.tree(k, x, z, h, R, { c });
  f.cypress(-10.4, -23.6, 9.8); f.cypress(8.6, -1.5, 7);
  { const p = diag(-5.2, 0, -3.4); f.tree(k, p.x, p.z, 8.2, 3.3, { c: '#b9d352', tr: .26, n: 80, s: .9 }); circ(p.x, p.z, .42); }
  { const p = diag(9.6, 0, -1.6); f.tree(k, p.x, p.z, 7.4, 2.6, { c: '#b0cd4e' }); }
  for (let i = 0; i < 46; i++) { const p = diag(-13 + i * .6, 0, -11.2 - r() * 1.4); f.tree(k, p.x * 1, p.z, 1.5 + r() * 1.2, .9 + r() * .5, { n: 9, c: ['#8fb646', '#a8c84c', '#bdd55a'][r() * 3 | 0], tr: .03 }); }

  return { k, f, mask: mask(k, S), solids: S, fountain: V(FX, 0, FZ) };
}

// 門の先：右へ曲がる街路と、段々に霞む家並み・塔
function street(k, f, r, lite, circ) {
  const cx = (z) => { const t = Math.max(0, -z - 17), b = Math.max(0, t - 21); return -3.05 - .185 * t + .03 * b * b; }, V = (x, y, z) => new T.Vector3(x, y, z);
  const house = (x, z, ry, w, d, h, rh, o = {}) => k.in(at(x, 0, z, ry), () => {
    k.wall('ashlar', -w / 2, w / 2, h, .3, [], { color: o.c || '#fbf3e4', shade: (a, y) => 1 - .2 * T.MathUtils.smoothstep(y, h - .7, h) }); for (const s of [-1, 1]) k.in(at(s * w / 2, 0, -d / 2, s * Math.PI / 2), () => k.wall('ashlar', -d / 2, d / 2, h, .3, [], { color: o.c || '#fbf3e4' }));
    k.hip(-w / 2, w / 2, -d, 0, h + .1, rh, { over: .3, hips: 0, color: o.r || '#8b98b2' });
    const n = Math.max(1, Math.round(w / 2.3)); for (let i = 0; i < n; i++) for (const y of h > 4 ? [.95, 3.35] : [.95]) { const X = -w / 2 + w / n * (i + .5); if (y < 1 && i === (n >> 1)) { k.arch(X, 1.75, .5, .5, .16, .12, .02, 7); k.box('wood', .98, 1.75, .06, X, 0, .0, { color: '#8a5a35' }); const g = new T.CircleGeometry(.5, 10, 0, Math.PI); k.add('wood', g, { m: at(X, 1.75, .03), color: '#8a5a35' }); continue; }
      k.window(X, y, .8, 1.15, { recess: -.045, shutters: (i + (y > 1)) % 2 ? 1 : 0, sw: .36, rows: 3 }); const p = V(X, y + .04, .2).applyMatrix4(k.frame); if (!lite || i % 2) f.bush(p.x, p.y, p.z, .32, .17, .32, { n: 26, fl: [[r() < .5 ? 'white2' : 'violet', 16, 1.3]] }); }
    if (o.ch !== 0) k.box('ashlar', .6, 1.6, .6, w * .22, h + rh * .5, -d / 2, { c: .02 });
  });
  const seg = [[-20.5, 5.4, 4.9, 2.6], [-26.6, 5.8, 5.4, 3.0], [-33, 5.6, 4.8, 2.9], [-39.6, 6, 5.6, 3.2]];
  for (const [z, w, h, rh] of seg) { const s = cx(z - .5) - cx(z + .5); const a = Math.atan2(-s, 1); house(cx(z) - (z > -24 ? 3.1 : 2.5), z, Math.PI / 2 + a, w, 5, h, rh); f.lavender(cx(z) - 2.25, .02, z + 2.6, .7, 46); f.bush(cx(z) - 2.3, .15, z - 1.2, .28, .34, .7, { fl: [['violet', 40, 1.3]] }); }
  for (const [z, w, h, rh] of [[-31, 5.4, 4.8, 2.8], [-38.4, 5.6, 5.2, 3]]) { const s = cx(z - .5) - cx(z + .5); house(cx(z) + 4.2, z, -Math.PI / 2 + Math.atan2(-s, 1), w, 5, h, rh); }
  for (const z of [-20.5, -23.4, -26.2]) { f.bush(cx(z) + 3.1, .3, z, .7, .6, 1.0, { fl: [[z < -23 ? 'violet' : 'white2', 50, 1.5]] }); f.tree(k, cx(z) + 4.2, z - 1, 4.6 + r(), 1.5, { c: '#b9d352', n: 30 }); }
  // 突き当たりの家並みと塔
  house(-21, -84, .15, 8, 6, 4.4, 3.0, { c: '#f2eee6', r: '#93a0b8' }); house(-13, -88, -.1, 8, 6, 4.2, 2.8, { c: '#f2eee6' }); house(-29, -80, .3, 7, 6, 4.6, 3.0, { c: '#f2eee6' }); house(-25, -104, 0, 9, 6, 6.4, 3.6, { c: '#e9ebee' }); house(-14, -108, 0, 8, 6, 6.0, 3.6, { c: '#e9ebee' });
  k.lathe('ashlar', [[1.7, 0], [1.6, 8.6], [1.9, 8.9], [1.9, 9.7], [1.5, 9.7]], -21.6, 0, -112, { seg: 14, color: '#eceef2' }); k.lathe('plain', [[2.1, 0], [.9, 2.6], [.05, 5.6], [0, 5.6]], -21.6, 9.6, -112, { seg: 14, color: '#6b86b4' });
  for (let i = 0; i < 9; i++) if (i !== 1 && i !== 2) f.tree(k, -28 + i * 5.2 + r() * 2, -92 - r() * 30, 7 + r() * 3, 2.6, { c: ['#a9c75a', '#b9d06a', '#9cbc58'][i % 3], n: 24 });
  // 歩ける範囲（門〜街角）
  const ln = (a, b) => k.solids.push([a[0], a[1], b[0], b[1], .2]); for (let z = -17; z > -44; z -= 3) { ln([cx(z) - 1.85, z], [cx(z - 3) - 1.85, z - 3]); ln([cx(z) + 2.4, z], [cx(z - 3) + 2.4, z - 3]); } ln([cx(-41) - 3, -41], [cx(-41) + 3, -41]);
}
