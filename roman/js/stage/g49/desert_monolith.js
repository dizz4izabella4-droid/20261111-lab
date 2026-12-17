// ORBITAL G49 — Low-poly desert sandstone monolith (G48_I1, G48_I2)
function mulberry32(seed) {
  let a = (seed | 0) >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createBuilder(THREE) {
  const pos = [];
  const col = [];
  const tmpColor = new THREE.Color();

  function setHex(hex) {
    tmpColor.setHex(hex);
  }

  function tri(ax, ay, az, bx, by, bz, cx, cy, cz, hex) {
    setHex(hex);
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    col.push(
      tmpColor.r, tmpColor.g, tmpColor.b,
      tmpColor.r, tmpColor.g, tmpColor.b,
      tmpColor.r, tmpColor.g, tmpColor.b
    );
  }

  function quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, hex) {
    tri(ax, ay, az, bx, by, bz, cx, cy, cz, hex);
    tri(ax, ay, az, cx, cy, cz, dx, dy, dz, hex);
  }

  function addBox(cx, cy, cz, sx, sy, sz, hex, rx = 0, ry = 0, rz = 0) {
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const cX = Math.cos(rx), sX = Math.sin(rx);
    const cY = Math.cos(ry), sY = Math.sin(ry);
    const cZ = Math.cos(rz), sZ = Math.sin(rz);

    const vx = [-hx, hx, hx, -hx, -hx, hx, hx, -hx];
    const vy = [-hy, -hy, hy, hy, -hy, -hy, hy, hy];
    const vz = [hz, hz, hz, hz, -hz, -hz, -hz, -hz];
    const ox = new Float32Array(8);
    const oy = new Float32Array(8);
    const oz = new Float32Array(8);

    for (let i = 0; i < 8; i++) {
      let x = vx[i], y = vy[i], z = vz[i];
      // Rx
      let y1 = y * cX - z * sX;
      let z1 = y * sX + z * cX;
      y = y1; z = z1;
      // Ry
      let x2 = x * cY + z * sY;
      let z2 = -x * sY + z * cY;
      x = x2; z = z2;
      // Rz
      let x3 = x * cZ - y * sZ;
      let y3 = x * sZ + y * cZ;
      ox[i] = x3 + cx;
      oy[i] = y3 + cy;
      oz[i] = z + cz;
    }

    // +Z, -Z, +X, -X, +Y, -Y (CCW outward)
    quad(ox[0], oy[0], oz[0], ox[1], oy[1], oz[1], ox[2], oy[2], oz[2], ox[3], oy[3], oz[3], hex);
    quad(ox[5], oy[5], oz[5], ox[4], oy[4], oz[4], ox[7], oy[7], oz[7], ox[6], oy[6], oz[6], hex);
    quad(ox[1], oy[1], oz[1], ox[5], oy[5], oz[5], ox[6], oy[6], oz[6], ox[2], oy[2], oz[2], hex);
    quad(ox[4], oy[4], oz[4], ox[0], oy[0], oz[0], ox[3], oy[3], oz[3], ox[7], oy[7], oz[7], hex);
    quad(ox[3], oy[3], oz[3], ox[2], oy[2], oz[2], ox[6], oy[6], oz[6], ox[7], oy[7], oz[7], hex);
    quad(ox[4], oy[4], oz[4], ox[5], oy[5], oz[5], ox[1], oy[1], oz[1], ox[0], oy[0], oz[0], hex);
  }

  function addPrismZ(cx, cy, cz, rFront, rBack, len, segs, hex, capFront = true, capBack = true, twist = 0) {
    const hz = len * 0.5;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + twist;
      const a1 = ((i + 1) / segs) * Math.PI * 2 + twist;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      // front is -Z, back is +Z
      const fx0 = cx + c0 * rFront, fy0 = cy + s0 * rFront, fz = cz - hz;
      const fx1 = cx + c1 * rFront, fy1 = cy + s1 * rFront;
      const bx0 = cx + c0 * rBack, by0 = cy + s0 * rBack, bz = cz + hz;
      const bx1 = cx + c1 * rBack, by1 = cy + s1 * rBack;
      quad(bx0, by0, bz, bx1, by1, bz, fx1, fy1, fz, fx0, fy0, fz, hex);
      if (capFront && rFront > 0.0001) {
        tri(cx, cy, fz, fx1, fy1, fz, fx0, fy0, fz, hex);
      }
      if (capBack && rBack > 0.0001) {
        tri(cx, cy, bz, bx0, by0, bz, bx1, by1, bz, hex);
      }
    }
  }

  function addPrismY(cx, cy, cz, rTop, rBot, h, segs, hex, capTop = true, capBot = true) {
    const hy = h * 0.5;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const tx0 = cx + c0 * rTop, tz0 = cz + s0 * rTop, ty = cy + hy;
      const tx1 = cx + c1 * rTop, tz1 = cz + s1 * rTop;
      const bx0 = cx + c0 * rBot, bz0 = cz + s0 * rBot, by = cy - hy;
      const bx1 = cx + c1 * rBot, bz1 = cz + s1 * rBot;
      quad(bx0, by, bz0, bx1, by, bz1, tx1, ty, tz1, tx0, ty, tz0, hex);
      if (capTop && rTop > 0.0001) {
        tri(cx, ty, cz, tx0, ty, tz0, tx1, ty, tz1, hex);
      }
      if (capBot && rBot > 0.0001) {
        tri(cx, by, cz, bx1, by, bz1, bx0, by, bz0, hex);
      }
    }
  }

  function addPrismX(cx, cy, cz, rPos, rNeg, w, segs, hex, capPos = true, capNeg = true) {
    const hx = w * 0.5;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const py0 = cy + c0 * rPos, pz0 = cz + s0 * rPos, px = cx + hx;
      const py1 = cy + c1 * rPos, pz1 = cz + s1 * rPos;
      const ny0 = cy + c0 * rNeg, nz0 = cz + s0 * rNeg, nx = cx - hx;
      const ny1 = cy + c1 * rNeg, nz1 = cz + s1 * rNeg;
      quad(nx, ny0, nz0, nx, ny1, nz1, px, py1, pz1, px, py0, pz0, hex);
      if (capPos && rPos > 0.0001) {
        tri(px, cy, cz, px, py0, pz0, px, py1, pz1, hex);
      }
      if (capNeg && rNeg > 0.0001) {
        tri(nx, cy, cz, nx, ny1, nz1, nx, ny0, nz0, hex);
      }
    }
  }

  function build() {
    const geo = new THREE.BufferGeometry();
    const vertCount = pos.length / 3;
    const indices = vertCount > 65535 ? new Uint32Array(vertCount) : new Uint16Array(vertCount);
    for (let i = 0; i < vertCount; i++) indices[i] = i;
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeVertexNormals();
    return geo;
  }

  return { tri, quad, addBox, addPrismZ, addPrismY, addPrismX, build };
}


