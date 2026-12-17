// GPU-instanced stage particle systems, shared procedural soft-sprite atlas,
// blob shadows, and PC half-res heat haze (G14 / G38). Zero per-frame allocations.

import { LOOK, lookLevel } from './stage_look.js';

const ATLAS_CELLS = 4; // 4x4 grid = 16 cells

export const FX_CELL = {
  DOT: 0,
  STREAK: 1,
  SMOKE: 2,
  SPARK: 3,
  FLAKE: 4,
  SAND: 5,
  SHARD: 6,
  RING: 7,
  SMOKE_VAR0: 8,
};

let _atlasPC = null;
let _atlasSP = null;
let _atlasPCPlain = null;
let _atlasSPPlain = null;

function paintAtlasCell(ctx, cellIdx, size, rich = false) {
  const col = cellIdx % ATLAS_CELLS;
  const row = Math.floor(cellIdx / ATLAS_CELLS);
  const ox = col * size;
  const oy = row * size;
  const cx = ox + size * 0.5;
  const cy = oy + size * 0.5;
  const r = size * 0.45;

  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, size, size);
  ctx.clip();

  if (cellIdx === FX_CELL.DOT) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    if (rich) {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.28, 'rgba(255,255,255,0.82)');
      g.addColorStop(0.62, 'rgba(255,255,255,0.28)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.5)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(ox, oy, size, size);
  } else if (cellIdx === FX_CELL.STREAK) {
    if (rich) {
      // Tapered lance profile with bright core and soft feathery ends
      const g = ctx.createLinearGradient(ox + 2, cy, ox + size - 2, cy);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.2, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.5, 'rgba(255,255,255,1)');
      g.addColorStop(0.8, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox + 2, cy);
      ctx.quadraticCurveTo(cx, cy - size * 0.13, ox + size - 2, cy);
      ctx.quadraticCurveTo(cx, cy + size * 0.13, ox + 2, cy);
      ctx.closePath();
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(ox + 2, cy, ox + size - 2, cy);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.25, 'rgba(255,255,255,0.9)');
      g.addColorStop(0.75, 'rgba(255,255,255,0.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ox + 2, cy - size * 0.08, size - 4, size * 0.16);
    }
  } else if (cellIdx === FX_CELL.SPARK) {
    if (rich) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.85);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.18, 'rgba(255,250,232,0.95)');
      g.addColorStop(0.45, 'rgba(255,222,165,0.45)');
      g.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ox, oy, size, size);
      // Subtle 4-point star glint
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < 2; i++) {
        ctx.rotate(i * Math.PI * 0.5);
        const sg = ctx.createLinearGradient(-r * 0.85, 0, r * 0.85, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0)');
        sg.addColorStop(0.5, 'rgba(255,255,255,0.72)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(-r * 0.85, -size * 0.025, r * 1.7, size * 0.05);
      }
      ctx.restore();
    } else {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.7);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.25, 'rgba(255,245,210,0.85)');
      g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ox, oy, size, size);
    }
  } else if (cellIdx === FX_CELL.FLAKE) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1.5, size * (rich ? 0.042 : 0.05));
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      const ca = Math.cos(a), sa = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx - ca * r * 0.75, cy - sa * r * 0.75);
      ctx.lineTo(cx + ca * r * 0.75, cy + sa * r * 0.75);
      ctx.stroke();
      if (rich) {
        // Tiny crystalline side barbs
        for (const sgn of [-1, 1]) {
          const bx = cx + ca * r * 0.45 * sgn;
          const by = cy + sa * r * 0.45 * sgn;
          for (const da of [-0.6, 0.6]) {
            const ba = a + da;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.lineTo(bx + Math.cos(ba) * r * 0.22 * sgn, by + Math.sin(ba) * r * 0.22 * sgn);
            ctx.stroke();
          }
        }
      }
    }
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * (rich ? 0.6 : 0.5));
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(ox, oy, size, size);
  } else if (cellIdx === FX_CELL.SAND) {
    if (rich) {
      // Soft irregular grain cluster
      const offs = [[0, 0, 0.48], [-0.14, -0.08, 0.32], [0.16, 0.1, 0.30]];
      for (let i = 0; i < offs.length; i++) {
        const px = cx + offs[i][0] * r;
        const py = cy + offs[i][1] * r;
        const pr = r * offs[i][2];
        const g = ctx.createRadialGradient(px, py, 0, px, py, pr);
        g.addColorStop(0, 'rgba(255,255,255,0.88)');
        g.addColorStop(0.65, 'rgba(255,255,255,0.42)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(ox, oy, size, size);
      }
    } else {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.55);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.6)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ox, oy, size, size);
    }
  } else if (cellIdx === FX_CELL.SHARD) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.85);
    ctx.lineTo(cx + r * 0.45, cy + r * 0.15);
    ctx.lineTo(cx - r * 0.1, cy + r * 0.85);
    ctx.lineTo(cx - r * 0.55, cy - r * 0.1);
    ctx.closePath();
    if (rich) {
      // Faceted crystal gradient with crisp highlight
      const g = ctx.createLinearGradient(cx - r * 0.55, cy - r * 0.85, cx + r * 0.45, cy + r * 0.85);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(235,244,255,0.92)');
      g.addColorStop(1, 'rgba(175,195,220,0.82)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(1, size * 0.025);
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.85);
      ctx.lineTo(cx - r * 0.1, cy + r * 0.85);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fill();
    }
  } else if (cellIdx === FX_CELL.RING) {
    if (rich) {
      // Softly feathered luminous shockwave ring
      const g = ctx.createRadialGradient(cx, cy, r * 0.42, cx, cy, r * 0.94);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.42, 'rgba(255,255,255,0.32)');
      g.addColorStop(0.65, 'rgba(255,255,255,0.96)');
      g.addColorStop(0.84, 'rgba(255,255,255,0.34)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(ox, oy, size, size);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(2, size * 0.08);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.7, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Smoke puff + 8 variants (cells 2 and 8..15)
    let seed = (cellIdx + 1) * 9301 + 49297;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed >>> 8) / 16777216;
    };
    const puffs = rich ? 7 : 5;
    for (let i = 0; i < puffs; i++) {
      const a = rnd() * Math.PI * 2;
      const dist = rnd() * r * (rich ? 0.36 : 0.32);
      const pr = r * (0.42 + rnd() * 0.35);
      const px = cx + Math.cos(a) * dist;
      const py = cy + Math.sin(a) * dist;
      const g = ctx.createRadialGradient(px, py, 0, px, py, pr);
      if (rich) {
        // Subtle sunlit upper-left / shaded lower-right volumetric cue
        const lit = 228 + Math.round(Math.max(-1, Math.min(1, -(px - cx) / r * 0.55 - (py - cy) / r * 0.75)) * 27);
        const shade = Math.max(190, Math.min(255, lit));
        g.addColorStop(0, `rgba(${shade},${shade},${shade},0.34)`);
        g.addColorStop(0.55, `rgba(${shade},${shade},${shade},0.16)`);
        g.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
      } else {
        g.addColorStop(0, 'rgba(255,255,255,0.34)');
        g.addColorStop(0.6, 'rgba(255,255,255,0.14)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(ox, oy, size, size);
    }
  }
  ctx.restore();
}

