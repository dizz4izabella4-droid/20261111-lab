// Layer 2: Static world for Orbital Elevator (`tether`) stage (G35).
// Builds ribbon (3-LOD instanced), shader rail lamps, upper station, 5 relay nodes,
// anchor terminal, static AABB colliders, and static MS-standing surface queries.
// Imports only tether_config.js; knows nothing about phases, actors, or lines.

import { CONFIG, TIER } from './tether_config.js';

// Rail Lamps Shader (3b)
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
 * Merge axis-aligned box specs [{ w, h, d, x, y, z, color, rx, ry, rz }] into one BufferGeometry
 * with vertex colors, normals, and UVs.
 */
export function mergeBoxSpecs(THREE, specs) {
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
    col.setHex(sp.color != null ? sp.color : CONFIG.palette.specDefault);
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

// [2026-12-17] G47 H6：織り目の絵 1 枚＝幅 30m を 4 回・区間 250m を 33 回（約 7.5m 四方。区間の継ぎ目で模様が切れないよう整数回）
const WEAVE_REP = [4, 33];

function makeRibbonNormalTex(THREE, tierCfg) {
  const nt = CONFIG.ribbon.normalTex;
  const w = tierCfg.ribbonTexW;
  const h = tierCfg.ribbonTexH;
  const data = new Uint8Array(w * h * nt.channels);
  for (let y = 0; y < h; y++) {
    const v = (y / h) * nt.seamsPerSection;
    const vf = v - Math.floor(v);
    let ny = 0;
    if (vf < nt.seamLow) ny = -nt.seamSlope;
    else if (vf > nt.seamHigh) ny = nt.seamSlope;

    for (let x = 0; x < w; x++) {
      const u = x / w;
      let nx = 0;
      if (u < nt.edgeLow) nx = -nt.edgeSlope;
      else if (u > nt.edgeHigh) nx = nt.edgeSlope;
      else if (Math.abs(u - 0.5) < nt.centerBand) nx = u < 0.5 ? nt.centerSlope : -nt.centerSlope;
      const weave = ((x + y) & nt.weaveMask) < 2 ? nt.weaveAmp : -nt.weaveAmp;
      nx += weave;

      const nz = Math.sqrt(Math.max(nt.nzMin, 1 - nx * nx - ny * ny));
      const idx = (y * w + x) * nt.channels;
      data[idx] = Math.round((nx * 0.5 + 0.5) * nt.byteScale);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * nt.byteScale);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * nt.byteScale);
      data[idx + 3] = nt.byteScale;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return { tex, bytes: data.byteLength };
}

function makeRailNormalTex(THREE, tierCfg) {
  const rt = CONFIG.ribbon.railTex;
  const w = tierCfg.railTexW;
  const h = tierCfg.railTexH;
  const data = new Uint8Array(w * h * rt.channels);
  for (let y = 0; y < h; y++) {
    const v = (y / h) * rt.studsPerSection;
    const vf = v - Math.floor(v) - 0.5;
    for (let x = 0; x < w; x++) {
      const u = x / w - 0.5;
      let nx = 0;
      let ny = 0;
      const d2 = u * u * rt.studRadiusSqScale + vf * vf * rt.studRadiusSqScale;
      if (d2 < rt.studRadiusSqMax) {
        nx = u * rt.studSlope;
        ny = vf * rt.studSlope;
      } else if (Math.abs(u) > rt.edgeBand) {
        nx = u > 0 ? rt.edgeSlope : -rt.edgeSlope;
      }
      const nz = Math.sqrt(Math.max(rt.nzMin, 1 - nx * nx - ny * ny));
      const idx = (y * w + x) * rt.channels;
      data[idx] = Math.round((nx * 0.5 + 0.5) * rt.byteScale);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * rt.byteScale);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * rt.byteScale);
      data[idx + 3] = rt.byteScale;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return { tex, bytes: data.byteLength };
}

function makePanelNormalTex(THREE, tierCfg) {
  const pt = CONFIG.ribbon.panelTex;
  const dim = tierCfg.panelTexDim;
  const data = new Uint8Array(dim * dim * pt.channels);
  for (let y = 0; y < dim; y++) {
    const vf = ((y / dim) * pt.grid) % 1;
    let ny = 0;
    if (vf < pt.bevelLow) ny = -pt.bevelSlope;
    else if (vf > pt.bevelHigh) ny = pt.bevelSlope;
    for (let x = 0; x < dim; x++) {
      const uf = ((x / dim) * pt.grid) % 1;
      let nx = 0;
      if (uf < pt.bevelLow) nx = -pt.bevelSlope;
      else if (uf > pt.bevelHigh) nx = pt.bevelSlope;
      const nz = Math.sqrt(Math.max(pt.nzMin, 1 - nx * nx - ny * ny));
      const idx = (y * dim + x) * pt.channels;
      data[idx] = Math.round((nx * 0.5 + 0.5) * pt.byteScale);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * pt.byteScale);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * pt.byteScale);
      data[idx + 3] = pt.byteScale;
    }
  }
  const tex = new THREE.DataTexture(data, dim, dim, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return { tex, bytes: data.byteLength };
}

