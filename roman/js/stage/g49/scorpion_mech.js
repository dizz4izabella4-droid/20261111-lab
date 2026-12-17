// ORBITAL G49 — Low-poly scorpion walking machine (G48_I5)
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


export function createScorpionMech(THREE, opts = {}) {
  const pc = opts.pc !== undefined ? !!opts.pc : true;
  const seed = opts.seed !== undefined ? (opts.seed | 0) : 1;
  const rand = mulberry32(seed);

  const IRON = 0x4A4F57;
  const RED = 0x7E2B22;
  const BRASS = 0xA88F4C;
  const LAMP = 0xFF3B2E;

  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    roughness: 0.75,
    metalness: 0.38
  });
  const lampMat = new THREE.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    emissive: new THREE.Color(LAMP),
    emissiveIntensity: 1.8,
    roughness: 0.25,
    metalness: 0.1
  });

  const bodyY = 8.2;
  const jSeed = (rand() - 0.5) * 0.2;

  // 1) Main armored body + two big claws (1 Mesh -> Draw call 1)
  const bb = createBuilder(THREE);
  // Central chassis & faceted carapace plates (front = -Z, total length ~45m with claws & tail)
  bb.addBox(0, bodyY, -1.0, 11.5, 4.8, 19.0, IRON);
  bb.addBox(0, bodyY + 2.6, -2.5, 9.6, 2.2, 13.0, RED, 0.08, 0, 0);
  bb.addBox(0, bodyY + 2.2, 6.2, 8.6, 2.0, 6.5, IRON, -0.1, 0, 0);
  // Brass transverse armor bands
  bb.addBox(0, bodyY + 3.0, -5.8, 10.2, 1.1, 1.6, BRASS);
  bb.addBox(0, bodyY + 3.0, 1.2, 10.0, 1.1, 1.6, BRASS);
  bb.addBox(0, bodyY + 2.6, 6.8, 8.8, 1.0, 1.5, BRASS);
  // Angular head prow
  bb.addBox(0, bodyY + 0.2, -12.0, 7.6, 3.8, 6.2, IRON, 0.18, 0, 0);
  bb.addBox(0, bodyY - 1.2, -14.8, 4.6, 1.8, 3.2, IRON, 0.25, 0, 0);
  // Mandibles
  bb.addBox(-1.6, bodyY - 1.5, -16.2, 1.2, 1.2, 3.2, IRON, 0.1, 0.25, 0);
  bb.addBox(1.6, bodyY - 1.5, -16.2, 1.2, 1.2, 3.2, IRON, 0.1, -0.25, 0);

  if (pc) {
    // Extra side armor skirts & dorsal vents
    bb.addBox(-6.3, bodyY - 0.2, -1.0, 1.6, 3.2, 16.5, RED, 0, 0, 0.25);
    bb.addBox(6.3, bodyY - 0.2, -1.0, 1.6, 3.2, 16.5, RED, 0, 0, -0.25);
    bb.addBox(-3.0, bodyY + 3.8, 3.5, 2.0, 1.1, 3.5, IRON);
    bb.addBox(3.0, bodyY + 3.8, 3.5, 2.0, 1.1, 3.5, IRON);
  }

  // Two big claws extending forward toward -Z (total front reach z ≈ -23.5)
  for (let side = -1; side <= 1; side += 2) {
    // Shoulder mount
    bb.addBox(side * 6.2, bodyY - 0.4, -10.5, 3.2, 2.8, 3.6, BRASS, 0, side * 0.35, 0);
    // Forearm
    bb.addBox(side * 9.6, bodyY - 1.4, -14.2, 2.8, 2.6, 8.2, IRON, 0.12, side * 0.48, 0);
    // Claw housing (rusted red faceted pod)
    bb.addBox(side * 11.4, bodyY - 2.0, -19.2, 5.0, 3.8, 5.8, RED, 0.08, side * 0.22 + jSeed, 0);
    bb.addBox(side * 11.4, bodyY - 2.0, -16.4, 4.4, 3.2, 1.2, BRASS, 0, side * 0.22, 0);
    // Outer & inner pincer blades
    bb.addBox(side * 12.6, bodyY - 2.2, -23.2, 1.5, 2.2, 5.4, IRON, 0, -side * 0.28, 0);
    bb.addBox(side * 9.4, bodyY - 2.2, -22.8, 1.4, 2.0, 4.6, IRON, 0, side * 0.32, 0);
  }
  const bodyGeo = bb.build();
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(bodyMesh);

  // 2) Six red lamp eyes (1 Mesh -> Draw call 2)
  const eb = createBuilder(THREE);
  const eyeCoords = [
    [-2.0, bodyY + 1.1, -15.1], [-1.0, bodyY + 0.2, -15.3], [-2.1, bodyY - 0.5, -15.0],
    [2.0, bodyY + 1.1, -15.1], [1.0, bodyY + 0.2, -15.3], [2.1, bodyY - 0.5, -15.0]
  ];
  for (let i = 0; i < 6; i++) {
    eb.addBox(eyeCoords[i][0], eyeCoords[i][1], eyeCoords[i][2], 0.85, 0.85, 0.65, LAMP);
  }
  const eyeGeo = eb.build();
  const eyeMesh = new THREE.Mesh(eyeGeo, lampMat);
  group.add(eyeMesh);

  // 3) Segmented tail ending in twin gun (1 Mesh on pivot -> Draw call 3)
  const tb = createBuilder(THREE);
  // 5 tail segments curving up and forward over back from pivot (0, bodyY + 1.2, 9.5)
  const segPos = [
    [0, 1.6, 2.8, 0.35, 5.2, 3.6, 4.6, IRON],
    [0, 5.4, 5.6, 0.95, 4.6, 3.4, 4.8, RED],
    [0, 10.2, 6.2, 1.55, 4.2, 3.2, 4.8, IRON],
    [0, 14.8, 4.2, 2.15, 3.8, 3.0, 4.6, RED],
    [0, 17.8, 0.2, 2.75, 3.4, 2.8, 4.4, IRON]
  ];
  for (let i = 0; i < segPos.length; i++) {
    const sp = segPos[i];
    tb.addBox(sp[0], sp[1], sp[2], sp[4], sp[5], sp[6], sp[7], sp[3], 0, 0);
    if (pc) {
      tb.addBox(sp[0], sp[1], sp[2], sp[4] + 0.5, sp[5] + 0.5, 1.0, BRASS, sp[3], 0, 0);
    }
  }
  // Twin gun pod at tail tip aiming forward (-Z)
  tb.addBox(0, 18.6, -4.6, 4.2, 3.2, 5.4, BRASS);
  const barrelSegs = pc ? 6 : 4;
  tb.addPrismZ(-1.05, 18.8, -9.8, 0.55, 0.65, 6.8, barrelSegs, IRON, true, true);
  tb.addPrismZ(1.05, 18.8, -9.8, 0.55, 0.65, 6.8, barrelSegs, IRON, true, true);
  if (pc) {
    tb.addBox(0, 20.6, -4.2, 1.4, 1.1, 3.4, RED);
  }
  const tailGeo = tb.build();
  const tailMesh = new THREE.Mesh(tailGeo, bodyMat);
  tailMesh.position.set(0, bodyY + 1.2, 9.5);
  group.add(tailMesh);

  // 4) Eight angular legs with 2 joints each -> 16 segments in 1 InstancedMesh (Draw call 4)
  // Unit leg segment along +Y from y=0 to y=1 so scaling Y sets exact segment length
  const lb = createBuilder(THREE);
  lb.addBox(0, 0.5, 0, 1.45, 0.96, 1.7, IRON);
  lb.addBox(0, 0.55, 0, 1.65, 0.52, 1.2, RED);
  lb.addBox(0, 0.08, 0, 1.75, 0.18, 1.85, BRASS);
  if (pc) {
    lb.addBox(0, 0.92, 0, 1.55, 0.16, 1.65, BRASS);
  }
  const legSegGeo = lb.build();
  const legInst = new THREE.InstancedMesh(legSegGeo, bodyMat, 16);
  legInst.frustumCulled = false;
  group.add(legInst);

  // Pre-allocated leg anchor & neutral foot arrays (8 legs: 0..3 left, 4..7 right)
  const hipX = new Float32Array(8);
  const hipY = new Float32Array(8);
  const hipZ = new Float32Array(8);
  const footX = new Float32Array(8);
  const footZ = new Float32Array(8);
  const legGroup = new Uint8Array(8); // alternating groups of 4: 0 or 1

  const zOffsets = [-7.2, -2.4, 2.4, 7.2];
  for (let i = 0; i < 4; i++) {
    // Left side (-X)
    hipX[i] = -5.6;
    hipY[i] = bodyY - 0.8;
    hipZ[i] = zOffsets[i];
    footX[i] = -14.8 - (i === 1 || i === 2 ? 1.4 : 0.0);
    footZ[i] = zOffsets[i] * 1.28;
    legGroup[i] = i % 2;

    // Right side (+X)
    const r = i + 4;
    hipX[r] = 5.6;
    hipY[r] = bodyY - 0.8;
    hipZ[r] = zOffsets[i];
    footX[r] = 14.8 + (i === 1 || i === 2 ? 1.4 : 0.0);
    footZ[r] = zOffsets[i] * 1.28;
    legGroup[r] = (i + 1) % 2;
  }

  const dummy = new THREE.Object3D();
  const vStart = new THREE.Vector3();
  const vEnd = new THREE.Vector3();
  const vDir = new THREE.Vector3();
  const vUp = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();

  const walkPeriod = 1.2;
  const TWO_PI = Math.PI * 2.0;

  function placeSegment(instIdx, ax, ay, az, bx, by, bz) {
    vStart.set(ax, ay, az);
    vEnd.set(bx, by, bz);
    vDir.subVectors(vEnd, vStart);
    const len = vDir.length();
    if (len > 0.0001) {
      vDir.multiplyScalar(1.0 / len);
      quat.setFromUnitVectors(vUp, vDir);
    } else {
      quat.identity();
    }
    dummy.position.set(ax, ay, az);
    dummy.quaternion.copy(quat);
    dummy.scale.set(1.0, len, 1.0);
    dummy.updateMatrix();
    legInst.setMatrixAt(instIdx, dummy.matrix);
  }

  function update(dt, time) {
    const t = time === undefined ? 0 : time;
    const basePhase = (t / walkPeriod) * TWO_PI;

    // Slow tail sway
    tailMesh.rotation.y = Math.sin(t * 0.7) * 0.18;
    tailMesh.rotation.x = Math.sin(t * 1.1) * 0.06;

    // 8 legs stepping in alternating groups of 4; feet always >= 0
    for (let i = 0; i < 8; i++) {
      const ph = legGroup[i] === 0 ? basePhase : basePhase + Math.PI;
      const liftRaw = Math.sin(ph);
      const lift = liftRaw > 0 ? liftRaw * 2.8 : 0.0;
      const swing = Math.cos(ph) * 2.6;

      const hx = hipX[i];
      const hy = hipY[i];
      const hz = hipZ[i];

      const fx = footX[i];
      const fy = lift; // strictly >= 0
      const fz = footZ[i] + swing;

      // Knee joint elevated outward between hip and foot
      const sideSign = hx < 0 ? -1.0 : 1.0;
      const kx = hx + (fx - hx) * 0.56 + sideSign * 1.2;
      const ky = hy + 3.6 + lift * 0.55;
      const kz = hz + (fz - hz) * 0.5;

      placeSegment(i * 2, hx, hy, hz, kx, ky, kz);
      placeSegment(i * 2 + 1, kx, ky, kz, fx, fy, fz);
    }
    legInst.instanceMatrix.needsUpdate = true;
  }

  update(0, 0);

  function dispose() {
    bodyGeo.dispose();
    eyeGeo.dispose();
    tailGeo.dispose();
    legSegGeo.dispose();
    bodyMat.dispose();
    lampMat.dispose();
  }

  return { group, update, dispose };
}
