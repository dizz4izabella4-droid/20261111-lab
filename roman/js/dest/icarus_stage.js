import { makeSkyDressing } from '../ember/sky_dressing.js';   // [2026-12-16] EMBER LINE 夕景の飾り（無料素材）
import { makeHorizonBands } from '../ember/horizon_band.js';   // [2026-12-16] EMBER LINE 地平の帯（Gemini G43）
// [2026-12-13] イカロスの舞台を「そのまま」動かす。本人の言葉「なんで省いたの？そのまま使ってよかったのに」
// 公開中の icarus/index.html を読み、中の原本コード（00-core の共有部分・00a 素材・01 街と空と水と雲・04 光の粒と鳥・04b 浮島）を
// 書き換えずに実行する。描くのは ORBITAL 側（main.js の IcarusPass）。原本の画面効果（ブルーム・光芒・ACES）は ORBITAL の画面効果が受け持つ。
// 原本から変えている所：
//  ・使う部分だけを切り出す（タイトル画面・鳥の翼・音・操作・映像の進行は使わない）
//  ・時刻（空の色）は原本のマニュアル飛行と同じ式で進める（600秒で夕方まで行って戻る）
//  ・PC（opts.pc）のときだけ：質感の異方性 4→16 ほか（下）。スマホは原本のまま
//  ・[2026-12-13] PC だけ さらに（M4 の Mac の目安）：街の範囲 34 区画、映り込みは画面と同じ解像度、雲の層を 5→12 枚に細かく（厚みと濃さは同じ）、
//    光の粒 520→1400・花びら 260→700、浮島の形を細かく（分割 5→12）、環をなめらかに、漂う岩 260→520。
//    これらは見つからなければ黙って飛ばす（原本が変わっても、ワープは失敗させず、画質の上乗せが無くなるだけ）
//  ・[2026-12-13] 破壊：本人の言葉「基本的にオブジェクトは壊れないが、極太レーザーは、なんでも壊す」。
//    原本の blockInfo（街の並び）を包んで、壊れた棟を抜く（見た目も当たり判定も同じ blockInfo から作られるので両方から消える）。
//    浮島・崩れかけた巨大な環・環の遺構・漂う岩も、メッシュを隠し、当たり判定から外す。原本の文字は書き換えない
// [2026-12-13] 本人「映像品質をmacM4レベルまで引き上げていい」：PC（画質「高」）の目安は M4 の Mac で滑らかに動くこと
const PC_RAD = 34;   // 街の見える範囲（区画）。原本 19、前の PC 26
const SRC = new URL('../../../icarus/index.html', import.meta.url);

function cut(s, from, to) {
  const i = s.indexOf(from); if (i < 0) throw new Error('icarus: not found ' + from);
  const j = s.indexOf(to, i + from.length); if (j < 0) throw new Error('icarus: not found ' + to);
  return s.slice(i, j);
}
function swap(s, a, b) { if (s.indexOf(a) < 0) throw new Error('icarus: not found ' + a); return s.split(a).join(b); }
/** 見つからなければ何もしない置き換え（PC の画質の上乗せ用）。pairs をすべて見つけたときだけ置き換える */
function soft(s, pairs) { for (const [a] of pairs) if (s.indexOf(a) < 0) { console.warn('icarus: PC boost skipped (' + a + ')'); return s; } for (const [a, b] of pairs) s = s.split(a).join(b); return s; }
// 壊れた棟を抜く：原本の blockInfo を包む（rebuildCity と当たり判定はこの名前で呼ぶので、両方から消える）。
// DEAD：区画 "i,j" → 壊れた箱の番号のビット（1区画に箱は最大8個）
// [2026-12-16] __VOID：[cx,cz,r] の円の中の区画は棟を出さない（EMBER LINE の大きな雲の中。本人「そこだけビルなども見えない」）
const BREAK_HOOK = `const __bi0=blockInfo;const __DEAD=new Map();let __VOID=null;
blockInfo=function(i,j){if(__VOID){const vx=i*BP-__VOID[0],vz=j*BP-__VOID[1];if(vx*vx+vz*vz<__VOID[2]*__VOID[2])return 0;}const n=__bi0(i,j);const m=__DEAD.get(i+','+j);if(!m||!n)return n;let w=0;
  for(let k=0;k<n;k++){if(m&(1<<k))continue;if(w!==k){for(let q=0;q<8;q++)bbuf[w*8+q]=bbuf[k*8+q];for(let q=0;q<4;q++)sbuf[w*4+q]=sbuf[k*4+q];}w++;}
  return w;};`;

export async function loadIcarusSource(fetchText) {
  const html = fetchText ? await fetchText(SRC) : await (await fetch(SRC)).text();
  const a = html.indexOf('/* ---- 00-core.js ---- */'), z = html.indexOf('/* ---- zz-end.js ---- */');
  if (a < 0 || z < 0) throw new Error('icarus: source markers not found');
  const parts = html.slice(a, z).split(/\/\* ---- ([\w.-]+) ---- \*\/\n/), sec = {};
  for (let k = 1; k < parts.length; k += 2) sec[parts[k]] = parts[k + 1];
  return sec;
}

