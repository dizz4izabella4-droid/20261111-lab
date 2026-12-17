// stage_collide.js — Moving rigid-body collider for space stages (G18).
// Implements the exact Step 2 API from 74_gemini_order_G18_space_kit.md / 73 §4.
// Supports boxes, capsules, and hollow cylinder shells (axis = local +Z) attached
// to live Object3D frames (or null for fixed world). Zero per-frame allocations.

const EPS = 1e-6;
const RAY_EPS = 1e-9;

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function mat4Equals(a, b) {
  const ea = a.elements;
  const eb = b.elements;
  for (let i = 0; i < 16; i++) {
    if (ea[i] !== eb[i]) return false;
  }
  return true;
}

export class Collider {
  constructor(THREE) {
    this.THREE = THREE;
    this._shapes = [];
    this._dt = 0;

    // Preallocated scratch vectors & matrices (no allocations in hot paths)
    this._v0 = new THREE.Vector3();
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._probe = new THREE.Vector3();
    this._localP = new THREE.Vector3();
    this._localEnd = new THREE.Vector3();
    this._localD = new THREE.Vector3();
    this._localHit = new THREE.Vector3();
    this._localN = new THREE.Vector3();
    this._worldHit = new THREE.Vector3();
    this._worldN = new THREE.Vector3();
    this._prevPt = new THREE.Vector3();
    this._bestPt = new THREE.Vector3();
    this._bestN = new THREE.Vector3();
    this._capAB = new THREE.Vector3();
    this._capAxis = new THREE.Vector3();
    this._capU = new THREE.Vector3();
    this._capV = new THREE.Vector3();
  }

  get count() {
    return this._shapes.length;
  }

  get shapeCount() {
    return this._shapes.length;
  }

  _addShape(shape) {
    const T = this.THREE;
    shape.currM = new T.Matrix4();
    shape.prevM = new T.Matrix4();
    shape.invM = new T.Matrix4();
    shape.worldCenter = new T.Vector3();
    shape.maxScale = 1;
    shape.inited = false;
    shape.enabled = true;

    if (!shape.frame) {
      // Fixed world shape (identity matrix)
      shape.currM.identity();
      shape.prevM.identity();
      shape.invM.identity();
      shape.worldCenter.copy(shape.localCenter);
      shape.inited = true;
    } else {
      if (typeof shape.frame.updateWorldMatrix === 'function') {
        shape.frame.updateWorldMatrix(true, false);
      } else if (typeof shape.frame.updateMatrixWorld === 'function') {
        shape.frame.updateMatrixWorld(true);
      }
      shape.currM.copy(shape.frame.matrixWorld);
      shape.prevM.copy(shape.currM);
      shape.invM.copy(shape.currM).invert();
      this._updateBounds(shape);
      shape.inited = true;
    }

    this._shapes.push(shape);
    const list = this._shapes;
    return {
      shape,
      setEnabled(v) { shape.enabled = !!v; },
      /** [2026-12-17] 遠くて当たり判定を休ませるだけ（壊れて消えたのではない）。自動操縦の目（ray の far）には見える */
      setCulled(v) { shape.culled = !!v; shape.enabled = !v; },
      remove() {
        const i = list.indexOf(shape);
        if (i >= 0) list.splice(i, 1);
      },
    };
  }

  _updateBounds(s) {
    s.worldCenter.copy(s.localCenter).applyMatrix4(s.currM);
    const e = s.currM.elements;
    const sx = Math.sqrt(e[0] * e[0] + e[1] * e[1] + e[2] * e[2]); // [Claude 2026-12-14] sqrt: Math.hypot allocated per frame
    const sy = Math.sqrt(e[4] * e[4] + e[5] * e[5] + e[6] * e[6]);
    const sz = Math.sqrt(e[8] * e[8] + e[9] * e[9] + e[10] * e[10]);
    s.maxScale = sx > sy ? (sx > sz ? sx : sz) : (sy > sz ? sy : sz);
    if (s.maxScale < EPS) s.maxScale = 1;
  }

