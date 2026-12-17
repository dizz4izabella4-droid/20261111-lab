// ORBITAL G49 — Low-poly wind-carved snow drift (G48_W1, G48_W2)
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


export function createSnowDrift(THREE, opts = {}) {
  const pc = opts.pc !== undefined ? !!opts.pc : true;
  const seed = opts.seed !== undefined ? (opts.seed | 0) : 1;
  const rand = mulberry32(seed);

  const SNOW_LIT = 0xE9EFF6;
  const SNOW_SHADOW = 0x99AEC4;

  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.0
  });

  // Size from seed: length 10..40 m, height < 8 m, crest overhang < 3 m
  const length = 10.0 + rand() * 30.0;
  const maxHeight = Math.min(7.2, 2.8 + (length / 40.0) * 4.2 + rand() * 0.4);
  const width = 5.5 + (length / 40.0) * 8.5;
  const overhang = Math.min(2.4, 0.8 + (maxHeight / 7.2) * 1.5);
  const curveAmp = (rand() - 0.5) * (length * 0.14);

  const lenSegs = pc ? 14 : 8;
  const profSegs = pc ? 10 : 7;

  // Cross-section profile points from leeward base (+X) up under curl, over sharp crest, down windward tail (-X)
  // Normalized profile (u in [0..1]):
  // 0.00 -> foot of leeward slope (x = +0.28*w, y = 0)
  // 0.22 -> hollow under curl (x = +0.18*w, y = 0.55*h)
  // 0.36 -> sharp curled crest tip (x = +0.18*w + overhang, y = 1.0*h)
  // 0.52 -> upper smooth windward shoulder (x = -0.05*w, y = 0.84*h)
  // 1.00 -> far windward toe (x = -0.72*w, y = 0)
  const cols = profSegs + 1;
  const rows = lenSegs + 1;
  const vx = new Float32Array(rows * cols);
  const vy = new Float32Array(rows * cols);
  const vz = new Float32Array(rows * cols);

  for (let iz = 0; iz < rows; iz++) {
    const t = iz / lenSegs; // 0 = front (-Z), 1 = long soft tail (+Z)
    const z = (t - 0.5) * length;
    // Asymmetric height envelope: peaks near t=0.32, tapers smoothly into long tail toward t=1
    const env = t < 0.32
      ? Math.sin((t / 0.32) * Math.PI * 0.5)
      : Math.pow(Math.max(0.0, 1.0 - (t - 0.32) / 0.68), 1.45);
    const h = maxHeight * env;
    const w = width * (0.28 + 0.72 * Math.sqrt(Math.max(0.0, env)));
    const ov = overhang * env * env;
    const xShift = Math.sin(t * Math.PI) * curveAmp;

    for (let ip = 0; ip < cols; ip++) {
      const u = ip / profSegs;
      let px = 0;
      let py = 0;
      if (u <= 0.25) {
        // Lower leeward concave face under the curl
        const s = u / 0.25;
        px = w * (0.28 - 0.10 * Math.sin(s * Math.PI * 0.85));
        py = h * (s * 0.62);
      } else if (u <= 0.38) {
        // Curled overhang up to sharp snow crest (overhang strictly < 3 m)
        const s = (u - 0.25) / 0.13;
        px = w * 0.18 + ov * s;
        py = h * (0.62 + 0.38 * s);
      } else {
        // Long smooth windward slope tapering down to y = 0
        const s = (u - 0.38) / 0.62;
        const crestX = w * 0.18 + ov;
        px = crestX + (-w * 0.72 - crestX) * s;
        py = h * Math.pow(Math.max(0.0, 1.0 - s), 1.35);
      }
      const idx = iz * cols + ip;
      vx[idx] = px + xShift;
      vy[idx] = py;
      vz[idx] = z;
    }
  }

  const b = createBuilder(THREE);
  for (let iz = 0; iz < lenSegs; iz++) {
    for (let ip = 0; ip < profSegs; ip++) {
      const i00 = iz * cols + ip;
      const i10 = iz * cols + (ip + 1);
      const i11 = (iz + 1) * cols + (ip + 1);
      const i01 = (iz + 1) * cols + ip;
      // Faces inside the curl / leeward side (u < 0.38) get cool blue snow shadow #99AEC4
      const uMid = (ip + 0.5) / profSegs;
      const col = uMid < 0.38 ? SNOW_SHADOW : SNOW_LIT;
      b.quad(
        vx[i00], vy[i00], vz[i00],
        vx[i10], vy[i10], vz[i10],
        vx[i11], vy[i11], vz[i11],
        vx[i01], vy[i01], vz[i01],
        col
      );
    }
  }

  const geo = b.build();
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);

  function update(dt, time) {
    // Static snow drift
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
  }

  return { group, update, dispose };
}