// [2026-12-16] EMBER LINE 遠景・夕陽の磨き上げ（見本：Drive orbital-relay/gemini_G42 の ChatGPT 版 png と Gemini 版 jpg、各メモの色）。
//   本人「いまのままでも十分なんだけどね。ブラッシュアップ」→ 原本の空はそのまま、上から薄く重ねるだけ。
//   ・uHazeCol/uHazeK：遠くのもや（霧の色）を、見本の紫がかった夕もやへ寄せる。地平線近くの遠い物ほど効く
//   ・uGlowCol/uGlowK：地平線沿いの残照の帯（太陽の方ほど明るい）。見本の桃色〜橙の縁の光
//   どちらも強さ 0 が既定。EMBER LINE が時刻を決めている間だけ icarus_stage の update が値を入れる（第二話イカロスは原本どおり）
const SKY_GRADE_U = 'U.uHazeCol={value:new T.Color(0xbe7c7b)};U.uHazeK={value:0};U.uGlowCol={value:new T.Color(0xf0ab9e)};U.uGlowK={value:0};';
function skyGradeHooks(world) {
  return soft(world, [
    ['uniform vec3 uMistCol;', 'uniform vec3 uMistCol;uniform vec3 uHazeCol;uniform float uHazeK;uniform vec3 uGlowCol;uniform float uGlowK;'],
    ['c+=uSunCol*(pow(s,4.0)*0.12+pow(s,36.0)*0.28+pow(s,260.0)*0.50)*k;',
     'c+=uSunCol*(pow(s,4.0)*0.12+pow(s,36.0)*0.28+pow(s,260.0)*0.50)*k;' +
     'c+=uGlowCol*uGlowK*(0.22+0.78*pow(s,2.2))*exp(-max(h,0.0)*6.0)*smoothstep(-0.10,0.0,h)*0.55;'],
    ['vec3 fc=mix(skyBase(dir),uMistCol,clamp(uMist,0.0,1.0));',
     'vec3 fc=skyBase(dir);fc=mix(fc,uHazeCol,uHazeK*smoothstep(0.15,0.9,f)*(1.0-smoothstep(0.05,0.55,abs(dir.y))));fc=mix(fc,uMistCol,clamp(uMist,0.0,1.0));'],
  ]);
}
// 時刻（原本の映像時刻 ft）ごとの寄せ先。[ft, 天頂, 中ほど, 地平線, 太陽, もや, 残照, 空を寄せる強さ, もやの強さ, 残照の強さ]
//   色は見本 2 組のメモの HEX を平均（ChatGPT 版／Gemini 版）。182 は C2（金色）、200 は C4（浮島）、215 は C3（環の中の夕陽）、
//   226 は C6（帰り・見送り）、254 は C5（上昇・冷たい黄昏）。165 より前（午後）は原本のまま
export const EMBER_GRADE = [
  [165, 0x54709f, 0x98aac7, 0xeec08f, 0xffe6bb, 0xd9b296, 0xf6caa0, 0.00, 0.00, 0.00],
  [182, 0x54709f, 0x98aac7, 0xeec08f, 0xffe6bb, 0xd9b296, 0xf6caa0, 0.35, 0.22, 0.30],
  [200, 0x4e5891, 0xcd7d92, 0xfe8c50, 0xffe7b0, 0xcf8f7d, 0xe8a68c, 0.55, 0.42, 0.55],
  [215, 0x314386, 0xb072a0, 0xfe8a4e, 0xfeeec7, 0xbe7c7b, 0xf0ab9e, 0.62, 0.50, 0.70],
  [226, 0x253776, 0x8e6696, 0xfa9163, 0xfebb7a, 0xbc7e7f, 0xfac093, 0.58, 0.48, 0.60],
  [254, 0x050c27, 0x70488e, 0xff8640, 0xffb866, 0x544068, 0xff8a4a, 0.52, 0.38, 0.50],
];
/** ft の寄せ先を out（THREE.Color 6 つと数 3 つ）へ。表の外は端の値 */
export function sampleEmberGrade(THREE, ft, out) {
  const G = EMBER_GRADE; let i = 0;
  while (i < G.length - 2 && ft >= G[i + 1][0]) i++;
  const A = G[i], B = G[i + 1];
  let u = (ft - A[0]) / (B[0] - A[0]); u = Math.max(0, Math.min(1, u)); u = u * u * (3 - 2 * u);
  const keys = ['zen', 'mid', 'hor', 'sun', 'haze', 'glow'];
  for (let k = 0; k < 6; k++) { out[keys[k]].setHex(A[1 + k]).lerp(out._t.setHex(B[1 + k]), u); }
  out.k = A[7] + (B[7] - A[7]) * u; out.hazeK = A[8] + (B[8] - A[8]) * u; out.glowK = A[9] + (B[9] - A[9]) * u;
  return out;
}

