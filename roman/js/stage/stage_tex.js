// Stage texture loader with procedural fallbacks and GPU memory accounting (G14).
// Loads roman/textures/stage/<stageId>/<pc|sp>/<name>_{col,nrm,orm}.webp.
// Never throws on missing files or headless Node environments.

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
    const canvas = document.createElement('canvas');
    canvas.width = FALLBACK_SIZE;
    canvas.height = FALLBACK_SIZE;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(0, 0, FALLBACK_SIZE, FALLBACK_SIZE);
      if (kind === 'col') {
        // Subtle deterministic grain so flat fallbacks still read with texture
        const img = ctx.getImageData(0, 0, FALLBACK_SIZE, FALLBACK_SIZE);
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
