// [2026-12-16] 撮影ツール：画面の文字・枠・計器（HUD）を書き出しのコマへ描き写す。本人「どちらもお願いします」（HUD と音）。
//   ゲームの HUD は HTML（div・文字・SVG の照準）で、WebGL の canvas とは別。VideoFrame(canvas) には入らないので、
//   書き出しのコマごとに、いま見えている HTML の部品を 2D の canvas へ描き直す（背景・枠・文字・SVG の線・中の canvas・画像）。
//   画面の大きさ（CSS の画素）→ 書き出しの大きさへ拡大して描くので、文字はぼやけない。
//   描かないもの：ゲームの canvas（#c）・タイトル・一時停止・手引き・タッチの操作・開発者の画面など（EXCLUDE）。
//   わかっている省略：::before／::after の飾り、回転（傾き）、ぼかし以外の影。CSS のアニメーションは実時間で進む。

const EXCLUDE_ID = new Set(['c', 'title', 'pause', 'help', 'perf', 'over', 'touch', 'tHint', 'kcfg', 'tune']);
const EXCLUDE_CLASS = ['dev-overlay', 'flog-overlay', 'tlog-root', 'cmf-overlay', 'rlog-backdrop'];
const SKIP_TAG = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'IFRAME', 'TEMPLATE', 'NOSCRIPT', 'BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);
const SVG_SHAPES = new Set(['path', 'line', 'polyline', 'polygon', 'circle', 'ellipse', 'rect']);

/** 影（text-shadow・drop-shadow）の最初の1つ：{ color, blur } */
export function parseShadow(s) {
  if (!s || s === 'none') return null;
  const col = s.match(/rgba?\([^)]*\)|#[0-9a-f]{3,8}/i); if (!col) return null;
  const rest = s.replace(col[0], ' ');
  const nums = (rest.match(/-?[\d.]+px/g) || []).map(parseFloat);
  return { color: col[0], blur: nums.length >= 3 ? nums[2] : nums.length === 1 ? nums[0] : 0, x: nums[0] || 0, y: nums[1] || 0 };
}
/** linear-gradient の向き（度）と色 */
export function parseGradient(s) {
  const m = s && s.match(/linear-gradient\((.*)\)/); if (!m) return null;
  const body = m[1]; let ang = 180;
  const a = body.match(/^\s*(-?[\d.]+)deg/); if (a) ang = +a[1];
  else { const t = body.match(/^\s*to ([a-z ]+),/); if (t) ang = { top: 0, right: 90, bottom: 180, left: 270 }[t[1].trim()] ?? 180; }
  const cols = []; const re = /(rgba?\([^)]*\))\s*([\d.]+%)?/g; let x;
  while ((x = re.exec(body))) cols.push({ c: x[1], p: x[2] != null ? parseFloat(x[2]) / 100 : null });
  if (!cols.length) return null;
  cols.forEach((c, i) => { if (c.p == null) c.p = cols.length === 1 ? 0 : i / (cols.length - 1); });
  return { ang, cols };
}
const transparent = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);

