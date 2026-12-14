// Math of the bright-ocean stage (ORBITAL). Pure functions, no imports, no allocation in exports.
// Metres, seconds, radians; Y up. Carrier space: -Z = bow, +X = right, +Y = up, origin = centre.

// ---- Step 1: constants ----
const DEG = Math.PI / 180;

export const FLOOR = 400, SOFT = 600, PUSH_MAX = 40;
export const CIRCLE_C = { x: 0, y: 2200, z: 0 }, CIRCLE_R = 6000, CARRIER_V = 60;
export const BANK = 3 * DEG, ANG0 = 1.94505;
export const SPAWN = { x: -9000, y: 2600, z: 4000 };
export const BARRIER = { a: 260, b: 150, c: 720 };
export const EMITTERS = [{ x: 110, y: 80, z: 420 }, { x: -110, y: 80, z: 420 }, { x: 110, y: 80, z: -420 }, { x: -110, y: 80, z: -420 }];
export const EMITTER_TOP = 14;
export const FANS = [{ x: 120, y: -80, z: -350 }, { x: -120, y: -80, z: -350 }, { x: 120, y: -80, z: 0 }, { x: -120, y: -80, z: 0 }, { x: 120, y: -80, z: 350 }, { x: -120, y: -80, z: 350 }];
export const VENT = { x: 0, y: 80, z: -100, w: 40, l: 60 };
// [x0, y0, z0, x1, y1, z1]: middle hull, bow in 4 steps, stern in 4 steps, tower.
// The steps follow the visible hull (half-width 190 at |z| 250 narrowing to 50 at |z| 600; deck 80 sloping to 50 after |z| 450):
// each step takes the visible half-width and deck height at its middle, so collision and model differ by at most about 18 m.
// (Changed by Claude 2026-12-14: one wide box per end and two wing capsules left invisible walls up to 130 m from the model.)
export const HULL_BOXES = [
  [-190, -80, -250, 190, 80, 250],
  [-172.5, -80, -337.5, 172.5, 80, -250], [-137.5, -80, -425, 137.5, 80, -337.5], [-102.5, -80, -512.5, 102.5, 76.25, -425], [-67.5, -80, -600, 67.5, 58.75, -512.5],
  [-172.5, -80, 250, 172.5, 80, 337.5], [-137.5, -80, 337.5, 137.5, 80, 425], [-102.5, -80, 425, 102.5, 76.25, 512.5], [-67.5, -80, 512.5, 67.5, 58.75, 600],
  [-35, 0, 310, 35, 240, 390]];
export const LOUVRE_PERIOD = 12, LOUVRE_OPEN = 4, FAN_STAGGER = 2;
export const SUN_BREAK = 12 * DEG, MISSILE_V = 450, MISSILE_TURN = 1.2, MISSILE_LIFE = 12, CLIMB_KM = 15;
export const SINK_DROP = 40, SINK_LIST = 2 * DEG, SINK_EASE = 3, SINK_PITCH = 8 * DEG, SINK_RATE = 8, SINK_MAX = 900;
export const SUN_DIR = { x: 0.063607, y: 0.848048, z: 0.526088 };
{
  const len = Math.sqrt(SUN_DIR.x * SUN_DIR.x + SUN_DIR.y * SUN_DIR.y + SUN_DIR.z * SUN_DIR.z);
  SUN_DIR.x /= len; SUN_DIR.y /= len; SUN_DIR.z /= len;
}

// ---- Step 2: helpers ----
export function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function floorPush(y) {
  return PUSH_MAX * Math.min(1, Math.max(0, (SOFT - y) / (SOFT - FLOOR)));
}