function makeRibbonLOD2Geo(THREE) {
  const rb = CONFIG.ribbon;
  const hw = (rb.width + rb.railSize) * 0.5;
  const hh = rb.sectionLen * 0.5;
  const z = rb.thickness * 0.5;
  const positions = new Float32Array([
    -hw, -hh, z,   hw, -hh, z,   hw, hh, z,   -hw, hh, z,
     hw, -hh, -z, -hw, -hh, -z, -hw, hh, -z,   hw, hh, -z,
  ]);
  const normals = new Float32Array([
    0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1,
    0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1,
  ]);
  const col = new THREE.Color(CONFIG.palette.carbon);
  const vCount = positions.length / 3;
  const colors = new Float32Array(vCount * 3);
  for (let i = 0; i < vCount; i++) {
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

function makeRailLOD2Geo(THREE) {
  const rb = CONFIG.ribbon;
  return mergeBoxSpecs(THREE, [
    { w: rb.railSize, h: rb.sectionLen, d: rb.railSize, x: -rb.width * 0.5, y: 0, z: 0, color: CONFIG.palette.rail },
    { w: rb.railSize, h: rb.sectionLen, d: rb.railSize, x: rb.width * 0.5, y: 0, z: 0, color: CONFIG.palette.rail },
  ]);
}

function buildRibbonSections(THREE, tierCfg, ribbonNormal, railNormal, disposables) {
  const rb = CONFIG.ribbon;
  const rm = rb.materials;
  const group = new THREE.Group();
  group.name = 'tether_ribbon_sections';

  const lod0Dist = tierCfg.lod0Dist;
  const lod1Dist = tierCfg.lod1Dist;

  const sectionYs = new Float32Array(rb.sectionCount);
  for (let k = 0; k < rb.sectionCount; k++) {
    sectionYs[k] = rb.firstSectionY - rb.sectionLen * k;
  }

  const _m4 = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3(1, 1, 1);

  if (tierCfg.splitRibbonRails) {
    const ribGeo0 = new THREE.BoxGeometry(rb.width, rb.sectionLen, rb.thickness);
    const ribGeo1 = new THREE.BoxGeometry(rb.width, rb.sectionLen, rb.thickness);
    const ribGeo2 = makeRibbonLOD2Geo(THREE);

    const railSpecs0 = [
      { w: rb.railSize, h: rb.sectionLen, d: rb.railSize, x: -rb.width * 0.5, y: 0, z: 0, color: CONFIG.palette.rail },
      { w: rb.railSize, h: rb.sectionLen, d: rb.railSize, x: rb.width * 0.5, y: 0, z: 0, color: CONFIG.palette.rail },
    ];
    for (let ry = rb.seamRibStart; ry <= rb.seamRibEnd; ry += rb.seamRibStep) {
      railSpecs0.push({
        w: rb.width + rb.seamRibWPad,
        h: rb.seamRibH,
        d: rb.thickness + rb.seamRibDPad,
        x: 0,
        y: ry,
        z: 0,
        color: CONFIG.palette.rail,
      });
    }
    const railGeo0 = mergeBoxSpecs(THREE, railSpecs0);
    const railGeo1 = makeRailLOD2Geo(THREE);
    const railGeo2 = makeRailLOD2Geo(THREE);

    const ribMat0 = new THREE.MeshStandardMaterial({
      color: CONFIG.palette.carbon,
      roughness: rm.pcRib0Rough,
      metalness: rm.pcRib0Metal,
      normalMap: ribbonNormal,
      normalScale: new THREE.Vector2(rm.pcRib0Norm, rm.pcRib0Norm),
    });
    ribMat0.userData.carbonWeave = { rep: WEAVE_REP };   // [2026-12-17] G47 H6 炭素テープの織り目（stage_weave.js）
    const ribMat1 = new THREE.MeshStandardMaterial({
      color: CONFIG.palette.carbon,
      roughness: rm.pcRib1Rough,
      metalness: rm.pcRib1Metal,
    });
    const ribMat2 = new THREE.MeshStandardMaterial({
      color: CONFIG.palette.carbon,
      roughness: rm.pcRib2Rough,
      metalness: rm.pcRib2Metal,
    });

    const railMat0 = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: rm.pcRail0Rough,
      metalness: rm.pcRail0Metal,
      normalMap: railNormal,
      normalScale: new THREE.Vector2(rm.pcRail0Norm, rm.pcRail0Norm),
    });
    const railMat1 = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: rm.pcRail1Rough,
      metalness: rm.pcRail1Metal,
    });
    const railMat2 = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: rm.pcRail2Rough,
      metalness: rm.pcRail2Metal,
    });

    disposables.push(
      ribGeo0, ribGeo1, ribGeo2, railGeo0, railGeo1, railGeo2,
      ribMat0, ribMat1, ribMat2, railMat0, railMat1, railMat2,
    );

    const ribMeshes = [
      new THREE.InstancedMesh(ribGeo0, ribMat0, rb.sectionCount),
      new THREE.InstancedMesh(ribGeo1, ribMat1, rb.sectionCount),
      new THREE.InstancedMesh(ribGeo2, ribMat2, rb.sectionCount),
    ];
    const railMeshes = [
      new THREE.InstancedMesh(railGeo0, railMat0, rb.sectionCount),
      new THREE.InstancedMesh(railGeo1, railMat1, rb.sectionCount),
      new THREE.InstancedMesh(railGeo2, railMat2, rb.sectionCount),
    ];
    for (let i = 0; i < rb.lodLevels; i++) {
      ribMeshes[i].frustumCulled = false;
      railMeshes[i].frustumCulled = false;
      group.add(ribMeshes[i], railMeshes[i]);
    }

    const update = (camLocalPos) => {
      const cx = camLocalPos ? camLocalPos.x : rb.defaultCam[0];
      const cy = camLocalPos ? camLocalPos.y : rb.defaultCam[1];
      const cz = camLocalPos ? camLocalPos.z : rb.defaultCam[2];
      let c0 = 0;
      let c1 = 0;
      let c2 = 0;
      for (let k = 0; k < rb.sectionCount; k++) {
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
      for (let i = 0; i < rb.lodLevels; i++) {
        ribMeshes[i].visible = ribMeshes[i].count > 0;
        railMeshes[i].visible = railMeshes[i].count > 0;
        if (ribMeshes[i].count > 0) {
          ribMeshes[i].instanceMatrix.needsUpdate = true;
          railMeshes[i].instanceMatrix.needsUpdate = true;
        }
      }
    };
    update(null);
    return { group, sectionYs, lod0Dist, lod1Dist, update, drawCallsMax: tierCfg.ribbonDrawCallsMax };
  }

  const mergedSpecs = [
    { w: rb.width, h: rb.sectionLen, d: rb.thickness, x: 0, y: 0, z: 0, color: CONFIG.palette.carbon },
    { w: rb.railSize, h: rb.sectionLen, d: rb.railSize, x: -rb.width * 0.5, y: 0, z: 0, color: CONFIG.palette.rail },
    { w: rb.railSize, h: rb.sectionLen, d: rb.railSize, x: rb.width * 0.5, y: 0, z: 0, color: CONFIG.palette.rail },
  ];
  const phoneGeo0 = mergeBoxSpecs(THREE, mergedSpecs);
  const phoneGeo1 = mergeBoxSpecs(THREE, mergedSpecs);
  const phoneGeo2 = makeRibbonLOD2Geo(THREE);

  const phoneMat0 = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: rm.phone0Rough,
    metalness: rm.phone0Metal,
    normalMap: ribbonNormal,
    normalScale: new THREE.Vector2(rm.phone0Norm, rm.phone0Norm),
  });
  phoneMat0.userData.carbonWeave = { rep: WEAVE_REP };   // [2026-12-17] G47 H6
  const phoneMat1 = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: rm.phone1Rough,
    metalness: rm.phone1Metal,
  });
  const phoneMat2 = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: rm.phone2Rough,
    metalness: rm.phone2Metal,
  });

  disposables.push(phoneGeo0, phoneGeo1, phoneGeo2, phoneMat0, phoneMat1, phoneMat2);

  const meshes = [
    new THREE.InstancedMesh(phoneGeo0, phoneMat0, rb.sectionCount),
    new THREE.InstancedMesh(phoneGeo1, phoneMat1, rb.sectionCount),
    new THREE.InstancedMesh(phoneGeo2, phoneMat2, rb.sectionCount),
  ];
  for (let i = 0; i < rb.lodLevels; i++) {
    meshes[i].frustumCulled = false;
    group.add(meshes[i]);
  }

  const update = (camLocalPos) => {
    const cx = camLocalPos ? camLocalPos.x : rb.defaultCam[0];
    const cy = camLocalPos ? camLocalPos.y : rb.defaultCam[1];
    const cz = camLocalPos ? camLocalPos.z : rb.defaultCam[2];
    let c0 = 0;
    let c1 = 0;
    let c2 = 0;
    for (let k = 0; k < rb.sectionCount; k++) {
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
    for (let i = 0; i < rb.lodLevels; i++) {
      meshes[i].visible = meshes[i].count > 0;
      if (meshes[i].count > 0) meshes[i].instanceMatrix.needsUpdate = true;
    }
  };
  update(null);
  return { group, sectionYs, lod0Dist, lod1Dist, update, drawCallsMax: tierCfg.ribbonDrawCallsMax };
}

