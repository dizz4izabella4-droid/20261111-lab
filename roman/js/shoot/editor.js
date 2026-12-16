// [2026-12-16] 撮影ツール（shoot.html）。本人の言葉：
//   「別ツールで、操作記録から動画に録画。変換する前にどの部分を使うか編集できるようにしよう」
//   「順番は１、３、２、４、５。最後にタイトルコール」「（砂漠・雪原は）５の前」「夕陽は少し長めに」「綺麗な動画か軽い動画か選べるようにしてね」
// ゲーム（index.html?shoot=play）を枠の中で再生役として動かす。区間ごとに枠を開き直し（場面が違うため）、
// 描いたコマをここの VideoEncoder へ渡して、全部の区間とタイトルコールを1本の MP4 にする（mp4_mux.js）。
// [2026-12-16] 本人「どちらもお願いします」：HUD（画面の文字・計器）を区間ごとに入れる・入れないを選べる。
//   音（効果音・BGM・無線の声）は、区間ごとに絵を書き出したあと、もう一度その区間を実時間で流して録り、コマの位置に合わせて並べる（audio_mix.js）。
import { listRecords, getRecord, saveRecord, deleteRecord, FlightTrack } from './flightrec.js';
import { AP_SCENES } from './autopilot.js';
import { Mp4Mux } from './mp4_mux.js';
import { pickAvc } from './exporter.js';
import { placeAudio, encodeInto, toWav, peak, MIX_SR } from './audio_mix.js';

const $ = (id) => document.getElementById(id);
const QUALITY = { hi: { w: 1920, h: 1080, fps: 60, bps: 18e6 }, lo: { w: 1280, h: 720, fps: 30, bps: 5e6 } };
const PHONE = /iPhone|iPad|Android/i.test(navigator.userAgent);

// 最初の並び：1 エース飛行（オービット・アサルト）→ 3 ミサイル → 2 ビルの合間（オービット・アサルト）→ 4 極太 → 6 砂漠・雪原（各3秒）→ 5 夕陽（長め）
const DEFAULT_LIST = [
  { key: 'ace_of', no: '1', len: 6 }, { key: 'ace_af', no: '1', len: 6 },
  { key: 'missile', no: '3', len: 7 },
  { key: 'city_of', no: '2', len: 6 }, { key: 'city_af', no: '2', len: 6 },
  { key: 'laser', no: '4', len: 8 },
  { key: 'desert', no: '6', len: 3 }, { key: 'snow', no: '6', len: 3 },
  { key: 'sunset', no: '5', len: 12 },
];
const LABEL = (k) => (AP_SCENES[k] ? AP_SCENES[k].label : k === 'sunset' ? '最後の夕陽（EMBER LINE を自分で飛んで F7 で保存した記録）' : '自分の記録');

let recs = [];          // 一覧（中身なし）
let list = load();      // 並び
let busy = false, stopReq = false, curClip = -1;
const tracks = new Map();   // id → FlightTrack（帯の絵）

function load() { try { const v = JSON.parse(localStorage.getItem('roman.shootEdl')); if (Array.isArray(v) && v.length) return v; } catch (_) { /* */ } return fresh(); }
function fresh() { return DEFAULT_LIST.map((c) => ({ ...c, rec: null, in: null, gaze: 'rec', cockpit: true, hud: true, slow: 1, on: true })); }
function save() { try { localStorage.setItem('roman.shootEdl', JSON.stringify(list)); } catch (_) { /* */ } }
const log = (t) => { const el = $('log'); el.textContent = `${new Date().toLocaleTimeString('ja-JP')} ${t}\n` + el.textContent; };
const status = (t, k) => { $('status').textContent = t; if (k != null) $('prog').style.width = `${Math.round(k * 100)}%`; };
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

