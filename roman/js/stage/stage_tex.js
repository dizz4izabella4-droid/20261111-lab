// Stage texture loader with procedural fallbacks and GPU memory accounting (G14).
// Loads roman/textures/stage/<stageId>/<pc|sp>/<name>_{col,nrm,orm}.webp.
// Never throws on missing files or headless Node environments.

import { lookLevel } from './stage_look.js';

export const STAGE_PALETTES = {
  canyon: [0x1D4C72, 0x4D88B4, 0xB5DBEC, 0xE9EFF6, 0x99AEC4, 0x2F3138, 0x584D46, 0x2B5C9E, 0xC8DDEE, 0xFDEFDA],
  desert: [0xE1BF8E, 0xC38E57, 0x845737, 0x664632, 0x5484B8, 0xE5CEAE, 0xAC7344, 0x585651, 0x1E1F23, 0x7D2B23, 0xA2864B, 0xF93F2F, 0xFD863C],
};

const DEFAULT_MEANS = {
  snow: 0xE9EFF6,
  ice: 0x4D88B4,
  glacier: 0x1D4C72,
  rock: 0x584D46,
  cliff: 0x2F3138,
  sand: 0xE1BF8E,
  sand_packed: 0xC38E57,
  desert_rock: 0x845737,
  steel: 0x585651,
  rust: 0x7D2B23,
  ground: 0x99AEC4,
};

const FALLBACK_SIZE = 64;
const MIP_FACTOR = 1.33;

function texBaseUrl() {
  try {
    return new URL('../../textures/stage/', import.meta.url).href;
  } catch {
    return 'textures/stage/';
  }
}

function hexToRgb(hex) {
  const n = typeof hex === 'number' ? hex : 0x888888;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function configureTex(THREE, tex, isColor, pc) {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = pc ? 8 : 2;
  tex.needsUpdate = true;
  return tex;
}

function makeTileableHeight(dim, seed, octaves) {
  const out = new Float32Array(dim * dim);
  const hash = (ix, iy, sc) => {
    let s = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(sc, 1442695041) + seed) >>> 0;
    s = Math.imul(s ^ (s >>> 13), 1274126177) >>> 0;
    return ((s ^ (s >>> 16)) >>> 0) / 4294967295;
  };
  let amp = 0.55;
  let ampSum = 0;
  let freq = 4;
  for (let o = 0; o < octaves; o++) {
    ampSum += amp;
    for (let y = 0; y < dim; y++) {
      const fy = (y / dim) * freq;
      const iy0 = Math.floor(fy);
      const ty = fy - iy0;
      const uy = ty * ty * (3 - 2 * ty);
      const y0 = iy0 % freq;
      const y1 = (y0 + 1) % freq;
      const row = y * dim;
      for (let x = 0; x < dim; x++) {
        const fx = (x / dim) * freq;
        const ix0 = Math.floor(fx);
        const tx = fx - ix0;
        const ux = tx * tx * (3 - 2 * tx);
        const x0 = ix0 % freq;
        const x1 = (x0 + 1) % freq;
        const a = hash(x0, y0, freq);
        const b = hash(x1, y0, freq);
        const c = hash(x0, y1, freq);
        const d = hash(x1, y1, freq);
        const v = (a + (b - a) * ux) + ((c + (d - c) * ux) - (a + (b - a) * ux)) * uy;
        out[row + x] += v * amp;
      }
    }
    freq *= 2;
    amp *= 0.5;
  }
  const inv = 1 / ampSum;
  for (let i = 0; i < out.length; i++) out[i] *= inv;
  return out;
}

