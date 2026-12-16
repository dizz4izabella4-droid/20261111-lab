// [2026-12-16] EMBER LINE 地平の帯（Gemini G43 の遠景：遠い街並み・夕暮れの街並み・雲の壁・手前寄りの街並み・浮島）
//   画像の出どころと手を加えたところは textures/ember/CREDITS.md。
//   イカロスの舞台（js/dest/icarus_stage.js）が夕景の飾り（sky_dressing.js）と並べて作り、同じ強さ（dress の amt）で見せる。
//   EMBER LINE が時刻を決めている間だけ見える。第二話のイカロスはそのまま。
//   しくみ：
//     層ごとに、カメラを中心にした円筒の帯（半径 R）を1本立てる。カメラについて来る（遠景なので動いても位置は変わらない）。
//     横長の画像（360度の 1/k）を一周に k 回くり返して貼る。画像の真ん中を太陽の方位に合わせる。
//     画像の縦横の比はそのまま（1画素の角度を縦横で同じにする）。元の画像の高さ 70% の行が地平線（Gemini の ASSUMPTIONS.md）。
//     地平線より下は少しだけ見せて溶かす（skirt 度）。舞台の建物・島・雲より奥にあるので、深度で隠れる。
//     色は絵のまま使い、今の地平の色に合わせて明るさ・色味を少し寄せ、層ごとに夕もやへ沈める。
//   継ぎ目とマスク（2026-12-16 時点）：
//     L2・L3 は Gemini の修正版（*_loop.png・*_loop_mask.png、左右の端がつながる）を使う。L3 のマスクは端の空の塊を空の色との差で削った。
//     L1・L4・L5 は修正版・マスクが未着。端の 160〜200 画素を反対の端と重ねてぼかしてつなぎ、形は空の色との差から抜いた（暫定）。
//     届いたら textures/ember/{pc,sp}/band_*.webp を差し替えるだけでよい（大きさが変わるなら BAND_LAYERS の w・h も直す）。
//   PC 用とスマホ用の2段：スマホは半分の大きさの画像・円筒の分割を半分・手前寄りの街並み（L2）なし。

export const BAND_SRC_H = 1024;      // 元の画像の高さ（画素）。横はつなぎの分だけ短くなっている
export const BAND_HORIZON = 0.70;    // 元の画像で地平線がある高さ（上から）

/**
 * 層の表。key：画像の名前（band_<key>.webp）。w・h：PC 用の画像の大きさ。v0・v1：元の画像から切り出した高さ（上から）。
 * k：一周に何回くり返すか。R：帯の半径。a：濃さ。fog：夕もやへ沈める割合。skirt：地平線の下に見せる角度（度）。
 * pcOnly：PC だけ。sector：太陽からこの角度（度）の範囲だけ見せる（両はしはぼかす）。dusk：太陽が低いとき差し替える絵。
 */
//   2026-12-16：L4 の雲は、日が沈むと Gemini G44 の E2（日没直後の青紫〜橙の雲）へ移る（L1→L5 と同じ時に）。
export const BAND_LAYERS = [
  { key: 'l4_clouds',  w: 4096, h: 389, v0: 0.38, v1: 0.76, k: 3, R: 8800, a: 0.50, fog: 0.40, skirt: 0.8, order: -39, dusk: 'g44_e2' },
  { key: 'l1_far',     w: 4096, h: 184, v0: 0.55, v1: 0.73, k: 3, R: 8400, a: 0.85, fog: 0.45, skirt: 0.8, order: -38, dusk: 'l5_dusk' },
  { key: 'l3_islands', w: 4096, h: 502, v0: 0.48, v1: 0.97, k: 4, R: 8000, a: 0.90, fog: 0.28, skirt: 1.5, order: -37 },
  { key: 'l2_mid',     w: 4096, h: 348, v0: 0.39, v1: 0.73, k: 4, R: 7600, a: 0.90, fog: 0.22, skirt: 0.8, order: -36, pcOnly: true, sector: [60, 150] },
];
export const BAND_TIERS = { pc: { seg: 64, rows: 6, dir: 'pc' }, sp: { seg: 32, rows: 4, dir: 'sp' } };
const REF_HOR = 0xe4967d;   // 絵の地平の空の色（L1 の地平の少し上の中央値）。今の地平の色との比で色味を寄せる

