import * as THREE from 'three';

export const STRUCTURE_NAMES = ['trench', 'colony', 'reactor', 'solar', 'rings'];

let sharedGridTexture = null;

function getGridTexture() {
  if (sharedGridTexture) return sharedGridTexture;

  const size = 512;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = '#d1d5db';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const p = (i / 10) * size;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    ctx.strokeStyle = '#6b7280';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, size, size);

    sharedGridTexture = new THREE.CanvasTexture(canvas);
  } else {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const isMajor = x < 2 || x >= size - 2 || y < 2 || y >= size - 2;
        const step = size / 10;
        const isMinor = (x % step < 1) || (y % step < 1);
        const val = isMajor ? 107 : isMinor ? 209 : 255;
        const idx = (y * size + x) * 4;
        data[idx] = val;
        data[idx + 1] = val;
        data[idx + 2] = val;
        data[idx + 3] = 255;
      }
    }
    sharedGridTexture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    sharedGridTexture.needsUpdate = true;
  }

  sharedGridTexture.wrapS = THREE.RepeatWrapping;
  sharedGridTexture.wrapT = THREE.RepeatWrapping;
  sharedGridTexture.colorSpace = THREE.SRGBColorSpace;
  return sharedGridTexture;
}

function makeMaterial(colorHex, side = THREE.FrontSide) {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    map: getGridTexture(),
    roughness: 0.85,
    metalness: 0.1,
    side,
  });
}

function createWorldBoxGeometry(w, h, d, tileSize = 100) {
  const geom = new THREE.BoxGeometry(w, h, d);
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = geom.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));

    if (nx > 0.5) {
      uv.setXY(i, z / tileSize, y / tileSize);
    } else if (ny > 0.5) {
      uv.setXY(i, x / tileSize, z / tileSize);
    } else {
      uv.setXY(i, x / tileSize, y / tileSize);
    }
  }
  uv.needsUpdate = true;
  return geom;
}

function addBoxMeshAndCollider(group, boxes, x0, y0, z0, x1, y1, z1, material) {
  const w = x1 - x0;
  const h = y1 - y0;
  const d = z1 - z0;
  const geom = createWorldBoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geom, material);
  mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
  group.add(mesh);
  boxes.push({ b: [x0, y0, z0, x1, y1, z1] });
}

function computeBoundsFromBoxes(boxes) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const { b } of boxes) {
    if (b[0] < minX) minX = b[0];
    if (b[1] < minY) minY = b[1];
    if (b[2] < minZ) minZ = b[2];
    if (b[3] > maxX) maxX = b[3];
    if (b[4] > maxY) maxY = b[4];
    if (b[5] > maxZ) maxZ = b[5];
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
  };
}