/** 原本のコードを組み立てる（pc：PC用に画質を上げる） */
export function assemble(sec, pc) {
  const core = sec['00-core.js'], game = sec['80-game.js'];
  let assets = sec['00a-assets.js'], world = sec['01-world.js'], fx = sec['04-fx.js'], scen = sec['04b-scenery.js'];
  if (pc) {
    assets = swap(assets, 'Math.min(4,renderer.capabilities.getMaxAnisotropy())', 'Math.min(16,renderer.capabilities.getMaxAnisotropy())');
    world = swap(world, 'const RAD=19', 'const RAD=' + PC_RAD);
    world = world.replace(/const MAXI=(\d+)/, (m, n) => 'const MAXI=' + Math.ceil(+n * (PC_RAD * PC_RAD) / (19 * 19) / 100) * 100);
    // 雲：同じ厚み（48m）と同じ濃さの変わり方を、5枚→12枚で細かく切る。重なる枚数が増えるぶん1枚の濃さを下げる（薄い所の合計が元と同じくらい）
    world = soft(world, [['CLOUD_Y=300,CLOUD_N=5', 'CLOUD_Y=300,CLOUD_N=12'], ['uLY:{value:CLOUD_Y+k*12}', 'uLY:{value:CLOUD_Y+k*48/11}'],
      ['uScale:{value:0.00028+k*0.000035}', 'uScale:{value:0.00028+k*0.000035*4/11}'], ['uCover:{value:0.36+k*0.055}', 'uCover:{value:0.36+k*0.055*4/11}'],
      ['m.position.y=CLOUD_Y+k*12', 'm.position.y=CLOUD_Y+k*48/11'], ['float a=d*0.84;', 'float a=d*0.84*0.46;']]);
    fx = soft(fx, [['const N=520;', 'const N=1400;']]);   // 光の粒
    fx = soft(fx, [['const N=260;', 'const N=700;']]);    // 花びら
    scen = soft(scen, [['new T.IcosahedronGeometry(1,5)', 'new T.IcosahedronGeometry(1,12)']]);   // 浮島の形（面の数 720→3380）
    scen = soft(scen, [['TorusGeometry(RING.R,RING.tube,10,140,5.0)', 'TorusGeometry(RING.R,RING.tube,20,320,5.0)']]);   // 崩れかけた巨大な環をなめらかに
    scen = soft(scen, [['const N=260;', 'const N=520;']]);   // 漂う岩（島と環のまわりの数は同じ。遠くに散らばる岩が増える）
  } else {
    // [2026-12-13] スマホ（と PC の画質「中」以下）：本人「スマホ用の品質も合わせて作ってね」。描く面積は増やさず（雲・映り込み・街の範囲は原本のまま）、
    // 一度作るだけの形だけを細かくする（浮島 720→1620 面、環 10×140→14×220）。毎フレームの重さはほぼ変わらない
    scen = soft(scen, [['new T.IcosahedronGeometry(1,5)', 'new T.IcosahedronGeometry(1,8)']]);
    scen = soft(scen, [['TorusGeometry(RING.R,RING.tube,10,140,5.0)', 'TorusGeometry(RING.R,RING.tube,14,220,5.0)']]);
  }
  world = skyGradeHooks(world);   // [2026-12-16] EMBER LINE の夕景（PC・スマホ共通。強さ 0 のときは原本と同じ絵）
  return [
    'const T=THREE;',
    cut(core, 'const $=', 'const canvas='),
    cut(core, 'const U={', 'const scene='),
    SKY_GRADE_U,
    'const scene=new T.Scene();',
    cut(core, '/* 全画面三角形 */', '/* ---------- ポストプロセス'),
    assets, world, BREAK_HOOK, fx, scen,
    'const P={gradeS:new T.Vector3(),gradeH:new T.Vector3()};const G={ft:0};',
    cut(game, 'const KFR=[', '/* ---------- 飛行ルート'),
    cut(game, 'function applyAtmosphere(){', 'let cloudPuffed'),
    `return {scene,U,FXU,G,KS,ground,deepPlane,groundMat,cloudLayers,rebuildCity,BP,CLOUD_Y,blockInfo,bbuf,sbuf,ISL,COLS,RING,motes,petals,shafts,birds,sceneryUpdate,applyAtmosphere,
      cityAt(){return [cityI,cityJ];},
      blockRaw:__bi0,DEAD:__DEAD,setVoid(v){__VOID=v||null;},
      stoneMat:typeof stoneMat!=='undefined'?stoneMat:null,stoneMatInst:typeof stoneMatInst!=='undefined'?stoneMatInst:null,
      waterMat:typeof waterMat!=='undefined'?waterMat:null,sprayMat:typeof sprayMat!=='undefined'?sprayMat:null};`,
  ].join('\n');
}

// 質感 7 種を無料素材（CC0）に差し替える。色は原本の平均・ばらつきに合わせてある（出典は textures/icarus/CREDITS.md）
//  ・PC（opts.pc）は 2048 画素、それ以外（スマホ・PC の中以下）は 512 画素（原本は 256 前後）
//  ・読めなかった質感は原本のまま
const TEX_FILES = { uIvy: 'ivy', uMoss: 'moss', uStone: 'stone', uFacade: 'facade', uRoof: 'roof', uSoil: 'soil', uSoil2: 'soil2' };
function swapTextures(THREE, renderer, U, pc) {
  const dir = `textures/icarus/${pc ? 'pc' : 'sp'}/`;
  const aniso = Math.min(pc ? 16 : 4, renderer.capabilities.getMaxAnisotropy());
  for (const [k, f] of Object.entries(TEX_FILES)) {
    if (!U[k]) continue;
    const im = new Image();
    im.onload = () => {
      const t = new THREE.Texture(im);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
      U[k].value = t;   // 材質は U の同じ入れ物を共有しているので、ここを替えれば全部に効く
    };
    im.onerror = () => console.warn('[icarus] 質感を読めず原本のまま:', f);
    im.src = dir + f + '.webp';
  }
}

