// [2026-12-16] 撮影ツールの HUD と音の試験（ブラウザーなし）。使い方：node tests/shoot/t_shoot_av.mjs [roman フォルダー]
//  1. 音の並べ方：区間の音を「最初のコマ ÷ コマの速さ」の時刻に置き、長さはコマ数に合わせて切る（絵とずれない）。標本の速さの変換。WAV。
//  2. 音を符号にする：AudioEncoder（無ければ null）。AAC の塊の長さを mux へ正しく渡す。
//  3. 音を録る回の時間：ゲームの時間を音の時計に合わせる（スロー込み）。
//  4. スピーカー行きの音を1本にまとめる仕掛け（AudioNode の connect を包む）。
//  5. HUD の描き写し：影・色の段の読み取り、隠した部品・ゲームの canvas は描かない、文字と箱を拡大して描く。
//  6. つなぎ：再生役・撮影ツールの画面・その場で録画に、HUD と音の所がある。
import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] || '.');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const MX = await imp('js/shoot/audio_mix.js');
const { Mp4Mux } = await imp('js/shoot/mp4_mux.js');
const HR = await imp('js/shoot/hud_raster.js');
const AT = await imp('js/shoot/audio_tap.js');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('NG', m); } else console.log('ok', m); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// ---- 1. 音の並べ方
{
  const tone = (sec, sr, v) => { const n = Math.round(sec * sr); return { L: new Float32Array(n).fill(v), R: new Float32Array(n).fill(-v), sr }; };
  const fps = 60, sr = MX.MIX_SR;
  // 区間A：0〜90 コマ（1.5秒）に 1.6 秒の音（長すぎ→切る）、区間B：90〜150 コマに 0.5 秒の音（短い→残りは無音）、150〜270 はタイトル（無音）
  const parts = [{ start: 0, frames: 90, pcm: tone(1.6, 44100, 0.5) }, { start: 90, frames: 60, pcm: tone(0.5, 48000, 0.25) }];
  const m = MX.placeAudio(parts, fps, 270, sr);
  ok(m.L.length === Math.round(270 / fps * sr), `全体の長さ＝コマ数÷速さ（${m.L.length}）`);
  const at = (t) => m.L[Math.round(t * sr)];
  ok(near(at(0.5), 0.5, 1e-3) && near(m.R[Math.round(0.5 * sr)], -0.5, 1e-3), '区間Aの音（44100→48000 に直して置く）');
  ok(near(at(1.5 - 0.001), 0, 0.06), '区間Aは 1.5 秒（90コマ）で終わる（つなぎ目は短くなめらかに）');
  ok(near(at(1.5 + 0.2), 0.25, 1e-6), '区間Bは 90 コマ目＝1.5 秒から始まる');
  ok(near(at(2.1), 0, 1e-6), '区間Bの音が短い所は無音');
  ok(near(at(3.5), 0, 1e-6), 'タイトルコールは無音');
  ok(near(m.L[Math.round(1.5 * sr)], 0, 1e-6), 'つなぎ目の最初の標本は 0（プツッと鳴らない）');
  const r = MX.resample(new Float32Array([0, 1, 2, 3]), 1, 2); ok(r.length === 8 && near(r[1], 0.5) && near(r[2], 1), '標本の速さを変える（間は直線）');
  ok(MX.peak(m) > 0.49 && MX.peak({ L: new Float32Array(4), R: new Float32Array(4) }) === 0, '大きさ（無音の確かめ）');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shav-')); const wp = path.join(dir, 'a.wav');
  fs.writeFileSync(wp, MX.toWav(m));
  try {
    const pr = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_name,sample_rate,channels:format=duration', '-of', 'csv=p=0', wp]).toString();
    ok(/pcm_s16le,48000,2/.test(pr) && /4\.5/.test(pr), `WAV（ffprobe：${pr.trim().replace(/\n/g, ' ')}）`);
  } catch (e) { ok(false, 'WAV を ffprobe で読めない：' + e.message); }
}

