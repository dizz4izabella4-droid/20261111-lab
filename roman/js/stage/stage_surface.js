// [2026-12-17] 宇宙の舞台（DRYDOCK・MILLSTONE・LONG LINE）と AZURE SPAN の空中母艦・IRON TIDE の陸上艦の、色だけの鋼材の面に細かい凹みと艶のムラを足す。
//   「いまのままでも十分なんだけどね。ブラッシュアップ」：色・形はそのまま、光の当たり方だけに細部を足す（弱め）。
//   画像は母艦の船体と同じ ambientCG Concrete034（CC0、textures/tex_hull_dent_n.webp 法線・tex_hull_dent_r.webp 粗さ）。
//   舞台の部品は多くが「1m の箱を部品ごとに伸ばした InstancedMesh」で UV が使えないので、
//   部品ごとの座標（instanceMatrix をかけた後、modelMatrix の前）で三方向から貼る（三面投影）。
//   ワールド座標は舞台の基点が数十万 m 先にあり、模様が揺れるので使わない。
//   PC：三方向を混ぜる（6 回読む）。スマホ：面の向きに一番近い 1 方向だけ（2 回読む）。
//   画像が読めるまでは材質に手を付けない（読めなければ今まで通り）。node の試験では何もしない。
import { loadShared } from '../tex_shared.js';

export const SURFACE_DETAIL = Object.freeze({
  on: true,
  tile: 6,        // 模様 1 枚の大きさ(m)
  k: 0.35,        // 凹みの強さ（母艦の normalScale と同じ）
  rk: 0.35,       // 艶のムラの強さ（0＝なし）。画像の平均 0.59 で割り、全体の艶は変えない
  rMean: 0.59,
});

/** 頂点：部品の座標と向き（instanceMatrix をかけた後）を渡す */
export const SD_VERT_DECL = 'varying vec3 vSdP; varying vec3 vSdN; varying vec3 vSdMx; varying vec3 vSdMy; varying vec3 vSdMz;';
export const SD_VERT_BODY = `
  { vec4 sdP = vec4( transformed, 1.0 ); vec3 sdN = objectNormal;
    #ifdef USE_INSTANCING
      sdP = instanceMatrix * sdP; sdN = mat3( instanceMatrix ) * sdN;
    #endif
    vSdP = sdP.xyz; vSdN = sdN;
    vSdMx = normalMatrix * vec3( 1.0, 0.0, 0.0 ); vSdMy = normalMatrix * vec3( 0.0, 1.0, 0.0 ); vSdMz = normalMatrix * vec3( 0.0, 0.0, 1.0 ); }`;   // normalMatrix は断片側に無いので列を渡す

/** 断片：三面投影の法線（whiteout）と粗さ。SD_ONE が定義されていれば 1 方向だけ */
export const SD_FRAG_DECL = `
uniform sampler2D sdNrm; uniform sampler2D sdRgh; uniform float sdTile; uniform float sdK; uniform float sdRk; uniform float sdRMean;
varying vec3 vSdP; varying vec3 vSdN; varying vec3 vSdMx; varying vec3 vSdMy; varying vec3 vSdMz;
vec3 sdToView( vec3 v ) { return mat3( vSdMx, vSdMy, vSdMz ) * v; }
vec3 sdTriW( vec3 n ) {
  #ifdef SD_ONE
    vec3 a = abs( n ); return a.x >= a.y && a.x >= a.z ? vec3( 1.0, 0.0, 0.0 ) : ( a.y >= a.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 0.0, 0.0, 1.0 ) );
  #else
    vec3 w = pow( abs( n ), vec3( 4.0 ) ); return w / max( w.x + w.y + w.z, 1e-5 );
  #endif
}
vec3 sdTriNormal( vec3 p, vec3 n, vec3 w ) {
  vec3 r = vec3( 0.0 );
  if ( w.x > 0.0 ) { vec3 t = texture2D( sdNrm, p.zy ).xyz * 2.0 - 1.0; t = vec3( t.xy + n.zy, abs( t.z ) * n.x ); r += t.zyx * w.x; }
  if ( w.y > 0.0 ) { vec3 t = texture2D( sdNrm, p.xz ).xyz * 2.0 - 1.0; t = vec3( t.xy + n.xz, abs( t.z ) * n.y ); r += t.xzy * w.y; }
  if ( w.z > 0.0 ) { vec3 t = texture2D( sdNrm, p.xy ).xyz * 2.0 - 1.0; t = vec3( t.xy + n.xy, abs( t.z ) * n.z ); r += t * w.z; }
  return normalize( r );
}
float sdTriRough( vec3 p, vec3 w ) {
  float r = 0.0;
  if ( w.x > 0.0 ) r += texture2D( sdRgh, p.zy ).g * w.x;
  if ( w.y > 0.0 ) r += texture2D( sdRgh, p.xz ).g * w.y;
  if ( w.z > 0.0 ) r += texture2D( sdRgh, p.xy ).g * w.z;
  return r;
}`;
/** roughnessmap_fragment の後（roughnessFactor がある） */
export const SD_FRAG_ROUGH = `
  vec3 sdPn = vSdP / sdTile; vec3 sdNo = normalize( vSdN ); vec3 sdW = sdTriW( sdNo );
  roughnessFactor = clamp( roughnessFactor * mix( 1.0, sdTriRough( sdPn, sdW ) / sdRMean, sdRk ), 0.04, 1.0 );`;
