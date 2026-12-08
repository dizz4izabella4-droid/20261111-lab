import * as THREE from 'three';
import { rng, makeNoise2D, fbm2 } from './util.js';

function cv(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
let ANISO = 8;
export function setAniso(a) { ANISO = a; }
function tex(c, srgb, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO;
  return t;
}

/**
 * Painted hull panels: color map + bump (grooves) + roughness.
 */
export function panelTextures({ size = 1024, seed = 1, base = [200, 203, 208], tint = 12, minPanel = 40, maxDepth = 7,
  grime = 0.35, decals = true, burn = 0, text = [] } = {}) {
  const r = rng(seed); const noise = makeNoise2D(seed * 7 + 3);
  const col = cv(size), bmp = cv(size), rgh = cv(size);
  const cc = col.getContext('2d'), bc = bmp.getContext('2d'), rc = rgh.getContext('2d');
  cc.fillStyle = `rgb(${base})`; cc.fillRect(0, 0, size, size);
  bc.fillStyle = 'rgb(128,128,128)'; bc.fillRect(0, 0, size, size);
  rc.fillStyle = 'rgb(150,150,150)'; rc.fillRect(0, 0, size, size);
  const rects = [];
  (function split(x, y, w, h, d) {
    if (d >= maxDepth || (w < minPanel * 2 && h < minPanel * 2) || (d > 2 && r() < 0.16)) { rects.push([x, y, w, h]); return; }
    const vertical = w > h ? r() < 0.75 : r() < 0.25;
    if (vertical && w >= minPanel * 2) { const s = Math.round(w * (0.3 + r() * 0.4) / 8) * 8; split(x, y, s, h, d + 1); split(x + s, y, w - s, h, d + 1); }
    else if (h >= minPanel * 2) { const s = Math.round(h * (0.3 + r() * 0.4) / 8) * 8; split(x, y, w, s, d + 1); split(x, y + s, w, h - s, d + 1); }
    else rects.push([x, y, w, h]);
  })(0, 0, size, size, 0);

  for (const [x, y, w, h] of rects) {
    const t = (r() - 0.5) * tint;
    cc.fillStyle = `rgb(${base[0] + t | 0},${base[1] + t | 0},${base[2] + t | 0})`; cc.fillRect(x, y, w, h);
    const rv = 120 + r() * 70 | 0; rc.fillStyle = `rgb(${rv},${rv},${rv})`; rc.fillRect(x, y, w, h);
    const bv = 122 + r() * 10 | 0; bc.fillStyle = `rgb(${bv},${bv},${bv})`; bc.fillRect(x + 2, y + 2, w - 3, h - 3);
    cc.fillStyle = 'rgba(0,0,0,0.5)'; cc.fillRect(x, y, w, 2); cc.fillRect(x, y, 2, h);
    cc.fillStyle = 'rgba(255,255,255,0.10)'; cc.fillRect(x, y + 2, w, 1); cc.fillRect(x + 2, y, 1, h);
    bc.fillStyle = 'rgb(30,30,30)'; bc.fillRect(x, y, w, 2); bc.fillRect(x, y, 2, h);
    if (r() < 0.3 && w > 48 && h > 48) {
      for (let i = x + 8; i < x + w - 6; i += 12) {
        for (const yy of [y + 6, y + h - 6]) {
          cc.fillStyle = 'rgba(0,0,0,0.28)'; cc.fillRect(i, yy, 2, 2);
          bc.fillStyle = 'rgb(175,175,175)'; bc.fillRect(i, yy, 2, 2);
        }
      }
    }
    if (r() < 0.12 && w > 70 && h > 70) { // inset hatch
      const m = 10; cc.strokeStyle = 'rgba(0,0,0,0.35)'; cc.lineWidth = 2; cc.strokeRect(x + m, y + m, w - 2 * m, h - 2 * m);
      bc.strokeStyle = 'rgb(70,70,70)'; bc.lineWidth = 2; bc.strokeRect(x + m, y + m, w - 2 * m, h - 2 * m);
    }
    if (decals && r() < 0.05 && w > 90 && h > 40) { // hazard stripes
      const hh = Math.min(h - 10, 18), ww = Math.min(w - 20, 120);
      cc.save(); cc.beginPath(); cc.rect(x + 10, y + h - hh - 8, ww, hh); cc.clip();
      cc.fillStyle = '#d9a514'; cc.fillRect(x + 10, y + h - hh - 8, ww, hh);
      cc.fillStyle = '#1a1a1a';
      for (let k = -hh; k < ww; k += 16) { cc.beginPath(); cc.moveTo(x + 10 + k, y + h - 8); cc.lineTo(x + 10 + k + 8, y + h - 8);
        cc.lineTo(x + 10 + k + 8 + hh, y + h - hh - 8); cc.lineTo(x + 10 + k + hh, y + h - hh - 8); cc.fill(); }
      cc.restore();
    }
    if (decals && r() < 0.06 && w > 100 && h > 40) {
      cc.fillStyle = 'rgba(40,40,40,0.75)'; cc.font = `bold ${12 + (r() * 10 | 0)}px sans-serif`;
      const words = ['NO STEP', 'CAUTION', 'VENT', 'ACCESS', 'GND', 'LNC', 'O2', 'HP-07', 'DANGER', 'TOW', 'RCS'];
      cc.fillText(words[r() * words.length | 0], x + 10, y + 24);
    }
  }
  for (const tx of text) { cc.fillStyle = tx.color || 'rgba(30,30,30,.85)'; cc.font = tx.font; cc.fillText(tx.str, tx.x, tx.y); }

  // grime / weathering
  const id = cc.getImageData(0, 0, size, size), d = id.data;
  const rd = rc.getImageData(0, 0, size, size), rdd = rd.data;
  const per = 8, sc = per / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      let g = fbm2(noise, x * sc, y * sc, 5, per);
      const streak = fbm2(noise, x * sc * 4, y * sc * 0.25 + 50, 3, per * 4);
      let k = 1 - grime * Math.max(0, (g - 0.35)) * 1.6 - grime * 0.25 * Math.max(0, streak - 0.55);
      if (burn > 0) { const b = Math.max(0, fbm2(noise, x * sc * 0.5 + 20, y * sc * 0.5, 4, per / 2) - (1 - burn)); k -= b * 2.2; }
      k = Math.max(0.05, k);
      const spec = (Math.random() - 0.5) * 8;
      d[i] = d[i] * k + spec; d[i + 1] = d[i + 1] * k + spec; d[i + 2] = d[i + 2] * k + spec;
      const rr = rdd[i] + (g - 0.5) * 60 + (1 - k) * 80;
      rdd[i] = rdd[i + 1] = rdd[i + 2] = rr;
    }
  }
  cc.putImageData(id, 0, 0); rc.putImageData(rd, 0, 0);
  return { map: tex(col, true), bump: tex(bmp, false), rough: tex(rgh, false) };
}