/** 1画素の角度（ラジアン） */
export function bandPixAngle(L) { return (Math.PI * 2 / L.k) / L.w; }
/** 元の画像の行（上から、画素）→ 仰角（ラジアン） */
export function bandRowElev(L, row) { return (BAND_HORIZON * BAND_SRC_H - row) * bandPixAngle(L); }
/** 帯の上と下の仰角（ラジアン） */
export function bandElevRange(L) {
  const r0 = Math.floor(L.v0 * BAND_SRC_H), r1 = r0 + L.h;
  return [bandRowElev(L, r0), bandRowElev(L, r1)];
}
/** 方位 az（ラジアン）での画像の横の位置（くり返しの中の 0〜1）。太陽の方位で 0.5 */
export function bandU(L, az, sunAz) {
  const u = (az - sunAz) / (Math.PI * 2) * L.k + 0.5;
  return u - Math.floor(u);
}
/** 夕暮れの絵へ差し替える割合（太陽の高さ sunY＝太陽の方向の y） */
export function bandDusk(sunY) { return Math.max(0, Math.min(1, (0.04 - sunY) / 0.08)); }
/** 太陽からの角度 d（度）で、sector の範囲だけ見せる重み */
export function bandSector(sec, d) {
  if (!sec) return 1;
  const s = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return s(sec[0] - 15, sec[0] + 10, d) * (1 - s(sec[1] - 10, sec[1] + 15, d));
}

function loadTex(THREE, url, done) {
  if (typeof Image === 'undefined') return;   // 試験（node）では読まない
  const im = new Image();
  im.onload = () => {
    const t = new THREE.Texture(im);
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;   // 横は一周くり返す
    t.colorSpace = THREE.SRGBColorSpace;   // 絵の色。舞台の色（THREE.Color）と同じ扱いにする
    t.anisotropy = 4;
    t.needsUpdate = true; done(t);
  };
  im.onerror = () => console.warn('[ember] 地平の帯の画像を読めず、無しで続ける:', url);
  im.src = url;
}

