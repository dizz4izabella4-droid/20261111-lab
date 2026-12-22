// 旅プレイヤー（ブラウザ側の配線）。renderer・camera・入力・音はここで一度だけ作る。
import * as THREE from 'three';
import { createTravel, createAudioDirector } from './travel-core.js';
import { stageStatus, saveStage, deleteStage } from './offline.js';

const $ = (id) => document.getElementById(id);
const base = new URL('./', import.meta.url);
const resolveUrl = (u) => new URL(u, base).href;
const params = new URLSearchParams(location.search);
const logLines = [];
const log = (o) => { o.t = Math.round(performance.now()); logLines.push(o); if (logLines.length > 400) logLines.shift(); renderLog(); };
const message = (text, kind) => { const m = $('msg'); m.textContent = text; m.dataset.kind = kind || ''; m.hidden = !text; };

/* ---------- 目録 ---------- */
let manifest;
try {
  const r = await fetch(resolveUrl('stages/manifest.json'));
  if (!r.ok) throw new Error(r.status);
  manifest = await r.json();
} catch {
  manifest = { version: 'none', stages: {} };
  message('目録を読めませんでした。待合所で待機します。通信が戻ったら再読み込みしてください。', 'error');
}

/* ---------- 一度だけ作るもの ---------- */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(window.FantasyControls ? FantasyControls.pixelRatio(2) : Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 400);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const audio = createAudioDirector({
  createContext: () => new (window.AudioContext || window.webkitAudioContext)(),
  fetchArrayBuffer: (url, signal) => fetch(url, { signal }).then((r) => { if (!r.ok) throw new Error('BGM ' + r.status); return r.arrayBuffer(); }),
  storage: localStorage,
  log,
});

const urlFor = (s) => {
  const p = new URLSearchParams(location.search);
  p.set('stage', s.stage);
  return '?' + p.toString() + '#' + encodeURIComponent(s.entry || 'start');
};
const hist = {
  push: (s) => history.pushState(s, '', urlFor(s)),
  replace: (s) => history.replaceState(s, '', urlFor(s)),
};

function explainFailure(id, e) {
  const title = manifest.stages[id]?.title || id;
  if (!manifest.stages[id]) return `「${id}」という行き先は目録にありません。今いる場所に留まります。`;
  if (!navigator.onLine || /fetch|import|network|load/i.test(String(e?.message))) {
    return navigator.onLine
      ? `「${title}」を読み込めませんでした（${e?.message || e}）。今いる場所に戻りました。`
      : `「${title}」はこの端末に保存されていないため、オフラインでは行けません。今いる場所に戻りました。`;
  }
  return `「${title}」に行けませんでした（${e?.message || e}）。今いる場所に戻りました。`;
}

const travel = createTravel({
  THREE, renderer, scene, camera, manifest, audio, history: hist, log, message, resolveUrl, explainFailure,
  now: () => performance.now(),
  loadModule: (url) => import(url),
  yieldFrame: () => new Promise((r) => requestAnimationFrame(() => r())),
  loadTimeout: Number(params.get('timeout')) || 10000,
});

/* ---------- 入力（キーボード・マウス＋共通のタッチ／コントローラー） ---------- */
const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,textarea,select')) return;
  if (e.code === 'KeyB' && !e.repeat) { toggleBgm(); return; }
  keys.add(e.code); audio.unlock();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