function buildRailLamps(THREE, disposables) {
  const rb = CONFIG.ribbon;
  const geo = new THREE.PlaneGeometry(rb.lampW, rb.lampH);
  const lampYs = new Float32Array(rb.lampCount);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uUpChase: { value: -1 },
      uColor: { value: new THREE.Color(CONFIG.palette.lamp) },
    },
    vertexShader: LAMP_VERT,
    fragmentShader: LAMP_FRAG,
    side: THREE.DoubleSide,
    fog: false,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, rb.lampCount);
  mesh.name = 'tether_rail_lamps';
  mesh.frustumCulled = false;

  const m4 = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);

  const railX = rb.width * 0.5 + rb.railSize * 0.5 + rb.lampRailGap;
  let idx = 0;
  for (let i = 0; i < rb.lampPairs; i++) {
    const y = rb.lampFirstY - i * rb.lampSpacing;
    p.set(-railX, y, 0);
    m4.compose(p, q, s);
    mesh.setMatrixAt(idx, m4);
    lampYs[idx] = y;
    idx++;

    p.set(railX, y, 0);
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
    update(time, upChase = -1) {
      mat.uniforms.uTime.value = time;
      mat.uniforms.uUpChase.value = upChase;
    },
  };
}

function buildStructures(THREE, tierCfg, panelNormal, disposables) {
  const st = CONFIG.structures;
  const sm = st.materials;
  const wg = st.stationWindowGrid;
  const group = new THREE.Group();
  group.name = 'tether_structures';

  const winPositions = [];
  for (let side = -1; side <= 1; side += 2) {
    for (let row = 0; row < wg.rows; row++) {
      const wy = wg.baseY + row * wg.rowStepY;
      for (let col = wg.colMin; col <= wg.colMax; col++) {
        winPositions.push([col * wg.colStep, wy, side * wg.faceOffset, wg.winW, wg.winH, wg.winD]);
        if (Math.abs(col) > 1) {
          winPositions.push([side * wg.faceOffset, wy, col * wg.colStep, wg.winD, wg.winH, wg.winW]);
        }
      }
    }
    for (let k = 0; k < wg.armCount; k++) {
      const d = wg.armBaseD + k * wg.armStepD;
      winPositions.push([side * d, wg.armY, wg.armSideOffset, wg.armWinW, wg.armWinH, wg.armWinD]);
      winPositions.push([side * d, wg.armY, -wg.armSideOffset, wg.armWinW, wg.armWinH, wg.armWinD]);
      winPositions.push([wg.armSideOffset, wg.armY, side * d, wg.armWinD, wg.armWinH, wg.armWinW]);
      winPositions.push([-wg.armSideOffset, wg.armY, side * d, wg.armWinD, wg.armWinH, wg.armWinW]);
    }
  }

  const m4 = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();

  if (tierCfg.useNormalMaps) {
    const stWhiteGeo = mergeBoxSpecs(THREE, st.stationWhite);
    const stOrangeGeo = mergeBoxSpecs(THREE, st.stationOrange);
    const stDarkGeo = mergeBoxSpecs(THREE, st.stationDark);

    const stWhiteMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: sm.pcStWhiteRough, metalness: sm.pcStWhiteMetal,
      normalMap: panelNormal, normalScale: new THREE.Vector2(sm.pcStWhiteNorm, sm.pcStWhiteNorm),
    });
    const stOrangeMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: sm.pcStOrangeRough, metalness: sm.pcStOrangeMetal,
    });
    const stDarkMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: sm.pcStDarkRough, metalness: sm.pcStDarkMetal,
    });

    group.add(
      new THREE.Mesh(stWhiteGeo, stWhiteMat),
      new THREE.Mesh(stOrangeGeo, stOrangeMat),
      new THREE.Mesh(stDarkGeo, stDarkMat),
    );
    disposables.push(stWhiteGeo, stOrangeGeo, stDarkGeo, stWhiteMat, stOrangeMat, stDarkMat);

    const winGeo = new THREE.BoxGeometry(1, 1, 1);
    const winMat = new THREE.MeshBasicMaterial({ color: CONFIG.palette.window, fog: false });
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
    const beaconMat = new THREE.MeshBasicMaterial({ color: CONFIG.palette.beacon, fog: false });
    const beaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, st.stationBeaconsPC.length);
    for (let i = 0; i < st.stationBeaconsPC.length; i++) {
      const b = st.stationBeaconsPC[i];
      p.set(b[0], b[1], b[2]);
      s.set(b[3], b[4], b[5]);
      m4.compose(p, q, s);
      beaconInst.setMatrixAt(i, m4);
    }
    beaconInst.instanceMatrix.needsUpdate = true;
    group.add(beaconInst);
    disposables.push(beaconGeo, beaconMat);

    const nodeGeo = mergeBoxSpecs(THREE, st.nodeSpecs);
    const nodeMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: sm.pcNodeRough, metalness: sm.pcNodeMetal,
      normalMap: panelNormal, normalScale: new THREE.Vector2(sm.pcNodeNorm, sm.pcNodeNorm),
    });
    const nodeInst = new THREE.InstancedMesh(nodeGeo, nodeMat, st.nodeYs.length);
    s.set(1, 1, 1);
    for (let i = 0; i < st.nodeYs.length; i++) {
      p.set(0, st.nodeYs[i], 0);
      m4.compose(p, q, s);
      nodeInst.setMatrixAt(i, m4);
    }
    nodeInst.instanceMatrix.needsUpdate = true;
    nodeInst.frustumCulled = false;
    group.add(nodeInst);
    disposables.push(nodeGeo, nodeMat);

    const nodeLightGeo = new THREE.BoxGeometry(1, 1, 1);
    const nodeLightMat = new THREE.MeshBasicMaterial({ color: CONFIG.palette.lamp, fog: false });
    const lightsPerNode = st.nodeLightXs.length * st.nodeLightZs.length;
    const nodeLightInst = new THREE.InstancedMesh(nodeLightGeo, nodeLightMat, st.nodeYs.length * lightsPerNode);
    let nl = 0;
    for (let i = 0; i < st.nodeYs.length; i++) {
      const ny = st.nodeYs[i];
      for (let xi = 0; xi < st.nodeLightXs.length; xi++) {
        for (let zi = 0; zi < st.nodeLightZs.length; zi++) {
          p.set(st.nodeLightXs[xi], ny, st.nodeLightZs[zi]);
          s.set(st.nodeLightSize[0], st.nodeLightSize[1], st.nodeLightSize[2]);
          m4.compose(p, q, s);
          nodeLightInst.setMatrixAt(nl++, m4);
        }
      }
    }
    nodeLightInst.instanceMatrix.needsUpdate = true;
    nodeLightInst.frustumCulled = false;
    group.add(nodeLightInst);
    disposables.push(nodeLightGeo, nodeLightMat);

    const termGeo = mergeBoxSpecs(THREE, st.termSpecs);
    const termMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: sm.pcTermRough, metalness: sm.pcTermMetal,
      normalMap: panelNormal, normalScale: new THREE.Vector2(sm.pcTermNorm, sm.pcTermNorm),
    });
    group.add(new THREE.Mesh(termGeo, termMat));
    disposables.push(termGeo, termMat);

    const termLightGeo = new THREE.BoxGeometry(1, 1, 1);
    const termLightMat = new THREE.MeshBasicMaterial({ color: CONFIG.palette.termLight, fog: false });
    const termLightInst = new THREE.InstancedMesh(termLightGeo, termLightMat, st.termLightsPC.length);
    for (let i = 0; i < st.termLightsPC.length; i++) {
      const tl = st.termLightsPC[i];
      p.set(tl[0], tl[1], tl[2]);
      s.set(tl[3], tl[4], tl[5]);
      m4.compose(p, q, s);
      termLightInst.setMatrixAt(i, m4);
    }
    termLightInst.instanceMatrix.needsUpdate = true;
    group.add(termLightInst);
    disposables.push(termLightGeo, termLightMat);
  } else {
    const stGeo = mergeBoxSpecs(THREE, [...st.stationWhite, ...st.stationOrange, ...st.stationDark]);
    const stMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: sm.phoneStRough, metalness: sm.phoneStMetal,
    });
    group.add(new THREE.Mesh(stGeo, stMat));
    disposables.push(stGeo, stMat);

    const winGeo = new THREE.BoxGeometry(1, 1, 1);
    const winMat = new THREE.MeshBasicMaterial({ color: CONFIG.palette.window, fog: false });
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
    const beaconMat = new THREE.MeshBasicMaterial({ color: CONFIG.palette.beacon, fog: false });
    const beaconInst = new THREE.InstancedMesh(beaconGeo, beaconMat, st.stationBeaconsPhone.length);
    for (let i = 0; i < st.stationBeaconsPhone.length; i++) {
      const b = st.stationBeaconsPhone[i];
      p.set(b[0], b[1], b[2]);
      s.set(b[3], b[4], b[5]);
      m4.compose(p, q, s);
      beaconInst.setMatrixAt(i, m4);
    }
    beaconInst.instanceMatrix.needsUpdate = true;
    group.add(beaconInst);
    disposables.push(beaconGeo, beaconMat);

    const nodeGeo = mergeBoxSpecs(THREE, st.nodeSpecs);
    const nodeMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: sm.phoneNodeRough, metalness: sm.phoneNodeMetal,
    });
    const nodeInst = new THREE.InstancedMesh(nodeGeo, nodeMat, st.nodeYs.length);
    s.set(1, 1, 1);
    for (let i = 0; i < st.nodeYs.length; i++) {
      p.set(0, st.nodeYs[i], 0);
      m4.compose(p, q, s);
      nodeInst.setMatrixAt(i, m4);
    }
    nodeInst.instanceMatrix.needsUpdate = true;
    nodeInst.frustumCulled = false;
    group.add(nodeInst);
    disposables.push(nodeGeo, nodeMat);

    const termGeo = mergeBoxSpecs(THREE, st.termSpecs);
    const termMat = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: sm.phoneTermRough, metalness: sm.phoneTermMetal,
    });
    group.add(new THREE.Mesh(termGeo, termMat));
    disposables.push(termGeo, termMat);

    const ntLightGeo = new THREE.BoxGeometry(1, 1, 1);
    const ntLightMat = new THREE.MeshBasicMaterial({ color: CONFIG.palette.lamp, fog: false });
    const ntLights = [];
    for (let i = 0; i < st.nodeYs.length; i++) {
      for (let xi = 0; xi < st.nodeLightXs.length; xi++) {
        ntLights.push([
          st.nodeLightXs[xi], st.nodeYs[i], st.nodeLightPhoneZ,
          st.nodeLightSize[0], st.nodeLightSize[1], st.nodeLightSize[2],
        ]);
      }
    }
    for (let i = 0; i < st.termLightsPhone.length; i++) {
      ntLights.push(st.termLightsPhone[i]);
    }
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

