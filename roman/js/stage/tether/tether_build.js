// Orbital Elevator (`tether`) procedural geometry, LOD ribbon, shader rail lamps,
// station, relay nodes, terminal, climber car, 5 cutters, and 6-legged anchor drill (G20).
// Static draw calls: 16 on PC (budget <= 21), 10 on phone (budget <= 12).
// Pure THREE.DataTexture procedural normal/roughness maps (zero DOM dependency).

const SECTION_COUNT = 48;
const SECTION_LEN = 250;
const RIBBON_W = 30;
const RIBBON_T = 2;
const RAIL_S = 3;
const LAMP_COUNT = 240; // 2 per 100 m along 12,000 m

export const NODE_YS = Object.freeze([-2000, -4000, -6000, -8000, -10000]);
export const CUTTER_YS = Object.freeze([-2300, -4300, -6300, -8800, -10600]);
export const CAR_START_Y = -7000;
export const TERMINAL_Y = -12100;
export const BUMPER_Y = -11850;
export const DRILL_Y = -11960;
export const CLAMP_Y = -12070;
export const CLAMP_R = 115;

// Palette from 78_stage_tether_design.md & art/T1..T6
const COL_CARBON = 0x1E2228;
const COL_RAIL = 0xB8BEC6;
const COL_WHITE = 0xD8DCE0;
const COL_ORANGE = 0xE87A2E;
const COL_DARK = 0x363C44;
const COL_HANGAR = 0x12161C;
const COL_NODE_GREY = 0x7A828C;
const COL_IRON = 0x4A4F57;
const COL_RUST = 0x7E2B22;
const COL_BRASS = 0xA88F4C;
const COL_VENT = 0xFF8A3D;
const COL_BOLT = 0xFFD24A;

/**
 * Merge axis-aligned box specs [{ w, h, d, x, y, z, color, rx, ry, rz }] into one BufferGeometry
 * with vertex colors, normals, and UVs.
 */
