// Procedural instanced asteroid/rock field with 3-LOD icospheres, vertex-shader tumble,
// sphere collision within 600 m, ray queries, and fixed-size breakable debris pool (G18).
// Zero per-frame allocations.

import { Burst } from './stage_fx.js';
import { lookLevel } from './stage_look.js';

// ---- 3D Simplex Noise (Gustavson) for deterministic rock displacement ----
const F3 = 1 / 3;
const G3 = 1 / 6;
const GRAD3 = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
  [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
  [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
];

const PERM = new Uint8Array(512);
const PERM12 = new Uint8Array(512);
(function initPerm() {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let s = 1337;
  for (let i = 255; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  for (let i = 0; i < 512; i++) {
    PERM[i] = p[i & 255];
    PERM12[i] = PERM[i] % 12;
  }
}());

function simplex3(xin, yin, zin) {
  let n0 = 0, n1 = 0, n2 = 0, n3 = 0;
  const s = (xin + yin + zin) * F3;
  const i = Math.floor(xin + s);
  const j = Math.floor(yin + s);
  const k = Math.floor(zin + s);
  const t = (i + j + k) * G3;
  const x0 = xin - (i - t);
  const y0 = yin - (j - t);
  const z0 = zin - (k - t);

  let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) {
    if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
    else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
  } else {
    if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
    else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
    else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
  }

  const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
  const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
  const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;

  const ii = i & 255, jj = j & 255, kk = k & 255;

  let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
  if (t0 > 0) {
    const gi0 = PERM12[ii + PERM[jj + PERM[kk]]];
    t0 *= t0;
    n0 = t0 * t0 * (GRAD3[gi0][0] * x0 + GRAD3[gi0][1] * y0 + GRAD3[gi0][2] * z0);
  }
  let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
  if (t1 > 0) {
    const gi1 = PERM12[ii + i1 + PERM[jj + j1 + PERM[kk + k1]]];
    t1 *= t1;
    n1 = t1 * t1 * (GRAD3[gi1][0] * x1 + GRAD3[gi1][1] * y1 + GRAD3[gi1][2] * z1);
  }
  let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
  if (t2 > 0) {
    const gi2 = PERM12[ii + i2 + PERM[jj + j2 + PERM[kk + k2]]];
    t2 *= t2;
    n2 = t2 * t2 * (GRAD3[gi2][0] * x2 + GRAD3[gi2][1] * y2 + GRAD3[gi2][2] * z2);
  }
  let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
  if (t3 > 0) {
    const gi3 = PERM12[ii + 1 + PERM[jj + 1 + PERM[kk + 1]]];
    t3 *= t3;
    n3 = t3 * t3 * (GRAD3[gi3][0] * x3 + GRAD3[gi3][1] * y3 + GRAD3[gi3][2] * z3);
  }
  return 32 * (n0 + n1 + n2 + n3);
}

export function fbm3(x, y, z) {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let o = 0; o < 3; o++) {
    sum += amp * simplex3(x * freq, y * freq, z * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return sum;
}

const SHAPE_COUNT = 6;
const LOD_DETAILS = [3, 2, 1];
const LOD_COUNT = 3;
const COLLIDE_RANGE = 600;
const KIND_COLORS = [
  0x78746e, // stone
  0x666a72, // slate
  0x8c8276, // regolith
  0xa8c6dc, // ice / comet
  0x5a5652, // dark basalt
  0x847668, // iron-dust
];

function buildRockGeometry(THREE, shapeIdx, detail, useAO = false) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;
  const seedX = (shapeIdx + 1) * 13.7;
  const seedY = (shapeIdx + 1) * 29.3;
  const seedZ = (shapeIdx + 1) * 47.1;
  const colors = useAO ? new Float32Array(pos.count * 3) : null;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const len = Math.hypot(vx, vy, vz) || 1;
    const nx = vx / len;
    const ny = vy / len;
    const nz = vz / len;
    const disp = 0.25 * fbm3(nx * 1.7 + seedX, ny * 1.7 + seedY, nz * 1.7 + seedZ);
    const r = 1 + disp;
    pos.setXYZ(i, nx * r, ny * r, nz * r);
    if (colors) {
      // Baked crevice AO: recessed valleys darker, exposed ridges slightly brighter
      const ao = Math.max(0.72, Math.min(1.12, 0.94 + disp * 0.65));
      const i3 = i * 3;
      colors[i3] = ao;
      colors[i3 + 1] = ao;
      colors[i3 + 2] = ao;
    }
  }
  pos.needsUpdate = true;
  if (colors) geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function createTumbleMaterial(THREE, baseColor, timeUniform, rockLook = 0) {
  const mat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.92,
    metalness: 0.08,
    vertexColors: rockLook >= 1,
  });
  const detailOn = rockLook >= 2;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRockTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aTumble;
        uniform float uRockTime;${detailOn ? '\nvarying vec3 vRockLocal;' : ''}
        vec3 rockRotAxis(vec3 v, vec3 k, float ang) {
          float c = cos(ang);
          float s = sin(ang);
          return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
        }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        float _rAngN = uRockTime * aTumble.w;
        vec3 _rAxisN = normalize(aTumble.xyz + vec3(0.0, 0.0001, 0.0));
        objectNormal = rockRotAxis(objectNormal, _rAxisN, _rAngN);`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>${detailOn ? '\nvRockLocal = transformed;' : ''}
        float _rAng = uRockTime * aTumble.w;
        vec3 _rAxis = normalize(aTumble.xyz + vec3(0.0, 0.0001, 0.0));
        transformed = rockRotAxis(transformed, _rAxis, _rAng);`,
      );
    if (detailOn) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vRockLocal;`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float _rkG1 = sin(vRockLocal.x * 19.0 + vRockLocal.y * 7.0) * sin(vRockLocal.y * 23.0 - vRockLocal.z * 11.0) * sin(vRockLocal.z * 17.0 + vRockLocal.x * 13.0);
          float _rkG2 = sin(vRockLocal.x * 41.0) * cos(vRockLocal.y * 37.0) * sin(vRockLocal.z * 43.0);
          float _rkMicro = _rkG1 * 0.65 + _rkG2 * 0.35;
          diffuseColor.rgb *= (0.95 + 0.11 * _rkMicro);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor - 0.09 * _rkMicro, 0.45, 0.98);`,
        )
        .replace(
          '#include <dithering_fragment>',
          `{
            float _rkRim = pow(1.0 - clamp(abs(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 3.2);
            gl_FragColor.rgb += vec3(0.09, 0.11, 0.14) * _rkRim;
          }
          #include <dithering_fragment>`,
        );
    }
  };
  mat.customProgramCacheKey = () => (detailOn ? 'stage_rock_tumble_v2' : 'stage_rock_tumble_v1');
  return mat;
}