export function buildStaticBoxes() {
  const rb = CONFIG.ribbon;
  const st = CONFIG.structures;
  const sb = st.staticBoxDefs;
  const boxes = [];
  for (let k = 0; k < rb.sectionCount; k++) {
    const y1 = -rb.sectionLen * k;
    const y0 = y1 - rb.sectionLen;
    boxes.push([-rb.boxHalfX, y0, -rb.boxHalfZ, rb.boxHalfX, y1, rb.boxHalfZ]);
  }
  for (let i = 0; i < st.nodeYs.length; i++) {
    const ny = st.nodeYs[i];
    boxes.push([-sb.nodeHalfX, ny - sb.nodeHalfY, -sb.nodeHalfZ, sb.nodeHalfX, ny + sb.nodeHalfY, sb.nodeHalfZ]);
  }
  for (let i = 0; i < sb.stationBoxes.length; i++) {
    const b = sb.stationBoxes[i];
    boxes.push([b[0], b[1], b[2], b[3], b[4], b[5]]);
  }
  for (let i = 0; i < sb.terminalBoxes.length; i++) {
    const b = sb.terminalBoxes[i];
    boxes.push([b[0], b[1], b[2], b[3], b[4], b[5]]);
  }
  return boxes;
}

/**
 * Find the nearest standable static surface (ribbon faces, relay node tops,
 * station hub/arms tops, anchor terminal top) within maxDist.
 * Writes directly into outPoint/outNormal/outVel (zero allocation).
 * Returns { found, bestD, isRibbon } via preallocated result object `outState`.
 */