  /**
   * Box in frame's local space centred at `center` with half-extents `half`.
   * `frame` is a THREE.Object3D or null (null = fixed world).
   */
  addBox(center, half, frame = null) {
    const T = this.THREE;
    const c = new T.Vector3(center.x, center.y, center.z);
    const h = new T.Vector3(Math.abs(half.x), Math.abs(half.y), Math.abs(half.z));
    return this._addShape({
      type: 'box',
      frame: frame || null,
      center: c,
      half: h,
      localCenter: c.clone(),
      br: Math.hypot(h.x, h.y, h.z),
    });
  }

  /**
   * Capsule along segment `a`..`b` in frame's local space with radius `r`.
   * `frame` is a THREE.Object3D or null (null = fixed world).
   */
  addCapsule(a, b, r, frame = null) {
    const T = this.THREE;
    const va = new T.Vector3(a.x, a.y, a.z);
    const vb = new T.Vector3(b.x, b.y, b.z);
    const rad = Math.abs(r);
    const mid = new T.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const halfLen = va.distanceTo(vb) * 0.5;
    return this._addShape({
      type: 'capsule',
      frame: frame || null,
      a: va,
      b: vb,
      r: rad,
      localCenter: mid,
      br: halfLen + rad,
    });
  }

  /**
   * Hollow cylinder shell centred at frame origin with axis = frame's local +Z.
   * Radial walls [rIn, rOut], axial extent [-halfLen, +halfLen].
   */
  addCylinderShell(frame, rIn, rOut, halfLen) {
    const T = this.THREE;
    const a = Math.abs(rIn);
    const b = Math.abs(rOut);
    const ri = a <= b ? a : b;
    const ro = a <= b ? b : a;
    const hl = Math.abs(halfLen);
    return this._addShape({
      type: 'shell',
      frame: frame || null,
      rIn: ri,
      rOut: ro,
      halfLen: hl,
      localCenter: new T.Vector3(0, 0, 0),
      br: Math.hypot(ro, hl),
    });
  }