export function createHudRaster(win, doc) {
  const _range = doc.createRange();

  function excluded(el) {
    if (EXCLUDE_ID.has(el.id)) return true;
    const cl = el.classList; if (cl) for (const k of EXCLUDE_CLASS) if (cl.contains(k)) return true;
    return false;
  }

  function shadowOn(g, sh, k) { if (sh) { g.shadowColor = sh.color; g.shadowBlur = Math.max(0, sh.blur) * k; g.shadowOffsetX = sh.x * k; g.shadowOffsetY = sh.y * k; } else { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = 0; g.shadowOffsetY = 0; } }

  function boxOf(g, el, cs, r, k, alpha) {
    const rad = parseFloat(cs.borderTopLeftRadius) || 0;
    const path = () => { g.beginPath(); if (rad > 0 && g.roundRect) g.roundRect(r.left * k, r.top * k, r.width * k, r.height * k, Math.min(rad, r.width / 2, r.height / 2) * k); else g.rect(r.left * k, r.top * k, r.width * k, r.height * k); };
    const bg = cs.backgroundColor, gi = cs.backgroundImage;
    g.globalAlpha = alpha; shadowOn(g, null, k);
    if (!transparent(bg)) { g.fillStyle = bg; path(); g.fill(); }
    if (gi && gi !== 'none' && gi.includes('linear-gradient')) {
      const gr = parseGradient(gi);
      if (gr) {
        const a = (gr.ang - 90) * Math.PI / 180, cx = (r.left + r.width / 2) * k, cy = (r.top + r.height / 2) * k;
        const half = (Math.abs(r.width * Math.cos(a)) + Math.abs(r.height * Math.sin(a))) / 2 * k;
        const lg = g.createLinearGradient(cx - Math.cos(a) * half, cy - Math.sin(a) * half, cx + Math.cos(a) * half, cy + Math.sin(a) * half);
        for (const c of gr.cols) lg.addColorStop(Math.max(0, Math.min(1, c.p)), c.c);
        g.fillStyle = lg; path(); g.fill();
      }
    }
    const bw = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map((v) => parseFloat(v) || 0);
    const bs = [cs.borderTopStyle, cs.borderRightStyle, cs.borderBottomStyle, cs.borderLeftStyle];
    const bc = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor];
    if (bw.some((w, i) => w > 0 && bs[i] !== 'none' && bs[i] !== 'hidden' && !transparent(bc[i]))) {
      const same = bw.every((w) => w === bw[0]) && bc.every((c) => c === bc[0]) && bs.every((s) => s === bs[0]);
      if (same) {
        g.strokeStyle = bc[0]; g.lineWidth = bw[0] * k; g.setLineDash(bs[0] === 'dashed' ? [bw[0] * 3 * k, bw[0] * 2 * k] : bs[0] === 'dotted' ? [bw[0] * k, bw[0] * k] : []);
        const h = bw[0] / 2; g.beginPath();
        if (rad > 0 && g.roundRect) g.roundRect((r.left + h) * k, (r.top + h) * k, (r.width - bw[0]) * k, (r.height - bw[0]) * k, Math.max(0, rad - h) * k); else g.rect((r.left + h) * k, (r.top + h) * k, (r.width - bw[0]) * k, (r.height - bw[0]) * k);
        g.stroke(); g.setLineDash([]);
      } else {
        const L = r.left * k, T = r.top * k, R = (r.left + r.width) * k, B = (r.top + r.height) * k;
        const side = [[L, T, R - L, bw[0] * k], [R - bw[1] * k, T, bw[1] * k, B - T], [L, B - bw[2] * k, R - L, bw[2] * k], [L, T, bw[3] * k, B - T]];
        side.forEach((s, i) => { if (bw[i] > 0 && bs[i] !== 'none' && !transparent(bc[i])) { g.fillStyle = bc[i]; g.fillRect(...s); } });
      }
    }
  }

  function textOf(g, node, cs, k, alpha) {
    const raw = node.nodeValue; if (!raw || !raw.trim()) return;
    _range.selectNodeContents(node);
    const rects = _range.getClientRects(); if (!rects.length) return;
    const tt = cs.textTransform, fix = (s) => (tt === 'uppercase' ? s.toUpperCase() : tt === 'lowercase' ? s.toLowerCase() : s);
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    g.fillStyle = cs.color; g.globalAlpha = alpha * (cs.color.startsWith('rgba') ? 1 : 1); g.textBaseline = 'middle'; g.textAlign = 'left';
    shadowOn(g, parseShadow(cs.textShadow), k);
    const lines = [];
    if (rects.length === 1) lines.push({ s: raw.replace(/\s+/g, ' ').trim(), r: rects[0] });
    else {   // 折り返した文：1字ずつの位置で行に分ける
      let cur = null;
      for (let i = 0; i < raw.length; i++) {
        _range.setStart(node, i); _range.setEnd(node, i + 1);
        const rr = _range.getBoundingClientRect(); if (rr.width <= 0 && rr.height <= 0) continue;
        if (!cur || Math.abs(rr.top - cur.top) > rr.height * 0.5) { cur = { s: '', top: rr.top, l: rr.left, r: rr.right, t: rr.top, b: rr.bottom }; lines.push(cur); }
        cur.s += raw[i]; cur.l = Math.min(cur.l, rr.left); cur.r = Math.max(cur.r, rr.right); cur.t = Math.min(cur.t, rr.top); cur.b = Math.max(cur.b, rr.bottom);
      }
      for (const ln of lines) { ln.s = ln.s.replace(/\s+/g, ' ').trim(); ln.r = { left: ln.l, top: ln.t, width: ln.r - ln.l, height: ln.b - ln.t }; }
    }
    for (const ln of lines) {
      const s = fix(ln.s); if (!s) continue;
      const w0 = g.measureText(s).width; if (!(w0 > 0)) continue;
      let sc = ln.r.width / w0; if (!(sc > 0.2 && sc < 4) || Math.abs(sc - 1) < 0.1) sc = 1;   // 縮めて表示している所（UI 最小など）だけ合わせる
      g.save(); g.translate(ln.r.left * k, (ln.r.top + ln.r.height / 2) * k); g.scale(k * sc, k * sc); g.fillText(s, 0, 0); g.restore();
    }
  }

  function svgOf(g, svg, k, alpha) {
    const sr = svg.getBoundingClientRect(); if (sr.width <= 0 || sr.height <= 0) return;
    const cw = svg.clientWidth || sr.width, ch = svg.clientHeight || sr.height, kx = sr.width / cw, ky = sr.height / ch;
    const walk = (el, a) => {
      for (const c of el.children) {
        const cs = win.getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const ca = a * (parseFloat(cs.opacity) || (cs.opacity === '0' ? 0 : 1)); if (ca <= 0.003) continue;
        const tag = c.tagName.toLowerCase();
        if (tag === 'g' || tag === 'a') { walk(c, ca); continue; }
        if (!SVG_SHAPES.has(tag)) continue;
        const m = c.getCTM && c.getCTM(); if (!m) continue;
        const p = new Path2D(); const A = (n) => parseFloat(c.getAttribute(n)) || 0;
        if (tag === 'path') { const d = c.getAttribute('d'); if (!d) continue; p.addPath(new Path2D(d)); }
        else if (tag === 'line') { p.moveTo(A('x1'), A('y1')); p.lineTo(A('x2'), A('y2')); }
        else if (tag === 'polyline' || tag === 'polygon') { const pts = (c.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); for (let i = 0; i + 1 < pts.length; i += 2) (i ? p.lineTo(pts[i], pts[i + 1]) : p.moveTo(pts[i], pts[i + 1])); if (tag === 'polygon') p.closePath(); }
        else if (tag === 'circle') p.arc(A('cx'), A('cy'), A('r'), 0, Math.PI * 2);
        else if (tag === 'ellipse') p.ellipse(A('cx'), A('cy'), A('rx'), A('ry'), 0, 0, Math.PI * 2);
        else if (tag === 'rect') p.rect(A('x'), A('y'), A('width'), A('height'));
        g.save();
        g.setTransform(k * kx * m.a, k * ky * m.b, k * kx * m.c, k * ky * m.d, k * (sr.left + kx * m.e), k * (sr.top + ky * m.f));
        g.globalAlpha = ca;
        const sh = parseShadow((cs.filter || '').includes('drop-shadow') ? cs.filter : null);
        if (sh) { g.shadowColor = sh.color; g.shadowBlur = sh.blur * k; } else { g.shadowColor = 'transparent'; g.shadowBlur = 0; }
        const fill = cs.fill, stroke = cs.stroke;
        if (fill && fill !== 'none' && !transparent(fill)) { g.globalAlpha = ca * (parseFloat(cs.fillOpacity) || (cs.fillOpacity === '0' ? 0 : 1)); g.fillStyle = fill; g.fill(p, cs.fillRule === 'evenodd' ? 'evenodd' : 'nonzero'); }
        if (stroke && stroke !== 'none' && !transparent(stroke)) {
          g.globalAlpha = ca * (parseFloat(cs.strokeOpacity) || (cs.strokeOpacity === '0' ? 0 : 1)); g.strokeStyle = stroke;
          g.lineWidth = parseFloat(cs.strokeWidth) || 1; g.lineCap = cs.strokeLinecap || 'butt'; g.lineJoin = cs.strokeLinejoin || 'miter';
          const da = cs.strokeDasharray; g.setLineDash(da && da !== 'none' ? da.split(/[\s,]+/).map(parseFloat).filter((x) => x >= 0) : []);
          g.stroke(p); g.setLineDash([]);
        }
        g.restore();
      }
    };
    walk(svg, alpha);
  }

  function node(g, el, k, alpha, W, H) {
    if (SKIP_TAG.has(el.tagName) || excluded(el)) return;
    const cs = win.getComputedStyle(el);
    if (cs.display === 'none') return;
    const op = parseFloat(cs.opacity); const a = alpha * (isNaN(op) ? 1 : op); if (a <= 0.003) return;
    const vis = cs.visibility !== 'hidden' && cs.visibility !== 'collapse';
    const tag = el.tagName;
    if (tag === 'svg' || tag === 'SVG') { if (vis) svgOf(g, el, k, a); return; }
    const r = el.getBoundingClientRect();
    if (vis && r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < W && r.top < H) {
      boxOf(g, el, cs, r, k, a);
      if (tag === 'CANVAS' && el.width > 0) { try { g.globalAlpha = a; shadowOn(g, null, k); g.drawImage(el, r.left * k, r.top * k, r.width * k, r.height * k); } catch (_) { /* 別の出どころ */ } }
      else if (tag === 'IMG' && el.complete && el.naturalWidth > 0) { try { g.globalAlpha = a; shadowOn(g, null, k); g.drawImage(el, r.left * k, r.top * k, r.width * k, r.height * k); } catch (_) { /* */ } }
    }
    for (const c of el.childNodes) {
      if (c.nodeType === 3) { if (vis) textOf(g, c, cs, k, a); }
      else if (c.nodeType === 1) node(g, c, k, a, W, H);
    }
  }

  return {
    /** g：書き出しの 2D の canvas（大きさ W×H の絵の上に重ねる）。画面の CSS の大きさから拡大して描く */
    draw(g, outW, outH) {
      const W = win.innerWidth || outW, H = win.innerHeight || outH, k = outW / W;
      g.save();
      if (Math.abs(outH / H - k) > 0.01) g.scale(1, (outH / H) / k);   // 縦横の比が少し違うとき（ふつうは同じ 16:9）
      for (const el of doc.body.children) node(g, el, k, 1, W, H);
      g.restore(); g.globalAlpha = 1; g.shadowColor = 'transparent'; g.shadowBlur = 0;
    },
  };
}