/**
 * Instanced space rock field with 6 shapes x 3 LODs, GPU tumble, raycast,
 * sphere push within 600 m, and fixed-size breakable debris pool.
 */
export class RockField {
  constructor(THREE, opts = {}) {
    this.THREE = THREE;
    this.pc = opts.pc != null ? !!opts.pc : !opts.phone;
    this.phone = !this.pc;
    this.maxRocks = Math.max(16, (opts.maxRocks ?? (this.pc ? 400 : 160)) | 0);
    this.poolSize = Math.max(12, (opts.poolSize ?? (this.pc ? 300 : 100)) | 0);

    const lodScale = this.pc ? 1.0 : 0.6;
    this._lod0Sq = (400 * lodScale) * (400 * lodScale);
    this._lod1Sq = (1500 * lodScale) * (1500 * lodScale);

    this.group = new THREE.Group();
    this.group.name = 'stage_rock_field';

    this._timeU = { value: 0 };
    this._rng = (opts.seed ?? 918273) >>> 0;

    // 6 shapes x 3 LODs = 18 InstancedMeshes (at most 18 draw calls)
    this._geos = [];
    this._mats = [];
    this._meshes = []; // [shape * 3 + lod]
    this._tumbleAttrs = [];
    this._counts = new Int32Array(SHAPE_COUNT * LOD_COUNT);

    const rockLook = lookLevel('rockDetailLook', opts);
    const capPerMesh = this.maxRocks + this.poolSize;
    for (let s = 0; s < SHAPE_COUNT; s++) {
      const mat = createTumbleMaterial(THREE, opts.color ?? KIND_COLORS[s % KIND_COLORS.length], this._timeU, rockLook);
      this._mats.push(mat);
      for (let l = 0; l < LOD_COUNT; l++) {
        const geo = buildRockGeometry(THREE, s, LOD_DETAILS[l], rockLook >= 1);
        const tumbleArr = new Float32Array(capPerMesh * 4);
        const tumbleAttr = new THREE.InstancedBufferAttribute(tumbleArr, 4);
        geo.setAttribute('aTumble', tumbleAttr);

        const mesh = new THREE.InstancedMesh(geo, mat, capPerMesh);
        mesh.count = 0;
        mesh.frustumCulled = false;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        this.group.add(mesh);

        this._geos.push(geo);
        this._meshes.push(mesh);
        this._tumbleAttrs.push(tumbleAttr);
      }
    }

    // Dust burst for breakAt
    this._burst = new Burst(THREE, { pc: this.pc, max: this.pc ? 400 : 140 });
    this._burst.gravity = 0;
    this._burst.drag = 0.8;
    this.group.add(this._burst.mesh);

    // Preallocated rock records
    this._rocks = [];
    for (let i = 0; i < this.maxRocks; i++) {
      this._rocks.push({
        alive: false,
        pos: new THREE.Vector3(),
        radius: 10,
        kind: 0,
        shape: 0,
        ax: 0, ay: 1, az: 0, spin: 0.2,
      });
    }
    this._rockLen = 0;
    this._aliveRocks = 0;

    // Fixed-size debris pool (ring buffer, never grows)
    this._pool = [];
    for (let i = 0; i < this.poolSize; i++) {
      this._pool.push({
        alive: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        radius: 4,
        shape: i % SHAPE_COUNT,
        ax: 0, ay: 1, az: 0, spin: 0.6,
        life: 0,
      });
    }
    this._poolCursor = 0;
    this._aliveDebris = 0;

    // Scratch objects (zero per-frame allocation)
    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._scl = new THREE.Vector3();
    this._camLast = new THREE.Vector3(1e9, 1e9, 1e9);
    this._dirty = true;
  }

