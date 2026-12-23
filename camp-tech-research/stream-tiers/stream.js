// 区画の読み込み係。方式（MODES）の違いはすべてここに閉じ込める。
import * as THREE from 'three';
import { L, N, interval, NEAR_SHOW, MID_SHOW, GX, GS, MX, MS, groundIndex, unpack, buildNear, buildMid } from './world.js';

export const MODES = {
  all:    { name: '最初に全部',         eager: true },
  onsite: { name: 'その場で読む' },
  ahead:  { name: '先読み',             ahead: true },
  staged: { name: '先読み＋段階的',     ahead: true, staged: true },
  full:   { name: '先読み＋段階的＋解放', ahead: true, staged: true, release: true },
};
export const TUNE = {
  lead: 2.37,                   // 進む向きの先読み距離 = NEAR_SHOW + 速さ×lead（m）＝見せ始める lead 秒前に読み始める
  back: 34, hyst: 12,           // 後ろに残す距離、解放をためらう幅（m）
  midAhead: 118, midDrop: 140,  // 「中」の読み込み／解放
  msPerFrame: 3, bytesPerFrame: 1.5 * 1048576, urgent: 12, // 1フレームの持ち分。urgent m 以内は3倍
  pool: 5, lazy: true,          // 近の器の数（＝近のメモリ上限）。lazy: 器が足りなくなるまで中身を捨てない
  maxFetch: 3, fade: 0.55,      // 同時通信数、近中の溶け込み（秒）
};

