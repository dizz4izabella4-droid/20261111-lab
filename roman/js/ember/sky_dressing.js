// [2026-12-16] EMBER LINE 夕景の飾り（無料素材 CC0）。本人「無料素材を使ったり、geminiに生成させたりして、組み立ていきましょう」
//   素材：Kenney Particle Pack（太陽のまぶしさ・遠くの雲）、Poly Haven「The Sky Is On Fire」（夕方の薄雲。空の部分だけ使う）。
//   出どころと手を加えたところは textures/ember/CREDITS.md。
//   イカロスの舞台（js/dest/icarus_stage.js）が作って舞台の scene へ入れる。EMBER LINE が時刻を決めている間（夕景の寄せ applyEmberGrade が効く間）だけ見える。
//   3つの層：
//     cirrus … 夕方の薄い高い雲。空（renderOrder −100）のすぐ後に全画面で重ねる。深度は見ない・書かない（空と同じ扱い）。
//     clouds … 地平線近くの遠い雲。舞台の建物の奥（距離 DIST）に立てる縦向きの板。建物の深度で隠れる。
//     glare  … 低い太陽のまぶしさ（にじみ・横の光芒・星形のきらめき）。太陽の方向へ画面に向けた板。加算。レンズの効果なので深度は見ない。
//   PC 用とスマホ用の2段：数・画像の大きさを TIERS で切り替える。

export const SKY_DRESS_TIERS = {
  pc: { clouds: 16, dir: 'pc' },
  sp: { clouds: 8, dir: 'sp' },
};

const DIST = 9000;          // 遠い雲と太陽のまぶしさを置く距離（ORBITAL のカメラの far は 40000）
const CIRRUS_R_SRC = 3.0;   // 薄雲の画像：真上から見た平面の半径（tan で 3 ＝高さ約18度まで）。素材を作ったときの値
const CIRRUS_R_GAME = 4.2;  // 舞台では少し広げて、高さ約13度まで下ろす

// 決まった並びの乱数（毎回同じ雲の配置）
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** 遠い雲の並び（方位・高さ・大きさ・画像の種類）。太陽の真上は空ける。az は太陽の方位からの角度（ラジアン） */
export function cloudLayout(n, seed = 2512) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    let az = (i + r() * 0.8) / n * Math.PI * 2 - Math.PI;   // 一周に散らす
    if (Math.abs(az) < 0.16) az += az < 0 ? -0.2 : 0.2;     // 太陽の円盤の前は空ける
    const w = 0.12 + r() * 0.14, h = w * (0.32 + r() * 0.16);   // 横幅は約14〜30度
    const el = 0.022 + r() * 0.06;                          // 高さ約1.3〜4.7度
    out.push({ az, el, w, h, ch: i % 3, a: 0.55 + r() * 0.35, drift: (r() - 0.5) * 0.004 });
  }
  return out;
}

function loadTex(THREE, url, srgb, done) {
  if (typeof Image === 'undefined') return;   // 試験（node）では読まない
  const im = new Image();
  im.onload = () => {
    const t = new THREE.Texture(im);
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true; done(t);
  };
  im.onerror = () => console.warn('[ember] 夕景の素材を読めず、無しで続ける:', url);
  im.src = url;
}

const DIR_VS = `varying vec3 vDir;
void main(){
  vec4 p=vec4(position.xy,1.0,1.0);
  vec4 v=inverse(projectionMatrix)*p;
  vDir=transpose(mat3(viewMatrix))*(v.xyz/v.w);
  gl_Position=p;
}`;

