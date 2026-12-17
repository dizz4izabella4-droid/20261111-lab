// ORBITAL G49 — Low-poly instanced exhaust smoke pool (G48_W7)
function mulberry32(seed) {
  let a = (seed | 0) >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSmokePuffs(THREE, opts = {}) {
  const pc = opts.pc !== undefined ? !!opts.pc : true;
  const seed = opts.seed !== undefined ? (opts.seed | 0) : 1;
  const maxPuffs = opts.maxPuffs !== undefined ? Math.max(1, opts.maxPuffs | 0) : (pc ? 48 : 16);
  const rand = mulberry32(seed);

  const group = new THREE.Group();

  // Diameter 1 m (radius 0.5 m) so scale 1..6 maps directly to 1 m..6 m
  const detail = pc ? 1 : 0;
  const baseGeo = new THREE.IcosahedronGeometry(0.5, detail);
  const geo = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo;
  if (geo !== baseGeo) baseGeo.dispose();

  const vertCount = geo.attributes.position.count;
  const colors = new Float32Array(vertCount * 3);
  colors.fill(1.0);
  const indices = vertCount > 65535 ? new Uint32Array(vertCount) : new Uint16Array(vertCount);
  for (let i = 0; i < vertCount; i++) indices[i] = i;
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    flatShading: true,
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.0
  });

  const mesh = new THREE.InstancedMesh(geo, mat, maxPuffs);
  mesh.frustumCulled = false;
  group.add(mesh);

  // Pre-allocated slot buffers & scratch objects (zero per-frame allocation)
  const active = new Uint8Array(maxPuffs);
  const px = new Float32Array(maxPuffs);
  const py = new Float32Array(maxPuffs);
  const pz = new Float32Array(maxPuffs);
  const age = new Float32Array(maxPuffs);
  const rotX = new Float32Array(maxPuffs);
  const rotY = new Float32Array(maxPuffs);
  const spinY = new Float32Array(maxPuffs);

  const dummy = new THREE.Object3D();
  const darkCol = new THREE.Color(0x333538);
  const lightCol = new THREE.Color(0xDCE2E8);

  // Initialize all slots hidden (scale 0) with deterministic initial spins
  for (let i = 0; i < maxPuffs; i++) {
    rotX[i] = rand() * Math.PI * 2.0;
    rotY[i] = rand() * Math.PI * 2.0;
    spinY[i] = (rand() - 0.5) * 1.4;
    dummy.position.set(0, -9999, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, lightCol);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const LIFE = 4.0;
  const GROW_END = 2.8;

  function emit(x, y, z, dark) {
    let slot = -1;
    let oldestAge = -1.0;
    let oldestSlot = 0;
    for (let i = 0; i < maxPuffs; i++) {
      if (active[i] === 0) {
        slot = i;
        break;
      }
      if (age[i] > oldestAge) {
        oldestAge = age[i];
        oldestSlot = i;
      }
    }
    if (slot === -1) slot = oldestSlot;

    active[slot] = 1;
    px[slot] = x;
    py[slot] = y;
    pz[slot] = z;
    age[slot] = 0.0;

    dummy.position.set(x, y, z);
    dummy.rotation.set(rotX[slot], rotY[slot], 0);
    dummy.scale.set(1.0, 1.0, 1.0);
    dummy.updateMatrix();
    mesh.setMatrixAt(slot, dummy.matrix);
    mesh.setColorAt(slot, dark ? darkCol : lightCol);
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  function update(dt, time) {
    const step = dt > 0 ? dt : 0.0;
    let dirty = false;
    for (let i = 0; i < maxPuffs; i++) {
      if (active[i] === 0) continue;
      dirty = true;
      age[i] += step;
      if (age[i] >= LIFE) {
        active[i] = 0;
        dummy.position.set(0, -9999, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      py[i] += 3.0 * step;
      px[i] += 2.0 * step;
      rotY[i] += spinY[i] * step;

      const a = age[i];
      let sc;
      if (a < GROW_END) {
        sc = 1.0 + (a / GROW_END) * 5.0; // 1 m -> 6 m
      } else {
        sc = 6.0 * (1.0 - (a - GROW_END) / (LIFE - GROW_END)); // 6 m -> 0 m
      }
      if (sc < 0.0) sc = 0.0;

      dummy.position.set(px[i], py[i], pz[i]);
      dummy.rotation.set(rotX[i], rotY[i], 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    if (dirty) {
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
  }

  return { group, emit, update, dispose };
}