let drag = null, mdx = 0, mdy = 0;
canvas.addEventListener('pointerdown', (e) => { audio.unlock(); if (e.pointerType === 'mouse') { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => { if (drag) { mdx += e.clientX - drag[0]; mdy += e.clientY - drag[1]; drag = [e.clientX, e.clientY]; } });
canvas.addEventListener('pointerup', () => { drag = null; });
document.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
function readInput(dt) {
  const k = (a, b) => Number(keys.has(a) || keys.has(b));
  const pad = window.FantasyControls ? FantasyControls.read(canvas, dt) : { x: 0, z: 0, lookX: 0, lookY: 0 };
  const x = Math.max(-1, Math.min(1, k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + pad.x));
  const z = Math.max(-1, Math.min(1, k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + pad.z));
  const r = { x, z, lookX: mdx + pad.lookX, lookY: mdy + pad.lookY, run: keys.has('ShiftLeft') || keys.has('ShiftRight') };
  mdx = mdy = 0;
  return r;
}

/* ---------- BGM ---------- */
function toggleBgm() { audio.toggle(); renderHud(); }
$('bgm').addEventListener('click', (e) => { e.stopPropagation(); toggleBgm(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { audio.suspend(); keys.clear(); } else audio.resume(); });

/* ---------- 履歴：戻る・進む ---------- */
addEventListener('popstate', (e) => {
  const s = e.state || { stage: new URLSearchParams(location.search).get('stage') || 'meadow', entry: decodeURIComponent(location.hash.slice(1)) || 'start' };
  if (s.stage === travel.current?.id) return;
  travel.go(s.stage, s.entry, true, s.pose);
});

/* ---------- オフライン ---------- */
const offEnv = { caches: window.caches, fetch: (...a) => fetch(...a), crypto: window.crypto, Response, resolveUrl };
let swState = 'なし';
if ('serviceWorker' in navigator && isSecureContext && !params.has('nosw')) {
  navigator.serviceWorker.register(resolveUrl('sw.js'), { scope: resolveUrl('./'), type: 'classic' })
    .then((reg) => {
      swState = navigator.serviceWorker.controller ? '有効' : '準備中（次の読み込みから）';
      reg.addEventListener('updatefound', () => { swState = '更新を準備中'; renderHud(); });
      navigator.serviceWorker.addEventListener('controllerchange', () => { swState = '有効'; renderHud(); });
      renderHud();
    })
    .catch((e) => { swState = '登録失敗：' + e.message; renderHud(); });
} else swState = isSecureContext ? '使用しない' : 'https か localhost が必要';

async function renderOffline() {
  const box = $('offline');
  if (!window.caches) { box.textContent = 'この環境では保存できません（https か localhost が必要）'; return; }
  const rows = [];
  for (const [id, info] of Object.entries(manifest.stages)) {
    if (info.test) continue;
    const st = await stageStatus(offEnv, manifest, id);
    const mb = (info.files.reduce((a, f) => a + f.bytes, 0) / 1048576).toFixed(1);
    const label = st.state === 'saved' ? '保存済み' : st.state === 'old' ? '古い版を保存中' : '未保存';
    rows.push(`<div class="row"><span>${info.title}（${mb}MB）：<b>${label}</b></span>` +
      (st.state === 'saved' ? `<button data-del="${id}">削除</button>` : `<button data-save="${id}">この場所を保存</button>`) + '</div>');
  }
  let est = '';
  try { const e = await navigator.storage?.estimate?.(); if (e) est = `使用 ${(e.usage / 1048576).toFixed(1)}MB／目安上限 ${(e.quota / 1048576 / 1024).toFixed(1)}GB（保存が残り続ける保証はありません）`; } catch {}
  box.innerHTML = rows.join('') + `<div class="small">${navigator.onLine ? 'オンライン' : 'オフライン'}・SW：${swState}<br>${est}</div>`;
}
$('offline').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  e.stopPropagation();
  b.disabled = true;
  try {
    if (b.dataset.save) {
      await saveStage(offEnv, manifest, b.dataset.save, (i, n) => { b.textContent = `保存中 ${i}/${n}`; });
      log({ type: 'saved', id: b.dataset.save });
    } else if (b.dataset.del) {
      await deleteStage(offEnv, b.dataset.del);
      log({ type: 'deleted', id: b.dataset.del });
    }
  } catch (err) { message('保存できませんでした：' + err.message + '（途中までのデータは残していません）', 'error'); }
  renderOffline();
});
addEventListener('online', renderOffline); addEventListener('offline', renderOffline);

/* ---------- 表示と計測 ---------- */
const frames = [];
let lastSwapCount = 0;
function pct(a, p) { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }
function renderHud() {
  const m = renderer.info.memory, mem = performance.memory;
  $('bgm').textContent = audio.state === 'off' ? 'BGM：オフ' : audio.state === 'running' ? 'BGM：オン' : 'BGM：開始待ち';
  $('bgm').setAttribute('aria-pressed', String(audio.wanted));
  $('where').textContent = travel.current ? travel.current.stage.title : '…';
  $('hud').textContent = [
    `フレーム 中央値 ${pct(frames, 0.5).toFixed(1)}ms ／ p95 ${pct(frames, 0.95).toFixed(1)} ／ 最大 ${Math.max(0, ...frames).toFixed(1)}（直近${frames.length}枚）`,
    `GPU上の形 ${m.geometries} ／ テクスチャ ${m.textures} ／ シェーダー ${renderer.info.programs?.length ?? '?'} ／ 描画回数 ${renderer.info.render.calls}`,
    mem ? `JSヒープ ${(mem.usedJSHeapSize / 1048576).toFixed(1)}MB（Chromeのみ）` : 'JSヒープ：このブラウザでは測れません',
    `先読み中：${[...travel.pending.values()].map((j) => j.id + ':' + j.status).join(', ') || 'なし'} ／ BGM 再生中の声 ${audio.voiceCount}`,
    `移動 ${travel.stats.transitions.length}回 ／ 失敗 ${travel.stats.failures.length}回`,
  ].join('\n');
}
function renderLog() {
  const t = travel?.stats?.transitions.at(-1);
  if (t) $('last').textContent = `直前の移動：${t.from ?? '最初'}→${t.to}　待ち ${t.waitMs}ms（${t.preloaded ? '先読み済み' : '門で待機'}）・入替 ${t.swapMs}ms・入替直後のフレーム ${t.frameMs ?? '…'}ms`;
}
$('copy').addEventListener('click', async (e) => {
  e.stopPropagation();
  const data = JSON.stringify({ ua: navigator.userAgent, dpr: devicePixelRatio, size: [canvas.width, canvas.height], frames: { median: pct(frames, 0.5), p95: pct(frames, 0.95), p99: pct(frames, 0.99), max: Math.max(...frames) }, transitions: travel.stats.transitions, failures: travel.stats.failures, memory: renderer.info.memory, log: logLines }, null, 1);
  try { await navigator.clipboard.writeText(data); message('計測をコピーしました', 'info'); } catch { console.log(data); message('コピーできなかったので開発者ツールのコンソールに出しました', 'info'); }
  setTimeout(() => message('', 'clear'), 2500);
});
$('hudtoggle').addEventListener('click', (e) => { e.stopPropagation(); document.body.classList.toggle('lab'); renderOffline(); });
if (params.has('lab')) { document.body.classList.add('lab'); }

// 往復の自動試験（メモリ解放の確認用）：?lab の画面から
$('roundtrip').addEventListener('click', async (e) => {
  e.stopPropagation();
  const n = 10, rows = [];
  for (let i = 0; i < n * 2; i++) {
    const to = travel.current.id === 'meadow' ? 'gorge' : 'meadow';
    await travel.go(to, to === 'meadow' ? 'from-gorge' : 'from-meadow', true);
    await new Promise((r) => setTimeout(r, 300));
    rows.push({ i, at: to, geo: renderer.info.memory.geometries, tex: renderer.info.memory.textures, heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null });
  }
  hist.replace({ stage: travel.current.id, entry: 'start' });
  log({ type: 'roundtrip', rows });
  message(`往復${n}回：形 ${rows[1].geo}→${rows.at(-1).geo}、テクスチャ ${rows[1].tex}→${rows.at(-1).tex}`, 'info');
});

/* ---------- 開始：直リンク ?stage=gorge#from-meadow にも対応 ---------- */
let startId = params.get('stage') || 'meadow';
const startEntry = decodeURIComponent(location.hash.slice(1)) || 'start';
if (!manifest.stages[startId] && Object.keys(manifest.stages).length) {
  message(`「${startId}」は目録にないので、草原から始めます。`, 'error');
  startId = 'meadow';
}
await travel.start(startId, startEntry);
window.__travel = { travel, audio, renderer, logLines };

let last = performance.now(), t0 = last;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  frames.push(now - last); if (frames.length > 600) frames.shift();
  if (travel.stats.swaps !== lastSwapCount) { // 入替をまたいだフレーム間隔を記録
    lastSwapCount = travel.stats.swaps;
    const rec = travel.stats.transitions.at(-1);
    if (rec && rec.frameMs == null) rec.frameMs = +(now - last).toFixed(1);
    renderLog();
  }
  last = now;
  travel.step(dt, (now - t0) / 1000, readInput(dt));
  renderer.render(scene, camera);
  if ((now | 0) % 15 === 0) renderHud();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
setInterval(renderHud, 500);
renderOffline();
