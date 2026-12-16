// [2026-12-16] AZURE SPAN の積雲のかたまり（puff）を、Gemini に描かせた濃さの絵（G45 の C 組）で差し替える。
//   今の puff は ocean_world_clouds.js が手続きで作る（丸い玉を重ねた形）。絵が届くまでは今のまま（PAINTED_PUFFS.on = false）。
//   絵：横4×縦2マスの濃さの図（白＝濃い雲、黒＝何もない）。PC 用 2048×1024 を元に、読み込むときに今のアトラスの大きさへ縮める。
//   透明度は明るさから作る覆い（cov）、色は明るさの陰を shade だけ残す。陰影に使う向き（法線）は濃さをぼかした坂から作る。今の puff と同じ並び・同じ色の決まりにする。
//   読めなかったときは今の puff のまま（何も変えない）。

export const PAINTED_PUFFS = Object.freeze({
  on: true,         // 2026-12-16：G45 の C（塔の形2・横長3・丸3）が届いたので使う
  src: 'textures/stage/ocean/cloud_puffs.webp',   // 2048×1024 のグレー（作り方は HANDOFF「洋上の雲のかたまり」）
  gain: 1.25,       // 覆い → 透明度の強さ
  cov: Object.freeze([0.04, 0.35]),   // 絵の明るさ → 覆い（0〜1）。この幅で 0→1。雲の中の陰（0.5 ほど）でも透けない
  shade: 70,        // 絵の明るさの陰を色に残す強さ（明るさ 1 で lumBase+lumRange、0.5 で 35 暗い）
  rotRange: 0.12,   // 描いた雲は底が平らで塔は縦なので、傾けるのは少しだけ（手続きの玉は CONFIG.clouds.rotRange）
  slope: 5.0,       // 坂 → 法線の傾きの強さ
  blur: 2,          // 法線を作る前のぼかし（画素、半径）
});

/**
 * 濃さ（0〜1、上の行が画像の上）から、今の puff と同じ形式（RGBA、行0が下）の色と法線を作る。
 * dens：Float32Array(w*h)。cfg：ocean_config の clouds（lumBase・lumRange・lumBlueAdd・edgeFade・atlasCols・atlasRows）。
 */
export function puffFromDensity(dens, w, h, cfg, opt = PAINTED_PUFFS) {
  const col = new Uint8Array(w * h * 4), norm = new Uint8Array(w * h * 4);
  const cols = cfg.atlasCols, rows = cfg.atlasRows, cw = w / cols, ch = h / rows;
  // ぼかした濃さ（マスの中だけで、横→縦の箱ぼかし）
  const r = Math.max(0, opt.blur | 0);
  const tmp = new Float32Array(w * h), sm = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor(x / cw) * cw, x1 = x0 + cw - 1; let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx < x0 || xx > x1) continue; s += dens[y * w + xx]; n++; }
    tmp[y * w + x] = s / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const y0 = Math.floor(y / ch) * ch, y1 = y0 + ch - 1; let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; if (yy < y0 || yy > y1) continue; s += tmp[yy * w + x]; n++; }
    sm[y * w + x] = s / n;
  }
  for (let y = 0; y < h; y++) {
    const cy0 = Math.floor(y / ch) * ch, py = y - cy0;
    const ny = ((py + 0.5) / ch) * 2 - 1;
    const out = (h - 1 - y);               // 行0が下（DataTexture）
    for (let x = 0; x < w; x++) {
      const cx0 = Math.floor(x / cw) * cw, px = x - cx0;
      const nx = ((px + 0.5) / cw) * 2 - 1;
      const d = Math.max(0, Math.min(1, dens[y * w + x]));
      const edge = 1 - Math.min(1, Math.hypot(nx, ny));
      const c0 = opt.cov ? opt.cov[0] : 0, c1 = opt.cov ? opt.cov[1] : 1;
      const cov = Math.max(0, Math.min(1, (d - c0) / (c1 - c0)));
      const a = Math.max(0, Math.min(1, cov * opt.gain * Math.min(1, edge * cfg.edgeFade)));
      const i = (out * w + x) * 4;
      const lum = Math.max(0, Math.round(opt.shade != null ? cfg.lumBase + cfg.lumRange - opt.shade * (1 - d) : cfg.lumBase + cfg.lumRange * d));
      col[i] = lum; col[i + 1] = lum; col[i + 2] = Math.min(255, lum + cfg.lumBlueAdd); col[i + 3] = Math.round(a * 255);
      // 坂（画像の下向きを +）。外向きの法線は濃さが減る向き
      const L = sm[y * w + Math.max(cx0, x - 1)], R = sm[y * w + Math.min(cx0 + cw - 1, x + 1)];
      const U = sm[Math.max(cy0, y - 1) * w + x], D = sm[Math.min(cy0 + ch - 1, y + 1) * w + x];
      const gx = -(R - L) * 0.5 * opt.slope * cw / 64, gyDown = -(D - U) * 0.5 * opt.slope * ch / 64;
      const gz = Math.max(0.15, Math.sqrt(Math.max(0, sm[y * w + x])));
      const len = Math.hypot(gx, gyDown, gz) || 1;
      // 今の puff と同じ並び：x はそのまま、y は「画像の上向き」を + にした値（行0が下のテクスチャで上を向く）
      norm[i] = Math.round(((gx / len) * 0.5 + 0.5) * 255);
      norm[i + 1] = Math.round(((-gyDown / len) * 0.5 + 0.5) * 255);
      norm[i + 2] = Math.round(((gz / len) * 0.5 + 0.5) * 255);
      norm[i + 3] = 255;
    }
  }
  return { col, norm };
}

/** 絵を読み、colTex・normTex（今の puff の DataTexture）の中身を差し替える。ブラウザだけ。読めなければ何もしない */
export function applyPaintedPuffs(colTex, normTex, cfg, opt = PAINTED_PUFFS) {
  if (!opt.on || typeof Image === 'undefined' || typeof document === 'undefined') return false;
  const w = colTex.image.width, h = colTex.image.height;
  const im = new Image();
  im.onload = () => {
    try {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h).data, dens = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) dens[i] = px[i * 4] / 255;
      const { col, norm } = puffFromDensity(dens, w, h, cfg, opt);
      colTex.image.data.set(col); normTex.image.data.set(norm);
      colTex.needsUpdate = true; normTex.needsUpdate = true;
    } catch (e) { console.warn('[ocean] 雲のかたまりの絵を使えず、今のまま:', e); }
  };
  im.onerror = () => console.warn('[ocean] 雲のかたまりの絵を読めず、今のまま:', opt.src);
  im.src = opt.src;
  return true;
}
