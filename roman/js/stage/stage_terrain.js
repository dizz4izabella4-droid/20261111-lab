// Terrain clipmap (CPU-baked heightfield + GPU stitched rings) and
// triplanar/biplanar slope+height terrain material with macro variation (G14).

import { applyStageFog } from './stage_fog.js';
import { lookLevel } from './stage_look.js';

// [2026-12-19] 地面の向きの直し（段の伸ばし scale=(マス,1,マス) を正しく扱う）を既定にした。砂漠の白帯・雪原の青い斑点の原因。
//   URL に ?terrainfix=old を付けると直す前の計算（見比べ用）。
export const TERRAIN_FIX_OLD = typeof location !== 'undefined' && /[?&]terrainfix=old(&|$)/.test(location.search || '');
const GRID_N = 64;
const GRID_HALF = GRID_N / 2; // 32
const INNER_HALF = GRID_N / 4; // 16

function buildGridGeometry(THREE, isRing) {
  const verts = [];
  const uvs = [];
  const indices = [];
  const stride = GRID_N + 1;

  for (let iz = 0; iz <= GRID_N; iz++) {
    const gz = iz - GRID_HALF;
    for (let ix = 0; ix <= GRID_N; ix++) {
      const gx = ix - GRID_HALF;
      verts.push(gx, 0, gz);
      uvs.push(ix / GRID_N, iz / GRID_N);
    }
  }

  for (let iz = 0; iz < GRID_N; iz++) {
    const gz = iz - GRID_HALF;
    for (let ix = 0; ix < GRID_N; ix++) {
      const gx = ix - GRID_HALF;
      // [2026-12-17] 穴を 1 マス小さくして、細かい段とのずれ（最大 1 マス）でも隙間が開かないようにする。重なった所は下の discard で消す
      if (isRing && gx >= -INNER_HALF + 1 && gx < INNER_HALF - 1 && gz >= -INNER_HALF + 1 && gz < INNER_HALF - 1) {
        continue;
      }
      const a = iz * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Consistent diagonal orientation for seam stitching
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Large bounding sphere so frustum culling never clips displaced vertices
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 1e6);
  return geo;
}

/**
 * Terrain Clipmap: bakes heightFn into a Float32 height texture and builds nested GPU rings.
 * @param {object} THREE
 * @param {(x:number, z:number) => number} heightFn
 * @param {object} [o] - { size, res, levels, cell, center, pc, material, receiveShadow, castShadow }
 */
export class Clipmap {
  constructor(THREE, heightFn, o = {}) {
    this.THREE = THREE;
    this.heightFn = heightFn;
    const pc = o.pc !== false;
    this.size = o.size ?? 12000;
    this.res = o.res ?? (pc ? 2048 : 1024);
    this.levels = o.levels ?? (pc ? 6 : 5);
    this.cell = o.cell ?? (pc ? 2 : 4);
    this.center = {
      x: o.center ? (o.center.x ?? o.center[0] ?? 0) : 0,
      z: o.center ? (o.center.z ?? o.center[1] ?? 0) : 0,
    };
    this.originX = this.center.x - this.size * 0.5;
    this.originZ = this.center.z - this.size * 0.5;

    // 1. Bake heightfield into Float32Array + DataTexture
    const res = this.res;
    const size = this.size;
    const data = new Float32Array(res * res);
    const step = size / res;
    for (let j = 0; j < res; j++) {
      const z = this.originZ + (j + 0.5) * step;
      const row = j * res;
      for (let i = 0; i < res; i++) {
        const x = this.originX + (i + 0.5) * step;
        data[row + i] = heightFn(x, z);
      }
    }
    this.data = data;
    this.bytes = res * res * 4;

    const tex = new THREE.DataTexture(data, res, res, THREE.RedFormat, THREE.FloatType);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this.heightTex = tex;

    this.uniforms = {
      uHeightTex: { value: tex },
      uHeightOrigin: { value: new THREE.Vector2(this.originX, this.originZ) },
      uHeightSize: { value: size },
      uHeightTexel: { value: 1 / res },
      uHeightStep: { value: step },
      // [2026-12-18] 焼いた範囲の外の高さ（x）と、そこへ寄せる距離（y、0 なら端の高さのまま）
      uOutH: { value: new THREE.Vector2(o.outside ? o.outside.h : 0, o.outside ? o.outside.fade : 0) },
      // [2026-12-17] 段の継ぎ目：カメラの位置と一番細かい段のマス（粗い段が細かい段の上に重なった所を消すのに使う）
      uClipCam: { value: new THREE.Vector2(0, 0) },
      uClipCell0: { value: this.cell },
      // [2026-12-19] 診断用：1 で地面の細かさの段ごとに色を付ける（段の境目と見た目の境目が合うかを見る）
      uClipTint: { value: 0.0 },
      // [2026-12-19] 試験：1 で地面の向きを段の伸ばし（scale = マス, 1, マス）に合わせて渡す（ライティングの向きが段ごとに平らになり過ぎない）
      uNrmFix: { value: TERRAIN_FIX_OLD ? 0.0 : 1.0 },
    };

    // 2. Build shared geometries & level meshes (at most 6 draw calls)
    this._fullGeo = buildGridGeometry(THREE, false);
    this._ringGeo = buildGridGeometry(THREE, true);
    this.group = new THREE.Group();
    this.group.name = 'stage_clipmap';
    this.meshes = [];

    const mat = o.material || new THREE.MeshStandardMaterial({ color: 0x99aec4, roughness: 0.9, metalness: 0.0 });
    this.material = mat;
    this.attachMaterial(mat);

    for (let k = 0; k < this.levels; k++) {
      const cellK = this.cell * (1 << k);
      const mesh = new THREE.Mesh(k === 0 ? this._fullGeo : this._ringGeo, mat);
      mesh.scale.set(cellK, 1, cellK);
      mesh.frustumCulled = false;
      mesh.receiveShadow = o.receiveShadow !== false;
      mesh.castShadow = !!o.castShadow;
      mesh.userData.clipLevel = k;
      mesh.userData.cellK = cellK;
      this.group.add(mesh);
      this.meshes.push(mesh);
    }
  }

  /**
   * Inject clipmap vertex displacement, analytical finite-difference normals,
   * and outer-ring seam morphing into any MeshStandardMaterial.
   */
  attachMaterial(mat) {
    if (!mat || mat.userData._clipmapAttached) return mat;
    mat.userData._clipmapAttached = true;
    const u = this.uniforms;
    const prevCompile = mat.onBeforeCompile;
    const prevKey = mat.customProgramCacheKey;

    mat.customProgramCacheKey = () => {
      const base = typeof prevKey === 'function' ? prevKey.call(mat) : '';
      return base ? `${base}|clipmap_v1` : 'clipmap_v1';
    };

    mat.onBeforeCompile = (sh, renderer) => {
      if (typeof prevCompile === 'function') prevCompile.call(mat, sh, renderer);

      sh.uniforms.uHeightTex = u.uHeightTex;
      sh.uniforms.uHeightOrigin = u.uHeightOrigin;
      sh.uniforms.uHeightSize = u.uHeightSize;
      sh.uniforms.uHeightTexel = u.uHeightTexel;
      sh.uniforms.uHeightStep = u.uHeightStep;
      sh.uniforms.uOutH = u.uOutH;
      sh.uniforms.uClipCam = u.uClipCam;
      sh.uniforms.uClipCell0 = u.uClipCell0;
      sh.uniforms.uClipTint = u.uClipTint;
      sh.uniforms.uNrmFix = u.uNrmFix;

      // [2026-12-17] 地面の材質（下の TerrainMaterial）が先に vTerrainWP/WN を宣言しているときは重ねて宣言しない（二重宣言はシェーダーの文法エラー）
      const header = /* glsl */ `
uniform sampler2D uHeightTex;
uniform vec2 uHeightOrigin;
uniform float uHeightSize;
uniform float uHeightTexel;
uniform float uHeightStep;
uniform float uNrmFix;
uniform vec2 uOutH;
varying vec2 vCmXZ;
varying float vCmCell;
${sh.vertexShader.includes('varying vec3 vTerrainWP;') ? '' : 'varying vec3 vTerrainWP;\nvarying vec3 vTerrainWN;'}

float _cmSample(vec2 xz) {
  vec2 uv = clamp((xz - uHeightOrigin) / uHeightSize, vec2(0.0005), vec2(0.9995));
  float h = texture2D(uHeightTex, uv).r;
  if (uOutH.y > 0.0) {   // [2026-12-18] 焼いた範囲の外は、端の起伏が筋に伸びないよう平らな高さへ寄せる
    vec2 o = max(uHeightOrigin - xz, xz - (uHeightOrigin + vec2(uHeightSize)));
    h = mix(h, uOutH.x, smoothstep(0.0, uOutH.y, max(o.x, o.y)));
  }
  return h;
}
`;
      if (!sh.vertexShader.includes('uHeightTex')) {
        sh.vertexShader = `${header}\n${sh.vertexShader}`;
      }

      const displace = /* glsl */ `
        vec2 _cmG = position.xz;
        float _cmCell = length(modelMatrix[0].xyz);
        vec2 _cmXZ = (modelMatrix * vec4(position.x, 0.0, position.z, 1.0)).xz;
        float _cmH = _cmSample(_cmXZ);

        // Outer-border seam stitching (morphs odd vertices to even-neighbour midpoint from 80% to 100% radius)
        float _cmRad = max(abs(_cmG.x), abs(_cmG.y));
        float _cmMorph = smoothstep(25.6, 32.0, _cmRad);
        if (_cmMorph > 0.001) {
          float _cmOddX = mod(abs(_cmG.x), 2.0);
          float _cmOddZ = mod(abs(_cmG.y), 2.0);
          float _cmMid = _cmH;
          if (_cmOddX > 0.5 && _cmOddZ < 0.5) {
            _cmMid = 0.5 * (_cmSample(_cmXZ + vec2(-_cmCell, 0.0)) + _cmSample(_cmXZ + vec2(_cmCell, 0.0)));
          } else if (_cmOddZ > 0.5 && _cmOddX < 0.5) {
            _cmMid = 0.5 * (_cmSample(_cmXZ + vec2(0.0, -_cmCell)) + _cmSample(_cmXZ + vec2(0.0, _cmCell)));
          } else if (_cmOddX > 0.5 && _cmOddZ > 0.5) {
            _cmMid = 0.5 * (_cmSample(_cmXZ + vec2(-_cmCell, -_cmCell)) + _cmSample(_cmXZ + vec2(_cmCell, _cmCell)));
          }
          _cmH = mix(_cmH, _cmMid, _cmMorph);
        }

        // Central-difference normal one texel apart
        float _cmEps = max(uHeightStep, _cmCell * 0.5);
        float _cmHL = _cmSample(_cmXZ + vec2(-_cmEps, 0.0));
        float _cmHR = _cmSample(_cmXZ + vec2(_cmEps, 0.0));
        float _cmHD = _cmSample(_cmXZ + vec2(0.0, -_cmEps));
        float _cmHU = _cmSample(_cmXZ + vec2(0.0, _cmEps));
        vec3 _cmN = normalize(vec3(_cmHL - _cmHR, 2.0 * _cmEps, _cmHD - _cmHU));

        vec3 transformed = vec3(position.x, _cmH, position.z);
        objectNormal = mix(_cmN, normalize(vec3(_cmN.x * _cmCell, _cmN.y, _cmN.z * _cmCell)), uNrmFix);   // [2026-12-19] 1：物体の空間の向き（伸ばしの逆）
        vTerrainWP = vec3(_cmXZ.x, _cmH, _cmXZ.y);
        vCmXZ = _cmXZ; vCmCell = _cmCell;
        vTerrainWN = _cmN;
`;
      if (sh.vertexShader.includes('#include <begin_vertex>')) {
        sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', displace);
      }
      // Ensure normal uses displaced objectNormal (beginnormal_vertex runs before begin_vertex)
      if (sh.vertexShader.includes('#include <defaultnormal_vertex>')) {
        sh.vertexShader = sh.vertexShader.replace(
          '#include <defaultnormal_vertex>',
          `vec3 transformedNormal = objectNormal;
          #ifdef USE_INSTANCING
            mat3 m = mat3(instanceMatrix);
            transformedNormal /= vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
            transformedNormal = m * transformedNormal;
          #endif
          transformedNormal = normalMatrix * transformedNormal;
          #ifdef FLIP_SIDED
            transformedNormal = -transformedNormal;
          #endif`,
        );
      }
      // [2026-12-17] 段の継ぎ目：粗い段のうち、ひとつ細かい段が描いている範囲は捨てる（隙間も二重描きも出ない）
      if (!sh.fragmentShader.includes('uClipCam')) {
        sh.fragmentShader = `uniform vec2 uClipCam;\nuniform float uClipCell0;\nuniform float uClipTint;\nvarying vec2 vCmXZ;\nvarying float vCmCell;\n${sh.fragmentShader}`;
        sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `if (uClipTint > 0.5) {
            float _ctL = floor(log2(max(1.0, vCmCell / uClipCell0)) + 0.5);
            vec3 _ctC = 0.5 + 0.5 * cos(6.2832 * (_ctL * 0.17 + vec3(0.0, 0.33, 0.67)));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, _ctC, 0.55);
          }
          #include <dithering_fragment>`);
        sh.fragmentShader = sh.fragmentShader.replace('void main() {', `void main() {
          if (vCmCell > uClipCell0 * 1.5) {
            float _cfS = vCmCell;   // ひとつ細かい段の中心をずらす刻み（＝その段のマスの 2 倍）
            vec2 _cfC = floor(uClipCam / _cfS) * _cfS;
            vec2 _cfD = abs(vCmXZ - _cfC);
            if (max(_cfD.x, _cfD.y) < ${GRID_HALF.toFixed(1)} * 0.5 * vCmCell - 0.02 * vCmCell) discard;
          }`);
      }
    };

    mat.needsUpdate = true;
    return mat;
  }

  /**
   * Snap each clipmap ring's centre around the camera (no per-frame allocation).
   */
  update(camPos) {
    if (!camPos) return;
    this.uniforms.uClipCam.value.set(camPos.x, camPos.z);
    for (let k = 0; k < this.meshes.length; k++) {
      const m = this.meshes[k];
      const step = 2 * m.userData.cellK;
      const cx = Math.floor(camPos.x / step) * step;
      const cz = Math.floor(camPos.z / step) * step;
      m.position.set(cx, 0, cz);
    }
  }

  /**
   * Bilinear CPU height lookup from the baked Float32Array.
   */
  heightAt(x, z) {
    const res = this.res;
    const fx = ((x - this.originX) / this.size) * res - 0.5;
    const fz = ((z - this.originZ) / this.size) * res - 0.5;
    const cx = fx < 0 ? 0 : fx > res - 1 ? res - 1 : fx;
    const cz = fz < 0 ? 0 : fz > res - 1 ? res - 1 : fz;
    const i0 = Math.floor(cx);
    const j0 = Math.floor(cz);
    const i1 = i0 < res - 1 ? i0 + 1 : res - 1;
    const j1 = j0 < res - 1 ? j0 + 1 : res - 1;
    const tx = cx - i0;
    const tz = cz - j0;
    const d = this.data;
    const h00 = d[j0 * res + i0];
    const h10 = d[j0 * res + i1];
    const h01 = d[j1 * res + i0];
    const h11 = d[j1 * res + i1];
    const h0 = h00 + (h10 - h00) * tx;
    const h1 = h01 + (h11 - h01) * tx;
    return h0 + (h1 - h0) * tz;
  }

  dispose() {
    this._fullGeo.dispose();
    this._ringGeo.dispose();
    this.heightTex.dispose();
  }
}