  _rand() {
    this._rng = (this._rng * 1664525 + 1013904223) >>> 0;
    return (this._rng >>> 8) / 16777216;
  }

  /**
   * Add a rock at stage-local position `pos` with `radius` and `kind` (0..5).
   * Returns its index, or -1 if at capacity.
   */
  add(pos, radius, kind = 0) {
    if (this._rockLen >= this.maxRocks) return -1;
    const idx = this._rockLen++;
    const rec = this._rocks[idx];
    rec.alive = true;
    rec.pos.copy(pos);
    rec.radius = Math.max(0.5, radius || 10);
    rec.kind = kind | 0;
    rec.shape = Math.abs(kind | 0) % SHAPE_COUNT;

    // Deterministic random tumble axis and speed
    let ax = this._rand() * 2 - 1;
    let ay = this._rand() * 2 - 1;
    let az = this._rand() * 2 - 1;
    const al = Math.hypot(ax, ay, az) || 1;
    rec.ax = ax / al;
    rec.ay = ay / al;
    rec.az = az / al;
    rec.spin = (this._rand() * 0.45 + 0.08) * (this._rand() < 0.5 ? -1 : 1);

    this._aliveRocks++;
    this._dirty = true;
    return idx;
  }

  get count() {
    return this._aliveRocks + this._aliveDebris;
  }

  get rockCount() {
    return this._aliveRocks;
  }

  get debrisCount() {
    return this._aliveDebris;
  }