// ---------------------------------------------------------------- 枠（ゲームの再生役）
const frame = $('game');
let waiters = [];
window.__shootTool = {
  notify(kind, data) {
    if (kind === 'saved' || kind === 'demoDone') refresh();
    for (const w of waiters.slice()) if (w.kind === kind) { waiters = waiters.filter((x) => x !== w); w.res(data); }
  },
};
const waitFor = (kind, ms = 120000) => new Promise((res, rej) => { const w = { kind, res }; waiters.push(w); setTimeout(() => { if (waiters.includes(w)) { waiters = waiters.filter((x) => x !== w); rej(new Error('ゲームが応えません（時間切れ）')); } }, ms); });
function openGame(q) { $('cover').style.display = 'none'; const p = waitFor('ready'); frame.src = `index.html?${q}&t=${Date.now()}`; return p; }

// ---------------------------------------------------------------- 範囲の自動の選び方（記録の印から）
function autoIn(c, tr) {
  const notes = tr.rec.notes || [], L = c.len, T = tr.sec;
  const of = (k) => notes.filter((n) => n[1] === k).map((n) => n[0]);
  const fit = (t) => Math.max(0, Math.min(T - L, t));
  if (c.key === 'missile') { const m = of('msl'); if (m.length) return fit(m[0] - 1.2); }
  if (c.key === 'laser') { const b = of('beam'); if (b.length) return fit(b[0] - 1.5); }
  if (c.key === 'desert' || c.key === 'snow') return fit(Math.min(10, T * 0.4));
  const g = of('graze');
  if (g.length) { let best = 0, bt = 0; for (const t0 of g) { const n = g.filter((t) => t >= t0 - 0.3 && t <= t0 - 0.3 + L).length; if (n > best) { best = n; bt = t0 - 0.3; } } return fit(bt); }
  const marks = tr.rec.marks || []; if (marks.length) return fit(marks[marks.length - 1].t - L);
  return fit(T * 0.5 - L / 2);
}
async function trackOf(id) {
  if (!id) return null; if (tracks.has(id)) return tracks.get(id);
  const r = await getRecord(id); if (!r) return null; const t = new FlightTrack(r); tracks.set(id, t); return t;
}

