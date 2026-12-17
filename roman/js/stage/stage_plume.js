// [2026-12-17] G47 S6：噴射の芯（ノズル側がいちばん明るく、後ろへ細く薄くなる）
// 細長い板を、自分の長さの向き（物体の z 軸）を軸にしてカメラへ向ける。足し算の光、深度は書かない。
// plumeGeometry(THREE, 長さ)：z が +長さ/2 の端がノズル（明るい側）。幅は材質の uWidth（m）。
// InstancedMesh でも普通の Mesh でも使える。画像 textures/g47/plume_{pc|sp}.webp（tools/g47/bake_plume.py）を読むまでは同じ形の式で描く。
import { loadShared } from '../tex_shared.js';

export const PLUME_VERT = `
attribute float aSide;
uniform float uWidth;
varying vec2 vPlUv;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  vec4 wc = m * vec4( 0.0, 0.0, position.z, 1.0 );
  vec3 ax = normalize( mat3( m ) * vec3( 0.0, 0.0, 1.0 ) );
  vec3 side = cross( ax, cameraPosition - wc.xyz ); float sl = length( side );
  side = sl > 1e-4 ? side / sl : vec3( 1.0, 0.0, 0.0 );
  float sc = length( mat3( m ) * vec3( 1.0, 0.0, 0.0 ) );
  wc.xyz += side * aSide * 0.5 * uWidth * sc;
  vPlUv = uv;
  gl_Position = projectionMatrix * viewMatrix * wc;
}`;
export const PLUME_FRAG = `
uniform vec3 uCol; uniform float uK; uniform sampler2D uTex; uniform float uHas; uniform float uFlick;
varying vec2 vPlUv;
void main() {
  float a = vPlUv.x, c = abs( vPlUv.y * 2.0 - 1.0 );
  float t = uHas > 0.5 ? texture2D( uTex, vPlUv ).r : exp( -3.0 * a ) * pow( max( 0.0, 1.0 - c / ( 1.0 - 0.75 * a ) ), 2.0 ) * ( 1.0 - smoothstep( 0.9, 0.97, a ) );
  t *= uK * uFlick;
  vec3 col = uCol * t + vec3( 1.0 ) * ( t * t * t ) * 0.5;   // 芯は白っぽく
  gl_FragColor = vec4( col, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** 噴射の板（z 方向に長さ len、+len/2 がノズル） */
export function plumeGeometry(THREE, len = 1) {
  const g = new THREE.BufferGeometry();
  const h = len / 2;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, h, 0, 0, h, 0, 0, -h, 0, 0, -h]), 3));
  g.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array([-1, 1, -1, 1]), 1));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 1, 0, 1, 1]), 2));   // u：0＝ノズル、v：横
  g.setIndex([0, 2, 1, 1, 2, 3]);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), h + 1);
  return g;
}

/** 噴射の材質。color は芯のまわりの色、k は明るさ、width は太さ(m) */
export function makePlumeMaterial(THREE, { color = 0xffa04a, k = 1.0, width = 4, phone = false } = {}) {
  const mat = new THREE.ShaderMaterial({
    name: 'g47_plume',
    uniforms: { uCol: { value: new THREE.Color(color) }, uK: { value: k }, uWidth: { value: width }, uTex: { value: null }, uHas: { value: 0 }, uFlick: { value: 1 } },
    vertexShader: PLUME_VERT, fragmentShader: PLUME_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  if (typeof document !== 'undefined') loadShared(`textures/g47/plume_${phone ? 'sp' : 'pc'}.webp`, (t) => {
    t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
    mat.uniforms.uTex.value = t; mat.uniforms.uHas.value = 1; mat.userData.tex = t;
  });
  const dispose = mat.dispose.bind(mat);
  mat.dispose = () => { if (mat.userData.tex) mat.userData.tex.dispose(); dispose(); };
  return mat;
}