function makeFallbackTex(THREE, kind, meanHex, pc) {
  let r, g, b;
  if (kind === 'col') {
    [r, g, b] = hexToRgb(meanHex);
  } else if (kind === 'nrm') {
    r = 128; g = 128; b = 255;
  } else {
    // orm: AO = 1.0 (255), Roughness = 0.9 (230), Metalness = 0.0 (0)
    r = 255; g = 230; b = 0;
  }

  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const tLook = lookLevel('texFallbackDetail', { pc });
    const dim = tLook >= 2 ? 128 : FALLBACK_SIZE;
    const canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      if (tLook >= 1) {
        const h = makeTileableHeight(dim, (meanHex ^ 0x9e3779b9) >>> 0, tLook >= 2 ? 3 : 2);
        const img = ctx.createImageData(dim, dim);
        const d = img.data;
        const mask = dim - 1;
        if (kind === 'col') {
          let s = (meanHex ^ 0x9e3779b9) >>> 0;
          for (let i = 0; i < dim * dim; i++) {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            const fine = ((s >>> 24) / 255 - 0.5) * 10;
            const delta = (h[i] - 0.5) * 38 + fine;
            const o4 = i * 4;
            d[o4] = Math.max(0, Math.min(255, r + delta));
            d[o4 + 1] = Math.max(0, Math.min(255, g + delta));
            d[o4 + 2] = Math.max(0, Math.min(255, b + delta));
            d[o4 + 3] = 255;
          }
        } else if (kind === 'nrm') {
          const strength = tLook >= 2 ? 2.4 : 1.6;
          for (let y = 0; y < dim; y++) {
            const ym = ((y - 1) & mask) * dim;
            const yp = ((y + 1) & mask) * dim;
            const row = y * dim;
            for (let x = 0; x < dim; x++) {
              const xm = (x - 1) & mask;
              const xp = (x + 1) & mask;
              const dx = (h[row + xp] - h[row + xm]) * strength;
              const dy = (h[yp + x] - h[ym + x]) * strength;
              const invL = 1 / Math.hypot(dx, dy, 1);
              const o4 = (row + x) * 4;
              d[o4] = Math.max(0, Math.min(255, Math.round((-dx * invL * 0.5 + 0.5) * 255)));
              d[o4 + 1] = Math.max(0, Math.min(255, Math.round((-dy * invL * 0.5 + 0.5) * 255)));
              d[o4 + 2] = Math.max(0, Math.min(255, Math.round((invL * 0.5 + 0.5) * 255)));
              d[o4 + 3] = 255;
            }
          }
        } else {
          for (let i = 0; i < dim * dim; i++) {
            const hv = h[i];
            const o4 = i * 4;
            d[o4] = Math.max(0, Math.min(255, Math.round(202 + hv * 53)));
            d[o4 + 1] = Math.max(0, Math.min(255, Math.round(212 + (1 - hv) * 34)));
            d[o4 + 2] = 0;
            d[o4 + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
      } else {
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(0, 0, dim, dim);
        if (kind === 'col') {
          // Subtle deterministic grain so flat fallbacks still read with texture
          const img = ctx.getImageData(0, 0, dim, dim);
          const d = img.data;
          let s = (meanHex ^ 0x9e3779b9) >>> 0;
          for (let i = 0; i < d.length; i += 4) {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            const n = ((s >>> 24) / 255 - 0.5) * 14;
            d[i] = Math.max(0, Math.min(255, r + n));
            d[i + 1] = Math.max(0, Math.min(255, g + n));
            d[i + 2] = Math.max(0, Math.min(255, b + n));
            d[i + 3] = 255;
          }
          ctx.putImageData(img, 0, 0);
        }
      }
      const tex = new THREE.CanvasTexture(canvas);
      return configureTex(THREE, tex, kind === 'col', pc);
    }
  }

  // Headless Node fallback: DataTexture (64x64 RGBA)
  const data = new Uint8Array(FALLBACK_SIZE * FALLBACK_SIZE * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, FALLBACK_SIZE, FALLBACK_SIZE, THREE.RGBAFormat);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return configureTex(THREE, tex, kind === 'col', pc);
}

function texBytes(tex) {
  if (!tex || !tex.image) return Math.round(FALLBACK_SIZE * FALLBACK_SIZE * 4 * MIP_FACTOR);
  const w = tex.image.width || tex.image.videoWidth || FALLBACK_SIZE;
  const h = tex.image.height || tex.image.videoHeight || FALLBACK_SIZE;
  return Math.round(w * h * 4 * MIP_FACTOR);
}

function loadOne(THREE, loader, url, kind, meanHex, pc) {
  if (!loader || typeof document === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(makeFallbackTex(THREE, kind, meanHex, pc));
  }
  return new Promise((resolve) => {
    try {
      loader.load(
        url,
        (t) => resolve(configureTex(THREE, t, kind === 'col', pc)),
        undefined,
        () => resolve(makeFallbackTex(THREE, kind, meanHex, pc)),
      );
    } catch {
      resolve(makeFallbackTex(THREE, kind, meanHex, pc));
    }
  });
}

/**
 * Load a set of PBR textures (col, nrm, orm) for a ground stage.
 * @param {object} THREE
 * @param {string} stageId - e.g. 'canyon', 'landship', 'stagetest'
 * @param {Array<string|{name:string, mean?:number}>} names
 * @param {boolean} pc - true for PC (pc/), false for phone (sp/)
 * @returns {Promise<{tex: Record<string, {col:any, nrm:any, orm:any}>, bytes: number}>}
 */
export async function loadSet(THREE, stageId, names, pc = true) {
  const tier = pc ? 'pc' : 'sp';
  const base = `${texBaseUrl()}${stageId}/${tier}/`;
  const canLoad = typeof document !== 'undefined' && typeof Image !== 'undefined' && typeof THREE.TextureLoader === 'function';
  const loader = canLoad ? new THREE.TextureLoader() : null;

  const tex = {};
  let bytes = 0;

  const jobs = (names || []).map(async (entry) => {
    const name = typeof entry === 'string' ? entry : entry.name;
    const mean = typeof entry === 'object' && entry.mean != null
      ? entry.mean
      : (DEFAULT_MEANS[name] ?? 0x888888);

    const [col, nrm, orm] = await Promise.all([
      loadOne(THREE, loader, `${base}${name}_col.webp`, 'col', mean, pc),
      loadOne(THREE, loader, `${base}${name}_nrm.webp`, 'nrm', mean, pc),
      loadOne(THREE, loader, `${base}${name}_orm.webp`, 'orm', mean, pc),
    ]);

    tex[name] = { col, nrm, orm };
    bytes += texBytes(col) + texBytes(nrm) + texBytes(orm);
  });

  await Promise.all(jobs);
  return { tex, bytes };
}

/**
 * Load a single standalone image texture (e.g., horizon card with alpha).
 * Returns null if missing or in headless mode so callers can use procedural fallbacks.
 */
export async function loadImage(THREE, stageId, filename, pc = true) {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof THREE.TextureLoader !== 'function') {
    return { tex: null, bytes: 0 };
  }
  const tier = pc ? 'pc' : 'sp';
  const url = `${texBaseUrl()}${stageId}/${tier}/${filename}`;
  const loader = new THREE.TextureLoader();
  return new Promise((resolve) => {
    try {
      loader.load(
        url,
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
          t.wrapS = THREE.ClampToEdgeWrapping;
          t.wrapT = THREE.ClampToEdgeWrapping;
          t.anisotropy = pc ? 4 : 1;
          t.needsUpdate = true;
          resolve({ tex: t, bytes: texBytes(t) });
        },
        undefined,
        () => resolve({ tex: null, bytes: 0 }),
      );
    } catch {
      resolve({ tex: null, bytes: 0 });
    }
  });
}

/**
 * [2026-12-17] 模様を貼らず色と陰影だけにする地面・壁用の「無地」の組（本人「氷の地面と壁を、色だけに」）。
 * 4x4 の一色の色・平らな法線・一定の粗さ。loadSet と同じ形 { tex: { name: {col,nrm,orm} }, bytes } を返す。
 * @param {Record<string, {col:number, rough?:number}>} spec
 */
export function plainSet(THREE, spec) {
  const tex = {};
  const mk = (r, g, b, isColor) => {
    const d = new Uint8Array(16 * 4);
    for (let i = 0; i < 16; i++) { d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, 4, 4, THREE.RGBAFormat);
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    t.needsUpdate = true; t.userData.plain = true;
    return t;
  };
  for (const [name, s] of Object.entries(spec || {})) {
    const c = s.col >>> 0;
    tex[name] = {
      col: mk((c >> 16) & 255, (c >> 8) & 255, c & 255, true),
      nrm: mk(128, 128, 255, false),
      orm: mk(255, Math.round(255 * (s.rough ?? 0.85)), 0, false),
    };
  }
  return { tex, bytes: Object.keys(tex).length * 3 * 64 };
}