/** 舞台を作る。返り値の update() を毎フレーム、render() を描画のときに呼ぶ */
export async function loadIcarusStage(THREE, renderer, opts = {}) {
  const sec = opts.sec || await loadIcarusSource();
  const W = new Function('THREE', 'renderer', assemble(sec, !!opts.pc))(THREE, renderer);
  const { U, KS, G } = W;
  swapTextures(THREE, renderer, U, !!opts.pc);
  const cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = false;
  // [2026-12-15] 本人「空が見えないのは地球降下後のステージ」「雲薄いバージョンと、雲なしバージョンも見たい」「天井を高く薄く、切れ間から空が見える」：
  // 開発者モードの一時停止メニューから、街の上の雲の天井だけを切り替える（now＝いまのまま／thin＝今の高さで薄く／high＝高く薄く切れ間から空／none＝なし）
  const cloud = { mode: 'now', yOff: 0 };
  for (const m of W.cloudLayers) { m.userData.y0 = m.position.y; m.userData.c0 = m.material.uniforms.uCover.value; }
  const CLOUD_MODES = { now: { y: 0, c: 0 }, thin: { y: 0, c: 0.12 }, high: { y: 500, c: 0.16 }, none: { y: 0, c: 0, off: true } };
  function setCloudMode(mode) {
    const md = CLOUD_MODES[mode] || CLOUD_MODES.now; cloud.mode = CLOUD_MODES[mode] ? mode : 'now'; cloud.yOff = md.y;
    for (const m of W.cloudLayers) {
      m.visible = !md.off; m.position.y = m.userData.y0 + md.y;
      m.material.uniforms.uLY.value = m.userData.y0 + md.y; m.material.uniforms.uCover.value = m.userData.c0 + md.c;
    }
  }
  const reflectCam = new THREE.PerspectiveCamera();
  const reflDiv = opts.pc ? 1 : opts.phone ? 4 : 3;   // 水面の映り込み：PC は画面と同じ解像度（原本 1/3）。[2026-12-13] スマホは 1/4（水面の揺らぎでぼけるので違いはほぼ見えない）
  let reflectRT = null, t = 0, mt = 0, mist = 0;
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3();
  const _retMood = { active: false, seeOff: true, alt: 732, progress: 0, ft: 0 }; // [EMBER G9]
  const _cColdZen = new THREE.Color(0x0c1424), _cColdMid = new THREE.Color(0x223044), _cColdHor = new THREE.Color(0x46586e), _cColdSun = new THREE.Color(0x88a2be), _cSpaceZen = new THREE.Color(0x03060f); // [EMBER G9]
  const brk = makeBreak(THREE, W);
  // [2026-12-16] EMBER LINE 夕景の飾り（無料素材 CC0：夕方の薄雲・地平の遠い雲・低い太陽のまぶしさ）。夕景の寄せ（applyEmberGrade）が効く間だけ見える
  const dress = makeSkyDressing(THREE, { pc: !!opts.pc });
  for (const o of dress.objects) W.scene.add(o);
  // [2026-12-16] 地平の帯（Gemini G43：遠い街並み・雲の壁・浮島など）。飾りと同じ強さで見える
  const bands = makeHorizonBands(THREE, { pc: !!opts.pc });
  for (const o of bands.objects) W.scene.add(o);
  const _ds = { amt: 0, sunDir: null, lit: new THREE.Color(), shade: new THREE.Color(), rim: new THREE.Color(), sun: new THREE.Color(), haze: new THREE.Color(), mist: 0 };
  let rbT = 0;
  // [2026-12-16] 本人「時間設定を調整、エンディングに向けて夕陽となるように時間合わせて」：EMBER LINE が時刻（原本の映像時刻 ft、215＝リングの夕陽）を決める。
  //   null のときは原本マニュアル飛行の進み（10分で一巡）のまま。snap：その時刻へすぐ合わせる（初めの1回）。帰還の setReturnMood は今の時刻から 226 へ寄せる
  let tod = null;
  function setTod(ft, snap) { tod = (ft == null) ? null : ft; if (tod != null && snap) G.ft = tod; }
  /** [EMBER G9] 帰還シネマティック用の光・空のトーン制御（seeOff=true: 暖かい低い太陽 / false: 冷たく暗い黄昏） */
  function setReturnMood(opts) { // [EMBER G9]
    if (!opts || !opts.active) { _retMood.active = false; return; } // [EMBER G9]
    if (!_retMood.active) _retMood.ft = G.ft; // [EMBER G9]
    _retMood.active = true; _retMood.seeOff = !!opts.seeOff; _retMood.alt = opts.alt || 732; _retMood.progress = opts.progress || 0; // [EMBER G9]
  } // [EMBER G9]
  /** [EMBER G9] 現在の太陽方向と空の色を呼び出し側の構造体へコピー（毎フレーム割り当てなし） */
  function getSunState(out) { // [EMBER G9]
    if (!out) return out; // [EMBER G9]
    if (out.dir && U.uSunDir) out.dir.copy(U.uSunDir.value); // [EMBER G9]
    if (out.sunCol && U.uSunCol) out.sunCol.copy(U.uSunCol.value); // [EMBER G9]
    if (out.zen && U.uZen) out.zen.copy(U.uZen.value); // [EMBER G9]
    if (out.hor && U.uHor) out.hor.copy(U.uHor.value); // [EMBER G9]
    if (out.mid && U.uMid) out.mid.copy(U.uMid.value); // [EMBER G9]
    return out; // [EMBER G9]
  } // [EMBER G9]
  // [2026-12-16] EMBER LINE の夕景の寄せ（見本 G42）。時刻を EMBER が決めている間（setTod／帰還の setReturnMood）だけ効く
  const _gr = { zen: new THREE.Color(), mid: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), haze: new THREE.Color(), glow: new THREE.Color(), _t: new THREE.Color(), k: 0, hazeK: 0, glowK: 0 };
  function applyEmberGrade() {
    if (!U.uHazeK) return;   // 原本が変わってつなげなかったときは何もしない
    if (tod == null && !_retMood.active) { U.uHazeK.value = 0; U.uGlowK.value = 0; return; }
    sampleEmberGrade(THREE, G.ft, _gr);
    U.uZen.value.lerp(_gr.zen, _gr.k); U.uMid.value.lerp(_gr.mid, _gr.k); U.uHor.value.lerp(_gr.hor, _gr.k);
    U.uSunCol.value.lerp(_gr.sun, _gr.k * 0.4);   // 太陽の色は街や雲の照り返しにも効くので控えめ
    U.uHazeCol.value.copy(_gr.haze); U.uHazeK.value = _gr.hazeK;
    U.uGlowCol.value.copy(_gr.glow); U.uGlowK.value = _gr.glowK;
  }
  /** [2026-12-16] 夕景の飾りの強さと色。強さは残照の帯（uGlowK）に合わせる。帰還の冷たい黄昏では弱め、宇宙へ上がると消える */
  function updateDress(dt) {
    let dk = 0;
    if (U.uGlowK && (tod != null || _retMood.active)) {
      dk = Math.min(1, U.uGlowK.value / 0.6);
      if (_retMood.active) {
        if (!_retMood.seeOff) dk *= 0.45;
        dk *= 1 - Math.max(0, Math.min(1, (_retMood.alt - 1420) / 860));
      }
    }
    _ds.amt = dk; _ds.sunDir = U.uSunDir.value; _ds.mist = mist;
    if (dk > 0) {
      _ds.lit.copy(U.uGlowCol.value).lerp(U.uSunCol.value, 0.25);
      _ds.shade.copy(U.uMid.value).lerp(U.uHazeCol.value, 0.5);
      _ds.rim.copy(U.uSunCol.value); _ds.sun.copy(U.uSunCol.value); _ds.haze.copy(U.uHazeCol.value);
    }
    dress.update(dt, cam.position, _ds);
    bands.update(dt, cam.position, _ds, U.uHor ? U.uHor.value : null);
  }
  /** dt：秒。camera：ORBITAL のカメラ。base：行き先の原点（ワールド座標）。H：描画の高さ（画素） */
  function update(dt, camera, base, H) {
    t += dt; mt += dt;
    U.uTime.value = t;
    if (_retMood.active) { // [EMBER G9]
      const targetFt = _retMood.seeOff ? 226 : 254; // [EMBER G9]
      _retMood.ft += (targetFt - _retMood.ft) * Math.min(1, dt * 1.4); // [EMBER G9]
      G.ft = _retMood.ft; // [EMBER G9]
    } else if (tod != null) {   // [2026-12-16] EMBER LINE の時刻
      G.ft += (tod - G.ft) * Math.min(1, dt * 2);
    } else { // [EMBER G9]
      G.ft = 135 * (1 - Math.cos(Math.PI * 2 * mt / 600));   // 原本マニュアル飛行の時刻の進み
    } // [EMBER G9]
    W.applyAtmosphere();
    applyEmberGrade();   // [2026-12-16] 見本の夕景へ寄せる（EMBER LINE のときだけ）
    if (_retMood.active) { // [EMBER G9]
      const spaceK = Math.max(0, Math.min(1, (_retMood.alt - 1420) / 860)); // [EMBER G9]
      if (!_retMood.seeOff) { // [EMBER G9]
        U.uZen.value.lerp(_cColdZen, 0.58); U.uMid.value.lerp(_cColdMid, 0.58); U.uHor.value.lerp(_cColdHor, 0.52); // [EMBER G9]
        U.uSunCol.value.lerp(_cColdSun, 0.65).multiplyScalar(0.68); // [EMBER G9]
        U.uFogDen.value *= 1.15; // [EMBER G9]
      } // [EMBER G9]
      if (spaceK > 0) { // [EMBER G9]
        U.uZen.value.lerp(_cSpaceZen, spaceK * 0.92); // [EMBER G9]
        U.uMid.value.lerp(_cSpaceZen, spaceK * 0.65); // [EMBER G9]
        U.uFogDen.value *= (1 - spaceK * 0.55); // [EMBER G9]
      } // [EMBER G9]
    } // [EMBER G9]
    camera.updateMatrixWorld();
    camera.matrixWorld.decompose(_p, _q, _s);
    cam.position.copy(_p).sub(base); cam.quaternion.copy(_q); cam.scale.set(1, 1, 1);
    cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = camera.near; cam.far = camera.far;
    cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    cam.updateMatrix(); cam.updateMatrixWorld(true);
    const x = cam.position.x, y = cam.position.y, z = cam.position.z;
    updateDress(dt);   // [2026-12-16] 夕景の飾り
    // 雲を抜けるとき白いもやに包まれる（原本 updateView）
    const cm = cloud.mode === 'none' ? 0 : Math.exp(-Math.pow((y - (W.CLOUD_Y + cloud.yOff + 26)) / 24, 2));   // [2026-12-15] 開発者モードの雲の切り替えに合わせる
    mist += (cm - mist) * Math.min(1, dt * 3); U.uMist.value = mist * 0.9;
    // 街・雲・水面を自機のまわりへ（原本 update）
    const ci = Math.round(x / W.BP), cj = Math.round(z / W.BP), [pi, pj] = W.cityAt();
    if (ci !== pi || cj !== pj) { W.rebuildCity(ci, cj); brk.dirty = false; rbT = t; }
    else if (brk.dirty && t - rbT > 0.08) { W.rebuildCity(ci, cj); brk.dirty = false; rbT = t; }   // 壊れた棟を見た目から抜く（照射中は 0.08 秒ごと）
    for (const m of W.cloudLayers) { m.position.x = x; m.position.z = z; }
    W.ground.position.x = Math.floor(x / 10) * 10; W.ground.position.z = Math.floor(z / 10) * 10;
    W.deepPlane.position.x = W.ground.position.x; W.deepPlane.position.z = W.ground.position.z;
    // 光の粒・花びら・光の梯子・鳥（原本 updateView）
    W.FXU.uPxScale.value = H / (2 * Math.tan(cam.fov * Math.PI / 360));
    W.motes.material.uniforms.uMote.value = KS.mote;
    W.petals.material.uniforms.uAmt.value = KS.petal;
    W.shafts.material.uniforms.uAmt.value = _retMood.active ? (KS.shaft * (_retMood.seeOff ? 1.25 : 0.35)) : KS.shaft; // [EMBER G9]
    W.shafts.material.uniforms.uTop.value = Math.min(1200, Math.max(520, y + 250));
    W.birds.update(t, x, y, z);
    W.sceneryUpdate();
  }
  /** 水面の映り込みを描いてから、舞台を target へ描く（target の色は残し、深度は消してから） */
  function render(r, target) {
    const w = target ? target.width : r.domElement.width, h = target ? target.height : r.domElement.height;
    const rw = Math.max(2, Math.ceil(w / reflDiv)), rh = Math.max(2, Math.ceil(h / reflDiv));
    if (!reflectRT || reflectRT.width !== rw || reflectRT.height !== rh) {
      if (reflectRT) reflectRT.dispose();
      reflectRT = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false });
    }
    // 原本 renderFrame の映り込み
    const cp = cam.position; cam.getWorldDirection(_d); _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
    reflectCam.position.set(cp.x, -cp.y, cp.z);
    reflectCam.up.set(_u.x, -_u.y, _u.z);
    reflectCam.lookAt(cp.x + _d.x, -cp.y - _d.y, cp.z + _d.z);
    reflectCam.near = cam.near; reflectCam.far = cam.far; reflectCam.fov = cam.fov; reflectCam.aspect = rw / rh;
    reflectCam.updateProjectionMatrix(); reflectCam.updateMatrixWorld(true);
    W.groundMat.uniforms.uReflection.value = reflectRT.texture;
    W.groundMat.uniforms.uReflectVP.value.multiplyMatrices(reflectCam.projectionMatrix, reflectCam.matrixWorldInverse);
    const auto = r.autoClear; r.autoClear = false;
    W.ground.visible = false; W.deepPlane.visible = false; U.uRefl.value = 1;
    r.setRenderTarget(reflectRT); r.clear(true, true, false); r.render(W.scene, reflectCam);
    W.ground.visible = true; W.deepPlane.visible = true; U.uRefl.value = 0;
    r.setRenderTarget(target); r.clearDepth(); r.render(W.scene, cam);
    r.autoClear = auto;
  }
  /** [2026-12-16] 円 [cx,cz,r]（舞台の中の座標）の中の街の棟を消す（見た目・当たり判定とも）。null で元に戻す */
  function setVoid(v) { W.setVoid(v); brk.dirty = true; }
  return { W, update, render, cam, targets: brk.targets, breakBeam: brk.breakBeam, restore: brk.restore, setReturnMood, getSunState, setCloudMode, setVoid, setTod, getTod: () => G.ft, dress, bands }; // [EMBER G9] [2026-12-15 setCloudMode] [2026-12-16 setVoid・setTod]
}