// [2026-12-17] G47 の煙（S4）・砂煙（S1）・破片（S3）を、アトラスの煙の 9 マス（2・8〜15）と破片のマス（6）に描き込む。
// 画像は tools/g47/bake_fx_cells.py で焼いた textures/g47/fx_cells_{pc 512, sp 256}.webp（アトラスと同じ大きさで、差し替えるマスだけ描いてある）。
// 読めなければ手描きのマスのまま。node（Image が無い）では何もしない。
export const G47_FX_CELLS = [2, 6, 8, 9, 10, 11, 12, 13, 14, 15];
function g47CellsUrl(pc) {
  const f = `fx_cells_${pc ? 'pc' : 'sp'}.webp`;
  try { return new URL(`../../textures/g47/${f}`, import.meta.url).href; } catch { return `textures/g47/${f}`; }
}
function applyG47Cells(ctx, tex, dim, pc) {
  if (typeof Image === 'undefined' || !ctx || typeof ctx.drawImage !== 'function') return;
  const img = new Image();
  img.onload = () => {
    if (img.width !== dim || img.height !== dim) return;   // 大きさが違えば使わない（マスがずれるので）
    const c = dim / ATLAS_CELLS;
    for (const i of G47_FX_CELLS) {
      const x = (i % ATLAS_CELLS) * c, y = Math.floor(i / ATLAS_CELLS) * c;
      ctx.clearRect(x, y, c, c);
      ctx.drawImage(img, x, y, c, c, x, y, c, c);
    }
    tex.needsUpdate = true;
  };
  img.src = g47CellsUrl(pc);
}

/**
 * Get or create the shared procedural 4x4 soft-sprite atlas texture.
 */