export function glowTexture(size = 256, stops = [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,0.6)'], [1, 'rgba(255,255,255,0)']]) {
  const c = cv(size), x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, s] of stops) g.addColorStop(o, s);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return tex(c, true, false);
}

export function solarTexture() {
  const s = 512, c = cv(s), x = c.getContext('2d');
  x.fillStyle = '#0a1638'; x.fillRect(0, 0, s, s);
  const n = 8;
  for (let i = 0; i < n; i++) for (let j = 0; j < n * 2; j++) {
    const w = s / n, h = s / (n * 2);
    const t = Math.random() * 20;
    x.fillStyle = `rgb(${18 + t},${38 + t},${92 + t * 2})`;
    x.fillRect(i * w + 2, j * h + 2, w - 4, h - 4);
    x.fillStyle = 'rgba(160,190,255,0.12)'; x.fillRect(i * w + 2, j * h + h / 2, w - 4, 1);
  }
  x.strokeStyle = '#9aa3ad'; x.lineWidth = 6; x.strokeRect(3, 3, s - 6, s - 6);
  return tex(c, true, false);
}

export function rockTexture(seed = 3) {
  const s = 512, c = cv(s), x = c.getContext('2d');
  const noise = makeNoise2D(seed); const id = x.createImageData(s, s), d = id.data;
  for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
    const n = fbm2(noise, i / 64, j / 64, 6, 8);
    const n2 = fbm2(noise, i / 16 + 30, j / 16, 3, 32);
    const k = 0.45 + n * 0.75 + (n2 - 0.5) * 0.25;
    const q = (j * s + i) * 4;
    d[q] = 118 * k; d[q + 1] = 110 * k; d[q + 2] = 102 * k; d[q + 3] = 255;
  }
  x.putImageData(id, 0, 0);
  return tex(c, true);
}

export function containerTexture() {
  const w = 512, h = 128, c = cv(w, h), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 8) { x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(i, 0, 3, h); x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(i + 3, 0, 1, h); }
  x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, 0, w, 6); x.fillRect(0, h - 6, w, 6); x.fillRect(0, 0, 6, h); x.fillRect(w - 6, 0, 6, h);
  x.fillStyle = 'rgba(20,20,20,0.8)'; x.font = 'bold 28px sans-serif'; x.fillText('ORBITAL FREIGHT', 30, 60);
  x.font = '18px monospace'; x.fillText('OFX 40812 7', 32, 92);
  return tex(c, true, false);
}

export function windowTexture(seed = 9) {
  const w = 1024, h = 64, c = cv(w, h), x = c.getContext('2d'); const r = rng(seed);
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  for (let row = 0; row < 3; row++) for (let i = 0; i < w; i += 12) {
    if (r() < 0.45) continue;
    const warm = r() < 0.8;
    const b = 0.5 + r() * 0.5;
    x.fillStyle = warm ? `rgba(255,${200 * b | 0},${120 * b | 0},${b})` : `rgba(150,210,255,${b})`;
    x.fillRect(i + 2, 8 + row * 18, 7, 9);
  }
  return tex(c, true);
}

export function textTexture(lines, w = 1024, h = 256) {
  const c = cv(w, h), x = c.getContext('2d');
  x.clearRect(0, 0, w, h);
  for (const l of lines) { x.fillStyle = l.color; x.font = l.font; x.fillText(l.str, l.x, l.y); }
  return tex(c, true, false);
}

/** dust/smudge for the canopy glass */
export function smudgeTexture() {
  const s = 512, c = cv(s), x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 900; i++) {
    const a = Math.random() * 0.05; x.fillStyle = `rgba(255,255,255,${a})`;
    const r = Math.random() * 3; x.beginPath(); x.arc(Math.random() * s, Math.random() * s, r, 0, 7); x.fill();
  }
  for (let i = 0; i < 40; i++) { // micro scratches
    x.strokeStyle = `rgba(255,255,255,${Math.random() * 0.08})`; x.lineWidth = 0.6;
    const px = Math.random() * s, py = Math.random() * s, a = Math.random() * 7, l = 20 + Math.random() * 80;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  return tex(c, true);
}
