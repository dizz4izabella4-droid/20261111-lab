// [2026-12-17] 洋上（AZURE SPAN）の空の高い雲（無料素材 CC0）。本人「空のステージ　イカロスに習って　無料素材がんがん使用して綺麗にして」「雲とか」「洋上」
//   素材：Poly Haven「Kloppenheim 03 (Pure Sky)」2K HDR（CC0）。真上から見た平面に写した雲の濃さと明るさの画像を
//   tools/sky/make_high_clouds.py で作り、textures/stage/ocean/{pc,sp}/high_clouds.webp に置いた（出どころは textures/stage/ocean/CREDITS.md）。
//   しくみは EMBER LINE の夕方の薄雲（js/ember/sky_dressing.js の cirrus）と同じ：空（renderOrder −10）のすぐ後に全画面の三角形で重ねる。
//   深度は見ない・書かない（空と同じ扱い）。不透明の列の先頭なので、艦・雲のかたまり・海面などはこの上に描かれる。
//   色は洋上の空の色から作る（日の当たる白、陰の青みがかった灰色、太陽側の銀の縁）ので、今の色合いは変えずに雲だけ足す。
//   地平の近く（高さ約12度より下）は描かない（地平の帯 G45 と重ねない）。高度 6〜9 km で消える（雲の層より上）。
//   PC 用とスマホ用の2段：画像の大きさ（1024／512）と、PC だけ雲の陰の濃淡（G チャンネル）と太陽側の銀の縁を使う。

const HC_R_SRC = 3.0;      // 画像を作ったときの平面の半径（make_high_clouds.py の R_SRC）
const HC_R_GAME = 4.6;     // 舞台では少し広げて、低い所まで雲を下ろす
export const HIGH_CLOUD_TUNE = Object.freeze({ amt: 0.62, rot: 2.2, driftSpeed: 0.0022, fadeKm0: 6.0, fadeKm1: 9.0 });

const VS = `varying vec3 vDir;
void main(){
  vec4 p=vec4(position.xy,1.0,1.0);
  vec4 v=inverse(projectionMatrix)*p;
  vDir=transpose(mat3(viewMatrix))*(v.xyz/v.w);
  gl_Position=p;
}`;

function fs(pc) {
  return `precision highp float;
uniform sampler2D uMap; uniform float uAmt, uRot, uScale, uDrift;
uniform vec3 uSunDir, uLit, uShade, uRim;
varying vec3 vDir;
void main(){
  vec3 d=normalize(vDir);
  float e=smoothstep(0.20,0.36,d.y);
  if(e<=0.0||uAmt<=0.0){ discard; }
  vec2 p=d.xz/max(d.y,0.05);
  float c=cos(uRot), s=sin(uRot);
  p=vec2(c*p.x-s*p.y, s*p.x+c*p.y)+vec2(uDrift,0.0);
  vec2 uv=p*uScale+0.5;
  if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0){ discard; }
  vec4 t=texture2D(uMap,uv);
  float m=t.r;
  if(m<0.004){ discard; }
  float sd=max(dot(d,uSunDir),0.0);
  float fw=pow(sd,4.0);
  ${pc ? 'float sh=0.55+0.45*t.g;' : 'float sh=0.8;'}
  vec3 col=mix(uShade,uLit,clamp(sh*(0.75+0.25*fw),0.0,1.0));
  ${pc ? 'col+=uRim*pow(sd,18.0)*(1.0-m)*1.4;' : ''}
  float a=clamp(m*1.1,0.0,1.0)*e*uAmt;
  gl_FragColor=vec4(col,a);
}`;
}

function loadTex(THREE, url, done) {
  if (typeof Image === 'undefined') return;   // 試験（node）では読まない
  const im = new Image();
  im.onload = () => {
    const t = new THREE.Texture(im);
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true; done(t);
  };
  im.onerror = () => console.warn('[ocean] 空の高い雲の画像を読めず、無しで続ける:', url);
  im.src = url;
}

/**
 * @param {object} THREE
 * @param {object} o { pc, sunDir: Vector3 }
 * @returns {{ mesh, update(dt, altKm), dispose(), texBytes }}
 */
export function createOceanHighClouds(THREE, o = {}) {
  const pc = o.pc !== false;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const sun = o.sunDir ? o.sunDir.clone().normalize() : new THREE.Vector3(0.3, 0.6, -0.7).normalize();
  const U = {
    uMap: { value: null }, uAmt: { value: 0 }, uRot: { value: HIGH_CLOUD_TUNE.rot },
    uScale: { value: 1 / (2 * HC_R_GAME) }, uDrift: { value: 0 },
    uSunDir: { value: sun },
    uLit: { value: new THREE.Color(0xfbfdff) }, uShade: { value: new THREE.Color(0x9fb4cc) }, uRim: { value: new THREE.Color(0xfff3dc) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, vertexShader: VS, fragmentShader: fs(pc),
    depthTest: false, depthWrite: false, transparent: false, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = -9.5; mesh.name = 'oceanHighClouds';
  const size = pc ? 1024 : 512;
  loadTex(THREE, `textures/stage/ocean/${pc ? 'pc' : 'sp'}/high_clouds.webp`, (t) => { U.uMap.value = t; });
  let drift = 0;
  return {
    mesh,
    uniforms: U,
    texBytes: size * size * 4,
    update(dt, altKm) {
      drift += (dt || 0) * HIGH_CLOUD_TUNE.driftSpeed;
      U.uDrift.value = drift;
      const k = Math.max(0, Math.min(1, ((altKm || 0) - HIGH_CLOUD_TUNE.fadeKm0) / (HIGH_CLOUD_TUNE.fadeKm1 - HIGH_CLOUD_TUNE.fadeKm0)));
      U.uAmt.value = U.uMap.value ? HIGH_CLOUD_TUNE.amt * (1 - k * k * (3 - 2 * k)) : 0;   // 画像が届くまでは描かない
    },
    dispose() {
      geo.dispose(); mat.dispose();
      if (U.uMap.value) U.uMap.value.dispose();
    },
  };
}