export function monolithFootprint(seed = 1) {
  const rand = mulberry32(seed | 0);
  // Length 300..600 m -> radius 150..300 m; height 150..350 m
  const radius = 150.0 + rand() * 150.0;
  const height = 150.0 + rand() * 200.0;
  return { radius, height };
}

export function createDesertMonolith(THREE, opts = {}) {
  const pc = opts.pc !== undefined ? !!opts.pc : true;
  const seed = opts.seed !== undefined ? (opts.seed | 0) : 1;
  const fp = monolithFootprint(seed);
  const rand = mulberry32((seed | 0) + 7919);

  const BANDS = [0x8E3B24, 0x9C492E, 0xA95A3A, 0xB8663B, 0xC9743E];
  const SAND = 0xE1BF8E;
  const SAND_SHADE = 0xD2AC7B;

  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02
  });

  const radialSegs = pc ? 22 : 12;
  const heightSegs = pc ? 11 : 6;
  const baseRadius = fp.radius * 0.72; // rock core; sand apron reaches fp.radius
  const height = fp.height;

  // Seeded harmonic parameters for rounded monolith with vertical weathering grooves (no mitten shapes)
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  const p3 = rand() * Math.PI * 2;
  const p4 = rand() * Math.PI * 2;
  const aspectX = 0.85 + rand() * 0.30;
  const aspectZ = 1.0 / aspectX;
  const grooveFreq1 = 5 + Math.floor(rand() * 4);
  const grooveFreq2 = 11 + Math.floor(rand() * 5);

  const ringCount = heightSegs + 1;
  const vx = new Float32Array(ringCount * radialSegs);
  const vy = new Float32Array(ringCount * radialSegs);
  const vz = new Float32Array(ringCount * radialSegs);

  for (let iy = 0; iy < ringCount; iy++) {
    const v = iy / heightSegs; // 0 = base, 1 = rounded top
    // Steep sides with rounded dome cap
    let profile;
    if (v < 0.76) {
      profile = 1.04 - v * 0.14;
    } else {
      const capT = (v - 0.76) / 0.24;
      profile = 0.9336 * Math.sqrt(Math.max(0.02, 1.0 - capT * capT * 0.94));
    }
    const yBase = v * height;

    for (let ix = 0; ix < radialSegs; ix++) {
      const a = (ix / radialSegs) * Math.PI * 2;
      // Smooth rounded outline + crisp vertical weathering grooves
      const macro = 1.0 + 0.08 * Math.sin(a * 2.0 + p1) + 0.05 * Math.cos(a * 3.0 + p2);
      const groove = (1.0 - v * 0.45) * (0.065 * Math.sin(a * grooveFreq1 + p3) + 0.035 * Math.cos(a * grooveFreq2 + p4));
      const r = baseRadius * profile * (macro + groove);
      const idx = iy * radialSegs + ix;
      vx[idx] = Math.cos(a) * r * aspectX;
      vy[idx] = yBase + (v > 0.85 ? Math.sin(a * 3.0 + p1) * height * 0.015 : 0.0);
      vz[idx] = Math.sin(a) * r * aspectZ;
    }
  }

  const b = createBuilder(THREE);

  function bandColor(yMid, angleBias) {
    const hNorm = Math.max(0.0, Math.min(0.999, (yMid / height) + Math.sin(angleBias * 2.0 + p2) * 0.03));
    // Repeating horizontal strata bands from #8E3B24 to #C9743E
    const wave = (hNorm * 2.4 + 0.15) % 1.0;
    const idx = Math.min(BANDS.length - 1, Math.floor(wave * BANDS.length));
    return BANDS[idx];
  }

  // Side faces
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const ix1 = (ix + 1) % radialSegs;
      const i00 = iy * radialSegs + ix;
      const i10 = iy * radialSegs + ix1;
      const i11 = (iy + 1) * radialSegs + ix1;
      const i01 = (iy + 1) * radialSegs + ix;
      const yMid = (vy[i00] + vy[i01]) * 0.5;
      const ang = (ix / radialSegs) * Math.PI * 2;
      const col = bandColor(yMid, ang);
      b.quad(
        vx[i00], vy[i00], vz[i00],
        vx[i01], vy[i01], vz[i01],
        vx[i11], vy[i11], vz[i11],
        vx[i10], vy[i10], vz[i10],
        col
      );
    }
  }

  // Rounded dome top cap
  const topY = height * 1.02;
  const topRow = heightSegs * radialSegs;
  for (let ix = 0; ix < radialSegs; ix++) {
    const ix1 = (ix + 1) % radialSegs;
    const i0 = topRow + ix;
    const i1 = topRow + ix1;
    b.tri(0, topY, 0, vx[i1], vy[i1], vz[i1], vx[i0], vy[i0], vz[i0], BANDS[3]);
  }

  // Sloping sand apron (#E1BF8E) piled at the foot of the monolith
  const apronRings = pc ? 3 : 2;
  const ax = new Float32Array((apronRings + 1) * radialSegs);
  const ay = new Float32Array((apronRings + 1) * radialSegs);
  const az = new Float32Array((apronRings + 1) * radialSegs);
  const apronMaxH = height * 0.17;

  for (let ir = 0; ir <= apronRings; ir++) {
    const t = ir / apronRings; // 0 = touching rock wall, 1 = outer sand ground y=0
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = (ix / radialSegs) * Math.PI * 2;
      const driftBoost = 0.65 + 0.45 * (0.5 + 0.5 * Math.cos(a - p1));
      const baseX = vx[ix];
      const baseZ = vz[ix];
      const scale = 0.96 + t * (0.44 * driftBoost);
      const idx = ir * radialSegs + ix;
      ax[idx] = baseX * scale;
      ay[idx] = (1.0 - t) * (1.0 - t) * apronMaxH * driftBoost;
      az[idx] = baseZ * scale;
    }
  }

  for (let ir = 0; ir < apronRings; ir++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const ix1 = (ix + 1) % radialSegs;
      const i00 = ir * radialSegs + ix;
      const i10 = ir * radialSegs + ix1;
      const i11 = (ir + 1) * radialSegs + ix1;
      const i01 = (ir + 1) * radialSegs + ix;
      const col = (ir === apronRings - 1 && (ix % 2 === 0)) ? SAND_SHADE : SAND;
      b.quad(
        ax[i00], ay[i00], az[i00],
        ax[i01], ay[i01], az[i01],
        ax[i11], ay[i11], az[i11],
        ax[i10], ay[i10], az[i10],
        col
      );
    }
  }

  const geo = b.build();
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);

  function update(dt, time) {
    // Static rock landmark
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
  }

  return { group, update, dispose };
}