export function getSharedAtlas(THREE, pc = true) {
  const rich = !!LOOK.fxSoftAtlas;
  if (rich) {
    if (pc && _atlasPC) return _atlasPC;
    if (!pc && _atlasSP) return _atlasSP;
  } else {
    if (pc && _atlasPCPlain) return _atlasPCPlain;
    if (!pc && _atlasSPPlain) return _atlasSPPlain;
  }

  const dim = pc ? 512 : 256;
  const cellPx = dim / ATLAS_CELLS;
  let tex;

  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, dim, dim);
      for (let i = 0; i < 16; i++) paintAtlasCell(ctx, i, cellPx, rich);
      tex = new THREE.CanvasTexture(canvas);
      applyG47Cells(ctx, tex, dim, pc);   // [2026-12-17] 煙と破片のマスを G47 の絵に差し替え（届くまでは手描きのまま）
    }
  }
  if (!tex) {
    // Headless Node fallback
    const data = new Uint8Array(dim * dim * 4);
    data.fill(255);
    tex = new THREE.DataTexture(data, dim, dim, THREE.RGBAFormat);
  }
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;

  if (rich) {
    if (pc) _atlasPC = tex;
    else _atlasSP = tex;
  } else {
    if (pc) _atlasPCPlain = tex;
    else _atlasSPPlain = tex;
  }
  return tex;
}

const SPRITE_VERT = /* glsl */ `
attribute vec3 aPos;
attribute vec4 aCol;
attribute vec2 aSizeCell;
uniform float uStreakMode;
uniform vec3 uStreakDir;
varying vec2 vUv;
varying vec4 vCol;

void main() {
  float sz = aSizeCell.x;
  float cell = floor(aSizeCell.y + 0.5);
  float cx = mod(cell, 4.0);
  float cy = floor(cell / 4.0);
  vUv = (uv + vec2(cx, 3.0 - cy)) * 0.25;
  vCol = aCol;

  // Camera-facing billboard in view space (or wind-aligned streak when uStreakMode > 0.5)
  vec4 mvCenter = modelViewMatrix * vec4(aPos, 1.0);
  if (uStreakMode > 0.5) {
    vec2 vDir = (modelViewMatrix * vec4(uStreakDir, 0.0)).xy;
    float dLen = length(vDir);
    vec2 axis = dLen > 0.001 ? (vDir / dLen) : vec2(1.0, 0.0);
    vec2 perp = vec2(-axis.y, axis.x);
    mvCenter.xy += axis * (position.x * sz * 2.15) + perp * (position.y * sz * 0.58);
  } else {
    mvCenter.xy += position.xy * sz;
  }
  gl_Position = projectionMatrix * mvCenter;
}
`;

const SPRITE_FRAG = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uOpacity;
uniform float uBoost;
varying vec2 vUv;
varying vec4 vCol;