// ---- 2. 音を符号にする
{
  ok((await MX.encodeInto(new Mp4Mux({ width: 16, height: 16, timescale: 60000 }), { L: new Float32Array(10), R: new Float32Array(10), sr: 48000 }, { AudioEncoderC: null })) === null, 'AudioEncoder が無いときは null（WAV を別に保存する側へ）');
  const got = { set: null, frames: 0, n: 0 };
  const fakeMux = { setAudio(o) { got.set = o; }, addAudio(u, f) { got.frames += f; got.n++; } };
  class FakeAD { constructor(o) { Object.assign(this, o); } close() {} }
  class FakeEnc {
    static async isConfigSupported(c) { return { supported: c.codec === 'mp4a.40.2' }; }
    constructor({ output }) { this.out = output; this.buf = 0; this.encodeQueueSize = 0; this.first = true; }
    configure(c) { this.c = c; }
    encode(ad) { this.buf += ad.numberOfFrames; while (this.buf >= 1024) { this.buf -= 1024; this.out({ byteLength: 4, duration: 1024 / 48000 * 1e6, copyTo(u) { u.set([1, 2, 3, 4]); } }, this.first ? { decoderConfig: { description: new Uint8Array([0x11, 0x90]) } } : undefined); this.first = false; } }
    async flush() { if (this.buf > 0) { this.buf = 0; this.out({ byteLength: 4, duration: 1024 / 48000 * 1e6, copyTo(u) { u.set([1, 2, 3, 4]); } }); } }
    close() {}
  }
  const N = 48000; const kind = await MX.encodeInto(fakeMux, { L: new Float32Array(N), R: new Float32Array(N), sr: 48000 }, { AudioEncoderC: FakeEnc, AudioDataC: FakeAD });
  ok(kind === 'aac' && got.set && got.set.codec === 'aac' && got.set.sampleRate === 48000 && got.set.description, 'AAC を選び、最初の塊で設定（description）を mux へ');
  ok(got.frames === Math.ceil(N / 1024) * 1024, `塊ごとの標本の数（1024）を合計して渡す（${got.frames}）`);
}

// ---- 3. 音を録る回の時間
{
  const THREE = await imp('node_modules/three/build/three.module.js');
  const { createShoot } = await imp('js/shoot/shoot_game.js');
  const sh = createShoot({ THREE, S: {}, player: {}, input: {}, cockpit: {}, wing: [], isDevMode: () => false, curStart: () => null, weapons: { lz: {} } });
  const R = { t0a: 10, inS: 2, outS: 5, opts: { slow: 0.5 } };
  ok(sh._audTarget(9, R) === 2, '録り始めの前は範囲の始め');
  ok(sh._audTarget(12, R) === 3, '音の時計で2秒たつと、1/2 スローなら記録は1秒進む');
  ok(sh._audTarget(100, R) === 5, '範囲の終わりより先へは行かない');
  ok(sh.api.canRecordAudio === false, 'ふつうの遊び（?shoot= なし）では音を録る仕掛けを入れない');
}

