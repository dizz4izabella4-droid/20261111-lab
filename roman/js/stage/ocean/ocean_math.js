// Math of the bright-ocean stage (ORBITAL). Pure functions reading CONFIG, zero allocation.
// Metres, seconds, radians; Y up. Carrier space: -Z = bow, +X = right, +Y = up, origin = centre.

import { CONFIG } from './ocean_config.js';

// ---- Re-exported constants from CONFIG (backward compatibility for tests & consumers) ----
export const FLOOR = CONFIG.floor.y;
export const SOFT = CONFIG.floor.soft;
export const PUSH_MAX = CONFIG.floor.pushMax;
export const CIRCLE_C = CONFIG.carrier.circleC;
export const CIRCLE_R = CONFIG.carrier.circleR;
export const CARRIER_V = CONFIG.carrier.speed;
export const BANK = CONFIG.carrier.bankRad;
export const ANG0 = CONFIG.carrier.ang0;
export const SPAWN = CONFIG.stage.spawn;
export const BARRIER = CONFIG.carrier.barrier;
export const EMITTERS = CONFIG.carrier.emitters.positions;
export const EMITTER_TOP = CONFIG.carrier.emitters.top;
export const FANS = CONFIG.carrier.fans.positions;
export const VENT = CONFIG.carrier.vent;
export const HULL_BOXES = CONFIG.carrier.hull.boxes;
export const LOUVRE_PERIOD = CONFIG.carrier.fans.louvrePeriod;
export const LOUVRE_OPEN = CONFIG.carrier.fans.louvreOpen;
export const FAN_STAGGER = CONFIG.carrier.fans.stagger;
export const SUN_BREAK = CONFIG.sun.breakRad;
export const MISSILE_V = CONFIG.fighters.missileV;
export const MISSILE_TURN = CONFIG.fighters.missileTurn;
export const MISSILE_LIFE = CONFIG.fighters.missileLife;
export const CLIMB_KM = CONFIG.flow.phase5.climbKm;
export const SINK_DROP = CONFIG.carrier.sink.drop;
export const SINK_LIST = CONFIG.carrier.sink.listRad;
export const SINK_EASE = CONFIG.carrier.sink.ease;
export const SINK_PITCH = CONFIG.carrier.sink.pitchRad;
export const SINK_RATE = CONFIG.carrier.sink.rate;
export const SINK_MAX = CONFIG.carrier.sink.max;
export const SUN_DIR = CONFIG.sun.dir;

const RAMP_SEC = CONFIG.carrier.fans.rampSec;
const OPEN_THRESH = CONFIG.carrier.fans.openThreshold;
const ALL_FANS_MASK = CONFIG.carrier.fans.allMask;
const SINK_MAX_FANS = CONFIG.carrier.sink.maxFans;
const SINK_PITCH_THRESH = CONFIG.carrier.sink.pitchThreshold;
const PUSH_EPS = CONFIG.carrier.hull.pushEps;
const UNION_DEPTH_EPS = CONFIG.carrier.hull.unionDepthEps;

// ---- Helpers ----
export function smoothstep(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function floorPush(y) {
  return PUSH_MAX * Math.min(1, Math.max(0, (SOFT - y) / (SOFT - FLOOR)));
}

// ---- Carrier pose ----
export function carrierPose(t, sink, out) {
  const ang = ANG0 + (CARRIER_V / CIRCLE_R) * t;
  const c = Math.cos(ang), s = Math.sin(ang);
  const fx = -s, fz = c;

  const n = Math.min(sink.lost, SINK_MAX_FANS);
  const steps = n > 0 ? n - 1 + smoothstep(0, SINK_EASE, sink.sinceLast) : 0;
  let drop = SINK_DROP * steps, pitch = 0, vy = 0;
  if (n >= SINK_PITCH_THRESH) {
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

// ---- Space conversion ----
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

// ---- Barrier (carrier space) ----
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

// ---- Louvres ----
function phase(i, t) {
  const v = (t + i * FAN_STAGGER) % LOUVRE_PERIOD;
  return v < 0 ? v + LOUVRE_PERIOD : v;
}

export function louvreK(i, t) {
  const ph = phase(i, t);
  if (ph >= LOUVRE_OPEN) return 0;
  return smoothstep(0, RAMP_SEC, ph) * (1 - smoothstep(LOUVRE_OPEN - RAMP_SEC, LOUVRE_OPEN, ph));
}

export function fanOpen(i, t) {
  return louvreK(i, t) > OPEN_THRESH;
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
  if ((aliveMask & ALL_FANS_MASK) === 0) return 0;
  return 1 - nextOpenIn(t, aliveMask) / LOUVRE_PERIOD;
}

// ---- Push-out (carrier space) ----
const _n = { x: 0, y: 0, z: 0 };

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

const _q = { x: 0, y: 0, z: 0 };
function unionDepthAt(x, y, z, r) {
  _q.x = x; _q.y = y; _q.z = z;
  let worst = 0;
  for (let k = 0; k < HULL_BOXES.length; k++) {
    const d = boxDepth(_q, r, HULL_BOXES[k]);
    if (d > worst) worst = d;
  }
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
        const e = (sg > 0 ? b[3 + ax] - pc : pc - b[ax]) + r + PUSH_EPS;
        if (e >= bestD) continue;
        const qx = p.x + (ax === 0 ? sg * e : 0), qy = p.y + (ax === 1 ? sg * e : 0), qz = p.z + (ax === 2 ? sg * e : 0);
        if (unionDepthAt(qx, qy, qz, r) > UNION_DEPTH_EPS) continue;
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

// ---- Sun ----
export function sunAngle(d) {
  const len = Math.sqrt(d.x * d.x + d.y * d.y + d.z * d.z);
  if (len === 0) return Math.PI;
  const c = (d.x * SUN_DIR.x + d.y * SUN_DIR.y + d.z * SUN_DIR.z) / len;
  return Math.acos(Math.min(1, Math.max(-1, c)));
}

export function missileLosesSun(d) {
  return sunAngle(d) < SUN_BREAK;
}

// ---- Ray-shape intersections ----
export function rayBox(ox, oy, oz, dx, dy, dz, L, x0, y0, z0, x1, y1, z1, outN) {
  let tmin = 0;
  let tmax = L;
  let nx = 0, ny = 1, nz = 0;

  if (Math.abs(dx) < 1e-8) {
    if (ox < x0 || ox > x1) return Infinity;
  } else {
    const inv = 1 / dx;
    let t1 = (x0 - ox) * inv;
    let t2 = (x1 - ox) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; nx = s; ny = 0; nz = 0; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < y0 || oy > y1) return Infinity;
  } else {
    const inv = 1 / dy;
    let t1 = (y0 - oy) * inv;
    let t2 = (y1 - oy) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = s; nz = 0; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < z0 || oz > z1) return Infinity;
  } else {
    const inv = 1 / dz;
    let t1 = (z0 - oz) * inv;
    let t2 = (z1 - oz) * inv;
    let s = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = 0; nz = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }

  if (outN) { outN.x = nx; outN.y = ny; outN.z = nz; }
  return tmin;
}

export function raySphere(ox, oy, oz, dx, dy, dz, L, cx, cy, cz, r) {
  const mx = ox - cx, my = oy - cy, mz = oz - cz;
  const b = mx * dx + my * dy + mz * dz;
  const c = mx * mx + my * my + mz * mz - r * r;
  if (c <= 0) return 0;
  if (b > 0) return Infinity;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t <= L ? Math.max(0, t) : Infinity;
}