const CIRRUS_FS = `precision highp float;
uniform sampler2D uMap; uniform float uAmt, uRot, uScale, uDrift;
uniform vec3 uSunDir, uLit, uShade, uRim;
varying vec3 vDir;
void main(){
  vec3 d=normalize(vDir);
  float e=smoothstep(0.20,0.34,d.y);
  if(e<=0.0||uAmt<=0.0){ discard; }
  vec2 p=d.xz/max(d.y,0.05);
  float c=cos(uRot), s=sin(uRot);
  p=vec2(c*p.x-s*p.y, s*p.x+c*p.y)+vec2(uDrift,0.0);
  vec2 uv=p*uScale+0.5;
  float m=texture2D(uMap,uv).r*step(0.0,uv.x)*step(uv.x,1.0)*step(0.0,uv.y)*step(uv.y,1.0);
  float sd=max(dot(d,uSunDir),0.0);
  float fw=pow(sd,3.0);
  vec3 col=mix(uShade,uLit,0.30+0.70*fw)+uRim*pow(sd,14.0)*0.9;
  float a=clamp(m*1.15,0.0,1.0)*e*uAmt*(0.55+0.45*fw);
  gl_FragColor=vec4(col,a);
}`;

const CLOUD_VS = `attribute vec2 aCorner; attribute vec3 aDir; attribute vec2 aSize; attribute float aCh; attribute float aA;
uniform float uDist;
varying vec2 vUv; varying float vCh; varying float vA; varying vec3 vD; varying float vY;
void main(){
  vec3 f=normalize(aDir);
  vec3 r=normalize(cross(vec3(0.0,1.0,0.0),f));
  vec3 pos=(f+r*aCorner.x*aSize.x+vec3(0.0,1.0,0.0)*aCorner.y*aSize.y)*uDist;
  vUv=aCorner*0.5+0.5; vCh=aCh; vA=aA; vD=f; vY=aCorner.y;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.0);
}`;

const CLOUD_FS = `precision highp float;
uniform sampler2D uMap; uniform float uAmt; uniform vec3 uSunDir, uLit, uShade, uSun, uHaze;
varying vec2 vUv; varying float vCh; varying float vA; varying vec3 vD; varying float vY;
void main(){
  vec3 t=texture2D(uMap,vUv).rgb;
  float v=vCh<0.5?t.r:(vCh<1.5?t.g:t.b);
  vec2 hd=normalize(vD.xz), hs=normalize(uSunDir.xz+vec2(1e-5));
  float sd=dot(hd,hs);
  vec3 col=mix(uShade,uLit,smoothstep(-0.3,1.0,sd));
  col*=0.70+0.55*v;
  col+=uSun*pow(max(sd,0.0),8.0)*0.35*(1.0-v);   // 太陽側のふちが明るい
  col=mix(col,uHaze,0.30);                        // 遠いので夕もやに沈める
  float a=v*vA*uAmt*smoothstep(-1.0,-0.25,vY);    // 下のほうは地平のもやへ溶かす
  if(a<0.004) discard;
  gl_FragColor=vec4(col,a);
}`;

const GLARE_VS = `attribute vec2 aCorner; attribute vec2 aSize; attribute float aCh; attribute float aK;
varying vec2 vUv; varying float vCh; varying float vK;
void main(){
  vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);
  mv.xy+=aCorner*aSize*(-mv.z);
  vUv=aCorner*0.5+0.5; vCh=aCh; vK=aK;
  gl_Position=projectionMatrix*mv;
}`;

const GLARE_FS = `precision highp float;
uniform sampler2D uMap; uniform float uAmt; uniform vec3 uCol, uCore;
varying vec2 vUv; varying float vCh; varying float vK;
void main(){
  vec3 t=texture2D(uMap,vUv).rgb;
  float v=vCh<0.5?t.r:(vCh<1.5?t.g:t.b);
  vec3 c=mix(uCol,uCore,v*v)*v*vK*uAmt;
  gl_FragColor=vec4(c,1.0);
}`;