void main() {
  vec4 t = texture2D(uAtlas, vUv);
  float a = t.a * vCol.a * uOpacity;
  if (a < 0.01) discard;
  gl_FragColor = vec4(t.rgb * vCol.rgb * uBoost, a);
}
`;

/**
 * Base fixed-pool GPU-instanced sprite particle system (1 draw call, zero per-frame allocation).
 */
export class InstancedSprites {
  constructor(THREE, max, opts = {}) {
    this.THREE = THREE;
    this.max = Math.max(0, max | 0);
    this.cap = this.max;
    this.count = 0;
    this.defaultCell = opts.cell ?? FX_CELL.DOT;
    this.gravity = opts.gravity ?? 0;
    this.drag = opts.drag ?? 0;
    this._glowLook = lookLevel('fxBurstFireGlow', opts);
    this.growRate = opts.growRate ?? 0;

    // CPU simulation arrays
    this.pos = new Float32Array(this.max * 3);
    this.vel = new Float32Array(this.max * 3);
    this.life = new Float32Array(this.max);
    this.maxLife = new Float32Array(this.max);
    this.col = new Float32Array(this.max * 4);
    this.sizeCell = new Float32Array(this.max * 2);
    this._baseAlpha = new Float32Array(this.max);

    const baseGeo = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = baseGeo.index;
    geo.attributes.position = baseGeo.attributes.position;
    geo.attributes.uv = baseGeo.attributes.uv;
    geo.instanceCount = 0;

    this.attrPos = new THREE.InstancedBufferAttribute(this.pos, 3);
    this.attrCol = new THREE.InstancedBufferAttribute(this.col, 4);
    this.attrSC = new THREE.InstancedBufferAttribute(this.sizeCell, 2);
    this.attrPos.setUsage(THREE.DynamicDrawUsage);
    this.attrCol.setUsage(THREE.DynamicDrawUsage);
    this.attrSC.setUsage(THREE.DynamicDrawUsage);

    geo.setAttribute('aPos', this.attrPos);
    geo.setAttribute('aCol', this.attrCol);
    geo.setAttribute('aSizeCell', this.attrSC);
    this.geo = geo;

    const atlas = getSharedAtlas(THREE, opts.pc !== false);
    const hdrBoost = (this._glowLook >= 2 && opts.additive) ? 1.35 : 1.0;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: atlas },
        uOpacity: { value: opts.opacity ?? 0.85 },
        uStreakMode: { value: 0.0 },
        uStreakDir: { value: new THREE.Vector3(1, 0, 0) },
        uBoost: { value: hdrBoost },
      },
      vertexShader: SPRITE_VERT,
      fragmentShader: SPRITE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: false,
    });

    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = opts.renderOrder ?? 4;
    this._baseGeo = baseGeo;
  }

  get alive() {
    return this.count;
  }

  setScale(factor) {
    this.cap = Math.max(0, Math.min(this.max, Math.floor(this.max * factor)));
    if (this.count > this.cap) {
      this.count = this.cap;
      this.geo.instanceCount = this.count;
    }
  }

  spawn(px, py, pz, vx, vy, vz, life, size, r, g, b, a = 1, cell = this.defaultCell) {
    if (this.count >= this.cap) return -1;
    const i = this.count++;
    const i3 = i * 3;
    const i4 = i * 4;
    const i2 = i * 2;
    this.pos[i3] = px; this.pos[i3 + 1] = py; this.pos[i3 + 2] = pz;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.life[i] = life;
    this.maxLife[i] = life > 0 ? life : 1;
    this._baseAlpha[i] = a;
    this.col[i4] = r; this.col[i4 + 1] = g; this.col[i4 + 2] = b;
    this.col[i4 + 3] = this._glowLook >= 1 ? a * 0.15 : a;
    this.sizeCell[i2] = size;
    this.sizeCell[i2 + 1] = cell;
    return i;
  }

  _uploadRange() {
    const n = this.count;
    this.geo.instanceCount = n;
    if (n <= 0) return;
    if (typeof this.attrPos.clearUpdateRanges === 'function') {
      this.attrPos.clearUpdateRanges();
      this.attrPos.addUpdateRange(0, n * 3);
      this.attrCol.clearUpdateRanges();
      this.attrCol.addUpdateRange(0, n * 4);
      this.attrSC.clearUpdateRanges();
      this.attrSC.addUpdateRange(0, n * 2);
    }
    this.attrPos.needsUpdate = true;
    this.attrCol.needsUpdate = true;
    this.attrSC.needsUpdate = true;
  }

  update(dt) {
    if (dt <= 0 || this.count <= 0) {
      this.geo.instanceCount = this.count;
      return;
    }
    const damp = this.drag > 0 ? Math.exp(-this.drag * dt) : 1;
    const grav = this.gravity * dt;
    const glowLook = this._glowLook;
    const grow = glowLook >= 2 ? this.growRate : 0;
    let i = 0;
    while (i < this.count) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        const last = --this.count;
        if (i < last) {
          const i3 = i * 3, l3 = last * 3;
          const i4 = i * 4, l4 = last * 4;
          const i2 = i * 2, l2 = last * 2;
          this.pos[i3] = this.pos[l3]; this.pos[i3 + 1] = this.pos[l3 + 1]; this.pos[i3 + 2] = this.pos[l3 + 2];
          this.vel[i3] = this.vel[l3]; this.vel[i3 + 1] = this.vel[l3 + 1]; this.vel[i3 + 2] = this.vel[l3 + 2];
          this.life[i] = this.life[last];
          this.maxLife[i] = this.maxLife[last];
          this._baseAlpha[i] = this._baseAlpha[last];
          this.col[i4] = this.col[l4]; this.col[i4 + 1] = this.col[l4 + 1]; this.col[i4 + 2] = this.col[l4 + 2]; this.col[i4 + 3] = this.col[l4 + 3];
          this.sizeCell[i2] = this.sizeCell[l2]; this.sizeCell[i2 + 1] = this.sizeCell[l2 + 1];
        }
        continue;
      }
      const i3 = i * 3;
      this.vel[i3 + 1] -= grav;
      if (damp !== 1) {
        this.vel[i3] *= damp;
        this.vel[i3 + 1] *= damp;
        this.vel[i3 + 2] *= damp;
      }
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const frac = this.life[i] / this.maxLife[i];
      if (glowLook >= 1) {
        const ageFrac = 1.0 - frac;
        const fadeIn = ageFrac < 0.12 ? (ageFrac / 0.12) : 1.0;
        const fadeOut = frac < 0.30 ? (frac / 0.30) : 1.0;
        this.col[i * 4 + 3] = this._baseAlpha[i] * fadeIn * fadeOut;
        if (grow > 0) {
          this.sizeCell[i * 2] += this.sizeCell[i * 2] * grow * dt;
        }
      } else if (frac < 0.25) {
        this.col[i * 4 + 3] = frac * 4.0;
      }
      i++;
    }
    this._uploadRange();
  }

  dispose() {
    this._baseGeo.dispose();
    this.geo.dispose();
    this.mat.dispose();
  }
}

/**
 * Wind-driven snow or sand streaks recycled around the camera.
 */
export class Streaks extends InstancedSprites {
  constructor(THREE, o = {}) {
    const pc = o.pc !== false;
    const max = o.max ?? (pc ? 1400 : 320);
    super(THREE, max, {
      pc,
      cell: o.cell ?? FX_CELL.STREAK,
      opacity: o.opacity ?? 0.55,
      additive: !!o.additive,
    });
    this.box = o.box ?? 260;
    const w = o.wind || [24, -6, 12];
    this.wx = w[0]; this.wy = w[1]; this.wz = w[2];
    const c = o.color || [0.92, 0.96, 1.0];
    this.cr = c[0]; this.cg = c[1]; this.cb = c[2];
    this.size = o.size ?? 1.8;
    this._seeded = false;
    this._streakLook = lookLevel('fxMotionStreaks', { pc });
    if (this._streakLook >= 2) {
      const wLen = Math.hypot(this.wx, this.wy, this.wz) || 1;
      this.mat.uniforms.uStreakMode.value = 1.0;
      this.mat.uniforms.uStreakDir.value.set(this.wx / wLen, this.wy / wLen, this.wz / wLen);
    }
  }

  update(dt, camPos) {
    if (!camPos || this.cap <= 0) return;
    const half = this.box * 0.5;
    if (!this._seeded) {
      this._seeded = true;
      for (let i = 0; i < this.cap; i++) {
        this.spawn(
          camPos.x + (Math.random() - 0.5) * this.box,
          camPos.y + (Math.random() - 0.5) * this.box,
          camPos.z + (Math.random() - 0.5) * this.box,
          this.wx * (0.8 + Math.random() * 0.4),
          this.wy * (0.8 + Math.random() * 0.4),
          this.wz * (0.8 + Math.random() * 0.4),
          10,
          this.size * (0.7 + Math.random() * 0.6),
          this.cr, this.cg, this.cb, 0.7,
          this.defaultCell,
        );
      }
    }
    // Keep count matched to cap
    if (this.count > this.cap) this.count = this.cap;
    const n = this.count;
    const softEdge = this._streakLook >= 1;
    const invHalf = half > 0 ? 1 / half : 0;
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      let px = this.pos[i3] + this.vel[i3] * dt;
      let py = this.pos[i3 + 1] + this.vel[i3 + 1] * dt;
      let pz = this.pos[i3 + 2] + this.vel[i3 + 2] * dt;
      if (px - camPos.x > half) px -= this.box;
      else if (px - camPos.x < -half) px += this.box;
      if (py - camPos.y > half) py -= this.box;
      else if (py - camPos.y < -half) py += this.box;
      if (pz - camPos.z > half) pz -= this.box;
      else if (pz - camPos.z < -half) pz += this.box;
      this.pos[i3] = px; this.pos[i3 + 1] = py; this.pos[i3 + 2] = pz;
      if (softEdge) {
        const dx = Math.abs(px - camPos.x);
        const dy = Math.abs(py - camPos.y);
        const dz = Math.abs(pz - camPos.z);
        const edge = (dx > dy ? (dx > dz ? dx : dz) : (dy > dz ? dy : dz)) * invHalf;
        const fade = edge > 0.72 ? Math.max(0, (1.0 - edge) / 0.28) : 1.0;
        this.col[i * 4 + 3] = 0.7 * fade;
      }
    }
    this._uploadRange();
  }
}

/**
 * Spindrift curtains falling off rim line segments.
 */
export class Curtains extends InstancedSprites {
  constructor(THREE, o = {}) {
    const pc = o.pc !== false;
    const max = o.max ?? (pc ? 900 : 200);
    super(THREE, max, {
      pc,
      cell: FX_CELL.SMOKE,
      gravity: 4.5,
      drag: 0.35,
      opacity: o.opacity ?? 0.42,
      growRate: 0.22,
    });
    this.rims = o.rims || []; // [[x0,y0,z0,x1,y1,z1], ...]
    this.rate = o.rate ?? (pc ? 140 : 40);
    const c = o.color || [0.9, 0.95, 1.0];
    this.cr = c[0]; this.cg = c[1]; this.cb = c[2];
    this._acc = 0;
  }

  update(dt) {
    if (dt > 0 && this.rims.length > 0 && this.cap > 0) {
      this._acc += dt * this.rate * (this.cap / Math.max(1, this.max));
      while (this._acc >= 1 && this.count < this.cap) {
        this._acc -= 1;
        const r = this.rims[(Math.random() * this.rims.length) | 0];
        const t = Math.random();
        const px = r[0] + (r[3] - r[0]) * t;
        const py = r[1] + (r[4] - r[1]) * t;
        const pz = r[2] + (r[5] - r[2]) * t;
        this.spawn(
          px, py, pz,
          (Math.random() - 0.5) * 14, -4 - Math.random() * 8, (Math.random() - 0.5) * 14,
          3.0 + Math.random() * 2.5,
          16 + Math.random() * 18,
          this.cr, this.cg, this.cb, 0.65,
          FX_CELL.SMOKE_VAR0 + ((Math.random() * 8) | 0),
        );
      }
    }
    super.update(dt);
  }
}

/**
 * Dust plume trail behind a moving emitter (e.g., land ship tracks).
 */
export class Plume extends InstancedSprites {
  constructor(THREE, o = {}) {
    const pc = o.pc !== false;
    const max = o.max ?? (pc ? 1000 : 220);
    super(THREE, max, {
      pc,
      cell: FX_CELL.SMOKE,
      gravity: -2.0,
      drag: 0.6,
      opacity: o.opacity ?? 0.5,
      growRate: 0.30,
    });
    this.rate = o.rate ?? (pc ? 160 : 45);
    const c = o.color || [0.82, 0.70, 0.52];
    this.cr = c[0]; this.cg = c[1]; this.cb = c[2];
    this.spread = o.spread ?? 28;
    this.size = o.size ?? 24;
    this._acc = 0;
  }

  update(dt, emitPos, emitVel) {
    if (dt > 0 && emitPos && this.cap > 0) {
      const spd = emitVel ? Math.hypot(emitVel.x, emitVel.y, emitVel.z) : 20;
      if (spd > 1) {
        this._acc += dt * this.rate * (this.cap / Math.max(1, this.max));
        while (this._acc >= 1 && this.count < this.cap) {
          this._acc -= 1;
          this.spawn(
            emitPos.x + (Math.random() - 0.5) * this.spread,
            emitPos.y + Math.random() * 8,
            emitPos.z + (Math.random() - 0.5) * this.spread,
            (Math.random() - 0.5) * 12, 4 + Math.random() * 10, (Math.random() - 0.5) * 12,
            2.5 + Math.random() * 2.5,
            this.size * (0.7 + Math.random() * 0.7),
            this.cr, this.cg, this.cb, 0.72,
            FX_CELL.SMOKE_VAR0 + ((Math.random() * 8) | 0),
          );
        }
      }
    }
    super.update(dt);
  }
}

/**
 * On-demand bursts: shards, dust, steam, fire, soot.
 */
export class Burst extends InstancedSprites {
  constructor(THREE, o = {}) {
    const pc = o.pc !== false;
    const max = o.max ?? (pc ? 1500 : 340);
    super(THREE, max, {
      pc,
      cell: FX_CELL.SMOKE,
      gravity: 14,
      drag: 0.45,
      opacity: o.opacity ?? 0.85,
      growRate: 0.18,
    });
  }

  emit(pos, kind = 'dust', count = 24, scale = 1, tint = null) {
    const n = Math.min(count, this.cap - this.count);
    let r = 0.85, g = 0.82, b = 0.76, cell = FX_CELL.SMOKE, spd = 45, sz = 10, life = 1.6;
    if (kind === 'shards') { r = 0.75; g = 0.90; b = 1.0; cell = FX_CELL.SHARD; spd = 95; sz = 5; life = 1.4; }
    else if (kind === 'steam') { r = 0.94; g = 0.97; b = 1.0; cell = FX_CELL.SMOKE_VAR0; spd = 28; sz = 18; life = 2.2; }
    else if (kind === 'fire') { r = 1.0; g = 0.52; b = 0.16; cell = FX_CELL.SPARK; spd = 65; sz = 14; life = 0.9; }
    else if (kind === 'soot') { r = 0.18; g = 0.17; b = 0.16; cell = FX_CELL.SMOKE_VAR0 + 2; spd = 35; sz = 20; life = 2.6; }
    if (tint) { r = tint.r ?? r; g = tint.g ?? g; b = tint.b ?? b; }

    let rem = n;
    if (this._glowLook >= 2 && kind === 'fire' && rem >= 3) {
      // Expanding shockwave ring + incandescent core flash within the same particle budget
      this.spawn(
        pos.x, pos.y, pos.z,
        0, 6 * scale, 0,
        0.38,
        sz * 1.45 * scale,
        1.0, 0.88, 0.62, 0.85,
        FX_CELL.RING,
      );
      this.spawn(
        pos.x, pos.y, pos.z,
        0, 10 * scale, 0,
        0.32,
        sz * 1.25 * scale,
        1.0, 0.95, 0.78, 0.95,
        FX_CELL.SPARK,
      );
      rem -= 2;
    }

    const coreCount = (this._glowLook >= 1 && kind === 'fire') ? Math.max(1, (rem * 0.25) | 0) : 0;
    for (let i = 0; i < rem; i++) {
      const a = Math.random() * Math.PI * 2;
      const el = (Math.random() - 0.2) * Math.PI * 0.5;
      const s = spd * (0.4 + Math.random() * 0.8) * scale;
      let pr = r, pg = g, pb = b;
      if (i < coreCount) {
        // Warmer incandescent core embers
        pr = Math.min(1, r + 0.08);
        pg = Math.min(1, g + 0.26);
        pb = Math.min(1, b + 0.24);
      }
      this.spawn(
        pos.x, pos.y, pos.z,
        Math.cos(a) * Math.cos(el) * s,
        Math.sin(el) * s + 10 * scale,
        Math.sin(a) * Math.cos(el) * s,
        life * (0.6 + Math.random() * 0.6),
        sz * (0.6 + Math.random() * 0.8) * scale,
        pr, pg, pb, 0.9,
        cell,
      );
    }
  }
}

/**
 * Snow glints near the camera (PC only; phone is a zero-cost no-op).
 */
export class Sparkles extends InstancedSprites {
  constructor(THREE, o = {}) {
    const pc = o.pc !== false;
    const max = pc ? (o.max ?? 900) : 0;
    super(THREE, max, {
      pc,
      cell: FX_CELL.SPARK,
      opacity: 0.95,
      additive: true,
    });
    this.pc = pc;
    this.radius = o.radius ?? 180;
    this._seeded = false;
    this._sparkleLook = lookLevel('fxMotionStreaks', { pc });
  }

  update(dt, camPos, groundFn) {
    if (!this.pc || !camPos || this.cap <= 0) return;
    const rich = this._sparkleLook >= 2;
    if (!this._seeded) {
      this._seeded = true;
      for (let i = 0; i < this.cap; i++) {
        const rx = camPos.x + (Math.random() - 0.5) * this.radius * 2;
        const rz = camPos.z + (Math.random() - 0.5) * this.radius * 2;
        const gy = groundFn ? (groundFn(rx, rz) ?? 0) : 0;
        let r = 1.0, g = 0.98, b = 0.92;
        if (rich) {
          if ((i & 1) === 0) { r = 0.84; g = 0.94; b = 1.0; }
          else { r = 1.0; g = 0.96; b = 0.84; }
        }
        this.spawn(rx, gy + 0.6, rz, 0, 0, 0, 10, 0.8 + Math.random() * 1.1, r, g, b, Math.random(), FX_CELL.SPARK);
      }
    }
    if (this.count > this.cap) this.count = this.cap;
    const r2 = this.radius * this.radius;
    for (let i = 0; i < this.count; i++) {
      const i3 = i * 3;
      const dx = this.pos[i3] - camPos.x;
      const dz = this.pos[i3 + 2] - camPos.z;
      if (dx * dx + dz * dz > r2) {
        const rx = camPos.x + (Math.random() - 0.5) * this.radius * 2;
        const rz = camPos.z + (Math.random() - 0.5) * this.radius * 2;
        const gy = groundFn ? (groundFn(rx, rz) ?? 0) : 0;
        this.pos[i3] = rx;
        this.pos[i3 + 1] = gy + 0.6;
        this.pos[i3 + 2] = rz;
      }
      // Subtle twinkle (sharper crystalline specular peak when fxMotionStreaks is high)
      const s = Math.abs(Math.sin(i * 1.7 + this.life[i] * 5.0));
      this.col[i * 4 + 3] = rich ? (0.18 + 0.82 * s * s) : (0.25 + 0.75 * s);
      this.life[i] += dt;
    }
    this._uploadRange();
  }
}

/**
 * Soft dark blob shadows projected onto ground(x, z) under player, wingmen, or props.
 * Phone's primary shadow solution (1 draw call).
 */
export class BlobShadow {
  constructor(THREE, max = 16, o = {}) {
    this.THREE = THREE;
    this.max = Math.max(1, max | 0);
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);

    const atlas = getSharedAtlas(THREE, o.pc !== false);
    const mat = new THREE.MeshBasicMaterial({
      map: atlas,
      color: 0x050810,
      transparent: true,
      opacity: o.opacity ?? 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      fog: false,
    });
    // Restrict UVs to cell 0 (soft dot)
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * 0.25, 0.75 + uv.getY(i) * 0.25);
    }

    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 2;
    this._geo = geo;
    this._mat = mat;
    this._m4 = new THREE.Matrix4();
    this._pos = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._scl = new THREE.Vector3();
  }

  /**
   * Update blob shadows for a list of { pos, radius } in stage-local coordinates.
   */
  update(items, groundFn) {
    if (!items || !groundFn) {
      this.mesh.count = 0;
      return;
    }
    let n = 0;
    for (let i = 0; i < items.length && n < this.max; i++) {
      const it = items[i];
      if (!it || !it.pos) continue;
      const g = groundFn(it.pos.x, it.pos.z);
      if (g == null) continue;
      const h = it.pos.y - g;
      if (h < -5 || h > 220) continue;
      const fade = 1 - Math.max(0, h) / 220;
      const r = (it.radius || 12) * (1 + Math.max(0, h) * 0.012) * (0.4 + 0.6 * fade);
      this._pos.set(it.pos.x, g + 0.35, it.pos.z);
      this._scl.set(r * 2, 1, r * 2);
      this._m4.compose(this._pos, this._quat, this._scl);
      this.mesh.setMatrixAt(n++, this._m4);
    }
    this.mesh.count = n;
    if (n > 0) this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this._geo.dispose();
    this._mat.dispose();
  }
}

const HAZE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const HAZE_FRAG = /* glsl */ `
uniform sampler2D tDiffuse;
uniform float uTime;
uniform float uStrength;
uniform float uLookLevel;
varying vec2 vUv;