  /**
   * Remember each frame's matrixWorld from last frame to compute surface velocity.
   * Recomputes inverse matrixWorld only when the frame's matrixWorld changed.
   */
  update(dt) {
    this._dt = dt > EPS ? dt : 0;
    const shapes = this._shapes;
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      if (!s.enabled || !s.frame) continue;
      if (typeof s.frame.updateWorldMatrix === 'function') {
        s.frame.updateWorldMatrix(true, false);
      } else if (typeof s.frame.updateMatrixWorld === 'function') {
        s.frame.updateMatrixWorld(true);
      }
      s.prevM.copy(s.currM);
      if (!mat4Equals(s.currM, s.frame.matrixWorld)) {
        s.currM.copy(s.frame.matrixWorld);
        s.invM.copy(s.currM).invert();
        this._updateBounds(s);
      }
      s.inited = true;
    }
  }

  _computeVel(shape, worldPt, outVel) {
    if (!outVel) return;
    if (!shape.frame || this._dt <= EPS) {
      outVel.set(0, 0, 0);
      return;
    }
    this._v0.copy(worldPt).applyMatrix4(shape.invM);
    this._prevPt.copy(this._v0).applyMatrix4(shape.prevM);
    outVel.copy(worldPt).sub(this._prevPt).divideScalar(this._dt);
  }

  // Signed distance in local space (<= 0 inside solid, > 0 outside).
  // Writes closest surface point into outPt and unit outward normal into outN.
  _closestLocal(s, lp, outPt, outN) {
    if (s.type === 'box') {
      const lx = lp.x - s.center.x;
      const ly = lp.y - s.center.y;
      const lz = lp.z - s.center.z;
      const hx = s.half.x;
      const hy = s.half.y;
      const hz = s.half.z;
      const cx = clamp(lx, -hx, hx);
      const cy = clamp(ly, -hy, hy);
      const cz = clamp(lz, -hz, hz);
      const dx = lx - cx;
      const dy = ly - cy;
      const dz = lz - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 1e-12) {
        const d = Math.sqrt(d2);
        const inv = 1 / d;
        outPt.set(s.center.x + cx, s.center.y + cy, s.center.z + cz);
        outN.set(dx * inv, dy * inv, dz * inv);
        return d;
      }
      const px = hx - Math.abs(lx);
      const py = hy - Math.abs(ly);
      const pz = hz - Math.abs(lz);
      if (px <= py && px <= pz) {
        const sx = lx >= 0 ? 1 : -1;
        outPt.set(s.center.x + sx * hx, lp.y, lp.z);
        outN.set(sx, 0, 0);
        return -px;
      }
      if (py <= pz) {
        const sy = ly >= 0 ? 1 : -1;
        outPt.set(lp.x, s.center.y + sy * hy, lp.z);
        outN.set(0, sy, 0);
        return -py;
      }
      const sz = lz >= 0 ? 1 : -1;
      outPt.set(lp.x, lp.y, s.center.z + sz * hz);
      outN.set(0, 0, sz);
      return -pz;
    }

    if (s.type === 'capsule') {
      const abx = s.b.x - s.a.x;
      const aby = s.b.y - s.a.y;
      const abz = s.b.z - s.a.z;
      const ab2 = abx * abx + aby * aby + abz * abz;
      let t = 0;
      if (ab2 > 1e-12) {
        t = clamp(
          ((lp.x - s.a.x) * abx + (lp.y - s.a.y) * aby + (lp.z - s.a.z) * abz) / ab2,
          0,
          1,
        );
      }
      const qx = s.a.x + abx * t;
      const qy = s.a.y + aby * t;
      const qz = s.a.z + abz * t;
      const dx = lp.x - qx;
      const dy = lp.y - qy;
      const dz = lp.z - qz;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > RAY_EPS) {
        const inv = 1 / d;
        outN.set(dx * inv, dy * inv, dz * inv);
        outPt.set(qx + outN.x * s.r, qy + outN.y * s.r, qz + outN.z * s.r);
        return d - s.r;
      }
      outN.set(1, 0, 0);
      outPt.set(qx + s.r, qy, qz);
      return -s.r;
    }

    // Hollow cylinder shell: axis = local +Z, radial [rIn, rOut], z in [-halfLen, +halfLen].
    const rho = Math.sqrt(lp.x * lp.x + lp.y * lp.y);
    const rx = rho > RAY_EPS ? lp.x / rho : 1;
    const ry = rho > RAY_EPS ? lp.y / rho : 0;
    const cr = clamp(rho, s.rIn, s.rOut);
    const cz = clamp(lp.z, -s.halfLen, s.halfLen);
    const dr = rho - cr;
    const dz = lp.z - cz;
    const d2 = dr * dr + dz * dz;
    if (d2 > 1e-12) {
      const d = Math.sqrt(d2);
      const inv = 1 / d;
      outPt.set(rx * cr, ry * cr, cz);
      outN.set(rx * dr * inv, ry * dr * inv, dz * inv);
      return d;
    }
    const pIn = rho - s.rIn;
    const pOut = s.rOut - rho;
    const pZ = s.halfLen - Math.abs(lp.z);
    if (pIn <= pOut && pIn <= pZ) {
      outPt.set(rx * s.rIn, ry * s.rIn, lp.z);
      outN.set(-rx, -ry, 0);
      return -pIn;
    }
    if (pOut <= pZ) {
      outPt.set(rx * s.rOut, ry * s.rOut, lp.z);
      outN.set(rx, ry, 0);
      return -pOut;
    }
    const sz = lp.z >= 0 ? 1 : -1;
    outPt.set(lp.x, lp.y, sz * s.halfLen);
    outN.set(0, 0, sz);
    return -pZ;
  }

  /**
   * Sphere push-out test.
   * Returns true if overlapping any shape, and writes the push-out vector
   * (length = overlap depth) into `out` (Vector3) without mutating `p`.
   */
  push(p, r, out) {
    let anyHit = false;
    let ox = 0;
    let oy = 0;
    let oz = 0;
    const shapes = this._shapes;
    this._probe.copy(p);

    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      if (!s.enabled || !s.inited) continue;
      const bound = s.br * s.maxScale + r;
      if (this._probe.distanceToSquared(s.worldCenter) > bound * bound) continue;

      this._localP.copy(this._probe).applyMatrix4(s.invM);
      const sdLocal = this._closestLocal(s, this._localP, this._localHit, this._localN);
      this._worldHit.copy(this._localHit).applyMatrix4(s.currM);
      this._worldN.copy(this._localN).transformDirection(s.currM);

      const dWorld = this._probe.distanceTo(this._worldHit);
      const signedWorld = sdLocal < 0 ? -dWorld : dWorld;
      const pen = r - signedWorld;
      if (pen > 0) {
        const dx = this._worldN.x * pen;
        const dy = this._worldN.y * pen;
        const dz = this._worldN.z * pen;
        ox += dx;
        oy += dy;
        oz += dz;
        this._probe.x += dx;
        this._probe.y += dy;
        this._probe.z += dz;
        anyHit = true;
      }
    }

    if (out) {
      if (typeof out.set === 'function') {
        out.set(ox, oy, oz);
      } else {
        out.x = ox;
        out.y = oy;
        out.z = oz;
      }
    }
    return anyHit;
  }

  /**
   * Find closest surface within `maxD` of world point `p`.
   * Writes { point: Vector3, normal: Vector3, vel: Vector3, dist: number } into `out`.
   */
  nearest(p, maxD, out) {
    let found = false;
    let bestAbs = maxD;
    let bestSigned = maxD;
    let bestShape = null;
    const shapes = this._shapes;

    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      if (!s.enabled || !s.inited) continue;
      const bound = s.br * s.maxScale + bestAbs;
      if (p.distanceToSquared(s.worldCenter) > bound * bound) continue;

      this._localP.copy(p).applyMatrix4(s.invM);
      const sdLocal = this._closestLocal(s, this._localP, this._localHit, this._localN);
      this._worldHit.copy(this._localHit).applyMatrix4(s.currM);
      const dWorld = p.distanceTo(this._worldHit);
      if (dWorld <= bestAbs) {
        bestAbs = dWorld;
        bestSigned = sdLocal < 0 ? -dWorld : dWorld;
        bestShape = s;
        this._bestPt.copy(this._worldHit);
        this._bestN.copy(this._localN).transformDirection(s.currM);
        found = true;
      }
    }

    if (out) {
      if (found && bestShape) {
        out.dist = bestSigned;
        if (out.point) out.point.copy(this._bestPt);
        if (out.normal) out.normal.copy(this._bestN);
        if (out.vel) this._computeVel(bestShape, p, out.vel); // 統合時修正：面の点ではなく問い合わせ点（自機の位置）での動きを使う。回る輪の内側で自機が前へずれていたため
      } else {
        out.dist = Infinity;
      }
    }
    return found;
  }

  _rayBoxLocal(s, o, d, maxT, outN) {
    const ox = o.x - s.center.x;
    const oy = o.y - s.center.y;
    const oz = o.z - s.center.z;
    let tmin = 0;
    let tmax = maxT;
    let hitAxis = -1;
    let hitSign = 0;

    for (let axis = 0; axis < 3; axis++) {
      const orig = axis === 0 ? ox : (axis === 1 ? oy : oz);
      const dir = axis === 0 ? d.x : (axis === 1 ? d.y : d.z);
      const h = axis === 0 ? s.half.x : (axis === 1 ? s.half.y : s.half.z);
      if (Math.abs(dir) < RAY_EPS) {
        if (orig < -h || orig > h) return -1;
      } else {
        const inv = 1 / dir;
        let t1 = (-h - orig) * inv;
        let t2 = (h - orig) * inv;
        let sign = -1;
        if (t1 > t2) {
          const tmp = t1; t1 = t2; t2 = tmp;
          sign = 1;
        }
        if (t1 > tmin) {
          tmin = t1;
          hitAxis = axis;
          hitSign = sign;
        }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return -1;
      }
    }
    if (tmin < 0 || tmin > maxT) return -1;
    if (hitAxis < 0) {
      this._closestLocal(s, o, this._v1, outN);
    } else {
      outN.set(
        hitAxis === 0 ? hitSign : 0,
        hitAxis === 1 ? hitSign : 0,
        hitAxis === 2 ? hitSign : 0,
      );
    }
    return tmin;
  }

  _raySphereCenter(o, d, c, r, maxT) {
    const ox = o.x - c.x;
    const oy = o.y - c.y;
    const oz = o.z - c.z;
    const b = ox * d.x + oy * d.y + oz * d.z;
    const k = ox * ox + oy * oy + oz * oz - r * r;
    const disc = b * b - k;
    if (disc < 0) return -1;
    const sq = Math.sqrt(disc);
    let t = -b - sq;
    if (t >= 0 && t <= maxT) return t;
    t = -b + sq;
    if (t >= 0 && t <= maxT) return t;
    return -1;
  }

  _rayCapsuleLocal(s, o, d, maxT, outN) {
    this._capAB.subVectors(s.b, s.a);
    const len = this._capAB.length();
    if (len < RAY_EPS) {
      const ts = this._raySphereCenter(o, d, s.a, s.r, maxT);
      if (ts < 0) return -1;
      outN.set(o.x + d.x * ts - s.a.x, o.y + d.y * ts - s.a.y, o.z + d.z * ts - s.a.z).normalize();
      return ts;
    }

    this._capAxis.copy(this._capAB).divideScalar(len);
    const ax = this._capAxis.x;
    const ay = this._capAxis.y;
    const az = this._capAxis.z;

    let bestT = maxT + 1;
    let hitType = 0; // 1=cyl, 2=capA, 3=capB

    // Cylinder body perpendicular to axis
    const oaX = o.x - s.a.x;
    const oaY = o.y - s.a.y;
    const oaZ = o.z - s.a.z;
    const dDotA = d.x * ax + d.y * ay + d.z * az;
    const oaDotA = oaX * ax + oaY * ay + oaZ * az;
    const dpX = d.x - ax * dDotA;
    const dpY = d.y - ay * dDotA;
    const dpZ = d.z - az * dDotA;
    const opX = oaX - ax * oaDotA;
    const opY = oaY - ay * oaDotA;
    const opZ = oaZ - az * oaDotA;

    const A = dpX * dpX + dpY * dpY + dpZ * dpZ;
    if (A > RAY_EPS) {
      const B = opX * dpX + opY * dpY + opZ * dpZ;
      const C = opX * opX + opY * opY + opZ * opZ - s.r * s.r;
      const disc = B * B - A * C;
      if (disc >= 0) {
        const sq = Math.sqrt(disc);
        for (let k = 0; k < 2; k++) {
          const t = k === 0 ? (-B - sq) / A : (-B + sq) / A;
          if (t >= 0 && t <= maxT && t < bestT) {
            const h = oaDotA + dDotA * t;
            if (h >= 0 && h <= len) {
              bestT = t;
              hitType = 1;
            }
          }
        }
      }
    }

    const tA = this._raySphereCenter(o, d, s.a, s.r, maxT);
    if (tA >= 0 && tA < bestT) {
      bestT = tA;
      hitType = 2;
    }
    const tB = this._raySphereCenter(o, d, s.b, s.r, maxT);
    if (tB >= 0 && tB < bestT) {
      bestT = tB;
      hitType = 3;
    }

    if (hitType === 0) return -1;
    const hx = o.x + d.x * bestT;
    const hy = o.y + d.y * bestT;
    const hz = o.z + d.z * bestT;
    if (hitType === 1) {
      const h = (hx - s.a.x) * ax + (hy - s.a.y) * ay + (hz - s.a.z) * az;
      outN.set(hx - (s.a.x + ax * h), hy - (s.a.y + ay * h), hz - (s.a.z + az * h)).normalize();
    } else if (hitType === 2) {
      outN.set(hx - s.a.x, hy - s.a.y, hz - s.a.z).normalize();
    } else {
      outN.set(hx - s.b.x, hy - s.b.y, hz - s.b.z).normalize();
    }
    return bestT;
  }

  _rayShellLocal(s, o, d, maxT, outN) {
    let bestT = maxT + 1;
    let hitKind = 0; // 1=outer, 2=inner, 3=+Z cap, 4=-Z cap

    const a = d.x * d.x + d.y * d.y;
    if (a > RAY_EPS) {
      const b = o.x * d.x + o.y * d.y;
      const r2o = o.x * o.x + o.y * o.y;

      // Outer cylinder
      let disc = b * b - a * (r2o - s.rOut * s.rOut);
      if (disc >= 0) {
        const sq = Math.sqrt(disc);
        for (let k = 0; k < 2; k++) {
          const t = k === 0 ? (-b - sq) / a : (-b + sq) / a;
          if (t >= 0 && t <= maxT && t < bestT) {
            const z = o.z + d.z * t;
            if (z >= -s.halfLen && z <= s.halfLen) {
              bestT = t;
              hitKind = 1;
            }
          }
        }
      }

      // Inner cylinder
      if (s.rIn > RAY_EPS) {
        disc = b * b - a * (r2o - s.rIn * s.rIn);
        if (disc >= 0) {
          const sq = Math.sqrt(disc);
          for (let k = 0; k < 2; k++) {
            const t = k === 0 ? (-b - sq) / a : (-b + sq) / a;
            if (t >= 0 && t <= maxT && t < bestT) {
              const z = o.z + d.z * t;
              if (z >= -s.halfLen && z <= s.halfLen) {
                bestT = t;
                hitKind = 2;
              }
            }
          }
        }
      }
    }

    // Annular caps at z = +halfLen and z = -halfLen
    if (Math.abs(d.z) > RAY_EPS) {
      const rIn2 = s.rIn * s.rIn;
      const rOut2 = s.rOut * s.rOut;
      for (let cap = 0; cap < 2; cap++) {
        const cz = cap === 0 ? s.halfLen : -s.halfLen;
        const t = (cz - o.z) / d.z;
        if (t >= 0 && t <= maxT && t < bestT) {
          const x = o.x + d.x * t;
          const y = o.y + d.y * t;
          const rr = x * x + y * y;
          if (rr >= rIn2 && rr <= rOut2) {
            bestT = t;
            hitKind = cap === 0 ? 3 : 4;
          }
        }
      }
    }

    if (hitKind === 0) return -1;
    if (hitKind === 3) {
      outN.set(0, 0, 1);
    } else if (hitKind === 4) {
      outN.set(0, 0, -1);
    } else {
      const hx = o.x + d.x * bestT;
      const hy = o.y + d.y * bestT;
      const sgn = hitKind === 1 ? 1 : -1;
      outN.set(hx * sgn, hy * sgn, 0).normalize();
    }
    return bestT;
  }

  /**
   * Raycast P + D * t for t in [0, L].
   * Returns distance to first hit (< L), or L if no hit. Sets `out.normal` (and `out.point` if present).
   * far = true: 遠くて休ませている形（setCulled）も見る（自動操縦が先を見るため）
   */
  ray(P, D, L, out, far) {
    let found = false;
    let bestT = L;
    const shapes = this._shapes;

    this._v2.copy(P).addScaledVector(D, L);

    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      if ((!s.enabled && !(far && s.culled)) || !s.inited) continue;

      // Broadphase ray-sphere check
      this._v3.copy(s.worldCenter).sub(P);
      const proj = clamp(this._v3.dot(D), 0, bestT);
      this._v3.addScaledVector(D, -proj);
      const brW = s.br * s.maxScale;
      if (this._v3.lengthSq() > brW * brW) continue;

      this._localP.copy(P).applyMatrix4(s.invM);
      this._localEnd.copy(this._v2).applyMatrix4(s.invM);
      this._localD.copy(this._localEnd).sub(this._localP);
      const localLen = this._localD.length();
      if (localLen <= RAY_EPS) continue;
      this._localD.divideScalar(localLen);

      let tLocal = -1;
      if (s.type === 'box') {
        tLocal = this._rayBoxLocal(s, this._localP, this._localD, localLen, this._localN);
      } else if (s.type === 'capsule') {
        tLocal = this._rayCapsuleLocal(s, this._localP, this._localD, localLen, this._localN);
      } else {
        tLocal = this._rayShellLocal(s, this._localP, this._localD, localLen, this._localN);
      }

      if (tLocal >= 0) {
        this._localHit.copy(this._localP).addScaledVector(this._localD, tLocal);
        this._worldHit.copy(this._localHit).applyMatrix4(s.currM);
        const worldT = P.distanceTo(this._worldHit);
        if (worldT <= bestT) {
          bestT = worldT;
          this._bestPt.copy(this._worldHit);
          this._bestN.copy(this._localN).transformDirection(s.currM);
          found = true;
        }
      }
    }

    if (out && found) {
      if (out.normal) out.normal.copy(this._bestN);
      if (out.point) out.point.copy(this._bestPt);
    }
    return found ? bestT : L;
  }

  dispose() {
    this._shapes.length = 0;
  }
}

export default Collider;