const BAND_VS = `attribute float aAz; attribute float aEl; attribute float aV;
varying float vAz; varying float vEl; varying float vV;
void main(){
  vAz=aAz; vEl=aEl; vV=aV;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;

const BAND_FS = `precision highp float;
uniform sampler2D uMap, uMap2; uniform float uAmt, uK, uSunAz, uDusk, uFog, uSkirt, uSecA, uSecB, uHas2;
uniform vec3 uTint, uHaze, uSun;
varying float vAz; varying float vEl; varying float vV;
float ss(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.0,1.0); return t*t*(3.0-2.0*t); }
void main(){
  float u=(vAz-uSunAz)/6.2831853*uK+0.5;
  vec2 uv=vec2(u,1.0-vV);
  vec4 t=texture2D(uMap,uv);
  if(uHas2>0.5){ t=mix(t,texture2D(uMap2,uv),uDusk); }
  float a=t.a*uAmt*ss(-uSkirt,0.0,vEl);
  if(uSecB>0.0){
    float d=abs(mod(vAz-uSunAz+3.14159265,6.2831853)-3.14159265)*57.29578;
    a*=ss(uSecA-15.0,uSecA+10.0,d)*(1.0-ss(uSecB-10.0,uSecB+15.0,d));
  }
  if(a<0.004) discard;
  vec3 col=t.rgb*mix(vec3(1.0),uTint,0.6);
  float d2=abs(mod(vAz-uSunAz+3.14159265,6.2831853)-3.14159265);
  col+=uSun*pow(max(cos(d2),0.0),10.0)*0.12;    // 太陽の側は少し明るく
  col=mix(col,uHaze,uFog*(0.55+0.45*ss(4.0,-0.5,vEl*57.29578)));   // 下のほうほど夕もやに沈める
  gl_FragColor=vec4(col,a);
}`;

/** 円筒の帯の形。中心は原点（mesh をカメラの位置へ置く）。aV：画像の縦の位置（切り出した帯の上 0・下 1） */
function bandGeo(THREE, L, seg, rows) {
  const [eTop, eBot] = bandElevRange(L);
  const n = (seg + 1) * (rows + 1);
  const pos = new Float32Array(n * 3), az = new Float32Array(n), el = new Float32Array(n), vv = new Float32Array(n), idx = [];
  let p = 0;
  for (let j = 0; j <= rows; j++) {
    const f = j / rows, e = eTop + (eBot - eTop) * f, y = Math.tan(e) * L.R;
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * Math.PI * 2;
      pos[p * 3] = Math.cos(a) * L.R; pos[p * 3 + 1] = y; pos[p * 3 + 2] = Math.sin(a) * L.R;
      az[p] = a; el[p] = e; vv[p] = f; p++;
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aAz', new THREE.BufferAttribute(az, 1));
  g.setAttribute('aEl', new THREE.BufferAttribute(el, 1));
  g.setAttribute('aV', new THREE.BufferAttribute(vv, 1));
  g.setIndex(idx);
  return g;
}

/**
 * 帯を作る。opts.pc：PC の画質「高」。返り値の objects を舞台の scene へ入れ、update() を毎フレーム呼ぶ。
 * 画像が読めないあいだ（または読めなかったとき）は、その層を描かない。
 */
export function makeHorizonBands(THREE, opts = {}) {
  const tier = opts.pc ? BAND_TIERS.pc : BAND_TIERS.sp;
  const base = (opts.base || 'textures/ember/') + tier.dir + '/';
  const refHor = new THREE.Color(opts.refHor != null ? opts.refHor : REF_HOR);
  const layers = [];
  for (const L0 of (opts.layers || BAND_LAYERS)) {
    if (L0.pcOnly && !opts.pc) continue;
    // [2026-12-16] 舞台（stage_kit）から使うとき：rf（見える遠さ far に対する割合）で半径を決める
    const L = L0.rf != null ? { ...L0, R: L0.rf * (opts.far || 10000) } : L0;
    const U = {
      uMap: { value: null }, uMap2: { value: null }, uHas2: { value: 0 }, uAmt: { value: 0 }, uK: { value: L.k }, uSunAz: { value: 0 },
      uDusk: { value: 0 }, uFog: { value: L.fog }, uSkirt: { value: L.skirt * Math.PI / 180 },
      uSecA: { value: L.sector ? L.sector[0] : 0 }, uSecB: { value: L.sector ? L.sector[1] : 0 },
      uTint: { value: new THREE.Color(1, 1, 1) }, uHaze: { value: new THREE.Color(0xbe7c7b) }, uSun: { value: new THREE.Color(0xffc890) },
    };
    const m = new THREE.Mesh(bandGeo(THREE, L, tier.seg, tier.rows), new THREE.ShaderMaterial({
      uniforms: U, vertexShader: BAND_VS, fragmentShader: BAND_FS,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    }));
    m.frustumCulled = false; m.renderOrder = L.order; m.visible = false; m.name = (opts.name || 'emberBand_') + L.key;
    const ly = { L, mesh: m, U, ready2: !L.dusk };
    loadTex(THREE, base + 'band_' + L.key + '.webp', t => { U.uMap.value = t; });
    if (L.dusk) loadTex(THREE, base + 'band_' + L.dusk + '.webp', t => { U.uMap2.value = t; U.uHas2.value = 1; });
    layers.push(ly);
  }
  const _tint = new THREE.Color();

  /**
   * camPos：舞台の中のカメラ位置。s：sky_dressing と同じ { amt 0〜1, sunDir, haze, sun, mist 0〜1 }。hor：今の地平の色（無ければ絵のまま）
   */
  function update(dt, camPos, s, hor) {
    const amt = Math.max(0, Math.min(1, s.amt || 0)) * (1 - Math.min(1, s.mist || 0));
    const on = amt > 0.002;
    const sd = s.sunDir, sunAz = Math.atan2(sd.z, sd.x), dusk = bandDusk(sd.y);
    if (hor) {
      _tint.setRGB(hor.r / Math.max(refHor.r, 1e-4), hor.g / Math.max(refHor.g, 1e-4), hor.b / Math.max(refHor.b, 1e-4));
      _tint.r = Math.max(0.3, Math.min(1.4, _tint.r)); _tint.g = Math.max(0.3, Math.min(1.4, _tint.g)); _tint.b = Math.max(0.3, Math.min(1.4, _tint.b));
    } else _tint.setRGB(1, 1, 1);
    for (const ly of layers) {
      ly.mesh.visible = on && !!ly.U.uMap.value;
      if (!ly.mesh.visible) continue;
      ly.mesh.position.copy(camPos);
      const U = ly.U;
      U.uAmt.value = amt * ly.L.a;
      U.uSunAz.value = sunAz;
      U.uDusk.value = dusk;
      U.uTint.value.copy(_tint);
      if (s.haze) U.uHaze.value.copy(s.haze);
      if (s.sun) U.uSun.value.copy(s.sun);
    }
  }

  function dispose() {
    for (const ly of layers) {
      ly.mesh.geometry.dispose(); ly.mesh.material.dispose();
      if (ly.U.uMap.value) ly.U.uMap.value.dispose();
      if (ly.U.uMap2.value) ly.U.uMap2.value.dispose();
    }
  }

  return { objects: layers.map(l => l.mesh), layers, update, dispose };
}
