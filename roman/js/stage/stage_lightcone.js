// [2026-12-17] G47 S7：照明の光の円すい（光源が明るく、先へ行くほど薄く、横から見て真ん中が濃く縁が消える）
// 円すいの形の物体（ConeGeometry、光源が上＝uv.y が 1）に使う材質。足し算の光で、深度は書かない。
// 表 textures/g47/cone_{pc|sp}.webp（横＝中心からの割合、縦＝光源からの距離。tools/g47/bake_cone.py）を読むまでは、
// 同じ形の式で描く（node の試験でも同じ）。インスタンス（InstancedMesh）でもそのまま使える。
import { loadShared } from '../tex_shared.js';

export const LIGHTCONE_VERT = `
varying vec2 vLcUv; varying vec3 vLcN; varying vec3 vLcP;
void main() {
  vec4 p = vec4( position, 1.0 ); vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p; n = mat3( instanceMatrix ) * n;
  #endif
  vec4 mv = modelViewMatrix * p;
  vLcN = normalMatrix * n; vLcP = mv.xyz; vLcUv = uv;
  gl_Position = projectionMatrix * mv;
}`;
export const LIGHTCONE_FRAG = `
uniform vec3 uLcCol; uniform float uLcK; uniform sampler2D uLcLut; uniform float uLcHas;
varying vec2 vLcUv; varying vec3 vLcN; varying vec3 vLcP;
void main() {
  float s = 1.0 - abs( dot( normalize( vLcN ), normalize( -vLcP ) ) );   // 0＝真ん中（光の中を長く通る）、1＝縁
  float a = clamp( 1.0 - vLcUv.y, 0.0, 1.0 );                            // 0＝光源
  float l = uLcHas > 0.5 ? texture2D( uLcLut, vec2( s, 1.0 - a ) ).r : exp( -3.2 * a ) * ( 1.0 - s ) * ( 1.0 - s );
  gl_FragColor = vec4( uLcCol * ( l * uLcK ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** 光の円すいの材質。k は明るさ（表の光源のところが 1） */
export function makeLightConeMaterial(THREE, { color = 0xfff1d0, k = 0.45, phone = false } = {}) {
  const mat = new THREE.ShaderMaterial({
    name: 'g47_light_cone',
    uniforms: { uLcCol: { value: new THREE.Color(color) }, uLcK: { value: k }, uLcLut: { value: null }, uLcHas: { value: 0 } },
    vertexShader: LIGHTCONE_VERT, fragmentShader: LIGHTCONE_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  if (typeof document !== 'undefined') {
    loadShared(`textures/g47/cone_${phone ? 'sp' : 'pc'}.webp`, (t) => {
      t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
      mat.uniforms.uLcLut.value = t; mat.uniforms.uLcHas.value = 1; mat.userData.lut = t;
    });
  }
  const dispose = mat.dispose.bind(mat);
  mat.dispose = () => { if (mat.userData.lut) mat.userData.lut.dispose(); dispose(); };
  return mat;
}