// 近と中（中と遠）を、同じ網点の表と裏で描き分ける。重ね描きにも穴にもならない。
const DITHER = `float hh=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));`;
function tierMaterial(opt, uni) {
  const { grass, ...rest } = opt, m = new THREE.MeshLambertMaterial(rest);
  m.onBeforeCompile = (s) => {
    s.uniforms.uIn = uni.uIn; s.uniforms.uOut = uni.uOut; s.uniforms.uTint = uni.uTint; s.uniforms.uCam = uni.uCam;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uCam;');
    if (grass) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 gp=instanceMatrix[3].xz-uCam.xz; float gd=length(gp); transformed*=1.-smoothstep(15.,27.,gd); }`);
    if (grass) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); // 葉の裏も上向きの光で
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uIn,uOut; uniform vec4 uTint;')
      .replace('void main() {', `void main() { ${DITHER} if(hh>=uIn||hh<uOut) discard;`)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,uTint.rgb,uTint.a);');
  };
  m.customProgramCacheKey = () => 'tier' + (grass ? 'g' : '');
  return m;
}
const TINT = { near: [0.95, 0.35, 0.2], mid: [0.95, 0.8, 0.15], far: [0.2, 0.45, 0.95] };

function tuft() { // 草1株：葉5枚
  const p = [], n = [], x = [];
  for (let k = 0; k < 5; k++) { const a = k * 1.257, r = 0.05, bx = Math.cos(a) * r, bz = Math.sin(a) * r, w = 0.013, tx = Math.cos(a) * 0.17, tz = Math.sin(a) * 0.17, o = k * 5; const sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    p.push(bx - sx, 0, bz - sz, bx + sx, 0, bz + sz, bx + tx * .4 - sx * .8, .22, bz + tz * .4 - sz * .8, bx + tx * .4 + sx * .8, .22, bz + tz * .4 + sz * .8, bx + tx, .4 + .06 * (k % 3), bz + tz); for (let q = 0; q < 5; q++) n.push(0, 1, 0); x.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(x); return g;
}

export function createStream({ renderer, scene, caps, source, mode, tint, texSkip = 0, grassScale = 1, log = () => {}, tune = {}, workerUrl }) {
  const M = MODES[mode], T = { ...TUNE, ...tune }, gl = renderer.getContext();
  const camU = { value: new THREE.Vector3() };
  const TEX = 2048 >> texSkip, LV = Math.log2(TEX) + 1;
  const nIdx = new THREE.BufferAttribute(groundIndex(GX, GS), 1), mIdx = new THREE.BufferAttribute(groundIndex(MX, MS), 1);
  const tuftG = tuft(), blank = new THREE.DataTexture(new Uint8Array([120, 110, 70, 255]), 1, 1); blank.needsUpdate = true;
  const stat = { fetched: 0, bytes: 0, loads: 0, drops: 0, cancels: 0, fails: 0, late: 0, uploadedBytes: 0, slots: 0, readyMs: [] };
  const uni = (tier) => ({ uIn: { value: 0 }, uOut: { value: 0 }, uTint: { value: new THREE.Vector4(...TINT[tier], 0) }, uCam: camU });
  const tiers = [], mkU = (t) => { const u = uni(t); tiers.push(u); return u; };
  const ch = Array.from({ length: N }, (_, i) => ({ i, near: null, mid: null, far: null, wN: 0, wM: 0, wasNear: false, retryAt: 0, tries: 0 }));
  let s = 0, v = 0, dir = 1, now = 0, active = 0, worker = null, seq = 0; const calls = new Map();
  if (M.staged) { worker = new Worker(workerUrl, String(workerUrl).startsWith('blob:') ? {} : { type: 'module' }); worker.onerror = (e) => { for (const [, c] of calls) c[1](new Error('裏方の処理が動きません')); calls.clear(); log('worker-error', { msg: String(e.message || '') }); }; worker.onmessage = (e) => { const c = calls.get(e.data.id); calls.delete(e.data.id); e.data.err ? c?.[1](new Error(e.data.err)) : c?.[0](e.data); }; }
  const ask = (msg, tr) => new Promise((a, b) => { const id = ++seq; calls.set(id, [a, b]); worker.postMessage({ id, ...msg }, tr); });

  /* ---------- 器（近の1区画ぶんの GPU 置き場） ---------- */
  const free = []; const allSlots = [];
  function attr(g, name, arr, n, norm) { const a = new THREE.BufferAttribute(arr, n, norm); a.setUsage(M.staged ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage); name === 'index' ? g.setIndex(a) : g.setAttribute(name, a); return a; }
  function addNear(slot, scene) { for (const m of slot.meshes) { m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m); } }
  function meshes(o, u, tex) {
    const st = new THREE.Mesh(o.sg, tierMaterial({ vertexColors: true }, u)), gr = new THREE.Mesh(o.gg, tierMaterial({ map: tex }, u));
    const list = [gr, st];
    if (o.count !== undefined) { const f = new THREE.InstancedMesh(tuftG, tierMaterial({ side: THREE.DoubleSide, grass: true }, u), 1); f.instanceMatrix.dispose?.(); f.instanceMatrix = o.im; f.instanceColor = o.ic; f.count = o.count; list.push(f); }
    return list;
  }
  function makeSlot() { // 最大の区画が入る大きさで一度だけ確保し、以後は中身だけ書き換える
    const sg = new THREE.BufferGeometry(), gg = new THREE.BufferGeometry(), nv = caps.verts, gv = (GX + 1) * (GS + 1), ng = caps.grass;
    const a = { pos: attr(sg, 'position', new Float32Array(nv * 3), 3), nor: attr(sg, 'normal', new Int8Array(nv * 4), 4, true), col: attr(sg, 'color', new Uint8Array(nv * 4), 4, true), idx: attr(sg, 'index', new Uint32Array(caps.index), 1),
      gpos: attr(gg, 'position', new Float32Array(gv * 3), 3), gnor: attr(gg, 'normal', new Int8Array(gv * 4), 4, true), guv: attr(gg, 'uv', new Float32Array(gv * 2), 2) };
    gg.setIndex(nIdx);
    const im = new THREE.InstancedBufferAttribute(new Float32Array(ng * 16), 16), ic = new THREE.InstancedBufferAttribute(new Float32Array(ng * 3), 3); im.setUsage(THREE.DynamicDrawUsage); ic.setUsage(THREE.DynamicDrawUsage); a.gmat = im; a.gcol = ic;
    // 絵は raw GL で器だけ作り、行ごとに流し込む（three の公開 API には「少しずつ送る」口がないため）
    const tex = new THREE.Texture(), h = gl.createTexture(); renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, h);
    gl.texStorage2D(gl.TEXTURE_2D, LV, gl.SRGB8_ALPHA8, TEX, TEX);
    for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q);
    const an = renderer.extensions.get('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, renderer.capabilities.getMaxAnisotropy()));
    tex.colorSpace = THREE.SRGBColorSpace; const p = renderer.properties.get(tex); p.__webglTexture = h; p.__webglInit = true;
    const u = mkU('near'), slot = { u, a, sg, gg, tex, h, meshes: meshes({ sg, gg, im, ic, count: 0 }, u, tex) };
    sg.setDrawRange(0, 0); gg.setDrawRange(0, 0); addNear(slot, scene); allSlots.push(slot); stat.slots = allSlots.length; return slot;
  }

  /* ---------- 通信 ---------- */
  const queue = [];
  async function pull(names, sig) {
    const out = []; for (const n of names) { const b = await source(n, sig); stat.bytes += b.byteLength; stat.fetched++; out.push(b); } return out;
  }
  const gunzip = (b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

  /* ---------- 近 ---------- */
  function startNear(c) { c.near = { st: 'queued', ac: new AbortController(), t0: performance.now(), tasks: null }; queue.push(c); pumpFetch(); }
  function pumpFetch() {
    queue.sort((a, b) => interval(a.i, s) - interval(b.i, s) || (b.i - a.i) * -dir);
    while (active < T.maxFetch && queue.length) { const c = queue.shift(); if (c.near?.st !== 'queued') continue; active++; loadNear(c, c.near).finally(() => { active--; pumpFetch(); }); }
  }
  async function loadNear(c, j) {
    try {
      j.st = 'fetch'; const [bin, img] = await pull([`near-${c.i}.bin`, `near-tex-${c.i}.webp`], j.ac.signal);
      if (c.near !== j) return;
      j.st = 'build';
      if (M.staged) {
        const r = await ask({ kind: 'near', bin, img, skip: texSkip }, [bin, img]); if (c.near !== j) return;
        j.data = r; j.st = 'wait'; // 器が空くのを待つ
      } else {
        const raw = await gunzip(bin); const im = new Image(); im.src = URL.createObjectURL(new Blob([img], { type: 'image/webp' })); await new Promise((a, b) => { im.onload = a; im.onerror = () => b(new Error('絵を開けません')); });
        URL.revokeObjectURL(im.src); if (c.near !== j) return;
        const t0 = performance.now(), d = buildNear(raw); // 主スレッドで一度に組む（よくある作り）
        const sg = new THREE.BufferGeometry(), gg = new THREE.BufferGeometry();
        attr(sg, 'position', d.pos, 3); attr(sg, 'normal', d.nor, 4, true); attr(sg, 'color', d.col, 4, true); attr(sg, 'index', d.idx, 1);
        attr(gg, 'position', d.gpos, 3); attr(gg, 'normal', d.gnor, 4, true); attr(gg, 'uv', d.guv, 2); gg.setIndex(nIdx);
        let pic = im; if (texSkip) { pic = document.createElement('canvas'); pic.width = pic.height = TEX; pic.getContext('2d').drawImage(im, 0, 0, TEX, TEX); }
        const tex = new THREE.Texture(pic); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.wrapS = THREE.MirroredRepeatWrapping; tex.anisotropy = 4; tex.needsUpdate = true;
        const u = mkU('near'); j.slot = { u, sg, gg, tex, meshes: meshes({ sg, gg, im: new THREE.InstancedBufferAttribute(d.gmat, 16), ic: new THREE.InstancedBufferAttribute(d.gcol, 3), count: d.grass * grassScale | 0 }, u, tex) };
        j.slot.warm = 1; addNear(j.slot, scene); done(c, j); log('build', { i: c.i, ms: performance.now() - t0 });
      }
    } catch (e) { fail(c, 'near', j, e); }
  }
  function fail(c, k, j, e) {
    if (c[k] !== j) return; c[k] = null; if (e.name === 'AbortError') return;
    stat.fails++; c.tries++; c.retryAt = now + Math.min(8000, 500 * 2 ** c.tries); log('fail', { i: c.i, k, msg: String(e.message) });
  }
  function done(c, j) { j.st = 'ready'; c.tries = 0; stat.loads++; const ms = performance.now() - j.t0; stat.readyMs.push(+ms.toFixed(0)); log('ready', { i: c.i, ms: +ms.toFixed(0) }); }
  // 段階的アップロード：配列は updateRanges、絵は行単位。小さな仕事の列にする
  const PIECE = 262144;
  function plan(c, j) {
    const S = j.slot, d = j.data, q = [];
    for (const k of ['gpos', 'gnor', 'guv', 'pos', 'nor', 'col', 'idx', 'gmat', 'gcol']) { const src = d[k], a = S.a[k], step = Math.floor(PIECE / src.BYTES_PER_ELEMENT / 12) * 12; for (let o = 0; o < src.length; o += step) { const n = Math.min(step, src.length - o); q.push({ b: n * src.BYTES_PER_ELEMENT, f() { a.array.set(src.subarray(o, o + n), o); a.addUpdateRange(o, n); a.needsUpdate = true; } }); } }
    let off = 0; for (let l = 0; l < LV; l++) { const w = TEX >> l, rows = Math.max(1, Math.floor(PIECE / (w * 4))), base = off; for (let y = 0; y < w; y += rows) { const h = Math.min(rows, w - y); q.push({ b: w * h * 4, f() { gl.texSubImage2D(gl.TEXTURE_2D, l, 0, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d.tex, base + y * w * 4); }, tex: true }); } off += w * w * 4; }
    j.tasks = q; j.st = 'upload';
  }
  function bindTex(S) { renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, S.h); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); }
  function pump() {
    if (!M.staged) return 0;
    const t0 = performance.now(), list = ch.filter((c) => c.near?.st === 'wait' || c.near?.st === 'upload').sort((a, b) => interval(a.i, s) - interval(b.i, s));
    let bytes = 0;
    for (const c of list) {
      const j = c.near, k = interval(c.i, s) < T.urgent ? 3 : 1, over = () => bytes >= T.bytesPerFrame * k || performance.now() - t0 >= T.msPerFrame * k;
      if (over()) break;
      if (j.st === 'wait') { if (!free.length) { if (M.release && allSlots.length >= T.pool) continue; free.push(makeSlot()); if (over()) { j.slot = free.pop(); plan(c, j); break; } } j.slot = free.pop(); plan(c, j); }
      let bound = false; while (j.tasks.length && !over()) { const q = j.tasks.shift(); if (q.tex && !bound) { bindTex(j.slot); bound = true; } q.f(); bytes += q.b; }
      if (!j.tasks.length) j.st = 'flush'; else break;
    }
    stat.uploadedBytes += bytes; return bytes;
  }
  function afterRender() {
    for (const c of ch) for (const k of ['near', 'mid', 'far']) if (c[k]?.slot?.warm === 2) c[k].slot.warm = 0; // 実際に1コマ描けたら送信済み // 配列の最後の送信は描画の中で起きるので、1回描いてから見せる
    for (const c of ch) if (c.near?.st === 'flush') { const S = c.near.slot, d = c.near.data; S.sg.setDrawRange(0, d.idx.length); S.gg.setDrawRange(0, nIdx.count); S.meshes[2].count = d.grass * grassScale | 0; c.near.data = null; done(c, c.near); }
  }
  function dropNear(c, why) {
    const j = c.near; if (!j) return; c.near = null;
    if (j.st === 'ready') stat.drops++; else { stat.cancels++; j.ac.abort(); }
    if (j.slot) { const S = j.slot; S.u.uIn.value = 0; S.sg.setDrawRange(0, 0); S.gg.setDrawRange(0, 0); S.meshes[2].count = 0; for (const a of Object.values(S.a)) a.clearUpdateRanges(); free.push(S); }
    j.data = j.tasks = null; log('drop', { i: c.i, why, st: j.st });
  }

  /* ---------- 中・遠（小さいので一括で送る） ---------- */
  async function loadSmall(c, k) {
    const j = (c[k] = { st: 'fetch', ac: new AbortController() });
    try {
      const got = await pull(k === 'mid' ? [`mid-${c.i}.bin`, `mid-tex-${c.i}.webp`] : [`far-${c.i}.bin`], j.ac.signal); if (c[k] !== j) return;
      let d, bmp; if (M.staged && k === 'mid') { const r = await ask({ kind: 'mid', bin: got[0], img: got[1] }, got); d = r; bmp = r.bmp; }
      else { const raw = await gunzip(got[0]); d = k === 'mid' ? buildMid(raw) : unpack(raw); if (k === 'mid') bmp = await createImageBitmap(new Blob([got[1]], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
      if (c[k] !== j) { bmp?.close(); return; }
      const u = mkU(k), sg = new THREE.BufferGeometry(); attr(sg, 'position', d.pos, 3); attr(sg, 'normal', d.nor, 4, true); attr(sg, 'color', d.col, 4, true); attr(sg, 'index', d.idx, 1);
      j.slot = { u, sg };
      if (k === 'mid') { const gg = new THREE.BufferGeometry(); attr(gg, 'position', d.gpos, 3); attr(gg, 'normal', d.gnor, 4, true); attr(gg, 'uv', d.guv, 2); gg.setIndex(mIdx); const tex = new THREE.Texture(bmp); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.wrapS = THREE.MirroredRepeatWrapping; tex.anisotropy = 4; tex.needsUpdate = true; Object.assign(j.slot, { gg, tex, meshes: meshes({ sg, gg }, u, tex) }); }
      else j.slot.meshes = [new THREE.Mesh(sg, tierMaterial({ vertexColors: true }, u))];
      j.slot.warm = 1; addNear(j.slot, scene); j.st = 'ready'; // warm：用意できた直後の1コマだけ、全画素を捨てる状態で描いて GPU へ送り切る
    } catch (e) { fail(c, k, j, e); }
  }
  function dropMid(c) { const j = c.mid; c.mid = null; if (j.st !== 'ready') { j.ac.abort(); return; } const S = j.slot; for (const m of S.meshes) { m.removeFromParent(); m.material.dispose(); } S.sg.dispose(); S.gg.setIndex(null); S.gg.dispose(); S.tex.image?.close?.(); S.tex.dispose(); tiers.splice(tiers.indexOf(S.u), 1); c.wM = 0; }

  /* ---------- 毎フレーム：何が要るかを決める ---------- */
  const reach = () => NEAR_SHOW + Math.abs(v) * T.lead;
  function update(dt, S, V, cam) {
    s = S; v = V; now = performance.now(); if (Math.abs(V) > 0.3) dir = Math.sign(V); camU.value.copy(cam);
    let queued = false;
    for (const c of ch) {
      const d = interval(c.i, s), ahead = (c.i + 0.5) * L > s ? dir > 0 : dir < 0;
      const want = M.eager || (M.ahead ? d < (ahead ? Math.max(NEAR_SHOW + 4, reach()) : T.back) : d <= 0);
      const keep = !M.release || d < Math.max(NEAR_SHOW + 4, reach(), T.back) + T.hyst; // 残す側は向きで変えない（振り向くたびに捨てないため）
      if (c.near && !keep && !(T.lazy && c.near.st === 'ready')) dropNear(c, '離れた'); // 用意済みは器が要るまで残す（器の数＝メモリの上限なので、早く空けても得がない）
      if (!c.near && want && now > c.retryAt) { startNear(c); queued = true; }
      const mw = M.eager || d < (M.ahead ? T.midAhead : MID_SHOW);
      if (c.mid && M.release && d > T.midDrop) dropMid(c); else if (!c.mid && mw && now > c.retryAt) loadSmall(c, 'mid');
      if (!c.far && now > c.retryAt) loadSmall(c, 'far');
    }
    if (M.release && !free.length && allSlots.length >= T.pool) { // 器が足りないとき：急ぎの区画のために一番遠い区画を譲る
      const need = ch.filter((c) => c.near?.st === 'wait').sort((a, b) => interval(a.i, s) - interval(b.i, s))[0], far = ch.filter((c) => c.near?.slot).sort((a, b) => interval(b.i, s) - interval(a.i, s))[0];
      if (need && far && interval(far.i, s) > interval(need.i, s) + 6 && far.wN === 0) dropNear(far, '譲る');
    }
    const bytes = pump();
    // 見せ方：近の用意ができていて、近い区画だけ「近」へ溶かす
    for (const c of ch) {
      const d = interval(c.i, s), nr = c.near?.st === 'ready', mr = c.mid?.st === 'ready', a = dt / T.fade, show = d < NEAR_SHOW;
      if (show && !c.wasNear && !nr) stat.late++; c.wasNear = show;
      const go = (w, t) => w + Math.max(-a, Math.min(a, t - w));
      c.wM = mr ? go(c.wM, d < MID_SHOW || nr && show ? 1 : 0) : 0; c.wN = nr ? go(c.wN, show ? 1 : 0) : 0;
      set(c.near, c.wN, 0); set(c.mid, c.wM, c.wN); set(c.far, 1, Math.max(c.wM, c.wN));
    }
    return bytes;
  }
  function set(j, uin, uout) { const S = j?.slot; if (!S) return; const vis = j.st === 'ready' && uin > uout; S.u.uIn.value = vis ? uin >= 1 ? 2 : uin : 0; S.u.uOut.value = uout; S.u.uTint.value.w = tint.on ? 0.42 : 0;
    // 器は中身を流し込んでいる間も three に「見える」扱いで渡す（描く個数0）＝配列が GPU へ送られる
    const keep = M.staged && j.st !== 'ready' && S.a || S.warm > 0; if (S.warm > 0) S.warm = 2; for (const m of S.meshes) m.visible = vis || !!keep; }

  return {
    mode, M, T, stat, ch, update, afterRender, allSlots,
    // 最初の景色が整ったか
    ready(S) { return ch.every((c) => c.far?.st === 'ready' && (interval(c.i, S) > (M.eager ? 1e9 : MID_SHOW - 1) || c.mid?.st === 'ready') && (interval(c.i, S) > (M.eager ? 1e9 : M.ahead ? NEAR_SHOW - 1 : -1) && interval(c.i, S) > 0 || c.near?.st === 'ready')); },
    progress(S) { const need = ch.filter((c) => M.eager || interval(c.i, S) < NEAR_SHOW); return need.filter((c) => c.near?.st === 'ready').length / need.length; },
    rough(S, within = 6) { return ch.some((c) => interval(c.i, S) < within && c.wN < 0.99); },
    states: () => ch.map((c) => c.wN > 0.5 ? 'near' : c.wM > 0.5 ? 'mid' : 'far').map((t, i) => ({ t, held: ch[i].near?.st || '', mid: !!ch[i].mid })),
    dispose() { worker?.terminate(); for (const c of ch) c.near?.ac.abort(); },
  };
}