// ---- 4. スピーカー行きの音を1本にまとめる
{
  ok(AT.installAudioTap() === null, 'AudioNode の無い所では何もしない');
  class AudioNode { constructor(ctx) { this.context = ctx; this.to = new Set(); } connect(d) { this.to.add(d); return d; } disconnect(d) { this.to.delete(d); } }
  class AudioDestinationNode extends AudioNode {}
  globalThis.AudioNode = AudioNode; globalThis.AudioDestinationNode = AudioDestinationNode;
  const ctx = { currentTime: 0, sampleRate: 48000 }; ctx.destination = new AudioDestinationNode(ctx);
  ctx.createGain = () => { const g = new AudioNode(ctx); g.gain = { value: 1, setValueAtTime(v) { this.value = v; } }; return g; };
  const T = AT.installAudioTap(); const tp = T.tap(ctx);
  const a = new AudioNode(ctx), b = new AudioNode(ctx); a.connect(ctx.destination); b.connect(ctx.destination);
  ok(!a.to.has(ctx.destination) && a.to.has(tp.bus.inp) && b.to.has(tp.bus.inp), 'スピーカー行き（効果音・BGM など）は全部まとめへ');
  ok(tp.bus.out.to.has(ctx.destination) && tp.bus.inp.to.has(tp.bus.out), 'まとめ → スピーカー');
  a.disconnect(ctx.destination); ok(!a.to.has(tp.bus.inp), 'スピーカーから外すと、まとめから外れる');
  const c = new AudioNode(ctx), d = new AudioNode(ctx); c.connect(d); ok(c.to.has(d), 'ほかのつなぎはそのまま');
  tp.mute(true); ok(tp.bus.out.gain.value === 0, '書き出し中はスピーカーの音を消せる'); tp.mute(false); ok(tp.bus.out.gain.value === 1, '戻せる');
  ok(AT.installAudioTap() === T, '1回だけ入れる');
  const j = AT.join([{ L: new Float32Array([1, 2]), R: new Float32Array([3, 4]) }, { L: new Float32Array([5]), R: new Float32Array([6]) }], 48000);
  ok(j.L.join() === '1,2,5' && j.R.join() === '3,4,6' && j.sr === 48000, '録った塊をつなぐ');
  delete globalThis.AudioNode; delete globalThis.AudioDestinationNode;
}

// ---- 5. HUD の描き写し
{
  const sh = HR.parseShadow('rgba(255, 200, 120, 0.8) 0px 0px 6px');
  ok(sh && sh.color === 'rgba(255, 200, 120, 0.8)' && sh.blur === 6, '文字の影（ぼかし）を読む');
  ok(HR.parseShadow('none') === null, '影なし');
  const gr = HR.parseGradient('linear-gradient(90deg, rgba(0, 0, 0, 0) 0%, rgba(255, 210, 122, 0.6) 50%, rgba(0, 0, 0, 0) 100%)');
  ok(gr && gr.ang === 90 && gr.cols.length === 3 && near(gr.cols[1].p, 0.5), '色の段（linear-gradient）を読む');
  ok(HR.parseGradient('linear-gradient(to right, rgb(1, 2, 3), rgb(4, 5, 6))').ang === 90, '向きの言葉（to right）');
  // 小さな作り物の画面：ゲームの canvas（#c）・隠した部品・見える箱と文字
  const style = (o) => Object.assign({ display: 'block', opacity: '1', visibility: 'visible', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', borderTopLeftRadius: '0px',
    borderTopWidth: '0px', borderRightWidth: '0px', borderBottomWidth: '0px', borderLeftWidth: '0px', borderTopStyle: 'none', borderRightStyle: 'none', borderBottomStyle: 'none', borderLeftStyle: 'none',
    borderTopColor: 'rgb(0, 0, 0)', borderRightColor: 'rgb(0, 0, 0)', borderBottomColor: 'rgb(0, 0, 0)', borderLeftColor: 'rgb(0, 0, 0)',
    color: 'rgb(255, 210, 122)', fontStyle: 'normal', fontWeight: '400', fontSize: '20px', fontFamily: 'sans-serif', letterSpacing: 'normal', textShadow: 'none', textTransform: 'none' }, o);
  const rect = (l, t, w, h) => ({ left: l, top: t, width: w, height: h, right: l + w, bottom: t + h });
  const text = (s) => ({ nodeType: 3, nodeValue: s, _r: rect(100, 50, s.length * 10, 20) });
  const el = (tag, o, kids = [], st = {}) => ({ nodeType: 1, tagName: tag, id: o.id || '', classList: { contains: (k) => (o.cls || []).includes(k) }, _st: style(st), getBoundingClientRect: () => o.r || rect(0, 0, 0, 0), childNodes: kids, children: kids.filter((k) => k.nodeType === 1) });
  const body = { children: [
    el('CANVAS', { id: 'c', r: rect(0, 0, 960, 540) }),
    el('DIV', { id: 'pause', r: rect(0, 0, 960, 540) }, [text('PAUSE')], { backgroundColor: 'rgb(0, 0, 0)' }),
    el('DIV', { id: 'hidden', r: rect(10, 10, 50, 50) }, [text('NO')], { display: 'none' }),
    el('DIV', { id: 'score', r: rect(100, 50, 200, 20) }, [text('SCORE 1200')], { backgroundColor: 'rgb(10, 20, 30)' }),
  ] };
  let curNode = null;
  const doc = { body, createRange: () => ({ selectNodeContents(n) { curNode = n; }, getClientRects() { return [curNode._r]; }, setStart() {}, setEnd() {}, getBoundingClientRect() { return curNode._r; } }) };
  const win = { innerWidth: 960, innerHeight: 540, getComputedStyle: (e) => e._st };
  const calls = [];
  const g = new Proxy({ measureText: (s) => ({ width: s.length * 10 }) }, {
    get(t, k) { if (k in t) return t[k]; return (...a) => { calls.push([k, a]); }; },
    set(t, k, v) { t[k] = v; if (k === 'fillStyle') calls.push(['fillStyle', [v]]); return true; },
  });
  HR.createHudRaster(win, doc).draw(g, 1920, 1080);
  const texts = calls.filter((c) => c[0] === 'fillText').map((c) => c[1][0]);
  ok(texts.length === 1 && texts[0] === 'SCORE 1200', `見える文字だけ描く（一時停止・隠した部品は描かない：${texts.join('/')}）`);
  ok(!calls.some((c) => c[0] === 'drawImage'), 'ゲームの canvas（#c）は描き写さない（絵は別に描いてある）');
  const rc = calls.find((c) => c[0] === 'rect');
  ok(rc && rc[1][0] === 200 && rc[1][1] === 100 && rc[1][2] === 400 && rc[1][3] === 40, '箱は書き出しの大きさへ拡大（960→1920 で2倍）');
  const tr = calls.find((c) => c[0] === 'translate'), scl = calls.find((c) => c[0] === 'scale');
  ok(tr && tr[1][0] === 200 && tr[1][1] === 120 && scl && scl[1][0] === 2, '文字も2倍で、元の位置に');
}