// Axis-aligned boxes approximating an annular wall (axis = Z). Subdivides until no box
// reaches more than `tol` metres inside radius rIn (the free flight space).
function annulusSliceAABB(rIn, rOut, t0, t1) {
  const xs = [], ys = [];
  for (const [r, t] of [[rIn, t0], [rIn, t1], [rOut, t0], [rOut, t1]]) {
    xs.push(r * Math.cos(t)); ys.push(r * Math.sin(t));
  }
  const q = Math.PI / 2;
  for (let k = Math.ceil(t0 / q - 1e-9); k * q <= t1 + 1e-9; k++) {
    xs.push(rOut * Math.cos(k * q)); ys.push(rOut * Math.sin(k * q));
  }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

function sliceIntrusion(rIn, a) {
  const nx = Math.max(a[0], Math.min(0, a[2]));
  const ny = Math.max(a[1], Math.min(0, a[3]));
  return Math.max(0, rIn - Math.hypot(nx, ny));
}

function addAnnulusColliders(boxes, rIn, rOut, z0, z1, tol = 10) {
  let n = 16;
  for (;;) {
    let worst = 0;
    for (let i = 0; i < n; i++) {
      const a = annulusSliceAABB(rIn, rOut, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2);
      worst = Math.max(worst, sliceIntrusion(rIn, a));
    }
    if (worst <= tol || n >= 1024) break;
    n *= 2;
  }
  for (let i = 0; i < n; i++) {
    const a = annulusSliceAABB(rIn, rOut, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2);
    boxes.push({ b: [a[0], a[1], z0, a[2], a[3], z1] });
  }
}

function buildTrench() {
  const group = new THREE.Group();
  const boxes = [];

  const matFloor = makeMaterial(0x9ca3af);
  const matWall = makeMaterial(0xb4bac4);
  const matBlock = makeMaterial(0x6b7280);

  // Floor: width covers trench (120) + both walls (200 each) = 520, length 6000
  addBoxMeshAndCollider(group, boxes, -260, -20, -3000, 260, 0, 3000, matFloor);
  // Left wall: thickness 200, height 150, length 6000
  addBoxMeshAndCollider(group, boxes, -260, 0, -3000, -60, 150, 3000, matWall);
  // Right wall: thickness 200, height 150, length 6000
  addBoxMeshAndCollider(group, boxes, 60, 0, -3000, 260, 150, 3000, matWall);

  // 20m x 20m x 20m blocks along both inner walls at 80m intervals
  const zPositions = [];
  for (let z = -2960; z <= 2960; z += 80) {
    zPositions.push(z);
  }

  const blockGeom = createWorldBoxGeometry(20, 20, 20);
  const blockCount = zPositions.length * 2;
  const instancedBlocks = new THREE.InstancedMesh(blockGeom, matBlock, blockCount);
  const dummy = new THREE.Object3D();
  let idx = 0;

  for (let i = 0; i < zPositions.length; i++) {
    const z = zPositions[i];
    const yCenterL = i % 2 === 0 ? 50 : 100;
    const yCenterR = i % 2 === 0 ? 100 : 50;

    // Left wall block protruding 10m into trench (x: -70 to -50)
    dummy.position.set(-60, yCenterL, z);
    dummy.updateMatrix();
    instancedBlocks.setMatrixAt(idx++, dummy.matrix);
    boxes.push({ b: [-70, yCenterL - 10, z - 10, -50, yCenterL + 10, z + 10] });

    // Right wall block protruding 10m into trench (x: 50 to 70)
    dummy.position.set(60, yCenterR, z);
    dummy.updateMatrix();
    instancedBlocks.setMatrixAt(idx++, dummy.matrix);
    boxes.push({ b: [50, yCenterR - 10, z - 10, 70, yCenterR + 10, z + 10] });
  }

  instancedBlocks.instanceMatrix.needsUpdate = true;
  group.add(instancedBlocks);

  return {
    group,
    boxes,
    bounds: computeBoundsFromBoxes(boxes),
    spawn: [0, 75, -2900],
  };
}

function buildColony() {
  const group = new THREE.Group();
  const boxes = [];

  const innerR = 1500;
  const outerR = 1600;
  const midR = 1550;
  const length = 6000;
  const segments = 64; // visual smoothness; collision is built separately

  const matInner = makeMaterial(0xb4bac4, THREE.BackSide);
  const matOuter = makeMaterial(0x9ca3af, THREE.FrontSide);
  const matCap = makeMaterial(0x6b7280, THREE.DoubleSide);

  // Inner hollow cylinder (axis along Z)
  const innerGeom = new THREE.CylinderGeometry(innerR, innerR, length, segments, 1, true);
  const innerUv = innerGeom.attributes.uv;
  const innerCirc = 2 * Math.PI * innerR;
  for (let i = 0; i < innerUv.count; i++) {
    innerUv.setXY(i, innerUv.getX(i) * (innerCirc / 100), innerUv.getY(i) * (length / 100));
  }
  innerUv.needsUpdate = true;
  const innerMesh = new THREE.Mesh(innerGeom, matInner);
  innerMesh.rotation.x = Math.PI * 0.5;
  group.add(innerMesh);

  // Outer cylinder shell
  const outerGeom = new THREE.CylinderGeometry(outerR, outerR, length, segments, 1, true);
  const outerUv = outerGeom.attributes.uv;
  const outerCirc = 2 * Math.PI * outerR;
  for (let i = 0; i < outerUv.count; i++) {
    outerUv.setXY(i, outerUv.getX(i) * (outerCirc / 100), outerUv.getY(i) * (length / 100));
  }
  outerUv.needsUpdate = true;
  const outerMesh = new THREE.Mesh(outerGeom, matOuter);
  outerMesh.rotation.x = Math.PI * 0.5;
  group.add(outerMesh);

  // End caps closing both ends
  const capGeom = new THREE.CircleGeometry(outerR, segments);
  const capPos = capGeom.attributes.position;
  const capUv = capGeom.attributes.uv;
  for (let i = 0; i < capPos.count; i++) {
    capUv.setXY(i, capPos.getX(i) / 100, capPos.getY(i) / 100);
  }
  capUv.needsUpdate = true;

  const capFront = new THREE.Mesh(capGeom, matCap);
  capFront.position.set(0, 0, -3000);
  group.add(capFront);

  const capBack = new THREE.Mesh(capGeom, matCap);
  capBack.position.set(0, 0, 3000);
  group.add(capBack);

  // Wall collision: thin annular slices, never reaching inside the 1500 m flight radius
  addAnnulusColliders(boxes, innerR, outerR, -3000, 3000);

  // End cap AABBs
  boxes.push({ b: [-outerR, -outerR, -3100, outerR, outerR, -3000] });
  boxes.push({ b: [-outerR, -outerR, 3000, outerR, outerR, 3100] });

  return {
    group,
    boxes,
    bounds: computeBoundsFromBoxes(boxes),
    spawn: [0, 0, 0],
  };
}

function buildReactor() {
  const group = new THREE.Group();
  const boxes = [];

  const matWall = makeMaterial(0x9ca3af);
  const matPillar = makeMaterial(0x6b7280);

  // Corridor interior: width 80 (-40..40), height 80 (-40..40), length 4000 (-2000..2000)
  // Outer wall thickness 10m
  addBoxMeshAndCollider(group, boxes, -50, -50, -2000, 50, -40, 2000, matWall);
  addBoxMeshAndCollider(group, boxes, -50, 40, -2000, 50, 50, 2000, matWall);
  addBoxMeshAndCollider(group, boxes, -50, -40, -2000, -40, 40, 2000, matWall);
  addBoxMeshAndCollider(group, boxes, 40, -40, -2000, 50, 40, 2000, matWall);

  // Baffle frames every 250m leaving a 50m x 50m central opening (-25..25)
  const zFrames = [];
  for (let z = -1750; z <= 1750; z += 250) {
    zFrames.push(z);
  }

  const sideGeom = createWorldBoxGeometry(15, 80, 20);
  const beamGeom = createWorldBoxGeometry(50, 15, 20);

  const sideInst = new THREE.InstancedMesh(sideGeom, matPillar, zFrames.length * 2);
  const beamInst = new THREE.InstancedMesh(beamGeom, matPillar, zFrames.length * 2);
  const dummy = new THREE.Object3D();

  let sIdx = 0;
  let bIdx = 0;
  for (const z of zFrames) {
    // Left pillar: x [-40, -25], y [-40, 40]
    dummy.position.set(-32.5, 0, z);
    dummy.updateMatrix();
    sideInst.setMatrixAt(sIdx++, dummy.matrix);
    boxes.push({ b: [-40, -40, z - 10, -25, 40, z + 10] });

    // Right pillar: x [25, 40], y [-40, 40]
    dummy.position.set(32.5, 0, z);
    dummy.updateMatrix();
    sideInst.setMatrixAt(sIdx++, dummy.matrix);
    boxes.push({ b: [25, -40, z - 10, 40, 40, z + 10] });

    // Top beam: x [-25, 25], y [25, 40]
    dummy.position.set(0, 32.5, z);
    dummy.updateMatrix();
    beamInst.setMatrixAt(bIdx++, dummy.matrix);
    boxes.push({ b: [-25, 25, z - 10, 25, 40, z + 10] });

    // Bottom beam: x [-25, 25], y [-40, -25]
    dummy.position.set(0, -32.5, z);
    dummy.updateMatrix();
    beamInst.setMatrixAt(bIdx++, dummy.matrix);
    boxes.push({ b: [-25, -40, z - 10, 25, -25, z + 10] });
  }

  sideInst.instanceMatrix.needsUpdate = true;
  beamInst.instanceMatrix.needsUpdate = true;
  group.add(sideInst);
  group.add(beamInst);

  return {
    group,
    boxes,
    bounds: computeBoundsFromBoxes(boxes),
    spawn: [0, 0, -1900],
  };
}

function buildSolar() {
  const group = new THREE.Group();
  const boxes = [];

  const matPanel = makeMaterial(0xd1d5db);
  const matPillar = makeMaterial(0x6b7280);

  const count = 64;
  const panelGeom = createWorldBoxGeometry(200, 4, 300);
  const pillarUnitGeom = createWorldBoxGeometry(10, 1, 10);

  const panelInst = new THREE.InstancedMesh(panelGeom, matPanel, count);
  const pillarInst = new THREE.InstancedMesh(pillarUnitGeom, matPillar, count);
  const dummy = new THREE.Object3D();

  let idx = 0;
  for (let ix = 0; ix < 8; ix++) {
    for (let iz = 0; iz < 8; iz++) {
      const cx = (ix - 3.5) * 400;
      const cz = (iz - 3.5) * 400;
      const heightTier = (ix * 3 + iz * 5) % 5;
      const cy = 80 + heightTier * 60;

      // Panel: 200 x 4 x 300
      dummy.position.set(cx, cy, cz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      panelInst.setMatrixAt(idx, dummy.matrix);
      boxes.push({ b: [cx - 100, cy - 2, cz - 150, cx + 100, cy + 2, cz + 150] });

      // Pillar: thickness 10, from y = 0 to y = cy - 2
      const pillarH = cy - 2;
      dummy.position.set(cx, pillarH * 0.5, cz);
      dummy.scale.set(1, pillarH, 1);
      dummy.updateMatrix();
      pillarInst.setMatrixAt(idx, dummy.matrix);
      boxes.push({ b: [cx - 5, 0, cz - 5, cx + 5, pillarH, cz + 5] });

      idx++;
    }
  }

  panelInst.instanceMatrix.needsUpdate = true;
  pillarInst.instanceMatrix.needsUpdate = true;
  group.add(panelInst);
  group.add(pillarInst);

  return {
    group,
    boxes,
    bounds: computeBoundsFromBoxes(boxes),
    spawn: [0, 200, -1700],
  };
}

function buildRings() {
  const group = new THREE.Group();
  const boxes = [];

  const matRing = makeMaterial(0x9ca3af);

  const ringCount = 5;
  const segments = 32;
  const midR = 550;
  const ringDepth = 200;
  const segWidth = 118;
  const segThickness = 100;

  const segGeom = createWorldBoxGeometry(segThickness, segWidth, ringDepth);
  const segInst = new THREE.InstancedMesh(segGeom, matRing, ringCount * segments);
  const dummy = new THREE.Object3D();

  let idx = 0;
  for (let r = 0; r < ringCount; r++) {
    const cz = (r - 2) * 900;
    for (let i = 0; i < segments; i++) {
      const theta = ((i + 0.5) / segments) * Math.PI * 2;
      const cx = midR * Math.cos(theta);
      const cy = midR * Math.sin(theta);

      dummy.position.set(cx, cy, cz);
      dummy.rotation.set(0, 0, theta);
      dummy.updateMatrix();
      segInst.setMatrixAt(idx++, dummy.matrix);

    }
  }

  for (let r = 0; r < ringCount; r++) {
    const cz = (r - 2) * 900;
    addAnnulusColliders(boxes, 500, 600, cz - 100, cz + 100);
  }

  segInst.instanceMatrix.needsUpdate = true;
  group.add(segInst);

  return {
    group,
    boxes,
    bounds: computeBoundsFromBoxes(boxes),
    spawn: [0, 0, -2300],
  };
}

export function buildStructure(name) {
  switch (name) {
    case 'trench':
      return buildTrench();
    case 'colony':
      return buildColony();
    case 'reactor':
      return buildReactor();
    case 'solar':
      return buildSolar();
    case 'rings':
      return buildRings();
    default:
      throw new Error(`Unknown structure: ${name}`);
  }
}