export function findStaticSurface(px, py, pz, maxDist, outPoint, outNormal, outVel, outState) {
  const rb = CONFIG.ribbon;
  const ss = CONFIG.structures.standSurfaces;
  const nodeYs = CONFIG.structures.nodeYs;
  const belowTol = CONFIG.player.standBelowTol;

  let bestD = maxDist;
  let found = false;
  let isRibbon = false;

  // 1. Ribbon faces (+Z at z=1, -Z at z=-1)
  if (Math.abs(px) < rb.standHalfX && py >= rb.standMinY && py <= rb.standMaxY) {
    const dzPos = Math.abs(pz - rb.standZ);
    if (pz >= 0 && dzPos <= bestD) {
      bestD = dzPos;
      outPoint.set(px, py, rb.standZ);
      outNormal.set(0, 0, 1);
      outVel.set(0, 0, 0);
      found = true;
      isRibbon = true;
    }
    const dzNeg = Math.abs(pz + rb.standZ);
    if (pz < 0 && dzNeg <= bestD) {
      bestD = dzNeg;
      outPoint.set(px, py, -rb.standZ);
      outNormal.set(0, 0, -1);
      outVel.set(0, 0, 0);
      found = true;
      isRibbon = true;
    }
  }

  // 2. Relay node tops (+Y at ny + 20)
  if (Math.abs(px) <= ss.nodeHalfX && Math.abs(pz) <= ss.nodeHalfZ) {
    for (let i = 0; i < nodeYs.length; i++) {
      const top = nodeYs[i] + ss.nodeTopOffset;
      const dy = py - top;
      if (dy >= belowTol && dy <= bestD) {
        bestD = Math.abs(dy);
        outPoint.set(px, top, pz);
        outNormal.set(0, 1, 0);
        outVel.set(0, 0, 0);
        found = true;
        isRibbon = false;
      }
    }
  }

  // 3. Station hub top (y=230) & docking arm tops (y=165)
  if (Math.abs(px) <= ss.hubHalf && Math.abs(pz) <= ss.hubHalf) {
    const dy = py - ss.hubTopY;
    if (dy >= belowTol && dy <= bestD) {
      bestD = Math.abs(dy);
      outPoint.set(px, ss.hubTopY, pz);
      outNormal.set(0, 1, 0);
      outVel.set(0, 0, 0);
      found = true;
      isRibbon = false;
    }
  }
  if ((Math.abs(px) <= ss.armLen && Math.abs(pz) <= ss.armHalf) || (Math.abs(pz) <= ss.armLen && Math.abs(px) <= ss.armHalf)) {
    const dy = py - ss.armTopY;
    if (dy >= belowTol && dy <= bestD) {
      bestD = Math.abs(dy);
      outPoint.set(px, ss.armTopY, pz);
      outNormal.set(0, 1, 0);
      outVel.set(0, 0, 0);
      found = true;
      isRibbon = false;
    }
  }

  // 4. Anchor terminal top (+Y at y = -12070)
  if (Math.abs(px) <= ss.termHalf && Math.abs(pz) <= ss.termHalf) {
    const dy = py - ss.termTopY;
    if (dy >= belowTol && dy <= bestD) {
      bestD = Math.abs(dy);
      outPoint.set(px, ss.termTopY, pz);
      outNormal.set(0, 1, 0);
      outVel.set(0, 0, 0);
      found = true;
      isRibbon = false;
    }
  }

  outState.found = found;
  outState.bestD = bestD;
  outState.isRibbon = isRibbon;
  return outState;
}