// ---- 6. つなぎ
{
  const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  const sg = rd('js/shoot/shoot_game.js'), ed = rd('js/shoot/editor.js'), ht = rd('shoot.html'), ex = rd('js/shoot/exporter.js');
  ok(/MODE === 'play' \? installAudioTap\(\)/.test(sg), '音の仕掛けは撮影ツールの再生役のときだけ');
  ok(/R\.opts\.hud !== false \? hudFrame\(\) : G\.canvas/.test(sg), '1コマずつの書き出しに HUD を重ねる（区間ごとに切れる）');
  ok(/mute\(R\.kind === 'pv'\)/.test(sg) && /mute\(true\);\s+\/\/ 早送り/.test(sg), '書き出し・早送りの間はスピーカーの音を消す');
  ok(/recordAudio\(c\.in \|\| 0, \(c\.in \|\| 0\) \+ c\.len\)/.test(ed) && /placeAudio\(audioParts, q\.fps, n, MIX_SR\)/.test(ed), '撮影ツール：区間ごとに音を録り、コマの位置に並べる');
  ok(/hud: c\.hud !== false/.test(ed) && /data-a="hud"/.test(ed), '撮影ツール：区間ごとの HUD の切り替え');
  ok(/id="withAudio" checked/.test(ht) && !/音は入りません/.test(ht), '撮影ツールの画面：「音を入れる」');
  ok(/width:1920px;height:1080px/.test(ht) && /phone \? 1280 : 1920/.test(ht), '枠の中は書き出しと同じ画面の大きさ（縮めて見せる）');
  ok(/source: tp \? tp\.bus\.inp : null/.test(sg) && /const src = source \|\| \(audio && audio\.master\)/.test(ex), 'その場で録画も BGM を含むまとめから録る');
}

console.log(fail ? `FAILED ${fail}` : 'ALL_PASSED');
process.exit(fail ? 1 : 0);