// ---------------------------------------------------------------- 画面
async function refresh() {
  try { recs = await listRecords(); } catch (e) { recs = []; log(`記録を読めません：${e.message}`); }
  const tb = $('recs'); tb.innerHTML = '';
  if (!recs.length) tb.innerHTML = '<tr><td class="muted">まだありません。下の並びの「お手本を撮る」か、ゲームの開発者モードで F7。</td></tr>';
  for (const r of recs) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${esc(r.name)}</td><td class="muted">${fmt(r.sec || 0)}</td><td class="muted">${new Date(r.created).toLocaleString('ja-JP')}</td><td><button data-a="dl">ファイルに保存</button> <button data-a="del">消す</button></td>`;
    tr.querySelector('[data-a=dl]').onclick = async () => { const full = await getRecord(r.id); download(new Blob([JSON.stringify(full)], { type: 'application/json' }), `${safe(r.name)}.json`); };
    tr.querySelector('[data-a=del]').onclick = async () => { if (!confirm(`「${r.name}」を消しますか？`)) return; await deleteRecord(r.id); tracks.delete(r.id); list.forEach((c) => { if (c.rec === r.id) c.rec = null; }); save(); refresh(); };
    tb.appendChild(tr);
  }
  // 記録の無い区間に、その場面の一番新しい記録を当てる
  for (const c of list) if (!c.rec || !recs.some((r) => r.id === c.rec)) { const r = recs.find((x) => (AP_SCENES[c.key] ? x.name === `お手本：${AP_SCENES[c.key].label}` : false)); c.rec = r ? r.id : null; c.in = null; }
  save(); await draw();
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const safe = (s) => String(s).replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60);

async function draw() {
  const box = $('clips'); box.innerHTML = '';
  for (let i = 0; i < list.length; i++) {
    const c = list[i], tr = await trackOf(c.rec);
    if (tr && c.in == null) c.in = autoIn(c, tr);
    const el = document.createElement('div'); el.className = 'clip' + (i === curClip ? ' on' : '');
    const opts = recs.map((r) => `<option value="${r.id}"${r.id === c.rec ? ' selected' : ''}>${esc(r.name)}（${fmt(r.sec || 0)}）</option>`).join('');
    el.innerHTML = `<div class="top"><b>${esc(c.no || '')}</b><input type="checkbox" data-a="on"${c.on ? ' checked' : ''} title="使う">
      <span class="name">${esc(LABEL(c.key))}</span>
      <button data-a="up">↑</button><button data-a="down">↓</button><button data-a="del">外す</button></div>
      <div class="row">記録 <select data-a="rec"><option value="">（なし）</option>${opts}</select>
      ${AP_SCENES[c.key] ? '<button data-a="demo">お手本を撮る</button>' : ''}
      <button data-a="prev"${tr ? '' : ' disabled'}>見てみる</button></div>
      <div class="row">始まり <input type="number" data-a="in" step="0.1" min="0" value="${(c.in || 0).toFixed(1)}">秒
      長さ <input type="number" data-a="len" step="0.5" min="0.5" value="${c.len}">秒
      目線 <select data-a="gaze"><option value="rec">記録どおり</option><option value="auto">見どころを自動で見る</option><option value="front">正面</option></select>
      <label><input type="checkbox" data-a="ck"${c.cockpit ? ' checked' : ''}>操縦席</label>
      <label title="書き出しに画面の文字・枠・計器を重ねる"><input type="checkbox" data-a="hud"${c.hud !== false ? ' checked' : ''}>HUD（画面の文字・計器）</label>
      スロー <select data-a="slow"><option value="1">なし</option><option value="0.5">1/2</option><option value="0.25">1/4</option></select></div>
      <canvas width="600" height="46"></canvas>`;
    el.querySelector('[data-a=gaze]').value = c.gaze; el.querySelector('[data-a=slow]').value = String(c.slow);
    const set = (k, v) => { c[k] = v; save(); };
    el.querySelector('[data-a=on]').onchange = (e) => set('on', e.target.checked);
    el.querySelector('[data-a=rec]').onchange = (e) => { c.rec = e.target.value || null; c.in = null; save(); draw(); };
    el.querySelector('[data-a=in]').onchange = (e) => { set('in', Math.max(0, +e.target.value || 0)); draw(); };
    el.querySelector('[data-a=len]').onchange = (e) => { set('len', Math.max(0.5, +e.target.value || 1)); draw(); };
    el.querySelector('[data-a=gaze]').onchange = (e) => set('gaze', e.target.value);
    el.querySelector('[data-a=ck]').onchange = (e) => set('cockpit', e.target.checked);
    el.querySelector('[data-a=hud]').onchange = (e) => set('hud', e.target.checked);
    el.querySelector('[data-a=slow]').onchange = (e) => set('slow', +e.target.value);
    el.querySelector('[data-a=up]').onclick = () => { if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; save(); draw(); } };
    el.querySelector('[data-a=down]').onclick = () => { if (i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; save(); draw(); } };
    el.querySelector('[data-a=del]').onclick = () => { list.splice(i, 1); save(); draw(); };
    const db = el.querySelector('[data-a=demo]'); if (db) db.onclick = () => guard(() => shootDemo(i));
    el.querySelector('[data-a=prev]').onclick = () => guard(() => preview(i));
    const cv = el.querySelector('canvas'); paintBand(cv, c, tr);
    cv.onpointerdown = (e) => { if (!tr) return; const r = cv.getBoundingClientRect(); const t = (e.clientX - r.left) / r.width * tr.sec; c.in = Math.max(0, Math.min(tr.sec - c.len, t - c.len / 2)); save(); draw(); };
    box.appendChild(el);
  }
  const add = document.createElement('div'); add.innerHTML = '<button>区間を足す（自分の記録）</button>';
  add.querySelector('button').onclick = () => { list.push({ key: 'own', no: '', len: 5, rec: null, in: null, gaze: 'rec', cockpit: true, hud: true, slow: 1, on: true }); save(); draw(); };
  box.appendChild(add);
  const total = list.filter((c) => c.on && c.rec).reduce((a, c) => a + c.len / (c.slow || 1), 0) + (+$('titleSec').value || 0);
  if (!busy) status(`並びの長さ：約 ${total.toFixed(1)} 秒（タイトルコール込み）。記録の無い区間は飛ばします。`, 0);
}
function paintBand(cv, c, tr) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
  if (!tr) { g.fillStyle = '#58697a'; g.font = '12px sans-serif'; g.fillText('記録がありません', 8, 28); return; }
  const T = tr.sec, sp = tr.speedCurve(Math.max(0.1, T / 300)); let mx = 1; for (const [, v] of sp) mx = Math.max(mx, v);
  g.strokeStyle = '#4f86b8'; g.beginPath(); sp.forEach(([t, v], k) => { const x = t / T * W, y = H - 4 - v / mx * (H - 10); if (k) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
  const notes = tr.rec.notes || []; for (const n of notes) { const x = n[0] / T * W; g.fillStyle = n[1] === 'graze' ? '#ffd27a' : n[1] === 'msl' ? '#ff7a7a' : n[1] === 'beam' ? '#c58cff' : '#888'; g.fillRect(x, 2, 2, 6); }
  for (const m of tr.rec.marks || []) { const x = m.t / T * W; g.fillStyle = '#7fe08a'; g.fillRect(x - 1, 0, 2, H); }
  const a = (c.in || 0) / T * W, b = Math.min(T, (c.in || 0) + c.len) / T * W;
  g.fillStyle = 'rgba(255,210,122,.25)'; g.fillRect(a, 0, Math.max(2, b - a), H); g.strokeStyle = '#ffd27a'; g.strokeRect(a + 0.5, 0.5, Math.max(2, b - a) - 1, H - 1);
}
function guard(fn) { if (busy) return; busy = true; stopReq = false; $('stop').disabled = false; setButtons(false); return Promise.resolve().then(fn).catch((e) => { log(`止まりました：${e.message}`); status(`止まりました：${e.message}`); }).finally(() => { busy = false; curClip = -1; $('stop').disabled = true; setButtons(true); draw(); }); }
function setButtons(on) { document.querySelectorAll('#clips button, #exportAll, #shootAll, #resetList').forEach((b) => { b.disabled = !on; }); }

// ---------------------------------------------------------------- お手本を撮る（自動操縦で飛んで、記録を保存）
async function shootDemo(i) {
  const c = list[i], sc = AP_SCENES[c.key]; if (!sc) return;
  curClip = i; draw();
  status(`お手本を撮っています：${sc.label}（約${sc.plan.reduce((a, p) => a + p[1], 0)}秒＋発進・読み込み）`, 0);
  await openGame(`shoot=demo&scene=${c.key}`);
  const id = await waitFor('demoDone', 8 * 60 * 1000);
  c.rec = id; c.in = null; save(); log(`お手本を保存しました：${sc.label}`);
  await refresh();
}
async function shootAll() { for (let i = 0; i < list.length && !stopReq; i++) if (AP_SCENES[list[i].key] && !list[i].rec) await shootDemo(i); status('お手本をまとめて撮り終えました', 1); }

// ---------------------------------------------------------------- 見てみる（その速さで再生）
async function playerFor(c, q) {
  const rec = await getRecord(c.rec); if (!rec) throw new Error('記録が見つかりません');
  const dq = rec.ctx && rec.ctx.destQ ? `&dest=${encodeURIComponent(rec.ctx.destQ)}` : '';
  await openGame(`shoot=play${dq}`);
  const api = frame.contentWindow.__shoot; if (!api) throw new Error('再生役が見つかりません');
  status('場面に入っています…');
  await Promise.race([api.load(rec, { gaze: c.gaze, cockpit: c.cockpit, hud: c.hud !== false, slow: c.slow || 1, width: q.w, height: q.h, fps: q.fps }), new Promise((_, rej) => setTimeout(() => rej(new Error('場面に入れません（時間切れ）')), 90000))]);
  return api;
}
async function preview(i) {
  const c = list[i]; curClip = i; draw();
  const api = await playerFor(c, QUALITY.lo);
  api.onProgress((p) => status(p.state === 'ff' ? `始まりまで早送り中… ${fmt(p.t)}` : `再生中 ${fmt(p.t)}`, p.k));
  const stopper = setInterval(() => { if (stopReq) api.stop(); }, 100);
  try { await api.play(c.in || 0, (c.in || 0) + c.len); } finally { clearInterval(stopper); }
  status('見終わりました', 1);
}

// ---------------------------------------------------------------- 書き出し（並びを1本に）
async function exportAll() {
  const q = QUALITY[$('quality').value] || QUALITY.hi;
  const clips = list.filter((c) => c.on && c.rec);
  if (!clips.length) throw new Error('記録のある区間がありません');
  if (typeof VideoEncoder === 'undefined') throw new Error('このブラウザーでは書き出し（WebCodecs）が使えません。Mac の Chrome か Safari の新しいものでお試しください');
  const cfg = await pickAvc(q.w, q.h, q.fps, q.bps); if (!cfg) throw new Error('このブラウザーでは H.264 の書き出しが使えません');
  const mux = new Mp4Mux({ width: q.w, height: q.h, timescale: q.fps * 1000 }); let err = null, n = 0;
  const enc = new VideoEncoder({ output: (ch, meta) => { if (meta && meta.decoderConfig && meta.decoderConfig.description) mux.setConfig(meta.decoderConfig.description); const u = new Uint8Array(ch.byteLength); ch.copyTo(u); mux.add(u, ch.type === 'key', 1000); }, error: (e) => { err = e; } });
  enc.configure(cfg);
  const push = (src, VF) => { if (err) throw err; const C = VF || VideoFrame; const f = new C(src, { timestamp: Math.round(n * 1e6 / q.fps), duration: Math.round(1e6 / q.fps) }); enc.encode(f, { keyFrame: n % (q.fps * 2) === 0 }); f.close(); n++; };
  const total = clips.reduce((a, c) => a + c.len / (c.slow || 1), 0) + (+$('titleSec').value || 0);
  const withAudio = $('withAudio').checked, audioParts = [];
  for (let k = 0; k < clips.length && !stopReq; k++) {
    const c = clips[k]; curClip = list.indexOf(c); draw();
    const api = await playerFor(c, q);
    const base = n;
    api.onProgress((p) => status(p.state === 'ff' ? `${k + 1}/${clips.length} 始まりまで早送り中… ${fmt(p.t)}` : `${k + 1}/${clips.length} 書き出し中 ${fmt(p.t)}（${n} コマ）`, (n / q.fps) / total));
    const stopper = setInterval(() => { if (stopReq) api.stop(); }, 100);
    try { await api.render(c.in || 0, (c.in || 0) + c.len, { busy: () => enc.encodeQueueSize > 2, frame: (cv) => push(cv, frame.contentWindow.VideoFrame) }); }
    finally { clearInterval(stopper); }
    log(`${c.no || ''} ${LABEL(c.key)}：${n - base} コマ`);
    if (withAudio && !stopReq && n > base) {   // 同じ区間をもう一度、実時間で流して音を録る
      status(`${k + 1}/${clips.length} 音を録っています（実時間）…`, (n / q.fps) / total);
      try {
        const api2 = await playerFor(c, q);
        api2.onProgress((p) => status(p.state === 'ff' ? `${k + 1}/${clips.length} 音：始まりまで早送り中… ${fmt(p.t)}` : `${k + 1}/${clips.length} 音を録っています ${fmt(p.t)}`, (n / q.fps) / total));
        const stopper2 = setInterval(() => { if (stopReq) api2.stop(); }, 100);
        let r; try { r = await api2.recordAudio(c.in || 0, (c.in || 0) + c.len); } finally { clearInterval(stopper2); }
        if (r && r.pcm) { audioParts.push({ start: base, frames: n - base, pcm: r.pcm }); log(`　音：${(r.pcm.L.length / r.pcm.sr).toFixed(2)} 秒（大きさ ${peak(r.pcm).toFixed(2)}）`); }
      } catch (e) { log(`　音を録れませんでした（この区間は無音）：${e.message}`); }
    }
  }
  // タイトルコール（黒地に文字が1字ずつ出て、下線が伸び、消える）
  const ts = +$('titleSec').value || 0, text = $('titleText').value.trim();
  if (ts > 0 && text && !stopReq) {
    const cv = document.createElement('canvas'); cv.width = q.w; cv.height = q.h; const g = cv.getContext('2d');
    const N = Math.round(ts * q.fps);
    for (let i = 0; i < N && !stopReq; i++) {
      while (enc.encodeQueueSize > 2) await new Promise((r) => setTimeout(r, 4));
      drawTitle(g, q.w, q.h, text, i / q.fps, ts); push(cv);
      if (i % 10 === 0) status(`タイトルコール ${Math.round(i / N * 100)}%`, (n / q.fps) / total);
    }
  }
  status('仕上げています…');
  await enc.flush(); enc.close(); if (err) throw err;
  const name = `orbital_pv_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}_${$('quality').value === 'lo' ? 'light' : 'hq'}.mp4`;
  if (withAudio && audioParts.length) {   // 音をコマの位置に並べて、動画に入れる（できなければ WAV を別に）
    status('音を仕上げています…');
    const mix = placeAudio(audioParts, q.fps, n, MIX_SR);
    let kind = null; try { kind = await encodeInto(mux, mix); } catch (e) { log(`音を動画に入れられませんでした：${e.message}`); }
    if (kind) log(`音：${kind === 'aac' ? 'AAC' : 'Opus'} で動画に入れました（${(mix.L.length / mix.sr).toFixed(2)} 秒）`);
    else { download(new Blob([toWav(mix)], { type: 'audio/wav' }), name.replace(/\.mp4$/, '.wav')); log('このブラウザーでは音を動画に入れられないので、同じ長さの WAV を別に保存しました（動画の頭にそろえて重ねてください）'); }
  }
  const blob = new Blob([mux.finish()], { type: 'video/mp4' });
  download(blob, name);
  status(`${stopReq ? '途中で止めたところまでを' : ''}書き出しました：${name}（${(blob.size / 1048576).toFixed(1)}MB・${(n / q.fps).toFixed(1)}秒）`, 1);
  log(`書き出し：${name}`);
}
/** タイトルコール：エピソードの題字（epframe.js）と同じ流れ。白い字が1字ずつ、下線が伸びて、暗く消える */
export function drawTitle(g, W, H, text, t, total) {
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const chars = Array.from(text), typeEnd = Math.min(total * 0.35, chars.length * 0.07 + 0.3), lineEnd = typeEnd + 0.4, fadeStart = Math.max(lineEnd + 0.3, total - 0.7);
  const shown = Math.min(chars.length, Math.floor((t - 0.3) / 0.07) + 1);
  const fs = Math.round(Math.min(W, H) * 0.06), track = fs * 0.35;
  g.font = `300 ${fs}px "Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif`; g.textBaseline = 'middle';
  const widths = chars.map((ch) => g.measureText(ch).width), full = widths.reduce((a, w) => a + w, 0) + track * (chars.length - 1);
  const alpha = t > fadeStart ? Math.max(0, 1 - (t - fadeStart) / (total - fadeStart)) : 1;
  g.globalAlpha = alpha; g.fillStyle = '#fff';
  let x = (W - full) / 2; for (let i = 0; i < Math.max(0, shown); i++) { g.fillText(chars[i], x, H / 2); x += widths[i] + track; }
  if (t > typeEnd) { const k = Math.min(1, (t - typeEnd) / (lineEnd - typeEnd)), lw = Math.min(W, H) * 0.30 * k; g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect((W - lw) / 2, H / 2 + fs * 0.9, lw, Math.max(1, Math.round(H / 1080))); }
  g.globalAlpha = 1;
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

// ---------------------------------------------------------------- ボタン
$('exportAll').onclick = () => guard(exportAll);
$('shootAll').onclick = () => guard(shootAll);
$('stop').onclick = () => { stopReq = true; status('止めています…'); };
$('reload').onclick = () => refresh();
$('resetList').onclick = () => { if (!confirm('並びを最初の形に戻しますか？（記録は消えません）')) return; list = fresh(); save(); refresh(); };
$('importBtn').onclick = () => $('importFile').click();
$('importFile').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const r = JSON.parse(await f.text()); delete r.id; new FlightTrack(r); await saveRecord(r); log(`読み込みました：${r.name}`); refresh(); } catch (er) { log(`読めません：${er.message}`); } e.target.value = ''; };
$('titleSec').onchange = () => draw();
if (PHONE) $('quality').value = 'lo';
refresh();