/**
 * Triplanar (PC) / Biplanar (phone) MeshStandardMaterial with up to 3 slope/height layers,
 * noise-broken transitions, macro variation, optional sand ripples, snow sparkles, and stage fog.
 *
 * @param {object} THREE
 * @param {Array<{col:any, nrm:any, orm:any, scale?:number, slope0?:number, heightMin?:number, heightMax?:number}>} layers
 * @param {object} [o] - { pc, fogU, sandRipples, windDir, snowSparkle, sunDir, sunColor }
 */
export function TerrainMaterial(THREE, layers = [], o = {}) {
  const pc = o.pc !== false;
  const l0 = layers[0] || {};
  const l1 = layers[1] || l0;
  const l2 = layers[2] || l1;
  const hasL1 = layers.length >= 2;
  const hasL2 = layers.length >= 3;

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.0,
  });

  const wind = Array.isArray(o.windDir) ? o.windDir : [0.8, 0.6];
  const wl = Math.hypot(wind[0], wind[1]) || 1;
  const sunDir = o.sunDir && o.sunDir.isVector3
    ? o.sunDir.clone().normalize()
    : (o.fogU ? o.fogU.sunDir.value : new THREE.Vector3(0.55, 0.42, -0.72).normalize());

  const uniforms = {
    uCol0: { value: l0.col || null },
    uNrm0: { value: l0.nrm || null },
    uOrm0: { value: l0.orm || null },
    uScale0: { value: l0.scale ?? 24.0 },

    uCol1: { value: l1.col || l0.col || null },
    uNrm1: { value: l1.nrm || l0.nrm || null },
    uOrm1: { value: l1.orm || l0.orm || null },
    uScale1: { value: l1.scale ?? 32.0 },
    uSlope0: { value: l1.slope0 ?? l0.slope0 ?? 0.28 },

    uCol2: { value: l2.col || l1.col || l0.col || null },
    uNrm2: { value: l2.nrm || l1.nrm || l0.nrm || null },
    uOrm2: { value: l2.orm || l1.orm || l0.orm || null },
    uScale2: { value: l2.scale ?? 40.0 },
    uHMin2: { value: l2.heightMin ?? 45.0 },
    uHMax2: { value: l2.heightMax ?? 260.0 },

    uWindDir: { value: new THREE.Vector2(wind[0] / wl, wind[1] / wl) },
    uTerrainSunDir: { value: sunDir },
    uSparkleGain: { value: (pc && o.snowSparkle) ? 1.0 : 0.0 },
    // [2026-12-18] 切り分け・調整用：模様の凹凸（法線の画像）と砂の波紋の強さ（既定 1＝今まで通り）
    uNrmGain: { value: 1.0 },
    uRipGain: { value: 1.0 },
    uRoughOne: { value: 0.0 },
    // [2026-12-19] 色の切り分け（診断用、既定 0＝今まで通り）：uColFlat 画像の色を平均の一色に・uNoMacro 400m の明暗の揺らぎなし・uNoAO くぼみの暗さなし
    uWNFix: { value: TERRAIN_FIX_OLD ? 0.0 : 1.0 },
    uColFlat: { value: 0.0 },
    uNoMacro: { value: 0.0 },
    uNoAO: { value: 0.0 },
    // [2026-12-19] 奥行きの案 D3（試験）：1〜2km の大きさの明暗の揺らぎ（0.82〜1.18 倍）。既定 0
    uMacro2: { value: 0.0 },                               // [2026-12-19] 1 で照り（粗さ）だけを 1 に（色・凹凸はそのまま。診断用）
    uFlat: { value: 0.0 },                                   // 1 で模様の色と照りを消して一色の砂に（切り分け用）
    uFlatCol: { value: new THREE.Color(0.74, 0.51, 0.27) },
  };

  const tLook = lookLevel('terrainDetailShade', o);
  mat.userData.terrainUniforms = uniforms;

  const cacheTag = `terrain_${pc ? 'tri' : 'bi'}_${hasL1 ? 1 : 0}_${hasL2 ? 1 : 0}_${o.sandRipples ? 1 : 0}_${pc && o.snowSparkle ? 1 : 0}${tLook > 0 ? `_lk${tLook}` : ''}`;
  mat.customProgramCacheKey = () => cacheTag;

  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);

    if (!sh.vertexShader.includes('vTerrainWP')) {
      sh.vertexShader = `uniform float uWNFix;\nvarying vec3 vTerrainWP;\nvarying vec3 vTerrainWN;\n${sh.vertexShader}`;
      if (sh.vertexShader.includes('#include <worldpos_vertex>')) {
        sh.vertexShader = sh.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vTerrainWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
          // [2026-12-19] 試験 uWNFix=1：伸ばした物（地面の段は scale = マス, 1, マス）でも向きが正しくなる逆転置で。0 は今まで通り（段が粗いほど斜面に見えていた）
          vTerrainWN = normalize(mix(mat3(modelMatrix) * objectNormal, transpose(inverse(mat3(modelMatrix))) * objectNormal, uWNFix));`,
        );
      }
    }

    const triFn = pc
      ? /* glsl */ `
vec3 _samplePlanar(sampler2D tx, vec3 wp, vec3 w, float invS) {
  vec3 cx = texture2D(tx, wp.zy * invS).rgb;
  vec3 cy = texture2D(tx, wp.xz * invS).rgb;
  vec3 cz = texture2D(tx, wp.xy * invS).rgb;
  return cx * w.x + cy * w.y + cz * w.z;
}
`
      : /* glsl */ `
vec3 _samplePlanar(sampler2D tx, vec3 wp, vec3 w, float invS) {
  // Biplanar on phone: drop smallest weight axis
  vec3 bw = w;
  if (bw.x <= bw.y && bw.x <= bw.z) bw.x = 0.0;
  else if (bw.y <= bw.x && bw.y <= bw.z) bw.y = 0.0;
  else bw.z = 0.0;
  bw /= max(bw.x + bw.y + bw.z, 0.0001);
  vec3 c = vec3(0.0);
  if (bw.x > 0.001) c += texture2D(tx, wp.zy * invS).rgb * bw.x;
  if (bw.y > 0.001) c += texture2D(tx, wp.xz * invS).rgb * bw.y;
  if (bw.z > 0.001) c += texture2D(tx, wp.xy * invS).rgb * bw.z;
  return c;
}
`;

    const fragDecl = /* glsl */ `
uniform sampler2D uCol0; uniform sampler2D uNrm0; uniform sampler2D uOrm0; uniform float uScale0;
uniform sampler2D uCol1; uniform sampler2D uNrm1; uniform sampler2D uOrm1; uniform float uScale1; uniform float uSlope0;
uniform sampler2D uCol2; uniform sampler2D uNrm2; uniform sampler2D uOrm2; uniform float uScale2; uniform float uHMin2; uniform float uHMax2;
uniform vec2 uWindDir;
uniform vec3 uTerrainSunDir;
uniform float uSparkleGain;
uniform float uNrmGain;
uniform float uRipGain;
uniform float uRoughOne;
uniform float uColFlat;
uniform float uNoMacro;
uniform float uNoAO;
uniform float uMacro2;
uniform float uFlat;
uniform vec3 uFlatCol;
varying vec3 vTerrainWP;
varying vec3 vTerrainWN;

float _tHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float _tHash31(vec3 p) {
  p = fract(p * vec3(443.897, 441.423, 437.195));
  p += dot(p, p.yzx + 19.19);
  return fract((p.x + p.y) * p.z);
}
float _tNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(_tHash21(i), _tHash21(i + vec2(1.0, 0.0)), f.x),
    mix(_tHash21(i + vec2(0.0, 1.0)), _tHash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
${triFn}
`;

    sh.fragmentShader = `${fragDecl}\n${sh.fragmentShader}`;

    const mapChunk = /* glsl */ `
      vec3 _twp = vTerrainWP;
      vec3 _twn = normalize(vTerrainWN);
      vec3 _tw = pow(abs(_twn), vec3(4.0));
      _tw /= max(_tw.x + _tw.y + _tw.z, 0.0001);

      float _tEdgeN = _tNoise(_twp.xz / 20.0);
      vec3 _tCol = _samplePlanar(uCol0, _twp, _tw, 1.0 / max(1.0, uScale0));
      vec3 _tOrm = _samplePlanar(uOrm0, _twp, _tw, 1.0 / max(1.0, uScale0));
      ${hasL1 ? `
      float _tSlope = 1.0 - clamp(_twn.y, 0.0, 1.0);
      float _tW1 = smoothstep(uSlope0 - 0.1, uSlope0 + 0.1, _tSlope + 0.15 * (_tEdgeN - 0.5));
      if (_tW1 > 0.001) {
        vec3 _tCol1 = _samplePlanar(uCol1, _twp, _tw, 1.0 / max(1.0, uScale1));
        vec3 _tOrm1 = _samplePlanar(uOrm1, _twp, _tw, 1.0 / max(1.0, uScale1));
        _tCol = mix(_tCol, _tCol1, _tW1);
        _tOrm = mix(_tOrm, _tOrm1, _tW1);
      }` : ''}
      ${hasL2 ? `
      float _tHVal = _twp.y + 12.0 * (_tEdgeN - 0.5);
      float _tW2 = smoothstep(uHMin2 - 15.0, uHMin2 + 15.0, _tHVal) * (1.0 - smoothstep(uHMax2 - 15.0, uHMax2 + 15.0, _tHVal));
      if (_tW2 > 0.001) {
        vec3 _tCol2 = _samplePlanar(uCol2, _twp, _tw, 1.0 / max(1.0, uScale2));
        vec3 _tOrm2 = _samplePlanar(uOrm2, _twp, _tw, 1.0 / max(1.0, uScale2));
        _tCol = mix(_tCol, _tCol2, _tW2);
        _tOrm = mix(_tOrm, _tOrm2, _tW2);
      }` : ''}

      // Macro variation so tiling never shows from altitude
      float _tMacroC = 0.85 + 0.30 * _tNoise(_twp.xz / 400.0);
      float _tMacroR = 0.10 * (_tNoise(_twp.xz / 300.0) - 0.5);
      _tCol = mix(_tCol, uFlatCol, uColFlat);
      _tCol *= mix(_tMacroC, 1.0, uNoMacro);
      _tCol *= mix(1.0, 0.82 + 0.36 * _tNoise(_twp.xz / 1500.0), uMacro2);
      ${tLook >= 1 ? `_tCol *= mix(mix(0.72, 1.0, clamp(_tOrm.r, 0.0, 1.0)), 1.0, uNoAO);` : ''}
      _tCol = mix(_tCol, uFlatCol, uFlat);
      diffuseColor.rgb *= _tCol;
      float _tRough = mix(clamp(_tOrm.g + _tMacroR, 0.08, 1.0), 1.0, max(uFlat, uRoughOne));
      float _tMetal = _tOrm.b;
    `;

    if (sh.fragmentShader.includes('#include <map_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n${mapChunk}`);
    }
    if (sh.fragmentShader.includes('#include <roughnessmap_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\nroughnessFactor = _tRough;`,
      );
    }
    if (sh.fragmentShader.includes('#include <metalnessmap_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>\nmetalnessFactor = _tMetal;`,
      );
    }

    if (tLook >= 2 && sh.fragmentShader.includes('#include <normal_fragment_maps>')) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float _tNrmFade = 1.0 - smoothstep(900.0, 2600.0, length(vTerrainWP - cameraPosition));
          if (_tNrmFade > 0.01) {
            vec3 _tNrm = _samplePlanar(uNrm0, _twp, _tw, 1.0 / max(1.0, uScale0)) * 2.0 - 1.0;
            ${hasL1 ? `if (_tW1 > 0.05) { _tNrm = mix(_tNrm, _samplePlanar(uNrm1, _twp, _tw, 1.0 / max(1.0, uScale1)) * 2.0 - 1.0, _tW1); }` : ''}
            ${hasL2 ? `if (_tW2 > 0.05) { _tNrm = mix(_tNrm, _samplePlanar(uNrm2, _twp, _tw, 1.0 / max(1.0, uScale2)) * 2.0 - 1.0, _tW2); }` : ''}
            normal = normalize(normal + vec3(_tNrm.x, 0.0, _tNrm.y) * (0.38 * _tNrmFade * uNrmGain));
          }
        }`,
      );
    }

    if (o.sandRipples && sh.fragmentShader.includes('#include <normal_fragment_maps>')) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // [2026-12-18] 遠くで縞模様に見えていたので、1 画素に波紋が詰まる所と遠く（150〜400m）では薄くする
          float _ripPh = dot(vTerrainWP.xz, uWindDir) * 2.1;
          float _ripFade = (1.0 - smoothstep(0.6, 1.6, fwidth(_ripPh))) * (1.0 - smoothstep(150.0, 400.0, length(vTerrainWP - cameraPosition)));
          float _rip = 0.15 * _ripFade * uRipGain * cos(_ripPh + _tNoise(vTerrainWP.xz / 6.0) * 3.0);
          normal = normalize(normal + vec3(_rip * uWindDir.x, 0.0, _rip * uWindDir.y));
        }`,
      );
    }

    if (pc && o.snowSparkle && sh.fragmentShader.includes('#include <dithering_fragment>')) {
      sh.fragmentShader = sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `{
          if (uSparkleGain > 0.01) {
            float _spRnd = _tHash31(floor(vTerrainWP * 4.0));
            if (_spRnd > 0.998) {
              vec3 _spV = normalize(cameraPosition - vTerrainWP);
              vec3 _spH = normalize(_spV + normalize(uTerrainSunDir));
              float _spSpec = pow(max(dot(normalize(vTerrainWN), _spH), 0.0), 24.0);
              gl_FragColor.rgb += vec3(1.6, 1.8, 2.2) * _spSpec * uSparkleGain;
            }
          }
        }
        #include <dithering_fragment>`,
      );
    }
  };

  if (o.fogU) applyStageFog(mat, o.fogU);
  return mat;
}