// ---- Step 3: carrier pose ----
export function carrierPose(t, sink, out) {
  const ang = ANG0 + CARRIER_V / CIRCLE_R * t;
  const c = Math.cos(ang), s = Math.sin(ang);
  const fx = -s, fz = c;

  const n = Math.min(sink.lost, 6);
  const steps = n > 0 ? n - 1 + smoothstep(0, SINK_EASE, sink.sinceLast) : 0;
  let drop = SINK_DROP * steps, pitch = 0, vy = 0;
  if (n >= 4) {
    pitch = SINK_PITCH * smoothstep(0, SINK_EASE, sink.since4);
    const d = SINK_RATE * Math.max(0, sink.since4);
    drop += Math.min(SINK_MAX, d);
    if (sink.since4 > 0 && d < SINK_MAX) vy = -SINK_RATE;
  }
  const roll = BANK + SINK_LIST * steps;

  out.pos.x = CIRCLE_C.x + CIRCLE_R * c;
  out.pos.y = CIRCLE_C.y - drop;
  out.pos.z = CIRCLE_C.z + CIRCLE_R * s;
  out.vel.x = fx * CARRIER_V;
  out.vel.y = vy;
  out.vel.z = fz * CARRIER_V;

  // rotation matrix columns: carrier X, Y, Z axes in world space
  const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const m00 = -fz * cr, m10 = -sr, m20 = fx * cr;
  const y0x = -fz * sr, y0y = cr, y0z = fx * sr;
  const z0x = -fx, z0y = 0, z0z = -fz;
  const m01 = cp * y0x - sp * z0x, m11 = cp * y0y - sp * z0y, m21 = cp * y0z - sp * z0z;
  const m02 = cp * z0x + sp * y0x, m12 = cp * z0y + sp * y0y, m22 = cp * z0z + sp * y0z;

  const tr = m00 + m11 + m22;
  const q = out.quat;
  let S;
  if (tr > 0) {
    S = 0.5 / Math.sqrt(tr + 1);
    q.w = 0.25 / S; q.x = (m21 - m12) * S; q.y = (m02 - m20) * S; q.z = (m10 - m01) * S;
  } else if (m00 > m11 && m00 > m22) {
    S = 2 * Math.sqrt(1 + m00 - m11 - m22);
    q.w = (m21 - m12) / S; q.x = 0.25 * S; q.y = (m01 + m10) / S; q.z = (m02 + m20) / S;
  } else if (m11 > m22) {
    S = 2 * Math.sqrt(1 + m11 - m00 - m22);
    q.w = (m02 - m20) / S; q.x = (m01 + m10) / S; q.y = 0.25 * S; q.z = (m12 + m21) / S;
  } else {
    S = 2 * Math.sqrt(1 + m22 - m00 - m11);
    q.w = (m10 - m01) / S; q.x = (m02 + m20) / S; q.y = (m12 + m21) / S; q.z = 0.25 * S;
  }
  return out;
}

// ---- Step 4: space conversion ----
function rotate(qx, qy, qz, qw, x, y, z, out) {
  const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
  out.x = ix * qw - iw * qx - iy * qz + iz * qy;
  out.y = iy * qw - iw * qy - iz * qx + ix * qz;
  out.z = iz * qw - iw * qz - ix * qy + iy * qx;
  return out;
}

export function dirToWorld(pose, d, out) {
  const q = pose.quat;
  return rotate(q.x, q.y, q.z, q.w, d.x, d.y, d.z, out);
}

export function dirToLocal(pose, d, out) {
  const q = pose.quat;
  return rotate(-q.x, -q.y, -q.z, q.w, d.x, d.y, d.z, out);
}

export function toWorld(pose, p, out) {
  const q = pose.quat;
  const px = pose.pos.x, py = pose.pos.y, pz = pose.pos.z;
  rotate(q.x, q.y, q.z, q.w, p.x, p.y, p.z, out);
  out.x += px; out.y += py; out.z += pz;
  return out;
}

export function toLocal(pose, p, out) {
  const q = pose.quat;
  const x = p.x - pose.pos.x, y = p.y - pose.pos.y, z = p.z - pose.pos.z;
  return rotate(-q.x, -q.y, -q.z, q.w, x, y, z, out);
}

// ---- Step 5: barrier (carrier space) ----
export function insideBarrier(p) {
  const x = p.x / BARRIER.a, y = p.y / BARRIER.b, z = p.z / BARRIER.c;
  return x * x + y * y + z * z < 1;
}

export function rayBarrier(o, d, L) {
  const ox = o.x / BARRIER.a, oy = o.y / BARRIER.b, oz = o.z / BARRIER.c;
  const dx = d.x / BARRIER.a, dy = d.y / BARRIER.b, dz = d.z / BARRIER.c;
  const A = dx * dx + dy * dy + dz * dz;
  const B = 2 * (ox * dx + oy * dy + oz * dz);
  const C = ox * ox + oy * oy + oz * oz - 1;
  if (A === 0) return L;
  const disc = B * B - 4 * A * C;
  if (disc < 0) return L;
  const r = Math.sqrt(disc);
  const t1 = (-B - r) / (2 * A), t2 = (-B + r) / (2 * A);
  if (t1 > 0 && t1 <= L) return t1;
  if (t2 > 0 && t2 <= L) return t2;
  return L;
}

// ---- Step 6: louvres ----
function phase(i, t) {
  const v = (t + i * FAN_STAGGER) % LOUVRE_PERIOD;
  return v < 0 ? v + LOUVRE_PERIOD : v;
}

export function louvreK(i, t) {
  const ph = phase(i, t);
  if (ph >= LOUVRE_OPEN) return 0;
  return smoothstep(0, 0.5, ph) * (1 - smoothstep(LOUVRE_OPEN - 0.5, LOUVRE_OPEN, ph));
}

export function fanOpen(i, t) {
  return louvreK(i, t) > 0.5;
}

export function nextOpenIn(t, aliveMask) {
  let best = Infinity;
  for (let i = 0; i < FANS.length; i++) {
    if (!(aliveMask & (1 << i))) continue;
    const ph = phase(i, t);
    const wait = ph < LOUVRE_OPEN ? 0 : LOUVRE_PERIOD - ph;
    if (wait < best) best = wait;
  }
  return best;
}