/**
 * [2026-12-13] 極太レーザーだけで壊れる（本人「基本的にオブジェクトは壊れないが、極太レーザーは、なんでも壊す」）。
 * targets：浮島・環・環の遺構（当たり判定の箱 boxes、レーザーの当たりを見る箱 hit、隠すメッシュ objs）。
 * 街の棟は W.DEAD（blockInfo の包み）で抜く。漂う岩は1つずつ大きさ0にする。座標はすべて舞台の中（行き先の原点から）。
 */
function makeBreak(THREE, W) {
  const kids = W.scene.children;
  const near = (o, x, y, z, e) => Math.abs(o.position.x - x) <= e && Math.abs(o.position.y - y) <= e && Math.abs(o.position.z - z) <= e;
  const colBox = (c) => { const h = c.r * 0.75; return [c.x - h, c.y - h, c.z - h, c.x + h, c.y + h, c.z + h]; };
  const used = new Set(), targets = [];
  // 浮島：楕円体を箱3つで近づける（dest/icarus.js の当たり判定と同じ式）＋根の輪の球
  W.ISL.forEach((I, idx) => {
    const ry = (I.H + 0.07 * I.R) / 2 + 2, cy = I.y + 0.07 * I.R - ry + 2, rx = I.R + 2, boxes = [];
    for (const [fx, fy] of [[0.7, 0.7], [0.95, 0.3], [0.42, 0.9]]) boxes.push([I.x - rx * fx, cy - ry * fy, I.z - rx * fx, I.x + rx * fx, cy + ry * fy, I.z + rx * fx]);
    W.COLS.forEach((c, k) => { if (!used.has(k) && Math.abs(c.z - I.z) < 1 && Math.abs(c.x - I.x) <= 90 && c.y < I.y) { used.add(k); boxes.push(colBox(c)); } });
    const objs = kids.filter(o => o.isMesh && !o.isInstancedMesh && (
      (o.material === W.stoneMat && near(o, I.x, I.y, I.z, 0.5)) ||                                         // 島そのもの
      ((o.material === W.waterMat || o.material === W.sprayMat) && Math.hypot(o.position.x - I.x, o.position.z - I.z) <= I.R + 1)));   // 滝としぶき
    targets.push({ kind: 'island', idx, boxes, hit: boxes, objs, c: [I.x, I.y - I.H * 0.3, I.z], size: I.R, dead: false });
  });
  // 崩れかけた巨大な環：輪に沿った箱で当たりを見る（原本も当たり判定は持たないので boxes は空）
  const R = W.RING;
  if (R) {
    // 環（石の輪と光る筋）と遺構（環の左下に垂れる柱）は同じ位置に置かれている。遺構は輪の左下だけにあるので、形の右端で見分ける
    const atR = kids.filter(o => o.isMesh && near(o, R.x, R.y, R.z, 0.5) && o.geometry);
    const right = (o) => { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); return o.geometry.boundingBox.max.x; };
    const ring = atR.filter(o => right(o) > R.R * 0.5), ruin = atR.filter(o => right(o) <= R.R * 0.5 && o.material === W.stoneMat);
    const hit = [];
    for (let k = 0; k <= 30; k++) { const a = -0.6 + 5.0 * k / 30, x = R.x + Math.cos(a) * R.R, y = R.y + Math.sin(a) * R.R, h = R.tube + 4; hit.push([x - h, y - h, R.z - h, x + h, y + h, R.z + h]); }
    targets.push({ kind: 'ring', boxes: [], hit, objs: ring, c: [R.x, R.y, R.z], size: R.R, dead: false });
    const rb = []; W.COLS.forEach((c, k) => { if (!used.has(k)) { used.add(k); rb.push(colBox(c)); } });   // 残りの球は環の遺構（柱とまぐさ）
    targets.push({ kind: 'ruin', boxes: rb, hit: rb, objs: ruin, c: [R.x, R.y - R.R - 40, R.z], size: 60, dead: false });
  }
  // 漂う岩（1つのインスタンスメッシュ）
  const rocks = kids.find(o => o.isInstancedMesh && o.material === W.stoneMatInst) || null;
  const rock0 = rocks ? rocks.instanceMatrix.array.slice() : null, rockDead = new Set();
  const isl0 = W.U.uIsl.value.map(v => v.clone());

  const st = { targets, dirty: false };
  const _m = new THREE.Matrix4(), _rp = new THREE.Vector3(), _rq = new THREE.Quaternion(), _rs = new THREE.Vector3();
  /** 区画 i,j の箱 k の外形（傾きを含む）。dest/icarus.js の当たり判定と同じく、水の下から立つ棟は −8m から */
  function blockBox(o) {
    const B = W.bbuf, x0 = B[o], y0 = B[o + 1], z0 = B[o + 2], x1 = B[o + 3], y1 = B[o + 4], z1 = B[o + 5], ex = B[o + 6], ez = B[o + 7];
    return [x0 + Math.min(0, ex), y0 <= 0 ? -8 : y0, z0 + Math.min(0, ez), x1 + Math.max(0, ex), y1, z1 + Math.max(0, ez), y0];
  }
  /**
   * 射線 P（舞台の中の位置）＋D・t（0〜L）、太さ Rmax で壊す。hit(box)：箱に当たれば射線上の距離、外れれば Infinity（呼ぶ側の当たり幅で見る）。
   * 返り値：壊れた物の一覧 { c:[x,y,z] 中心, b:箱, big:大きな物か }
   */
  function breakBeam(P, D, L, Rmax, hit) {
    const out = [];
    // 街：射線が通る区画（高さ −40〜1100m の間だけ）
    let t0 = 0, t1 = L;
    if (Math.abs(D.y) > 1e-6) {
      const ta = (-40 - P.y) / D.y, tb = (1100 - P.y) / D.y;
      t0 = Math.max(0, Math.min(ta, tb)); t1 = Math.min(L, Math.max(ta, tb));
    } else if (P.y < -40 || P.y > 1100) t1 = -1;
    const BP = W.BP, rr = Rmax + 110, cells = new Set();
    for (let t = t0; t <= t1 + 1e-3; t += 40) {
      const x = P.x + D.x * t, z = P.z + D.z * t;
      for (let i = Math.floor((x - rr) / BP); i <= Math.ceil((x + rr) / BP); i++)
        for (let j = Math.floor((z - rr) / BP); j <= Math.ceil((z + rr) / BP); j++) cells.add(i * 100003 + j);
    }
    for (const key of cells) {
      const j = ((key % 100003) + 100003 + 50001) % 100003 - 50001, i = Math.round((key - j) / 100003);
      const n = W.blockRaw(i, j); if (!n) continue;
      const id = i + ',' + j; let m = W.DEAD.get(id) || 0; const m0 = m;
      const bx = []; for (let k = 0; k < n; k++) bx.push(blockBox(k * 8));
      for (let k = 0; k < n; k++) if (!(m & (1 << k)) && hit(bx[k]) < Infinity) m |= 1 << k;
      if (m === m0) continue;
      // 壊れた箱の上に載っている箱（段状ビルの上の階・給水タンク・アンテナ・二棟に渡った床）も一緒に崩れる
      for (let more = true; more;) {
        more = false;
        for (let k = 0; k < n; k++) {
          if (m & (1 << k)) continue; const a = bx[k]; if (!(a[6] > 0.5)) continue;
          for (let q = 0; q < n; q++) {
            if (!(m & (1 << q))) continue; const b = bx[q];
            if (a[6] >= b[6] + 0.5 && a[0] < b[3] && a[3] > b[0] && a[2] < b[5] && a[5] > b[2]) { m |= 1 << k; more = true; break; }
          }
        }
      }
      W.DEAD.set(id, m); st.dirty = true;
      for (let k = 0; k < n; k++) if ((m & (1 << k)) && !(m0 & (1 << k))) { const b = bx[k]; out.push({ c: [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], b: b.slice(0, 6), big: false }); }
    }
    // 浮島・環・遺構
    for (const T of targets) {
      if (T.dead) continue;
      let h = false; for (const b of T.hit) if (hit(b) < Infinity) { h = true; break; }
      if (!h) continue;
      T.dead = true; for (const o of T.objs) o.visible = false;
      if (T.kind === 'island') W.U.uIsl.value[T.idx].set(0, -1e5, 0, 1);   // 街と雲に落ちる島の影も消す
      out.push({ c: T.c.slice(), b: T.hit[0].slice(), big: true, size: T.size, parts: T.hit });
    }
    // 漂う岩
    if (rocks) {
      const A = rocks.instanceMatrix.array; let ch = false;
      for (let k = 0; k < rocks.count; k++) {
        if (rockDead.has(k)) continue;
        _m.fromArray(A, k * 16); _m.decompose(_rp, _rq, _rs); const h = Math.max(_rs.x, _rs.y, _rs.z);
        const b = [_rp.x - h, _rp.y - h, _rp.z - h, _rp.x + h, _rp.y + h, _rp.z + h];
        if (hit(b) === Infinity) continue;
        rockDead.add(k); _m.makeScale(0, 0, 0); _m.toArray(A, k * 16); ch = true;
        out.push({ c: [_rp.x, _rp.y, _rp.z], b, big: false });
      }
      if (ch) rocks.instanceMatrix.needsUpdate = true;
    }
    return out;
  }
  /** 出撃し直したら元へ戻す */
  function restore() {
    W.DEAD.clear(); st.dirty = true;
    for (const T of targets) { T.dead = false; for (const o of T.objs) o.visible = true; if (T.kind === 'island') W.U.uIsl.value[T.idx].copy(isl0[T.idx]); }
    if (rocks && rockDead.size) { rocks.instanceMatrix.array.set(rock0); rocks.instanceMatrix.needsUpdate = true; rockDead.clear(); }
  }
  st.breakBeam = breakBeam; st.restore = restore;
  return st;
}