  /**
   * Break rock `index` into 3..6 pool pieces with radius 0.35..0.5 of parent
   * and outward velocity 8..20 m/s, emitting dust via stage_fx Burst.
   */
  breakAt(index, power = 1) {
    if (index < 0 || index >= this._rockLen) return 0;
    const rec = this._rocks[index];
    if (!rec || !rec.alive) return 0;

    rec.alive = false;
    this._aliveRocks--;

    const pieces = 3 + ((this._rand() * 4) | 0); // 3 to 6
    const pScale = power > 0 ? Math.min(2.0, Math.max(0.5, power)) : 1.0;

    for (let i = 0; i < pieces; i++) {
      const slot = this._pool[this._poolCursor];
      this._poolCursor = (this._poolCursor + 1) % this.poolSize;
      if (!slot.alive) {
        slot.alive = true;
        this._aliveDebris++;
      }

      let dx = this._rand() * 2 - 1;
      let dy = this._rand() * 2 - 1;
      let dz = this._rand() * 2 - 1;
      const dl = Math.hypot(dx, dy, dz) || 1;
      dx /= dl; dy /= dl; dz /= dl;

      const rFrac = 0.35 + this._rand() * 0.15; // 0.35 .. 0.5
      const spd = (8 + this._rand() * 12) * pScale; // 8 .. 20 m/s
      const offset = rec.radius * 0.35;

      slot.radius = Math.max(0.5, rec.radius * rFrac);
      slot.pos.set(
        rec.pos.x + dx * offset,
        rec.pos.y + dy * offset,
        rec.pos.z + dz * offset,
      );
      slot.vel.set(dx * spd, dy * spd, dz * spd);
      slot.shape = (rec.shape + i) % SHAPE_COUNT;

      let ax = this._rand() * 2 - 1;
      let ay = this._rand() * 2 - 1;
      let az = this._rand() * 2 - 1;
      const al = Math.hypot(ax, ay, az) || 1;
      slot.ax = ax / al;
      slot.ay = ay / al;
      slot.az = az / al;
      slot.spin = (0.4 + this._rand() * 1.1) * (this._rand() < 0.5 ? -1 : 1);
      slot.life = 28 + this._rand() * 16;
    }

    this._burst.emit(rec.pos, 'dust', this.pc ? 18 : 8, Math.max(0.6, rec.radius * 0.08));
    this._dirty = true;
    return pieces;
  }

  /**
   * Ray-sphere test against all alive rocks.
   * Returns hit distance (< L) or L if none. Writes out.normal, out.point, out.index if provided.
   */
  ray(P, D, L, out) {
    let best = L;
    let hitIdx = -1;
    let hx = 0, hy = 0, hz = 0;

    for (let i = 0; i < this._rockLen; i++) {
      const r = this._rocks[i];
      if (!r.alive) continue;
      const ox = P.x - r.pos.x;
      const oy = P.y - r.pos.y;
      const oz = P.z - r.pos.z;
      const b = ox * D.x + oy * D.y + oz * D.z;
      const c = ox * ox + oy * oy + oz * oz - r.radius * r.radius;
      if (c > 0 && b > 0) continue;
      const disc = b * b - c;
      if (disc < 0) continue;
      let t = -b - Math.sqrt(disc);
      if (t < 0) t = 0;
      if (t < best) {
        best = t;
        hitIdx = i;
        hx = P.x + D.x * t;
        hy = P.y + D.y * t;
        hz = P.z + D.z * t;
      }
    }

    if (hitIdx >= 0 && out) {
      const r = this._rocks[hitIdx];
      out.index = hitIdx;
      if (out.point) out.point.set(hx, hy, hz);
      if (out.normal) {
        const nx = hx - r.pos.x;
        const ny = hy - r.pos.y;
        const nz = hz - r.pos.z;
        const nl = Math.hypot(nx, ny, nz) || 1;
        out.normal.set(nx / nl, ny / nl, nz / nl);
      }
    }
    return best;
  }