function quadGeo(THREE, items, attrs) {
  const n = items.length, corner = new Float32Array(n * 8), idx = [];
  const bufs = {}; for (const [k, sz] of attrs) bufs[k] = new Float32Array(n * 4 * sz);
  const C = [-1, -1, 1, -1, 1, 1, -1, 1];
  items.forEach((it, i) => {
    corner.set(C, i * 8);
    for (const [k, sz] of attrs) for (let v = 0; v < 4; v++) for (let j = 0; j < sz; j++) bufs[k][(i * 4 + v) * sz + j] = sz === 1 ? it[k] : it[k][j];
    const b = i * 4; idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 12), 3));   // 位置は頂点シェーダで作る
  g.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
  for (const [k, sz] of attrs) g.setAttribute(k, new THREE.BufferAttribute(bufs[k], sz));
  g.setIndex(idx);
  return g;
}

/**
 * 飾りを作る。opts.pc：PC の画質「高」。返り値の objects を舞台の scene へ入れ、update() を毎フレーム呼ぶ。
 * 素材が読めないあいだ（または読めなかったとき）は何も描かない。
 */
export function makeSkyDressing(THREE, opts = {}) {
  const tier = opts.pc ? SKY_DRESS_TIERS.pc : SKY_DRESS_TIERS.sp;
  const base = (opts.base || 'textures/ember/') + tier.dir + '/';
  const V3 = (c) => new THREE.Color(c);

  // 夕方の薄雲（全画面の三角形1枚。空と同じ置き方）
  const triGeo = new THREE.BufferGeometry();
  triGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cirrusU = { uMap: { value: null }, uAmt: { value: 0 }, uRot: { value: 0 }, uScale: { value: 1 / (2 * CIRRUS_R_GAME) }, uDrift: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 0.1, -1) }, uLit: { value: V3(0xf6b08a) }, uShade: { value: V3(0x9a7c9a) }, uRim: { value: V3(0xffd2a0) } };
  const cirrus = new THREE.Mesh(triGeo, new THREE.ShaderMaterial({
    uniforms: cirrusU, vertexShader: DIR_VS, fragmentShader: CIRRUS_FS,
    depthTest: false, depthWrite: false, transparent: false,   // 不透明の列で空（−100）のすぐ後に描く。混ぜ方だけ半透明
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  cirrus.frustumCulled = false; cirrus.renderOrder = -99; cirrus.visible = false; cirrus.name = 'emberCirrus';

  // 地平線近くの遠い雲
  const layout = cloudLayout(tier.clouds);
  const cloudItems = layout.map(c => ({ aDir: [0, 0, -1], aSize: [c.w, c.h], aCh: c.ch, aA: c.a }));
  const cloudGeo = quadGeo(THREE, cloudItems, [['aDir', 3], ['aSize', 2], ['aCh', 1], ['aA', 1]]);
  const cloudU = { uMap: { value: null }, uAmt: { value: 0 }, uDist: { value: DIST }, uSunDir: { value: cirrusU.uSunDir.value },
    uLit: { value: V3(0xf3a07a) }, uShade: { value: V3(0x8a6a8a) }, uSun: { value: V3(0xffc890) }, uHaze: { value: V3(0xbe7c7b) } };
  const clouds = new THREE.Mesh(cloudGeo, new THREE.ShaderMaterial({
    uniforms: cloudU, vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS,
    transparent: true, depthWrite: false, depthTest: true,
  }));
  clouds.frustumCulled = false; clouds.renderOrder = -40; clouds.visible = false; clouds.name = 'emberClouds';

  // 低い太陽のまぶしさ（にじみ circle_05・光芒 flare_01・きらめき star_06）
  const glareItems = [
    { aSize: [0.40, 0.40], aCh: 2, aK: 0.45 },
    { aSize: [0.95, 0.34], aCh: 0, aK: 0.90 },   // 横長にして横の光芒を立てる
    { aSize: [0.15, 0.15], aCh: 1, aK: 0.70 },
  ];
  const glareGeo = quadGeo(THREE, glareItems, [['aSize', 2], ['aCh', 1], ['aK', 1]]);
  const glareU = { uMap: { value: null }, uAmt: { value: 0 }, uCol: { value: V3(0xffa860) }, uCore: { value: V3(0xfff0d8) } };
  const glare = new THREE.Mesh(glareGeo, new THREE.ShaderMaterial({
    uniforms: glareU, vertexShader: GLARE_VS, fragmentShader: GLARE_FS,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,   // レンズのにじみなので建物で切らない（強さは控えめ）
  }));
  glare.frustumCulled = false; glare.renderOrder = 20; glare.visible = false; glare.name = 'emberGlare';

  loadTex(THREE, base + 'cirrus.webp', false, t => { cirrusU.uMap.value = t; });
  loadTex(THREE, base + 'cloud_pack.webp', false, t => { cloudU.uMap.value = t; });
  loadTex(THREE, base + 'glow_pack.webp', false, t => { glareU.uMap.value = t; });

  const aDir = cloudGeo.getAttribute('aDir');
  let lastSunAz = NaN, t = 0;
  const SRC_SUN_AZ = 239.6 * Math.PI / 180;   // 元の夕空の写真で太陽がある方位（雲の明るい側を太陽へ向ける）

  /**
   * camPos：舞台の中のカメラ位置。s：{ amt 0〜1（夕景の効き）, sunDir, lit, shade, rim, sun, haze, mist 0〜1 }
   */
  function update(dt, camPos, s) {
    t += dt;
    const amt = Math.max(0, Math.min(1, s.amt || 0));
    const sunUp = Math.max(0, Math.min(1, (s.sunDir.y + 0.03) / 0.06));
    const on = amt > 0.002;
    cirrus.visible = on && !!cirrusU.uMap.value;
    clouds.visible = on && !!cloudU.uMap.value;
    glare.visible = on && sunUp > 0 && !!glareU.uMap.value;
    if (!on) return;
    const sd = cirrusU.uSunDir.value.copy(s.sunDir).normalize();
    // 薄雲：写真の太陽の方位を舞台の太陽の方位へ合わせ、ゆっくり流す
    const sunAz = Math.atan2(sd.z, sd.x);
    cirrusU.uRot.value = SRC_SUN_AZ - sunAz;
    cirrusU.uDrift.value = t * 0.006;
    cirrusU.uAmt.value = amt * 0.62 * (1 - Math.min(1, s.mist || 0));
    cirrusU.uLit.value.copy(s.lit); cirrusU.uShade.value.copy(s.shade); cirrusU.uRim.value.copy(s.rim);
    // 遠い雲：太陽の方位を基準に並べる（太陽が動けば一緒に回る）
    if (sunAz !== lastSunAz) {
      lastSunAz = sunAz;
      for (let i = 0; i < layout.length; i++) {
        const c = layout[i], a = sunAz + c.az, ce = Math.cos(c.el);
        for (let v = 0; v < 4; v++) aDir.setXYZ(i * 4 + v, Math.cos(a) * ce, Math.sin(c.el), Math.sin(a) * ce);
      }
      aDir.needsUpdate = true;
    }
    clouds.position.copy(camPos);
    cloudU.uAmt.value = amt * 0.85;
    cloudU.uLit.value.copy(s.lit); cloudU.uShade.value.copy(s.shade); cloudU.uSun.value.copy(s.sun); cloudU.uHaze.value.copy(s.haze);
    // 太陽のまぶしさ
    glare.position.copy(camPos).addScaledVector(sd, DIST * 0.98);
    glareU.uAmt.value = amt * sunUp * (1 - 0.7 * Math.min(1, s.mist || 0));
    glareU.uCol.value.copy(s.sun);
  }

  function dispose() {
    for (const m of [cirrus, clouds, glare]) { m.geometry.dispose(); m.material.dispose(); }
    for (const u of [cirrusU, cloudU, glareU]) if (u.uMap.value) u.uMap.value.dispose();
  }

  return { objects: [cirrus, clouds, glare], cirrus, clouds, glare, update, dispose, layout, uniforms: { cirrus: cirrusU, cloud: cloudU, glare: glareU } };
}
