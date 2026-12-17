// ORBITAL G49 — Low-poly sand-worm machine (G48_I4, G48_I6)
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


export function createWormMech(THREE, opts = {}) {
  const pc = opts.pc !== undefined ? !!opts.pc : true;
  const seed = opts.seed !== undefined ? (opts.seed | 0) : 1;
  const rand = mulberry32(seed);

  const IRON = 0x4A4F57;
  const RED = 0x7E2B22;
  const BRASS = 0xA88F4C;
  const LAMP = 0xFF3B2E;

  const segCount = pc ? 10 : 7;
  const sides = pc ? 8 : 6;
  const bodyRadius = 9.0; // 18 m thick
  const arcRadius = 51.0; // half-circle arc ~160 m long
  const segLen = pc ? 11.5 : 15.0;
  const segSpacing = (segLen + 1.8) / (Math.PI * arcRadius);

  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.35
  });
  const lampMat = new THREE.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    emissive: new THREE.Color(LAMP),
    emissiveIntensity: 1.6,
    roughness: 0.3,
    metalness: 0.1
  });

  // 1) Ring segment geometry (InstancedMesh -> 1 draw call)
  const rb = createBuilder(THREE);
  rb.addPrismZ(0, 0, 0, bodyRadius, bodyRadius * 0.96, segLen, sides, IRON, true, true, Math.PI / sides);
  // Front & back brass trim collars
  rb.addPrismZ(0, 0, -segLen * 0.44, bodyRadius * 1.05, bodyRadius * 1.05, 1.3, sides, BRASS, false, false, Math.PI / sides);
  rb.addPrismZ(0, 0, segLen * 0.44, bodyRadius * 1.04, bodyRadius * 1.04, 1.3, sides, BRASS, false, false, Math.PI / sides);
  // Armored rusted-red plates around ring
  const plateCount = pc ? 6 : 4;
  for (let p = 0; p < plateCount; p++) {
    const ang = (p / plateCount) * Math.PI * 2 + (rand() - 0.5) * 0.04;
    const px = Math.cos(ang) * (bodyRadius * 0.98);
    const py = Math.sin(ang) * (bodyRadius * 0.98);
    rb.addBox(px, py, 0, 1.5, 4.6, segLen * 0.68, RED, 0, 0, ang);
  }
  if (pc) {
    // Dorsal ridge fin
    rb.addBox(0, bodyRadius + 1.2, 0, 2.0, 2.6, segLen * 0.55, IRON, -0.25, 0, 0);
  }
  const ringGeo = rb.build();
  const ringInst = new THREE.InstancedMesh(ringGeo, bodyMat, segCount);
  ringInst.frustumCulled = false;
  group.add(ringInst);

  // 2) Side red lamp slits (InstancedMesh -> 1 draw call)
  const lb = createBuilder(THREE);
  lb.addBox(bodyRadius + 0.65, 0, 0, 0.8, 1.5, segLen * 0.52, LAMP);
  lb.addBox(-bodyRadius - 0.65, 0, 0, 0.8, 1.5, segLen * 0.52, LAMP);
  const lampGeo = lb.build();
  const lampInst = new THREE.InstancedMesh(lampGeo, lampMat, segCount);
  lampInst.frustumCulled = false;
  group.add(lampInst);

  // 3) Faceted spiked drill head (1 Mesh -> 1 draw call)
  const db = createBuilder(THREE);
  // Collar base
  db.addPrismZ(0, 0, 5.0, bodyRadius * 0.98, bodyRadius * 1.02, 5.0, sides, RED, true, true, Math.PI / sides);
  db.addPrismZ(0, 0, 2.2, bodyRadius * 1.04, bodyRadius * 1.04, 1.5, sides, BRASS, false, false, Math.PI / sides);
  // Stepped drill cones toward -Z
  db.addPrismZ(0, 0, -2.5, bodyRadius * 0.64, bodyRadius * 0.94, 6.5, sides, IRON, true, true, 0);
  db.addPrismZ(0, 0, -8.5, bodyRadius * 0.32, bodyRadius * 0.64, 6.0, sides, IRON, true, true, Math.PI / sides);
  db.addPrismZ(0, 0, -14.0, 0.01, bodyRadius * 0.34, 5.5, sides, BRASS, false, true, 0);
  // Drill teeth / spikes
  const spikeRing1 = pc ? 8 : 4;
  for (let i = 0; i < spikeRing1; i++) {
    const a = (i / spikeRing1) * Math.PI * 2;
    db.addBox(Math.cos(a) * (bodyRadius * 0.86), Math.sin(a) * (bodyRadius * 0.86), -1.5, 2.2, 1.8, 3.2, IRON, 0, 0, a);
  }
  if (pc) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      db.addBox(Math.cos(a) * (bodyRadius * 0.54), Math.sin(a) * (bodyRadius * 0.54), -7.5, 1.8, 1.4, 2.6, BRASS, 0, 0, a);
    }
  }
  const drillGeo = db.build();
  const drillMesh = new THREE.Mesh(drillGeo, bodyMat);
  group.add(drillMesh);

  // Pre-allocated animation state (zero per-frame allocation)
  const dummy = new THREE.Object3D();
  const segScales = new Float32Array(segCount);
  for (let i = 0; i < segCount; i++) {
    segScales[i] = 1.0 - (i / segCount) * 0.22;
  }

  const loopDuration = 9.0;
  const PI = Math.PI;
  const HALF_PI = Math.PI * 0.5;

  function update(dt, time) {
    const t = time === undefined ? 0 : time;
    const phase = (((t % loopDuration) + loopDuration) % loopDuration) / loopDuration;
    const headU = phase * 1.9 - 0.25;

    // Position drill head along half-circle arc from +Z (u=0) over +Y (u=0.5) to -Z (u=1)
    const headAngle = PI * (1.0 - headU);
    const hy = Math.sin(headAngle) * arcRadius;
    const hz = -Math.cos(headAngle) * arcRadius;
    if (hy > -1.0 && headU >= -0.05 && headU <= 1.05) {
      drillMesh.visible = true;
      drillMesh.position.set(0, hy, hz);
      // Tangent pitch: -Z forward points along (0, -cos(headAngle), -sin(headAngle))
      drillMesh.rotation.set(headAngle - HALF_PI, 0, t * 3.6);
      const hScale = hy < 0 ? 0.0001 : 1.0;
      drillMesh.scale.set(hScale, hScale, hScale);
    } else {
      drillMesh.visible = false;
    }

    for (let i = 0; i < segCount; i++) {
      const u = headU - (i + 1) * segSpacing;
      const ang = PI * (1.0 - u);
      const sy = Math.sin(ang) * arcRadius;
      const sz = -Math.cos(ang) * arcRadius;
      if (sy >= 0.0 && u >= 0.0 && u <= 1.0) {
        const sc = segScales[i];
        dummy.position.set(0, sy, sz);
        dummy.rotation.set(ang - HALF_PI, 0, 0);
        dummy.scale.set(sc, sc, sc);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0, 0, 0);
      }
      dummy.updateMatrix();
      ringInst.setMatrixAt(i, dummy.matrix);
      lampInst.setMatrixAt(i, dummy.matrix);
    }
    ringInst.instanceMatrix.needsUpdate = true;
    lampInst.instanceMatrix.needsUpdate = true;
  }

  update(0, 2.6);

  function dispose() {
    ringGeo.dispose();
    lampGeo.dispose();
    drillGeo.dispose();
    bodyMat.dispose();
    lampMat.dispose();
  }

  return { group, update, dispose };
}