export function louvreBar(t, aliveMask) {
  if ((aliveMask & 63) === 0) return 0;
  return 1 - nextOpenIn(t, aliveMask) / LOUVRE_PERIOD;
}

// ---- Step 7: push-out (carrier space) ----
const _n = { x: 0, y: 0, z: 0 };

// Depth of the sphere (p, r) in one box; writes the outward normal into _n when > 0.
function boxDepth(p, r, b) {
  const x0 = b[0], y0 = b[1], z0 = b[2], x1 = b[3], y1 = b[4], z1 = b[5];
  const px = p.x, py = p.y, pz = p.z;
  const dx = px - Math.min(x1, Math.max(x0, px));
  const dy = py - Math.min(y1, Math.max(y0, py));
  const dz = pz - Math.min(z1, Math.max(z0, pz));
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (len > 0) {
    if (len >= r) return 0;
    _n.x = dx / len; _n.y = dy / len; _n.z = dz / len;
    return r - len;
  }
  const ex = Math.min(px - x0, x1 - px), ey = Math.min(py - y0, y1 - py), ez = Math.min(pz - z0, z1 - pz);
  _n.x = 0; _n.y = 0; _n.z = 0;
  if (ex <= ey && ex <= ez) {
    _n.x = px - x0 < x1 - px ? -1 : 1;
    return ex + r;
  }
  if (ey <= ez) {
    _n.y = py - y0 < y1 - py ? -1 : 1;
    return ey + r;
  }
  _n.z = pz - z0 < z1 - pz ? -1 : 1;
  return ez + r;
}

// 統合時修正（Claude 2026-12-14）：船体は段になった箱の集まりなので、箱ひとつだけを見て押し出すと
// 隣の段の箱の中へ押し込むことがあった（試験7）。中に入っているときは、6 方向の出口のうち
// 押し出した先がどの箱にも入らない最短のものを選ぶ。外から近づいているときは今までどおり。割り当てなし。
const _q = { x: 0, y: 0, z: 0 };
function unionDepthAt(x, y, z, r) {
  _q.x = x; _q.y = y; _q.z = z;
  let worst = 0;
  for (let k = 0; k < HULL_BOXES.length; k++) { const d = boxDepth(_q, r, HULL_BOXES[k]); if (d > worst) worst = d; }
  return worst;
}
export function carrierPushOut(p, r, outN) {
  let inside = false;
  for (let k = 0; k < HULL_BOXES.length && !inside; k++) {
    const b = HULL_BOXES[k];
    inside = p.x > b[0] && p.x < b[3] && p.y > b[1] && p.y < b[4] && p.z > b[2] && p.z < b[5];
  }
  if (inside) {
    let bestD = Infinity, bx = 0, by = 0, bz = 0;
    for (let k = 0; k < HULL_BOXES.length; k++) {
      const b = HULL_BOXES[k];
      if (!(p.x > b[0] && p.x < b[3] && p.y > b[1] && p.y < b[4] && p.z > b[2] && p.z < b[5])) continue;
      for (let f = 0; f < 6; f++) {
        const ax = f >> 1, sg = (f & 1) ? 1 : -1;
        const pc = ax === 0 ? p.x : ax === 1 ? p.y : p.z;
        const e = (sg > 0 ? b[3 + ax] - pc : pc - b[ax]) + r + 1e-3;
        if (e >= bestD) continue;
        const qx = p.x + (ax === 0 ? sg * e : 0), qy = p.y + (ax === 1 ? sg * e : 0), qz = p.z + (ax === 2 ? sg * e : 0);
        if (unionDepthAt(qx, qy, qz, r) > 1e-2) continue;
        bestD = e; bx = ax === 0 ? sg : 0; by = ax === 1 ? sg : 0; bz = ax === 2 ? sg : 0;
      }
    }
    if (bestD < Infinity) { outN.x = bx; outN.y = by; outN.z = bz; return bestD; }
  }
  let best = 0, nx = 0, ny = 0, nz = 0;
  for (let k = 0; k < HULL_BOXES.length; k++) {
    const depth = boxDepth(p, r, HULL_BOXES[k]);
    if (depth > best) {
      best = depth; nx = _n.x; ny = _n.y; nz = _n.z;
    }
  }
  if (best > 0) { outN.x = nx; outN.y = ny; outN.z = nz; }
  return best;
}

// ---- Step 8: sun ----
export function sunAngle(d) {
  const len = Math.sqrt(d.x * d.x + d.y * d.y + d.z * d.z);
  if (len === 0) return Math.PI;
  const c = (d.x * SUN_DIR.x + d.y * SUN_DIR.y + d.z * SUN_DIR.z) / len;
  return Math.acos(Math.min(1, Math.max(-1, c)));
}

export function missileLosesSun(d) {
  return sunAngle(d) < SUN_BREAK;
}
