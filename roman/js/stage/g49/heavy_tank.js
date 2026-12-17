// ORBITAL G49 — Low-poly heavy snow tank (G48_W7)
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


export function createHeavyTank(THREE, opts = {}) {
  const pc = opts.pc !== undefined ? !!opts.pc : true;
  const seed = opts.seed !== undefined ? (opts.seed | 0) : 1;
  const rand = mulberry32(seed);

  const IRON = 0x4A4F57;
  const RED = 0x7E2B22;
  const BRASS = 0xA88F4C;
  const LAMP = 0xFF3B2E;
  const SNOW = 0xE9EFF6;

  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    roughness: 0.8,
    metalness: 0.32
  });
  const lampMat = new THREE.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    emissive: new THREE.Color(LAMP),
    emissiveIntensity: 1.8,
    roughness: 0.3,
    metalness: 0.1
  });

  const snowJitter = (rand() - 0.5) * 0.15;

  // 1) Hull + wide tracks + 2 exhaust pipes + hull snow caps (Draw call 1)
  const hb = createBuilder(THREE);
  // Main armored hull (total length 20 m: z from -10 to +10, front -Z)
  hb.addBox(0, 2.7, 0.2, 8.2, 2.6, 17.6, IRON);
  // Sloped front glacis
  hb.addBox(0, 2.2, -8.8, 7.6, 2.0, 2.8, RED, 0.38, 0, 0);
  // Side armor skirts
  hb.addBox(-4.35, 2.6, 0.4, 0.8, 2.2, 16.4, RED);
  hb.addBox(4.35, 2.6, 0.4, 0.8, 2.2, 16.4, RED);
  // Brass trim ribs
  hb.addBox(-4.5, 2.7, -3.0, 0.9, 2.4, 1.1, BRASS);
  hb.addBox(4.5, 2.7, -3.0, 0.9, 2.4, 1.1, BRASS);
  hb.addBox(-4.5, 2.7, 4.2, 0.9, 2.4, 1.1, BRASS);
  hb.addBox(4.5, 2.7, 4.2, 0.9, 2.4, 1.1, BRASS);
  // Wide caterpillar track housings on left & right (bottom at y = 0)
  for (let side = -1; side <= 1; side += 2) {
    const tx = side * 4.85;
    // Upper track run & lower track run + front/rear angled ends
    hb.addBox(tx, 2.55, 0.0, 2.5, 0.55, 17.4, IRON);
    hb.addBox(tx, 0.28, 0.0, 2.5, 0.56, 15.8, IRON);
    hb.addBox(tx, 1.45, -9.05, 2.5, 0.55, 2.7, IRON, 0.82, 0, 0);
    hb.addBox(tx, 1.45, 9.05, 2.5, 0.55, 2.7, IRON, -0.82, 0, 0);
    // Mudguards
    hb.addBox(tx, 3.15, -8.5, 2.7, 0.45, 2.6, RED, 0.2, 0, 0);
  }
  // Two rugged exhaust pipes at the back (+Z)
  const pipeSegs = pc ? 6 : 4;
  hb.addPrismY(-2.4, 5.2, 7.6, 0.48, 0.55, 3.8, pipeSegs, IRON, true, true);
  hb.addPrismY(2.4, 5.2, 7.6, 0.48, 0.55, 3.8, pipeSegs, IRON, true, true);
  if (pc) {
    hb.addPrismY(-2.4, 4.5, 7.6, 0.68, 0.68, 1.4, 6, BRASS, true, true);
    hb.addPrismY(2.4, 4.5, 7.6, 0.68, 0.68, 1.4, 6, BRASS, true, true);
    // Rear fuel drums
    hb.addPrismX(-2.2, 3.5, 9.4, 0.9, 0.9, 2.8, 6, BRASS, true, true);
    hb.addPrismX(2.2, 3.5, 9.4, 0.9, 0.9, 2.8, 6, BRASS, true, true);
    // Engine deck louvers
    hb.addBox(0, 4.1, 5.6, 5.6, 0.4, 4.2, IRON);
  }
  // Snow caps (#E9EFF6) on upward-facing hull surfaces
  hb.addBox(0, 4.18, -6.2 + snowJitter, 6.8, 0.35, 3.4, SNOW);
  hb.addBox(-4.85, 3.02, -5.0, 2.1, 0.32, 4.6, SNOW);
  hb.addBox(4.85, 3.02, -5.0, 2.1, 0.32, 4.6, SNOW);
  if (pc) {
    hb.addBox(-4.85, 3.02, 4.2, 2.0, 0.3, 4.0, SNOW);
    hb.addBox(4.85, 3.02, 4.2, 2.0, 0.3, 4.0, SNOW);
  }
  const hullGeo = hb.build();
  const hullMesh = new THREE.Mesh(hullGeo, bodyMat);
  group.add(hullMesh);

  // 2) Turret + long gun + turret snow caps (Draw call 2)
  const tb = createBuilder(THREE);
  tb.addBox(0, 1.25, 0.0, 6.2, 2.5, 7.0, IRON);
  tb.addBox(-3.0, 1.2, -0.4, 0.9, 2.2, 5.4, RED, 0, 0, 0.25);
  tb.addBox(3.0, 1.2, -0.4, 0.9, 2.2, 5.4, RED, 0, 0, -0.25);
  tb.addBox(0, 1.2, -3.6, 3.8, 2.0, 1.4, BRASS);
  // Commander cupola
  tb.addPrismY(1.2, 2.8, 1.0, 1.2, 1.35, 0.9, pc ? 8 : 6, IRON, true, true);
  // Long heavy turret gun facing -Z
  const gunSegs = pc ? 8 : 6;
  tb.addPrismZ(0, 1.35, -8.8, 0.52, 0.68, 10.2, gunSegs, IRON, true, true);
  // Muzzle brake
  tb.addBox(0, 1.35, -14.0, 1.35, 1.25, 1.5, IRON);
  if (pc) {
    tb.addBox(0, 1.35, -5.2, 1.6, 1.5, 2.4, BRASS);
    tb.addBox(0, 1.3, 3.8, 4.6, 1.6, 1.6, IRON);
  }
  // Snow caps on upward turret faces
  tb.addBox(-0.6, 2.62, -0.6, 4.4, 0.32, 4.6, SNOW);
  tb.addBox(1.2, 3.35, 1.0, 1.8, 0.24, 1.8, SNOW);
  const turretGeo = tb.build();
  const turretMesh = new THREE.Mesh(turretGeo, bodyMat);
  turretMesh.position.set(0, 4.0, -0.8);
  group.add(turretMesh);

  // 3) Twelve road wheels (6 per side) in 1 InstancedMesh (Draw call 3)
  const wb = createBuilder(THREE);
  const wheelSegs = pc ? 8 : 6;
  wb.addPrismX(0, 0, 0, 1.05, 1.05, 2.1, wheelSegs, IRON, true, true);
  if (pc) {
    wb.addPrismX(0, 0, 0, 0.45, 0.45, 2.35, 6, BRASS, true, true);
  }
  const wheelGeo = wb.build();
  const wheelInst = new THREE.InstancedMesh(wheelGeo, bodyMat, 12);
  wheelInst.frustumCulled = false;
  group.add(wheelInst);

  const wheelX = new Float32Array(12);
  const wheelZ = new Float32Array(12);
  for (let i = 0; i < 6; i++) {
    const wz = -6.8 + i * 2.72;
    wheelX[i] = -4.85;
    wheelZ[i] = wz;
    wheelX[i + 6] = 4.85;
    wheelZ[i + 6] = wz;
  }

  // 4) Red lamps on hull (Draw call 4)
  const lb = createBuilder(THREE);
  lb.addBox(-4.8, 3.35, -9.2, 0.9, 0.55, 0.55, LAMP);
  lb.addBox(4.8, 3.35, -9.2, 0.9, 0.55, 0.55, LAMP);
  lb.addBox(-2.2, 3.35, -8.5, 1.1, 0.45, 0.5, LAMP);
  lb.addBox(2.2, 3.35, -8.5, 1.1, 0.45, 0.5, LAMP);
  if (pc) {
    lb.addBox(-3.6, 3.35, 8.8, 0.8, 0.45, 0.45, LAMP);
    lb.addBox(3.6, 3.35, 8.8, 0.8, 0.45, 0.45, LAMP);
  }
  const lampGeo = lb.build();
  const lampMesh = new THREE.Mesh(lampGeo, lampMat);
  group.add(lampMesh);

  const dummy = new THREE.Object3D();
  const maxTurnRad = (20.0 * Math.PI) / 180.0;

  function update(dt, time) {
    const t = time === undefined ? 0 : time;
    turretMesh.rotation.y = Math.sin(t * 0.45) * maxTurnRad;

    const wheelRot = -t * 1.8;
    for (let i = 0; i < 12; i++) {
      dummy.position.set(wheelX[i], 1.38, wheelZ[i]);
      dummy.rotation.set(wheelRot, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      wheelInst.setMatrixAt(i, dummy.matrix);
    }
    wheelInst.instanceMatrix.needsUpdate = true;
  }

  update(0, 0);

  function dispose() {
    hullGeo.dispose();
    turretGeo.dispose();
    wheelGeo.dispose();
    lampGeo.dispose();
    bodyMat.dispose();
    lampMat.dispose();
  }

  return { group, update, dispose };
}