/** normal_fragment_maps の後（normal は視点の向き）。部品の向きでの差を視点の向きへ */
export const SD_FRAG_NORMAL = `
  { vec3 sdD = sdTriNormal( sdPn, sdNo, sdW ) - sdNo;
    normal = normalize( normal + normalize( sdToView( sdNo + sdD * sdK ) ) - normalize( sdToView( sdNo ) ) ); }`;

/** 材質に足してよいか：鋼材（MeshStandardMaterial）で、模様・法線の画像がなく、半透明でも光る板でもガラス（粗さ 0.2 未満）でもないもの */
export function surfaceDetailEligible(m) {
  return !!(m && m.isMeshStandardMaterial && m.roughness >= 0.2 && !m.map && !m.normalMap && !m.bumpMap && !m.transparent && !m.userData.noSurfaceDetail
    && m.emissiveIntensity * Math.max(m.emissive.r, m.emissive.g, m.emissive.b) < 0.5);
}

/** シェーダーの差し込み（文字列だけ。試験からも呼ぶ） */
const SD_ANCHORS_V = ['#include <common>', '#include <project_vertex>'];
const SD_ANCHORS_F = ['#include <common>', '#include <roughnessmap_fragment>', '#include <normal_fragment_maps>'];
export function patchSurfaceShader(sh) {
  // 差し込み先が 1 つでも無い・もう入っているときは何もしない（半端に入ると描けなくなるため）
  if (sh.fragmentShader.includes('sdTriNormal') || SD_ANCHORS_V.some((a) => !sh.vertexShader.includes(a)) || SD_ANCHORS_F.some((a) => !sh.fragmentShader.includes(a))) return sh;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\n' + SD_VERT_DECL)
    .replace('#include <project_vertex>', '#include <project_vertex>\n' + SD_VERT_BODY);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\n' + SD_FRAG_DECL)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + SD_FRAG_ROUGH)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + SD_FRAG_NORMAL);
  return sh;
}

/**
 * root の下の鋼材に細部を足す。画像が 2 枚とも読めてから材質を差し替える。
 * @returns {{ materials: number }} 足す予定の材質の数
 */
export function applySurfaceDetail(THREE, root, opts = {}) {
  const cfg = { ...SURFACE_DETAIL, ...opts };
  const mats = new Set();
  if (!cfg.on || !root) return { materials: 0 };
  root.traverse((o) => { if (!o.isMesh) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (surfaceDetailEligible(m)) mats.add(m); });
  if (!mats.size || typeof document === 'undefined') return { materials: mats.size };
  const tex = {};
  const ready = () => {
    if (!tex.n || !tex.r) return;
    for (const m of mats) {
      const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
      m.onBeforeCompile = (sh, r) => {
        if (prev) prev.call(m, sh, r);
        Object.assign(sh.uniforms, { sdNrm: { value: tex.n }, sdRgh: { value: tex.r }, sdTile: { value: cfg.tile }, sdK: { value: cfg.k }, sdRk: { value: cfg.rk }, sdRMean: { value: cfg.rMean } });
        if (cfg.phone) sh.fragmentShader = '#define SD_ONE\n' + sh.fragmentShader;
        patchSurfaceShader(sh);
      };
      m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + '|sd' + (cfg.phone ? '1' : '3');
      m.needsUpdate = true;
    }
  };
  const set = (k) => (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = cfg.phone ? 2 : 4; tex[k] = t; ready(); };
  loadShared('textures/tex_hull_dent_n.webp', set('n'));
  loadShared('textures/tex_hull_dent_r.webp', set('r'));
  return { materials: mats.size };
}
