// [2026-12-13] イカロスの舞台を「そのまま」動かす。本人の言葉「なんで省いたの？そのまま使ってよかったのに」
// 公開中の icarus/index.html を読み、中の原本コード（00-core の共有部分・00a 素材・01 街と空と水と雲・04 光の粒と鳥・04b 浮島）を
// 書き換えずに実行する。描くのは ORBITAL 側（main.js の IcarusPass）。原本の画面効果（ブルーム・光芒・ACES）は ORBITAL の画面効果が受け持つ。
// 原本から変えている所：
//  ・使う部分だけを切り出す（タイトル画面・鳥の翼・音・操作・映像の進行は使わない）
//  ・時刻（空の色）は原本のマニュアル飛行と同じ式で進める（600秒で夕方まで行って戻る）
//  ・PC（opts.pc）のときだけ：街の見える範囲 19→26 区画、水面の映り込みを 1/3→1/2 解像度、質感の異方性 4→16。スマホは原本のまま
const SRC = new URL('../../../icarus/index.html', import.meta.url);

function cut(s, from, to) {
  const i = s.indexOf(from); if (i < 0) throw new Error('icarus: not found ' + from);
  const j = s.indexOf(to, i + from.length); if (j < 0) throw new Error('icarus: not found ' + to);
  return s.slice(i, j);
}
function swap(s, a, b) { if (s.indexOf(a) < 0) throw new Error('icarus: not found ' + a); return s.split(a).join(b); }

export async function loadIcarusSource(fetchText) {
  const html = fetchText ? await fetchText(SRC) : await (await fetch(SRC)).text();
  const a = html.indexOf('/* ---- 00-core.js ---- */'), z = html.indexOf('/* ---- zz-end.js ---- */');
  if (a < 0 || z < 0) throw new Error('icarus: source markers not found');
  const parts = html.slice(a, z).split(/\/\* ---- ([\w.-]+) ---- \*\/\n/), sec = {};
  for (let k = 1; k < parts.length; k += 2) sec[parts[k]] = parts[k + 1];
  return sec;
}

/** 原本のコードを組み立てる（pc：PC用に画質を上げる） */
export function assemble(sec, pc) {
  const core = sec['00-core.js'], game = sec['80-game.js'];
  let assets = sec['00a-assets.js'], world = sec['01-world.js'];
  if (pc) {
    assets = swap(assets, 'Math.min(4,renderer.capabilities.getMaxAnisotropy())', 'Math.min(16,renderer.capabilities.getMaxAnisotropy())');
    world = swap(world, 'const RAD=19', 'const RAD=26');
    world = world.replace(/const MAXI=(\d+)/, (m, n) => 'const MAXI=' + Math.ceil(+n * (26 * 26) / (19 * 19) / 100) * 100);
  }
  return [
    'const T=THREE;',
    cut(core, 'const $=', 'const canvas='),
    cut(core, 'const U={', 'const scene='),
    'const scene=new T.Scene();',
    cut(core, '/* 全画面三角形 */', '/* ---------- ポストプロセス'),
    assets, world, sec['04-fx.js'], sec['04b-scenery.js'],
    'const P={gradeS:new T.Vector3(),gradeH:new T.Vector3()};const G={ft:0};',
    cut(game, 'const KFR=[', '/* ---------- 飛行ルート'),
    cut(game, 'function applyAtmosphere(){', 'let cloudPuffed'),
    `return {scene,U,FXU,G,KS,ground,deepPlane,groundMat,cloudLayers,rebuildCity,BP,CLOUD_Y,blockInfo,bbuf,sbuf,ISL,COLS,RING,motes,petals,shafts,birds,sceneryUpdate,applyAtmosphere,
      cityAt(){return [cityI,cityJ];}};`,
  ].join('\n');
}

/** 舞台を作る。返り値の update() を毎フレーム、render() を描画のときに呼ぶ */
export async function loadIcarusStage(THREE, renderer, opts = {}) {
  const sec = opts.sec || await loadIcarusSource();
  const W = new Function('THREE', 'renderer', assemble(sec, !!opts.pc))(THREE, renderer);
  const { U, KS, G } = W;
  const cam = new THREE.PerspectiveCamera(); cam.matrixAutoUpdate = false;
  const reflectCam = new THREE.PerspectiveCamera();
  const reflDiv = opts.pc ? 2 : 3;
  let reflectRT = null, t = 0, mt = 0, mist = 0;
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3();
  /** dt：秒。camera：ORBITAL のカメラ。base：行き先の原点（ワールド座標）。H：描画の高さ（画素） */
  function update(dt, camera, base, H) {
    t += dt; mt += dt;
    U.uTime.value = t;
    G.ft = 135 * (1 - Math.cos(Math.PI * 2 * mt / 600));   // 原本マニュアル飛行の時刻の進み
    W.applyAtmosphere();
    camera.updateMatrixWorld();
    camera.matrixWorld.decompose(_p, _q, _s);
    cam.position.copy(_p).sub(base); cam.quaternion.copy(_q); cam.scale.set(1, 1, 1);
    cam.fov = camera.fov; cam.aspect = camera.aspect; cam.near = camera.near; cam.far = camera.far;
    cam.projectionMatrix.copy(camera.projectionMatrix); cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    cam.updateMatrix(); cam.updateMatrixWorld(true);
    const x = cam.position.x, y = cam.position.y, z = cam.position.z;
    // 雲を抜けるとき白いもやに包まれる（原本 updateView）
    const cm = Math.exp(-Math.pow((y - (W.CLOUD_Y + 26)) / 24, 2));
    mist += (cm - mist) * Math.min(1, dt * 3); U.uMist.value = mist * 0.9;
    // 街・雲・水面を自機のまわりへ（原本 update）
    const ci = Math.round(x / W.BP), cj = Math.round(z / W.BP), [pi, pj] = W.cityAt();
    if (ci !== pi || cj !== pj) W.rebuildCity(ci, cj);
    for (const m of W.cloudLayers) { m.position.x = x; m.position.z = z; }
    W.ground.position.x = Math.floor(x / 10) * 10; W.ground.position.z = Math.floor(z / 10) * 10;
    W.deepPlane.position.x = W.ground.position.x; W.deepPlane.position.z = W.ground.position.z;
    // 光の粒・花びら・光の梯子・鳥（原本 updateView）
    W.FXU.uPxScale.value = H / (2 * Math.tan(cam.fov * Math.PI / 360));
    W.motes.material.uniforms.uMote.value = KS.mote;
    W.petals.material.uniforms.uAmt.value = KS.petal;
    W.shafts.material.uniforms.uAmt.value = KS.shaft;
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
  return { W, update, render, cam };
}
