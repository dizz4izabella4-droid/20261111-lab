// [2026-12-16] 撮影ツールの書き出し。ゲームの画面（canvas）を動画にする。
//   PV 書き出し：1コマずつ描いて H.264 にし、MP4 にまとめる（WebCodecs の VideoEncoder ＋ mp4_mux.js）。実際より遅くても、出来上がりはカクつかない。音なし。
//   その場で録画：canvas.captureStream ＋ MediaRecorder。速いが、重い所では出来上がりもカクつく。ゲームの音も入れられる。
// [2026-12-16] HUD（画面の文字・計器）と音は、撮影ツールの書き出しで入る（shoot_game.js の hud_raster・audio_tap）。この部品だけでは入らない。
import { Mp4Mux } from './mp4_mux.js';

/** 使える H.264 の設定を探す（高い方から） */
export async function pickAvc(width, height, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined') return null;
  for (const codec of ['avc1.640033', 'avc1.640028', 'avc1.4d0028', 'avc1.42e028', 'avc1.42e01f']) {
    const cfg = { codec, width, height, bitrate, framerate: fps, avc: { format: 'avc' }, latencyMode: 'quality' };
    try { const r = await VideoEncoder.isConfigSupported(cfg); if (r && r.supported) return r.config || cfg; } catch (_) { /* 次へ */ }
  }
  return null;
}

/** PV 書き出し：canvas から1コマずつ。add() を描いた直後に呼ぶ */
export class FrameExporter {
  constructor({ canvas, width, height, fps = 60, bitrate }) {
    this.canvas = canvas; this.w = width; this.h = height; this.fps = fps;
    this.bitrate = bitrate || Math.round(width * height * fps * 0.14);
    this.mux = new Mp4Mux({ width, height, timescale: fps * 1000 });
    this.n = 0; this.err = null; this.enc = null;
  }
  async start() {
    const cfg = await pickAvc(this.w, this.h, this.fps, this.bitrate);
    if (!cfg) throw new Error('このブラウザーでは1コマずつの書き出し（WebCodecs の H.264）が使えません');
    this.enc = new VideoEncoder({
      output: (chunk, meta) => {
        if (meta && meta.decoderConfig && meta.decoderConfig.description) this.mux.setConfig(meta.decoderConfig.description);
        const u = new Uint8Array(chunk.byteLength); chunk.copyTo(u); this.mux.add(u, chunk.type === 'key', 1000);
      },
      error: (e) => { this.err = e; },
    });
    this.enc.configure(cfg);
    this.codec = cfg.codec;
  }
  /** 詰まっているときは true（このコマは描かずに待つ） */
  get busy() { return !!this.enc && this.enc.encodeQueueSize > 2; }
  add() {
    if (this.err) throw this.err;
    const ts = Math.round(this.n * 1e6 / this.fps);
    const vf = new VideoFrame(this.canvas, { timestamp: ts, duration: Math.round(1e6 / this.fps) });
    this.enc.encode(vf, { keyFrame: this.n % (this.fps * 2) === 0 });
    vf.close(); this.n++;
  }
  async finish() {
    await this.enc.flush(); this.enc.close();
    if (this.err) throw this.err;
    return new Blob([this.mux.finish()], { type: 'video/mp4' });
  }
  cancel() { try { this.enc && this.enc.close(); } catch (_) { /* */ } }
}

/** その場で録画（音つき） */
export class LiveRecorder {
  constructor({ canvas, fps = 60, audio = null, source = null, bitrate = 16e6 }) {   // source：音の元（撮影ツールのまとめ＝BGM も入る。無ければ audio.master）
    const vs = canvas.captureStream(fps);
    const tracks = [...vs.getVideoTracks()];
    this._dest = null;
    const src = source || (audio && audio.master);
    if (audio && audio.ctx && src && audio.ctx.createMediaStreamDestination) {
      try { this._dest = audio.ctx.createMediaStreamDestination(); src.connect(this._dest); tracks.push(...this._dest.stream.getAudioTracks()); this._src = src; } catch (_) { this._dest = null; }
    }
    const stream = new MediaStream(tracks);
    const types = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp9', 'video/webm'];
    this.type = types.find((t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    if (typeof MediaRecorder === 'undefined') throw new Error('このブラウザーでは録画（MediaRecorder）が使えません');
    this.mr = new MediaRecorder(stream, this.type ? { mimeType: this.type, videoBitsPerSecond: bitrate } : { videoBitsPerSecond: bitrate });
    this.parts = []; this.mr.ondataavailable = (e) => { if (e.data && e.data.size) this.parts.push(e.data); };
    this.mr.start(1000);
  }
  get ext() { return /mp4/.test(this.type) ? 'mp4' : 'webm'; }
  stop() {
    return new Promise((res) => {
      this.mr.onstop = () => {
        if (this._dest && this._src) { try { this._src.disconnect(this._dest); } catch (_) { /* */ } }
        res(new Blob(this.parts, { type: this.type || 'video/webm' }));
      };
      this.mr.stop();
    });
  }
}