/**
 * Build the static world meshes, textures, and AABB colliders for `tether`.
 * @param {object} THREE
 * @param {'pc'|'phone'|boolean} [tier='pc']
 */
export function buildWorld(THREE, tier = 'pc') {
  const pc = typeof tier === 'string' ? tier === 'pc' : !!tier;
  const tierCfg = pc ? TIER.pc : TIER.phone;
  const group = new THREE.Group();
  group.name = 'tether_stage_root';
  const disposables = [];

  const ribTex = makeRibbonNormalTex(THREE, tierCfg);
  const railTex = makeRailNormalTex(THREE, tierCfg);
  const panelTex = makePanelNormalTex(THREE, tierCfg);
  disposables.push(ribTex.tex, railTex.tex, panelTex.tex);
  const texBytes = ribTex.bytes + railTex.bytes + panelTex.bytes;

  const sections = buildRibbonSections(THREE, tierCfg, ribTex.tex, railTex.tex, disposables);
  group.add(sections.group);

  const lamps = buildRailLamps(THREE, disposables);
  group.add(lamps.mesh);

  const structures = buildStructures(THREE, tierCfg, panelTex.tex, disposables);
  group.add(structures);

  const staticBoxes = buildStaticBoxes();
  const staticDrawCallsMax = sections.drawCallsMax + 1 + tierCfg.structDrawCallsMax;

  return {
    group,
    sections,
    lamps,
    structures,
    staticBoxes,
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