  /**
   * Break any rocks intersected by a cylinder beam (P + D * s, radius R).
   * Returns number of rocks broken. Zero allocations.
   */
  beam(P, D, L, R = 18) {
    let broken = 0;
    for (let i = 0; i < this._rockLen; i++) {
      const r = this._rocks[i];
      if (!r.alive) continue;
      const dx = r.pos.x - P.x;
      const dy = r.pos.y - P.y;
      const dz = r.pos.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < -r.radius || s > L + r.radius) continue;
      const cs = s < 0 ? 0 : s > L ? L : s;
      const px = P.x + D.x * cs - r.pos.x;
      const py = P.y + D.y * cs - r.pos.y;
      const pz = P.z + D.z * cs - r.pos.z;
      const rr = r.radius + R;
      if (px * px + py * py + pz * pz <= rr * rr) {
        if (this.breakAt(i, 1.2) > 0) broken++;
      }
    }
    return broken;
  }

  /**
   * Sphere collision push-out against rocks within 600 m (73 §5).
   * Returns true if overlapping and writes push-out vector into `out`.
   */
  push(p, radius, out) {
    let px = 0, py = 0, pz = 0;
    let hit = false;
    const rangeSq = COLLIDE_RANGE * COLLIDE_RANGE;

    for (let i = 0; i < this._rockLen; i++) {
      const r = this._rocks[i];
      if (!r.alive) continue;
      const dx = p.x - r.pos.x;
      const dy = p.y - r.pos.y;
      const dz = p.z - r.pos.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > rangeSq) continue;
      const minD = radius + r.radius;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const pen = minD - d;
        if (d > 1e-6) {
          const inv = pen / d;
          px += dx * inv;
          py += dy * inv;
          pz += dz * inv;
        } else {
          py += pen;
        }
        hit = true;
      }
    }
    if (hit && out) out.set(px, py, pz);
    return hit;
  }

  _rebuildInstances(cx, cy, cz) {
    this._counts.fill(0);
    const m4 = this._m4;
    const q = this._q;
    const scl = this._scl;

    // 1. Main rocks
    for (let i = 0; i < this._rockLen; i++) {
      const r = this._rocks[i];
      if (!r.alive) continue;
      const dx = r.pos.x - cx;
      const dy = r.pos.y - cy;
      const dz = r.pos.z - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      const lod = d2 < this._lod0Sq ? 0 : d2 < this._lod1Sq ? 1 : 2;
      const bucket = r.shape * LOD_COUNT + lod;
      const slot = this._counts[bucket]++;

      scl.set(r.radius, r.radius, r.radius);
      m4.compose(r.pos, q, scl);
      this._meshes[bucket].setMatrixAt(slot, m4);

      const arr = this._tumbleAttrs[bucket].array;
      const off = slot * 4;
      arr[off] = r.ax;
      arr[off + 1] = r.ay;
      arr[off + 2] = r.az;
      arr[off + 3] = r.spin;
    }

    // 2. Active debris pool pieces
    if (this._aliveDebris > 0) {
      for (let i = 0; i < this.poolSize; i++) {
        const d = this._pool[i];
        if (!d.alive) continue;
        const dx = d.pos.x - cx;
        const dy = d.pos.y - cy;
        const dz = d.pos.z - cz;
        const d2 = dx * dx + dy * dy + dz * dz;
        const lod = d2 < this._lod0Sq ? 0 : d2 < this._lod1Sq ? 1 : 2;
        const bucket = d.shape * LOD_COUNT + lod;
        const slot = this._counts[bucket]++;

        scl.set(d.radius, d.radius, d.radius);
        m4.compose(d.pos, q, scl);
        this._meshes[bucket].setMatrixAt(slot, m4);

        const arr = this._tumbleAttrs[bucket].array;
        const off = slot * 4;
        arr[off] = d.ax;
        arr[off + 1] = d.ay;
        arr[off + 2] = d.az;
        arr[off + 3] = d.spin;
      }
    }

    for (let b = 0; b < SHAPE_COUNT * LOD_COUNT; b++) {
      const c = this._counts[b];
      const mesh = this._meshes[b];
      mesh.count = c;
      if (c > 0) {
        mesh.instanceMatrix.needsUpdate = true;
        this._tumbleAttrs[b].needsUpdate = true;
      }
    }
  }

  update(dt, camPos) {
    if (dt > 0) {
      this._timeU.value += dt;
      this._burst.update(dt);

      if (this._aliveDebris > 0) {
        for (let i = 0; i < this.poolSize; i++) {
          const d = this._pool[i];
          if (!d.alive) continue;
          d.life -= dt;
          if (d.life <= 0) {
            d.alive = false;
            this._aliveDebris--;
          } else {
            d.pos.x += d.vel.x * dt;
            d.pos.y += d.vel.y * dt;
            d.pos.z += d.vel.z * dt;
          }
        }
        this._dirty = true;
      }
    }

    const cx = camPos ? camPos.x : 0;
    const cy = camPos ? camPos.y : 0;
    const cz = camPos ? camPos.z : 0;
    const cdx = cx - this._camLast.x;
    const cdy = cy - this._camLast.y;
    const cdz = cz - this._camLast.z;
    if (this._dirty || (cdx * cdx + cdy * cdy + cdz * cdz) > 400) {
      this._camLast.set(cx, cy, cz);
      this._dirty = false;
      this._rebuildInstances(cx, cy, cz);
    }
  }

  dispose() {
    for (let i = 0; i < this._geos.length; i++) this._geos[i].dispose();
    for (let i = 0; i < this._mats.length; i++) this._mats[i].dispose();
    this._burst.dispose();
    this._geos.length = 0;
    this._mats.length = 0;
    this._meshes.length = 0;
  }
}