function mergeBoxSpecs(THREE, specs) {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const posAttr = unit.attributes.position;
  const nrmAttr = unit.attributes.normal;
  const uvAttr = unit.attributes.uv;
  const idxAttr = unit.index;
  const vCount = posAttr.count;
  const iCount = idxAttr.count;

  const totalV = specs.length * vCount;
  const positions = new Float32Array(totalV * 3);
  const normals = new Float32Array(totalV * 3);
  const uvs = new Float32Array(totalV * 2);
  const colors = new Float32Array(totalV * 3);
  const use32 = totalV > 65535;
  const indices = use32 ? new Uint32Array(specs.length * iCount) : new Uint16Array(specs.length * iCount);

  const col = new THREE.Color();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();

  for (let s = 0; s < specs.length; s++) {
    const sp = specs[s];
    col.setHex(sp.color != null ? sp.color : 0xffffff);
    const hasRot = !!(sp.rx || sp.ry || sp.rz);
    if (hasRot) {
      e.set(sp.rx || 0, sp.ry || 0, sp.rz || 0);
      q.setFromEuler(e);
    }
    const ox = sp.x || 0;
    const oy = sp.y || 0;
    const oz = sp.z || 0;
    const vOff = s * vCount;
    for (let i = 0; i < vCount; i++) {
      v.set(posAttr.getX(i) * sp.w, posAttr.getY(i) * sp.h, posAttr.getZ(i) * sp.d);
      n.set(nrmAttr.getX(i), nrmAttr.getY(i), nrmAttr.getZ(i));
      if (hasRot) {
        v.applyQuaternion(q);
        n.applyQuaternion(q).normalize();
      }
      const o3 = (vOff + i) * 3;
      const o2 = (vOff + i) * 2;
      positions[o3] = v.x + ox;
      positions[o3 + 1] = v.y + oy;
      positions[o3 + 2] = v.z + oz;
      normals[o3] = n.x;
      normals[o3 + 1] = n.y;
      normals[o3 + 2] = n.z;
      uvs[o2] = uvAttr.getX(i) * (sp.uvX || 1);
      uvs[o2 + 1] = uvAttr.getY(i) * (sp.uvY || 1);
      colors[o3] = col.r;
      colors[o3 + 1] = col.g;
      colors[o3 + 2] = col.b;
    }
    const iOff = s * iCount;
    for (let i = 0; i < iCount; i++) {
      indices[iOff + i] = idxAttr.getX(i) + vOff;
    }
  }
  unit.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * Procedural normal map (THREE.DataTexture) for ribbon seams every 10 m (25 repeats per 250 m)
 * and bevelled panel grooves. Works in both browser and headless Node.
 */
function makeRibbonNormalTex(THREE, pc) {
  const w = pc ? 256 : 128;
  const h = pc ? 512 : 256;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    // 25 seam lines along 250 m section (every 10 m)
    const v = (y / h) * 25.0;
    const vf = v - Math.floor(v);
    let ny = 0;
    if (vf < 0.06) ny = -0.65;
    else if (vf > 0.94) ny = 0.65;

    for (let x = 0; x < w; x++) {
      const u = x / w;
      // Longitudinal bevel grooves near edges and centre channel
      let nx = 0;
      if (u < 0.05) nx = -0.55;
      else if (u > 0.95) nx = 0.55;
      else if (Math.abs(u - 0.5) < 0.03) nx = u < 0.5 ? 0.4 : -0.4;
      // Subtle carbon weave
      const weave = ((x + y) & 3) < 2 ? 0.04 : -0.04;
      nx += weave;

      const nz = Math.sqrt(Math.max(0.1, 1 - nx * nx - ny * ny));
      const idx = (y * w + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return { tex, bytes: data.byteLength };
}

/**
 * Procedural normal map for guide rails: bolt studs every 5 m (50 per 250 m section).
 */
function makeRailNormalTex(THREE, pc) {
  const w = pc ? 64 : 32;
  const h = pc ? 512 : 256;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = (y / h) * 50.0; // every 5 m
    const vf = v - Math.floor(v) - 0.5;
    for (let x = 0; x < w; x++) {
      const u = x / w - 0.5;
      let nx = 0;
      let ny = 0;
      const d2 = u * u * 3.0 + vf * vf * 3.0;
      if (d2 < 0.16) {
        nx = u * 2.2;
        ny = vf * 2.2;
      } else if (Math.abs(u) > 0.42) {
        nx = u > 0 ? 0.5 : -0.5;
      }
      const nz = Math.sqrt(Math.max(0.1, 1 - nx * nx - ny * ny));
      const idx = (y * w + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return { tex, bytes: data.byteLength };
}

/**
 * Procedural bevelled architectural panel normal map for station, nodes, and terminal.
 */
function makePanelNormalTex(THREE, pc) {
  const dim = pc ? 256 : 128;
  const data = new Uint8Array(dim * dim * 4);
  const grid = 4;
  for (let y = 0; y < dim; y++) {
    const vf = ((y / dim) * grid) % 1;
    let ny = 0;
    if (vf < 0.04) ny = -0.6;
    else if (vf > 0.96) ny = 0.6;
    for (let x = 0; x < dim; x++) {
      const uf = ((x / dim) * grid) % 1;
      let nx = 0;
      if (uf < 0.04) nx = -0.6;
      else if (uf > 0.96) nx = 0.6;
      const nz = Math.sqrt(Math.max(0.1, 1 - nx * nx - ny * ny));
      const idx = (y * dim + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, dim, dim, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return { tex, bytes: data.byteLength };
}

/**
 * Build a flat quad pair geometry for LOD2 ribbon section (front +Z and back -Z).
 */
function makeRibbonLOD2Geo(THREE) {
  const hw = (RIBBON_W + RAIL_S) * 0.5;
  const hh = SECTION_LEN * 0.5;
  const z = RIBBON_T * 0.5;
  const positions = new Float32Array([
    // Front (+Z)
    -hw, -hh, z,   hw, -hh, z,   hw, hh, z,   -hw, hh, z,
    // Back (-Z)
     hw, -hh, -z, -hw, -hh, -z, -hw, hh, -z,   hw, hh, -z,
  ]);
  const normals = new Float32Array([
    0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1,
    0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
  ]);
  const col = new THREE.Color(COL_CARBON);
  const colors = new Float32Array(8 * 3);
  for (let i = 0; i < 8; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  const indices = new Uint16Array([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * Build rail-side LOD2 thin strips (PC only, keeps silver edges visible from afar).
 */
function makeRailLOD2Geo(THREE) {
  return mergeBoxSpecs(THREE, [
    { w: RAIL_S, h: SECTION_LEN, d: RAIL_S, x: -RIBBON_W * 0.5, y: 0, z: 0, color: COL_RAIL },
    { w: RAIL_S, h: SECTION_LEN, d: RAIL_S, x: RIBBON_W * 0.5, y: 0, z: 0, color: COL_RAIL },
  ]);
}

// ===========================================================================
// Rail Lamps Shader (3b)
// emissive strength = 0.4 + 0.6 * pulse(fract((y + time * 400) / 1200))
// ===========================================================================
const LAMP_VERT = /* glsl */ `
attribute float aLampY;
varying float vLampY;
void main() {
  vLampY = aLampY;
  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const LAMP_FRAG = /* glsl */ `
uniform float uTime;
uniform float uUpChase;
uniform vec3 uColor;
varying float vLampY;

float pulseFn(float f) {
  return smoothstep(0.0, 0.08, f) * (1.0 - smoothstep(0.08, 0.30, f));
}

void main() {
  float f = fract((vLampY + uTime * 400.0) / 1200.0);
  float strength = 0.4 + 0.6 * pulseFn(f);
  if (uUpChase >= 0.0) {
    float waveY = mix(-12000.0, 0.0, clamp(uUpChase, 0.0, 1.0));
    float d = (vLampY - waveY) / 650.0;
    float upPulse = exp(-d * d);
    strength = 0.5 + 1.5 * upPulse;
  }
  gl_FragColor = vec4(uColor * strength * 1.55, 1.0);
}
`;

/**
 * Build the 3-LOD instanced ribbon + guide rails (48 sections at y = -125 - 250 * k).
 * PC: 6 draw calls max (ribbon + rails per LOD); Phone: 3 draw calls max (merged per LOD).
 */
function buildRibbonSections(THREE, pc, ribbonNormal, railNormal, disposables) {
  const group = new THREE.Group();
  group.name = 'tether_ribbon_sections';

  const lod0Dist = pc ? 800 : 800 * 0.6;
  const lod1Dist = pc ? 3000 : 3000 * 0.6;

  // Precompute section Y centres
  const sectionYs = new Float32Array(SECTION_COUNT);
  for (let k = 0; k < SECTION_COUNT; k++) {
    sectionYs[k] = -125 - SECTION_LEN * k;
  }

  // Reusable scratch objects (zero per-frame allocation)
  const _m4 = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3(1, 1, 1);

  if (pc) {
    // Ribbon geometries (LOD0 detailed with bevel seams, LOD1 plain, LOD2 quad pair)
    const ribGeo0 = new THREE.BoxGeometry(RIBBON_W, SECTION_LEN, RIBBON_T);
    const ribGeo1 = new THREE.BoxGeometry(RIBBON_W, SECTION_LEN, RIBBON_T);
    const ribGeo2 = makeRibbonLOD2Geo(THREE);

    const railSpecs0 = [
      { w: RAIL_S, h: SECTION_LEN, d: RAIL_S, x: -RIBBON_W * 0.5, y: 0, z: 0, color: COL_RAIL },
      { w: RAIL_S, h: SECTION_LEN, d: RAIL_S, x: RIBBON_W * 0.5, y: 0, z: 0, color: COL_RAIL },
    ];
    // Add transverse seam ribs every 50 m on LOD0 for strong silhouette & specular highlights
    for (let ry = -100; ry <= 100; ry += 50) {
      railSpecs0.push({ w: RIBBON_W + 2, h: 1.4, d: RIBBON_T + 0.6, x: 0, y: ry, z: 0, color: COL_RAIL });
    }
    const railGeo0 = mergeBoxSpecs(THREE, railSpecs0);
    const railGeo1 = makeRailLOD2Geo(THREE);
    const railGeo2 = makeRailLOD2Geo(THREE);

    const ribMat0 = new THREE.MeshStandardMaterial({
      color: COL_CARBON,
      roughness: 0.72,
      metalness: 0.28,
      normalMap: ribbonNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    const ribMat1 = new THREE.MeshStandardMaterial({
      color: COL_CARBON,
      roughness: 0.76,
      metalness: 0.25,
    });
    const ribMat2 = new THREE.MeshStandardMaterial({
      color: COL_CARBON,
      roughness: 0.82,
      metalness: 0.2,
    });

    const railMat0 = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.76,
      normalMap: railNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
    });
    const railMat1 = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
      metalness: 0.72,
    });
    const railMat2 = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.45,
      metalness: 0.65,
    });

    disposables.push(
      ribGeo0, ribGeo1, ribGeo2, railGeo0, railGeo1, railGeo2,
      ribMat0, ribMat1, ribMat2, railMat0, railMat1, railMat2,
    );

    const ribMeshes = [
      new THREE.InstancedMesh(ribGeo0, ribMat0, SECTION_COUNT),
      new THREE.InstancedMesh(ribGeo1, ribMat1, SECTION_COUNT),
      new THREE.InstancedMesh(ribGeo2, ribMat2, SECTION_COUNT),
    ];
    const railMeshes = [
      new THREE.InstancedMesh(railGeo0, railMat0, SECTION_COUNT),
      new THREE.InstancedMesh(railGeo1, railMat1, SECTION_COUNT),
      new THREE.InstancedMesh(railGeo2, railMat2, SECTION_COUNT),
    ];
    for (let i = 0; i < 3; i++) {
      ribMeshes[i].frustumCulled = false;
      railMeshes[i].frustumCulled = false;
      group.add(ribMeshes[i], railMeshes[i]);
    }

    const update = (camLocalPos) => {
      const cx = camLocalPos ? camLocalPos.x : 700;
      const cy = camLocalPos ? camLocalPos.y : 350;
      const cz = camLocalPos ? camLocalPos.z : 1200;
      let c0 = 0, c1 = 0, c2 = 0;
      for (let k = 0; k < SECTION_COUNT; k++) {
        const sy = sectionYs[k];
        const dy = cy - sy;
        const d = Math.hypot(cx, dy, cz);
        _p.set(0, sy, 0);
        _m4.compose(_p, _q, _s);
        if (d < lod0Dist) {
          ribMeshes[0].setMatrixAt(c0, _m4);
          railMeshes[0].setMatrixAt(c0, _m4);
          c0++;
        } else if (d < lod1Dist) {
          ribMeshes[1].setMatrixAt(c1, _m4);
          railMeshes[1].setMatrixAt(c1, _m4);
          c1++;
        } else {
          ribMeshes[2].setMatrixAt(c2, _m4);
          railMeshes[2].setMatrixAt(c2, _m4);
          c2++;
        }
      }
      ribMeshes[0].count = railMeshes[0].count = c0;
      ribMeshes[1].count = railMeshes[1].count = c1;
      ribMeshes[2].count = railMeshes[2].count = c2;
      for (let i = 0; i < 3; i++) {
        ribMeshes[i].visible = ribMeshes[i].count > 0;
        railMeshes[i].visible = railMeshes[i].count > 0;
        if (ribMeshes[i].count > 0) {
          ribMeshes[i].instanceMatrix.needsUpdate = true;
          railMeshes[i].instanceMatrix.needsUpdate = true;
        }
      }
    };
    update(null);
    return { group, sectionYs, lod0Dist, lod1Dist, update, drawCallsMax: 6 };
  }

  // Phone tier: 3 merged InstancedMeshes (1 per LOD = 3 draw calls max)
  const phoneGeo0 = mergeBoxSpecs(THREE, [
    { w: RIBBON_W, h: SECTION_LEN, d: RIBBON_T, x: 0, y: 0, z: 0, color: COL_CARBON },
    { w: RAIL_S, h: SECTION_LEN, d: RAIL_S, x: -RIBBON_W * 0.5, y: 0, z: 0, color: COL_RAIL },
    { w: RAIL_S, h: SECTION_LEN, d: RAIL_S, x: RIBBON_W * 0.5, y: 0, z: 0, color: COL_RAIL },
  ]);
  const phoneGeo1 = mergeBoxSpecs(THREE, [
    { w: RIBBON_W, h: SECTION_LEN, d: RIBBON_T, x: 0, y: 0, z: 0, color: COL_CARBON },
    { w: RAIL_S, h: SECTION_LEN, d: RAIL_S, x: -RIBBON_W * 0.5, y: 0, z: 0, color: COL_RAIL },
    { w: RAIL_S, h: SECTION_LEN, d: RAIL_S, x: RIBBON_W * 0.5, y: 0, z: 0, color: COL_RAIL },
  ]);
  const phoneGeo2 = makeRibbonLOD2Geo(THREE);

  const phoneMat0 = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
    metalness: 0.35,
    normalMap: ribbonNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
  });
  const phoneMat1 = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    metalness: 0.3,
  });
  const phoneMat2 = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.22,
  });

  disposables.push(phoneGeo0, phoneGeo1, phoneGeo2, phoneMat0, phoneMat1, phoneMat2);

  const meshes = [
    new THREE.InstancedMesh(phoneGeo0, phoneMat0, SECTION_COUNT),
    new THREE.InstancedMesh(phoneGeo1, phoneMat1, SECTION_COUNT),
    new THREE.InstancedMesh(phoneGeo2, phoneMat2, SECTION_COUNT),
  ];
  for (let i = 0; i < 3; i++) {
    meshes[i].frustumCulled = false;
    group.add(meshes[i]);
  }

  const update = (camLocalPos) => {
    const cx = camLocalPos ? camLocalPos.x : 700;
    const cy = camLocalPos ? camLocalPos.y : 350;
    const cz = camLocalPos ? camLocalPos.z : 1200;
    let c0 = 0, c1 = 0, c2 = 0;
    for (let k = 0; k < SECTION_COUNT; k++) {
      const sy = sectionYs[k];
      const dy = cy - sy;
      const d = Math.hypot(cx, dy, cz);
      _p.set(0, sy, 0);
      _m4.compose(_p, _q, _s);
      if (d < lod0Dist) meshes[0].setMatrixAt(c0++, _m4);
      else if (d < lod1Dist) meshes[1].setMatrixAt(c1++, _m4);
      else meshes[2].setMatrixAt(c2++, _m4);
    }
    meshes[0].count = c0;
    meshes[1].count = c1;
    meshes[2].count = c2;
    for (let i = 0; i < 3; i++) {
      meshes[i].visible = meshes[i].count > 0;
      if (meshes[i].count > 0) meshes[i].instanceMatrix.needsUpdate = true;
    }
  };
  update(null);
  return { group, sectionYs, lod0Dist, lod1Dist, update, drawCallsMax: 3 };
}

/**
 * Build 240 instanced rail lamps (1 draw call) with shader chase.
 */
function buildRailLamps(THREE, disposables) {
  const geo = new THREE.PlaneGeometry(1.3, 4.8);
  const lampYs = new Float32Array(LAMP_COUNT);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uUpChase: { value: -1.0 },
      uColor: { value: new THREE.Color(0xCFE8FF) },
    },
    vertexShader: LAMP_VERT,
    fragmentShader: LAMP_FRAG,
    side: THREE.DoubleSide,
    fog: false,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, LAMP_COUNT);
  mesh.name = 'tether_rail_lamps';
  mesh.frustumCulled = false;

  const m4 = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);

  let idx = 0;
  for (let i = 0; i < 120; i++) {
    const y = -50 - i * 100;
    // Left rail lamp
    p.set(-(RIBBON_W * 0.5 + RAIL_S * 0.5 + 0.35), y, 0);
    m4.compose(p, q, s);
    mesh.setMatrixAt(idx, m4);
    lampYs[idx] = y;
    idx++;
    // Right rail lamp
    p.set(RIBBON_W * 0.5 + RAIL_S * 0.5 + 0.35, y, 0);
    m4.compose(p, q, s);
    mesh.setMatrixAt(idx, m4);
    lampYs[idx] = y;
    idx++;
  }
  geo.setAttribute('aLampY', new THREE.InstancedBufferAttribute(lampYs, 1));
  mesh.instanceMatrix.needsUpdate = true;
  disposables.push(geo, mat);

  return {
    mesh,
    mat,
    update(time, upChase = -1.0) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uUpChase.value = upChase;
    },
  };
}

/**
 * Build Upper Station (centre (0, 150, 0)), 5 Relay Nodes, and Anchor Terminal ((0, -12100, 0)).
 * PC: Station 5 draws + Nodes 2 draws + Terminal 2 draws = 9 draws.
 * Phone: Station 3 draws + Nodes 1 draw + Terminal 1 draw + Shared Windows 1 draw = 6 draws.
 */
function buildStructures(THREE, pc, panelNormal, disposables) {
  const group = new THREE.Group();
  group.name = 'tether_structures';

  // --- Upper Station specs ---
  const stWhite = [
    // Hub core with bevel-layered tiers (300 x 160 x 300)
    { w: 300, h: 140, d: 300, x: 0, y: 150, z: 0, color: COL_WHITE, uvX: 4, uvY: 2 },
    { w: 276, h: 160, d: 276, x: 0, y: 150, z: 0, color: COL_WHITE, uvX: 3, uvY: 2 },
    { w: 220, h: 24, d: 220, x: 0, y: 242, z: 0, color: COL_WHITE, uvX: 2, uvY: 1 },
    // 4 docking arms (200 x 30 x 30 at 90 deg)
    { w: 200, h: 30, d: 30, x: 250, y: 150, z: 0, color: COL_WHITE, uvX: 3, uvY: 1 },
    { w: 200, h: 30, d: 30, x: -250, y: 150, z: 0, color: COL_WHITE, uvX: 3, uvY: 1 },
    { w: 30, h: 30, d: 200, x: 0, y: 150, z: 250, color: COL_WHITE, uvX: 3, uvY: 1 },
    { w: 30, h: 30, d: 200, x: 0, y: 150, z: -250, color: COL_WHITE, uvX: 3, uvY: 1 },
    // Reel housing at y = 0 (120 x 80 x 60)
    { w: 120, h: 80, d: 60, x: 0, y: 0, z: 0, color: COL_WHITE, uvX: 2, uvY: 2 },
    { w: 96, h: 46, d: 72, x: 0, y: 58, z: 0, color: COL_WHITE, uvX: 2, uvY: 1 },
  ];
  const stOrange = [
    // Civilian orange bands on hub and arms
    { w: 304, h: 12, d: 304, x: 0, y: 185, z: 0, color: COL_ORANGE },
    { w: 304, h: 10, d: 304, x: 0, y: 112, z: 0, color: COL_ORANGE },
    { w: 16, h: 34, d: 34, x: 335, y: 150, z: 0, color: COL_ORANGE },
    { w: 16, h: 34, d: 34, x: -335, y: 150, z: 0, color: COL_ORANGE },
    { w: 34, h: 34, d: 16, x: 0, y: 150, z: 335, color: COL_ORANGE },
    { w: 34, h: 34, d: 16, x: 0, y: 150, z: -335, color: COL_ORANGE },
    // Hangar mouth frames facing +-X (40 x 30 mouths)
    { w: 8, h: 38, d: 48, x: 152, y: 145, z: 0, color: COL_ORANGE },
    { w: 8, h: 38, d: 48, x: -152, y: 145, z: 0, color: COL_ORANGE },
    // Reel housing collar band
    { w: 124, h: 12, d: 64, x: 0, y: -22, z: 0, color: COL_ORANGE },
  ];
  const stDark = [
    // Hangar dark interiors (40 x 30 mouths facing +-X)
    { w: 12, h: 30, d: 40, x: 153, y: 145, z: 0, color: COL_HANGAR },
    { w: 12, h: 30, d: 40, x: -153, y: 145, z: 0, color: COL_HANGAR },
    // Mechanical trusses connecting hub to reel housing
    { w: 14, h: 75, d: 14, x: 52, y: 42, z: 22, color: COL_DARK },
    { w: 14, h: 75, d: 14, x: -52, y: 42, z: 22, color: COL_DARK },
    { w: 14, h: 75, d: 14, x: 52, y: 42, z: -22, color: COL_DARK },
    { w: 14, h: 75, d: 14, x: -52, y: 42, z: -22, color: COL_DARK },
    // Communications spire on top of hub
    { w: 10, h: 90, d: 10, x: 0, y: 295, z: 0, color: COL_DARK },
    { w: 60, h: 6, d: 6, x: 0, y: 315, z: 0, color: COL_DARK },
  ];

  // Window dot positions for station
  const winPositions = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let row = 0; row < 4; row++) {
      const wy = 122 + row * 18;
      for (let col = -4; col <= 4; col++) {
        winPositions.push([col * 28, wy, side * 150.6, 4.5, 2.2, 0.8]);
        if (Math.abs(col) > 1) {
          winPositions.push([side * 150.6, wy, col * 28, 0.8, 2.2, 4.5]);
        }
      }
    }
    // Arm windows
    for (let k = 0; k < 4; k++) {
      const d = 180 + k * 42;
      winPositions.push([side * d, 154, 15.5, 5.0, 2.0, 0.6]);
      winPositions.push([side * d, 154, -15.5, 5.0, 2.0, 0.6]);
      winPositions.push([15.5, 154, side * d, 0.6, 2.0, 5.0]);
      winPositions.push([-15.5, 154, side * d, 0.6, 2.0, 5.0]);
    }
  }

  // --- Relay Nodes x5 specs (local to each node y) ---
  const nodeSpecs = [
    // Main box 120 x 40 x 40
    { w: 120, h: 40, d: 40, x: 0, y: 0, z: 0, color: COL_NODE_GREY },
    { w: 108, h: 44, d: 34, x: 0, y: 0, z: 0, color: COL_WHITE },
    // Orange bands
    { w: 122, h: 7, d: 42, x: 0, y: 12, z: 0, color: COL_ORANGE },
    { w: 122, h: 7, d: 42, x: 0, y: -12, z: 0, color: COL_ORANGE },
    // 4 fins 80 x 4 x 40 on ends
    { w: 80, h: 4, d: 40, x: -95, y: 10, z: 0, color: COL_DARK },
    { w: 80, h: 4, d: 40, x: -95, y: -10, z: 0, color: COL_DARK },
    { w: 80, h: 4, d: 40, x: 95, y: 10, z: 0, color: COL_DARK },
    { w: 80, h: 4, d: 40, x: 95, y: -10, z: 0, color: COL_DARK },
  ];

  // --- Anchor Terminal specs (around y = -12100) ---
  const termSpecs = [
    // Platform 240 x 60 x 240 at y = -12100
    { w: 240, h: 60, d: 240, x: 0, y: TERMINAL_Y, z: 0, color: COL_NODE_GREY },
    { w: 216, h: 66, d: 216, x: 0, y: TERMINAL_Y, z: 0, color: COL_WHITE },
    // Orange perimeter ring on platform
    { w: 244, h: 10, d: 244, x: 0, y: TERMINAL_Y + 18, z: 0, color: COL_ORANGE },
    // Central anchor collar
    { w: 90, h: 40, d: 90, x: 0, y: TERMINAL_Y + 46, z: 0, color: COL_DARK },
    // Bumper ring (4 boxes at y = -11850)
    { w: 30, h: 30, d: 70, x: -40, y: BUMPER_Y, z: 0, color: COL_ORANGE },
    { w: 30, h: 30, d: 70, x: 40, y: BUMPER_Y, z: 0, color: COL_ORANGE },
    { w: 110, h: 30, d: 20, x: 0, y: BUMPER_Y, z: -35, color: COL_DARK },
    { w: 110, h: 30, d: 20, x: 0, y: BUMPER_Y, z: 35, color: COL_DARK },
    // Bumper support struts down to terminal
    { w: 14, h: 220, d: 14, x: -46, y: -11960, z: -38, color: COL_DARK },
    { w: 14, h: 220, d: 14, x: 46, y: -11960, z: -38, color: COL_DARK },
    { w: 14, h: 220, d: 14, x: -46, y: -11960, z: 38, color: COL_DARK },
    { w: 14, h: 220, d: 14, x: 46, y: -11960, z: 38, color: COL_DARK },
  ];

  const m4 = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();

  if (pc) {
    // PC: Station (5 draws) + Nodes (2 draws) + Terminal (2 draws) = 9 draws
    const stWhiteGeo = mergeBoxSpecs(THREE, stWhite);
    const stOrangeGeo = mergeBoxSpecs(THREE, stOrange);
    const stDarkGeo = mergeBoxSpecs(THREE, stDark);

    const stWhiteMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.56, metalness: 0.25,
      normalMap: panelNormal, normalScale: new THREE.Vector2(0.55, 0.55),
    });
    const stOrangeMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.48, metalness: 0.28,
    });
    const stDarkMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.62, metalness: 0.55,
    });

    const stWhiteMesh = new THREE.Mesh(stWhiteGeo, stWhiteMat);
    const stOrangeMesh = new THREE.Mesh(stOrangeGeo, stOrangeMat);
    const stDarkMesh = new THREE.Mesh(stDarkGeo, stDarkMat);
    group.add(stWhiteMesh, stOrangeMesh, stDarkMesh);
    disposables.push(stWhiteGeo, stOrangeGeo, stDarkGeo, stWhiteMat, stOrangeMat, stDarkMat);

    // Station emissive windows (1 draw)
    const winGeo = new THREE.BoxGeometry(1, 1, 1);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xE6F4FF, fog: false });
    const winInst = new THREE.InstancedMesh(winGeo, winMat, winPositions.length);
    for (let i = 0; i < winPositions.length; i++) {
      const wp = winPositions[i];
      p.set(wp[0], wp[1], wp[2]);
      s.set(wp[3], wp[4], wp[5]);
      m4.compose(p, q, s);
      winInst.setMatrixAt(i, m4);
    }
    winInst.instanceMatrix.needsUpdate = true;
    group.add(winInst);
    disposables.push(winGeo, winMat);

    // Station hangar & beacon strips (1 draw)
    const beaconGeo = new THREE.BoxGeometry(1, 1, 1);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xFF9E44, fog: false });
    const beacons = [
      [156, 163, 0, 2, 2, 42], [-156, 163, 0, 2, 2, 42],
      [156, 127, 0, 2, 2, 42], [-156, 127, 0, 2, 2, 42],
      [350, 150, 0, 4, 18, 18], [-350, 150, 0, 4, 18, 18],
      [0, 150, 350, 18, 18, 4], [0, 150, -350, 18, 18, 4],
      [0, 342, 0, 6, 6, 6],
    ];
    const beaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, beacons.length);
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      p.set(b[0], b[1], b[2]);
      s.set(b[3], b[4], b[5]);
      m4.compose(p, q, s);
      beaconInst.setMatrixAt(i, m4);
    }
    beaconInst.instanceMatrix.needsUpdate = true;
    group.add(beaconInst);
    disposables.push(beaconGeo, beaconMat);

    // Relay Nodes x5 (1 instanced body + 1 instanced lights = 2 draws)
    const nodeGeo = mergeBoxSpecs(THREE, nodeSpecs);
    const nodeMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.6, metalness: 0.38,
      normalMap: panelNormal, normalScale: new THREE.Vector2(0.45, 0.45),
    });
    const nodeInst = new THREE.InstancedMesh(nodeGeo, nodeMat, NODE_YS.length);
    s.set(1, 1, 1);
    for (let i = 0; i < NODE_YS.length; i++) {
      p.set(0, NODE_YS[i], 0);
      m4.compose(p, q, s);
      nodeInst.setMatrixAt(i, m4);
    }
    nodeInst.instanceMatrix.needsUpdate = true;
    nodeInst.frustumCulled = false;
    group.add(nodeInst);
    disposables.push(nodeGeo, nodeMat);

    const nodeLightGeo = new THREE.BoxGeometry(1, 1, 1);
    const nodeLightMat = new THREE.MeshBasicMaterial({ color: 0xCFE8FF, fog: false });
    const nodeLightInst = new THREE.InstancedMesh(nodeLightGeo, nodeLightMat, NODE_YS.length * 4);
    let nl = 0;
    for (let i = 0; i < NODE_YS.length; i++) {
      const ny = NODE_YS[i];
      for (const sx of [-42, 42]) {
        for (const sz of [-20.5, 20.5]) {
          p.set(sx, ny, sz);
          s.set(14, 3, 1);
          m4.compose(p, q, s);
          nodeLightInst.setMatrixAt(nl++, m4);
        }
      }
    }
    nodeLightInst.instanceMatrix.needsUpdate = true;
    nodeLightInst.frustumCulled = false;
    group.add(nodeLightInst);
    disposables.push(nodeLightGeo, nodeLightMat);

    // Terminal (1 mesh + 1 instanced warning lights = 2 draws)
    const termGeo = mergeBoxSpecs(THREE, termSpecs);
    const termMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.62, metalness: 0.4,
      normalMap: panelNormal, normalScale: new THREE.Vector2(0.45, 0.45),
    });
    const termMesh = new THREE.Mesh(termGeo, termMat);
    group.add(termMesh);
    disposables.push(termGeo, termMat);

    const termLightGeo = new THREE.BoxGeometry(1, 1, 1);
    const termLightMat = new THREE.MeshBasicMaterial({ color: 0xFFB85C, fog: false });
    const termLights = [
      [-118, TERMINAL_Y + 32, -118, 10, 6, 10],
      [118, TERMINAL_Y + 32, -118, 10, 6, 10],
      [-118, TERMINAL_Y + 32, 118, 10, 6, 10],
      [118, TERMINAL_Y + 32, 118, 10, 6, 10],
      [-40, BUMPER_Y + 16, 0, 26, 3, 60],
      [40, BUMPER_Y + 16, 0, 26, 3, 60],
    ];
    const termLightInst = new THREE.InstancedMesh(termLightGeo, termLightMat, termLights.length);
    for (let i = 0; i < termLights.length; i++) {
      const tl = termLights[i];
      p.set(tl[0], tl[1], tl[2]);
      s.set(tl[3], tl[4], tl[5]);
      m4.compose(p, q, s);
      termLightInst.setMatrixAt(i, m4);
    }
    termLightInst.instanceMatrix.needsUpdate = true;
    group.add(termLightInst);
    disposables.push(termLightGeo, termLightMat);
  } else {
    // Phone: Station (1 merged mesh + 1 windows + 1 beacons = 3 draws)
    //        Nodes (1 instanced) + Terminal (1 mesh) + shared node/terminal lights (1 instanced) = 3 draws
    const stGeo = mergeBoxSpecs(THREE, [...stWhite, ...stOrange, ...stDark]);
    const stMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
    group.add(new THREE.Mesh(stGeo, stMat));
    disposables.push(stGeo, stMat);

    const winGeo = new THREE.BoxGeometry(1, 1, 1);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xE6F4FF, fog: false });
    const winInst = new THREE.InstancedMesh(winGeo, winMat, winPositions.length);
    for (let i = 0; i < winPositions.length; i++) {
      const wp = winPositions[i];
      p.set(wp[0], wp[1], wp[2]);
      s.set(wp[3], wp[4], wp[5]);
      m4.compose(p, q, s);
      winInst.setMatrixAt(i, m4);
    }
    winInst.instanceMatrix.needsUpdate = true;
    group.add(winInst);
    disposables.push(winGeo, winMat);

    const beaconGeo = new THREE.BoxGeometry(1, 1, 1);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xFF9E44, fog: false });
    const beacons = [
      [156, 163, 0, 2, 2, 42], [-156, 163, 0, 2, 2, 42],
      [350, 150, 0, 4, 18, 18], [-350, 150, 0, 4, 18, 18],
      [0, 150, 350, 18, 18, 4], [0, 150, -350, 18, 18, 4],
    ];
    const beaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, beacons.length);
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      p.set(b[0], b[1], b[2]);
      s.set(b[3], b[4], b[5]);
      m4.compose(p, q, s);
      beaconInst.setMatrixAt(i, m4);
    }
    beaconInst.instanceMatrix.needsUpdate = true;
    group.add(beaconInst);
    disposables.push(beaconGeo, beaconMat);

    const nodeGeo = mergeBoxSpecs(THREE, nodeSpecs);
    const nodeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.35 });
    const nodeInst = new THREE.InstancedMesh(nodeGeo, nodeMat, NODE_YS.length);
    s.set(1, 1, 1);
    for (let i = 0; i < NODE_YS.length; i++) {
      p.set(0, NODE_YS[i], 0);
      m4.compose(p, q, s);
      nodeInst.setMatrixAt(i, m4);
    }
    nodeInst.instanceMatrix.needsUpdate = true;
    nodeInst.frustumCulled = false;
    group.add(nodeInst);
    disposables.push(nodeGeo, nodeMat);

    const termGeo = mergeBoxSpecs(THREE, termSpecs);
    const termMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.35 });
    group.add(new THREE.Mesh(termGeo, termMat));
    disposables.push(termGeo, termMat);

    const ntLightGeo = new THREE.BoxGeometry(1, 1, 1);
    const ntLightMat = new THREE.MeshBasicMaterial({ color: 0xCFE8FF, fog: false });
    const ntLights = [];
    for (let i = 0; i < NODE_YS.length; i++) {
      ntLights.push([-42, NODE_YS[i], 20.5, 14, 3, 1], [42, NODE_YS[i], 20.5, 14, 3, 1]);
    }
    ntLights.push(
      [-118, TERMINAL_Y + 32, 118, 10, 6, 10],
      [118, TERMINAL_Y + 32, 118, 10, 6, 10],
    );
    const ntLightInst = new THREE.InstancedMesh(ntLightGeo, ntLightMat, ntLights.length);
    for (let i = 0; i < ntLights.length; i++) {
      const l = ntLights[i];
      p.set(l[0], l[1], l[2]);
      s.set(l[3], l[4], l[5]);
      m4.compose(p, q, s);
      ntLightInst.setMatrixAt(i, m4);
    }
    ntLightInst.instanceMatrix.needsUpdate = true;
    ntLightInst.frustumCulled = false;
    group.add(ntLightInst);
    disposables.push(ntLightGeo, ntLightMat);
  }

  return group;
}

/**
 * Build the Climber Car (60 x 80 x 40 wrapped around ribbon at y = -7000) with 4 brake bolts.
 */
function buildCar(THREE, disposables) {
  const group = new THREE.Group();
  group.name = 'tether_car';
  group.position.set(0, CAR_START_Y, 0);

  // Car body wraps around ribbon (leaves gap at centre for ribbon, solid 60 x 80 x 40 silhouette)
  const bodyGeo = mergeBoxSpecs(THREE, [
    // Front & back cabins
    { w: 60, h: 80, d: 18, x: 0, y: 0, z: 11, color: COL_WHITE },
    { w: 60, h: 80, d: 18, x: 0, y: 0, z: -11, color: COL_WHITE },
    // Side rail clamp housings
    { w: 14, h: 76, d: 40, x: -23, y: 0, z: 0, color: COL_DARK },
    { w: 14, h: 76, d: 40, x: 23, y: 0, z: 0, color: COL_DARK },
    // Orange cargo stripes
    { w: 62, h: 10, d: 42, x: 0, y: 24, z: 0, color: COL_ORANGE },
    { w: 62, h: 10, d: 42, x: 0, y: -24, z: 0, color: COL_ORANGE },
  ]);
  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(bodyMesh);
  disposables.push(bodyGeo, bodyMat);

  // Alarm lamps on roof & bottom corners
  const alarmGeo = mergeBoxSpecs(THREE, [
    { w: 8, h: 4, d: 8, x: -24, y: 42, z: 14, color: 0xffffff },
    { w: 8, h: 4, d: 8, x: 24, y: 42, z: 14, color: 0xffffff },
    { w: 8, h: 4, d: 8, x: -24, y: 42, z: -14, color: 0xffffff },
    { w: 8, h: 4, d: 8, x: 24, y: 42, z: -14, color: 0xffffff },
  ]);
  const alarmMat = new THREE.MeshBasicMaterial({ color: 0xFF3A1A, fog: false });
  const alarmMesh = new THREE.Mesh(alarmGeo, alarmMat);
  group.add(alarmMesh);
  disposables.push(alarmGeo, alarmMat);

  // 4 brake bolts at car-local (+-31, +-25, 0)
  const boltGeo = new THREE.BoxGeometry(6, 12, 12);
  const boltMat = new THREE.MeshStandardMaterial({
    color: COL_BOLT,
    emissive: 0x996600,
    emissiveIntensity: 1.1,
    roughness: 0.35,
    metalness: 0.4,
  });
  disposables.push(boltGeo, boltMat);

  const boltOffsets = [
    [-31, 25, 0],
    [31, 25, 0],
    [-31, -25, 0],
    [31, -25, 0],
  ];
  const bolts = [];
  for (let i = 0; i < boltOffsets.length; i++) {
    const off = boltOffsets[i];
    const mesh = new THREE.Mesh(boltGeo, boltMat);
    mesh.position.set(off[0], off[1], off[2]);
    group.add(mesh);
    bolts.push({
      index: i,
      offset: off,
      mesh,
      localPos: new THREE.Vector3(off[0], CAR_START_Y + off[1], off[2]),
      pos: new THREE.Vector3(),
      r: 10,
      hp: 6,
      maxHp: 6,
      alive: true,
      stage: true,
      rin: false,
      kind: 'brake_bolt',
    });
  }

  return {
    group,
    bodyMesh,
    alarmMat,
    bolts,
    baseY: CAR_START_Y,
  };
}

/**
 * Build the 5 Ribbon Cutters (body 40x30x24, rotating shield 44x34x6, glowing vent hp 20).
 */
function buildCutters(THREE, disposables) {
  const bodyGeo = mergeBoxSpecs(THREE, [
    // Main industrial chassis (40 x 30 x 24)
    { w: 40, h: 30, d: 24, x: 0, y: 0, z: 0, color: COL_IRON },
    // Rusted armour shoulder plates
    { w: 44, h: 8, d: 18, x: 0, y: 12, z: 0, color: COL_RUST },
    { w: 44, h: 8, d: 18, x: 0, y: -12, z: 0, color: COL_RUST },
    // Claws gripping the ribbon (-Z side)
    { w: 8, h: 24, d: 14, x: -16, y: 0, z: -13, color: COL_BRASS },
    { w: 8, h: 24, d: 14, x: 16, y: 0, z: -13, color: COL_BRASS },
  ]);
  const shieldGeo = mergeBoxSpecs(THREE, [
    // Rotating front shield (44 x 34 x 6) offset to +Z = 18 so rotation.y = s faces (sin s, 0, cos s)
    { w: 44, h: 34, d: 6, x: 0, y: 0, z: 18, color: COL_IRON },
    { w: 38, h: 28, d: 2, x: 0, y: 0, z: 21.5, color: COL_RUST },
    { w: 46, h: 6, d: 7, x: 0, y: 14, z: 18, color: COL_BRASS },
    { w: 46, h: 6, d: 7, x: 0, y: -14, z: 18, color: COL_BRASS },
  ]);
  // Glowing back vent mounted opposite shield (-Z side of shieldPivot) + side core vents
  const ventGeo = mergeBoxSpecs(THREE, [
    { w: 24, h: 16, d: 6, x: 0, y: 0, z: -15, color: COL_VENT },
    { w: 6, h: 14, d: 12, x: -21, y: 0, z: -2, color: COL_VENT },
    { w: 6, h: 14, d: 12, x: 21, y: 0, z: -2, color: COL_VENT },
  ]);

  const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.42 });
  const shieldMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.55 });
  const ventMat = new THREE.MeshStandardMaterial({
    color: COL_VENT,
    emissive: 0xFF6A1A,
    emissiveIntensity: 1.6,
    roughness: 0.3,
    metalness: 0.2,
  });
  disposables.push(bodyGeo, shieldGeo, ventGeo, bodyMat, shieldMat, ventMat);

  const cutters = [];
  for (let i = 0; i < CUTTER_YS.length; i++) {
    const initialY = CUTTER_YS[i];
    const group = new THREE.Group();
    group.name = `tether_cutter_${i}`;
    group.position.set(0, initialY, 13);

    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    const shieldPivot = new THREE.Object3D();
    shieldPivot.name = `tether_cutter_shield_${i}`;
    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    const ventMesh = new THREE.Mesh(ventGeo, ventMat);
    shieldPivot.add(shieldMesh, ventMesh);
    group.add(bodyMesh, shieldPivot);

    cutters.push({
      index: i,
      phase: i < 3 ? 2 : 4,
      group,
      bodyMesh,
      shieldPivot,
      shieldMesh,
      ventMesh,
      initialY,
      y: initialY,
      s: 0,
      localPos: new THREE.Vector3(0, initialY, 13),
      pos: new THREE.Vector3(),
      r: 22,
      hp: 20,
      maxHp: 20,
      alive: true,
      dying: false,
      dieTimer: 0,
      tumbleVel: new THREE.Vector3(),
      stage: true,
      rin: false,
      kind: 'cutter',
    });
  }

  return cutters;
}

/**
 * Build the 6-legged Anchor Drill boss at (0, -11960, 0).
 * Body 120x60x120, 6 jointed legs (upper 90, lower 110 with hip/knee Object3D pivots),
 * 6 clamps at angles 0..300 deg radius 115 y=-12070, 2 sliding doors, pulsing orange core (r=18).
 */
function buildDrill(THREE, disposables) {
  const root = new THREE.Group();
  root.name = 'tether_drill_root';

  const swingGroup = new THREE.Group();
  swingGroup.name = 'tether_drill_swing';
  root.add(swingGroup);

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'tether_drill_body';
  bodyGroup.position.set(0, DRILL_Y, 0);
  swingGroup.add(bodyGroup);

  const bodyGeo = mergeBoxSpecs(THREE, [
    // Main chassis 120 x 60 x 120
    { w: 120, h: 60, d: 120, x: 0, y: 0, z: 0, color: COL_IRON },
    // Rusted carapace plates
    { w: 126, h: 14, d: 126, x: 0, y: 24, z: 0, color: COL_RUST },
    { w: 112, h: 16, d: 112, x: 0, y: -26, z: 0, color: COL_DARK },
    // Central auger housing biting toward terminal
    { w: 54, h: 44, d: 54, x: 0, y: -50, z: 0, color: COL_BRASS },
    { w: 32, h: 32, d: 32, x: 0, y: -82, z: 0, color: COL_IRON },
  ]);
  const bodyMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.45,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyGroup.add(bodyMesh);
  disposables.push(bodyGeo, bodyMat);

  // Pulsing orange core (sphere r = 18) recessed on front (+Z) face behind 2 sliding doors
  const coreGeo = new THREE.SphereGeometry(18, 16, 12);
  const coreMat = new THREE.MeshStandardMaterial({
    color: COL_VENT,
    emissive: 0xFF6E18,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.position.set(0, 0, 44);
  bodyGroup.add(coreMesh);
  disposables.push(coreGeo, coreMat);

  // 2 sliding doors covering core at z = +62
  const doorGeo = mergeBoxSpecs(THREE, [
    { w: 28, h: 42, d: 6, x: 0, y: 0, z: 0, color: COL_RUST },
    { w: 24, h: 6, d: 8, x: 0, y: 12, z: 1, color: COL_BRASS },
    { w: 24, h: 6, d: 8, x: 0, y: -12, z: 1, color: COL_BRASS },
  ]);
  const doorMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.45 });
  const doorLeft = new THREE.Mesh(doorGeo, doorMat);
  const doorRight = new THREE.Mesh(doorGeo, doorMat);
  doorLeft.position.set(-14, 0, 62);
  doorRight.position.set(14, 0, 62);
  bodyGroup.add(doorLeft, doorRight);
  disposables.push(doorGeo, doorMat);

  // Shared leg segment & clamp geometries
  // Upper leg: length 90 along +X from hipPivot; Lower leg: length 110 along +X from kneePivot
  const upperGeo = mergeBoxSpecs(THREE, [
    { w: 90, h: 16, d: 16, x: 45, y: 0, z: 0, color: COL_IRON },
    { w: 24, h: 20, d: 20, x: 45, y: 0, z: 0, color: COL_BRASS },
  ]);
  const lowerGeo = mergeBoxSpecs(THREE, [
    { w: 110, h: 13, d: 13, x: 55, y: 0, z: 0, color: COL_RUST },
    { w: 18, h: 18, d: 18, x: 102, y: 0, z: 0, color: COL_DARK },
  ]);
  const legMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    metalness: 0.45,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  const clampGeo = mergeBoxSpecs(THREE, [
    { w: 22, h: 20, d: 22, x: 0, y: 0, z: 0, color: COL_BOLT },
    { w: 26, h: 8, d: 26, x: 0, y: -8, z: 0, color: COL_BRASS },
  ]);
  const clampMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0x995500,
    emissiveIntensity: 1.0,
    roughness: 0.4,
    metalness: 0.35,
  });
  disposables.push(upperGeo, lowerGeo, legMat, clampGeo, clampMat);

  // Solve planar 2-bone IK once for hip (r=58, y=0) -> foot (r=115, y=-110) with L1=90, L2=110
  const hipR = 58;
  const dxFoot = CLAMP_R - hipR; // 57
  const dyFoot = CLAMP_Y - DRILL_Y; // -110
  const L1 = 90;
  const L2 = 110;
  const D = Math.hypot(dxFoot, dyFoot);
  const baseAng = Math.atan2(dyFoot, dxFoot);
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)));
  const cosB = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2)));
  const hipRestZ = baseAng + Math.acos(cosA); // arch knee outward/upward
  const kneeRestZ = -(Math.PI - Math.acos(cosB));

  const legs = [];
  const clamps = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3; // 0, 60, 120, 180, 240, 300 deg
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    // Radial frame rotated around Y by -angle so local +X points along (cos(angle), 0, sin(angle))
    const radialPivot = new THREE.Object3D();
    radialPivot.position.set(ca * hipR, 0, sa * hipR);
    radialPivot.rotation.y = -angle;
    bodyGroup.add(radialPivot);

    const hipPivot = new THREE.Object3D();
    hipPivot.rotation.z = hipRestZ;
    radialPivot.add(hipPivot);

    const upperMesh = new THREE.Mesh(upperGeo, legMat);
    hipPivot.add(upperMesh);

    const kneePivot = new THREE.Object3D();
    kneePivot.position.set(L1, 0, 0);
    kneePivot.rotation.z = kneeRestZ;
    hipPivot.add(kneePivot);

    const lowerMesh = new THREE.Mesh(lowerGeo, legMat);
    kneePivot.add(lowerMesh);

    const fx = ca * CLAMP_R;
    const fy = CLAMP_Y;
    const fz = sa * CLAMP_R;

    const clampMesh = new THREE.Mesh(clampGeo, clampMat);
    clampMesh.position.set(fx, fy, fz);
    swingGroup.add(clampMesh);

    legs.push({
      index: i,
      angle,
      radialPivot,
      hipPivot,
      kneePivot,
      upperMesh,
      lowerMesh,
      hipRestZ,
      kneeRestZ,
      liftT: 0,
      lifted: false,
      footRest: new THREE.Vector3(fx, fy, fz),
    });

    clamps.push({
      index: i,
      angle,
      mesh: clampMesh,
      localPos: new THREE.Vector3(fx, fy, fz),
      pos: new THREE.Vector3(),
      r: 14,
      hp: 15,
      maxHp: 15,
      alive: true,
      stage: true,
      rin: false,
      kind: 'clamp',
    });
  }

  return {
    root,
    swingGroup,
    bodyGroup,
    bodyMesh,
    bodyMat,
    legMat,
    coreMesh,
    coreMat,
    doorLeft,
    doorRight,
    legs,
    clamps,
    turretOffsets: [
      [-42, 34, -35],
      [42, 34, -35],
    ],
  };
}

/**
 * Build static AABB boxes per 78_stage_tether_design.md §3.
 */
function buildStaticBoxes() {
  const boxes = [];
  // 48 ribbon sections (250 m each, covering ribbon +-15 + guide rails +-1.5)
  for (let k = 0; k < SECTION_COUNT; k++) {
    const y1 = -SECTION_LEN * k;
    const y0 = y1 - SECTION_LEN;
    boxes.push([-16.5, y0, -1.5, 16.5, y1, 1.5]);
  }
  // 5 relay nodes (120 x 40 x 40)
  for (let i = 0; i < NODE_YS.length; i++) {
    const ny = NODE_YS[i];
    boxes.push([-60, ny - 20, -20, 60, ny + 20, 20]);
  }
  // Station hub (300 x 160 x 300 at y=150), 4 arms (200 x 30 x 30), reel housing (120 x 80 x 60 at y=0)
  boxes.push([-150, 70, -150, 150, 230, 150]);
  boxes.push([150, 135, -15, 350, 165, 15]);
  boxes.push([-350, 135, -15, -150, 165, 15]);
  boxes.push([-15, 135, 150, 15, 165, 350]);
  boxes.push([-15, 135, -350, 15, 165, -150]);
  boxes.push([-60, -40, -30, 60, 40, 30]);
  // Anchor terminal platform (240 x 60 x 240 at y=-12100) + 4 bumper ring boxes at y=-11850
  boxes.push([-120, TERMINAL_Y - 30, -120, 120, TERMINAL_Y + 30, 120]);
  boxes.push([-55, BUMPER_Y - 15, -35, -25, BUMPER_Y + 15, 35]);
  boxes.push([25, BUMPER_Y - 15, -35, 55, BUMPER_Y + 15, 35]);
  boxes.push([-55, BUMPER_Y - 15, -45, 55, BUMPER_Y + 15, -25]);
  boxes.push([-55, BUMPER_Y - 15, 25, 55, BUMPER_Y + 15, 45]);
  return boxes;
}

/**
 * Build all static and dynamic meshes for the `tether` space stage.
 * @param {object} THREE
 * @param {boolean} [pc=true]
 */
export function buildTether(THREE, pc = true) {
  const group = new THREE.Group();
  group.name = 'tether_stage_root';
  const disposables = [];

  const ribTex = makeRibbonNormalTex(THREE, pc);
  const railTex = makeRailNormalTex(THREE, pc);
  const panelTex = makePanelNormalTex(THREE, pc);
  disposables.push(ribTex.tex, railTex.tex, panelTex.tex);
  const texBytes = ribTex.bytes + railTex.bytes + panelTex.bytes;

  // 3a. 48 ribbon sections in 3 LODs
  const sections = buildRibbonSections(THREE, pc, ribTex.tex, railTex.tex, disposables);
  group.add(sections.group);

  // 3b. 240 instanced rail lamps with shader chase
  const lamps = buildRailLamps(THREE, disposables);
  group.add(lamps.mesh);

  // 3c. Station, 5 relay nodes, anchor terminal
  const structures = buildStructures(THREE, pc, panelTex.tex, disposables);
  group.add(structures);

  // 3d. Climber car, 5 cutters, 6-legged anchor drill
  const car = buildCar(THREE, disposables);
  group.add(car.group);

  const cutters = buildCutters(THREE, disposables);
  for (let i = 0; i < cutters.length; i++) {
    group.add(cutters[i].group);
  }

  const drill = buildDrill(THREE, disposables);
  group.add(drill.root);

  const staticBoxes = buildStaticBoxes();
  const staticDrawCallsMax = sections.drawCallsMax + 1 + (pc ? 9 : 6); // PC: 16 <= 21; Phone: 10 <= 12

  return {
    group,
    staticBoxes,
    car,
    cutters,
    drill,
    lamps,
    sections,
    texBytes,
    staticDrawCallsMax,
    pc,
    dispose() {
      for (let i = 0; i < disposables.length; i++) {
        if (disposables[i] && typeof disposables[i].dispose === 'function') {
          disposables[i].dispose();
        }
      }
      disposables.length = 0;
    },
  };
}