float h21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
    mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 uv = vUv;
  float low = 0.0;
  if (uStrength > 0.0001) {
    // Stronger shimmer near bottom of frame (closer to hot ground)
    low = smoothstep(0.65, 0.0, uv.y);
    float n1 = vn(uv * vec2(26.0, 42.0) + vec2(0.0, -uTime * 3.8)) - 0.5;
    float n2 = vn(uv * vec2(52.0, 74.0) + vec2(uTime * 1.4, -uTime * 5.2)) - 0.5;
    if (uLookLevel > 0.5) {
      // Edge-tapered convection shimmer to prevent border clamping artifacts
      float edgeMask = smoothstep(0.0, 0.08, uv.x) * smoothstep(1.0, 0.92, uv.x) * smoothstep(0.0, 0.05, uv.y);
      float wave = sin(uv.y * 55.0 - uTime * 6.5) * 0.16;
      uv += vec2(n1 + wave, n2) * uStrength * low * edgeMask;
    } else {
      uv += vec2(n1, n2) * uStrength * low;
    }
  }
  vec4 col = texture2D(tDiffuse, clamp(uv, vec2(0.001), vec2(0.999)));
  if (uLookLevel > 1.5 && uStrength > 0.0001) {
    // Subtle warm desert-mirage luminance lift near the hot horizon
    float mirage = low * smoothstep(0.0, 0.0025, uStrength);
    col.rgb += vec3(0.025, 0.014, 0.002) * mirage;
  }
  gl_FragColor = col;
}
`;

/**
 * PC-only half-resolution heat haze pass executed inside stage_kit.js render().
 * Zero extra passes added to main.js.
 */
export class HeatHaze {
  constructor(THREE, o = {}) {
    this.THREE = THREE;
    this.enabled = o.enabled !== false && o.pc !== false;
    this.maxHeight = o.maxHeight ?? 60;
    this.amplitude = o.amplitude ?? 0.003;
    this._hazeLook = lookLevel('fxHeatHazeEdge', { pc: o.pc !== false }, true);
    this._rt = null;
    this._w = 0;
    this._h = 0;
    this._size = new THREE.Vector2();

    this._scene = new THREE.Scene();
    this._cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this._geo = new THREE.PlaneGeometry(2, 2);
    this._mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uStrength: { value: 0 },
        uLookLevel: { value: this._hazeLook },
      },
      vertexShader: HAZE_VERT,
      fragmentShader: HAZE_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this._quad = new THREE.Mesh(this._geo, this._mat);
    this._scene.add(this._quad);
  }

  update(dt) {
    this._mat.uniforms.uTime.value += dt;
  }

  render(renderer, stageScene, stageCam, target, heightAboveGround = 0) {
    if (!this.enabled || !renderer || typeof renderer.getDrawingBufferSize !== 'function') {
      if (renderer) {
        renderer.setRenderTarget(target || null);
        renderer.clear();
        renderer.render(stageScene, stageCam);
      }
      return;
    }

    const k = 1 - Math.max(0, Math.min(1, heightAboveGround / this.maxHeight));
    const smoothK = k * k * (3 - 2 * k);
    if (smoothK <= 0.01) {
      renderer.setRenderTarget(target || null);
      renderer.clear();
      renderer.render(stageScene, stageCam);
      return;
    }

    renderer.getDrawingBufferSize(this._size);
    const hw = Math.max(2, (this._size.x * 0.5) | 0);
    const hh = Math.max(2, (this._size.y * 0.5) | 0);
    if (!this._rt || this._w !== hw || this._h !== hh) {
      if (this._rt) this._rt.dispose();
      this._rt = new this.THREE.WebGLRenderTarget(hw, hh, {
        minFilter: this.THREE.LinearFilter,
        magFilter: this.THREE.LinearFilter,
      });
      this._w = hw;
      this._h = hh;
    }

    // Draw stage into half-res target, then distort into destination target
    renderer.setRenderTarget(this._rt);
    renderer.clear();
    renderer.render(stageScene, stageCam);

    this._mat.uniforms.tDiffuse.value = this._rt.texture;
    this._mat.uniforms.uStrength.value = this.amplitude * smoothK;

    renderer.setRenderTarget(target || null);
    renderer.clear();
    renderer.render(this._scene, this._cam);
  }

  dispose() {
    if (this._rt) {
      this._rt.dispose();
      this._rt = null;
    }
    this._geo.dispose();
    this._mat.dispose();
  }
}
