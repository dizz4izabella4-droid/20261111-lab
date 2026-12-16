// [2026-12-16] 撮影ツール：区間ごとに録った音を、書き出す動画のコマに合わせて1本に並べる。本人「どちらもお願いします」（HUD と音）。
//   区間 k の音は「その区間の最初のコマ番号 ÷ コマの速さ」の時刻に置き、長さは「その区間のコマ数 ÷ コマの速さ」に切りそろえる（足りなければ無音）。
//   だから区間をいくつつないでも、絵と音はずれない（ずれるとしたら1標本＝1/48000 秒まで）。つなぎ目は 10 ミリ秒でなめらかに。
//   タイトルコールは無音。AudioEncoder（AAC、無ければ Opus）で動画へ入れる。使えないブラウザーでは WAV を別に保存する。

export const MIX_SR = 48000;   // Opus は 48000 だけなので、こちらにそろえる

/** 標本の速さを変える（直線で間をとる）。同じならそのまま */
export function resample(x, from, to) {
  if (from === to || !x.length) return x;
  const n = Math.round(x.length * to / from), y = new Float32Array(n), k = from / to;
  for (let i = 0; i < n; i++) { const p = i * k, j = Math.floor(p), f = p - j; const a = x[Math.min(j, x.length - 1)], b = x[Math.min(j + 1, x.length - 1)]; y[i] = a + (b - a) * f; }
  return y;
}

/**
 * parts：[{ start: 最初のコマ番号, frames: コマ数, pcm: { L, R, sr } | null }]、fps：コマの速さ、total：全体のコマ数
 * 返り値：{ L, R, sr }（長さ＝total ÷ fps 秒ちょうど）
 */
export function placeAudio(parts, fps, total, sr = MIX_SR) {
  const N = Math.round(total / fps * sr), L = new Float32Array(N), R = new Float32Array(N);
  const fade = Math.round(sr * 0.01);
  for (const p of parts) {
    if (!p || !p.pcm || !p.frames) continue;
    const off = Math.round(p.start / fps * sr), len = Math.min(Math.round(p.frames / fps * sr), N - off);
    if (len <= 0) continue;
    const a = resample(p.pcm.L, p.pcm.sr, sr), b = resample(p.pcm.R || p.pcm.L, p.pcm.sr, sr);
    const m = Math.min(len, a.length);
    for (let i = 0; i < m; i++) {
      const g = Math.min(1, i / fade, (m - 1 - i) / fade);
      L[off + i] = a[i] * g; R[off + i] = b[i] * g;
    }
  }
  return { L, R, sr };
}

/** 無音か（録れていないときの確かめ） */
export function peak(pcm) { let m = 0; for (const ch of [pcm.L, pcm.R]) for (let i = 0; i < ch.length; i++) { const v = Math.abs(ch[i]); if (v > m) m = v; } return m; }

/** 16 ビットの WAV（AudioEncoder が無いとき、動画とは別に保存する） */
export function toWav({ L, R, sr }) {
  const n = L.length, buf = new ArrayBuffer(44 + n * 4), d = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) d.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); w(8, 'WAVE'); w(12, 'fmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true);
  d.setUint32(24, sr, true); d.setUint32(28, sr * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++, o += 4) { d.setInt16(o, Math.max(-1, Math.min(1, L[i])) * 32767, true); d.setInt16(o + 2, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  return new Uint8Array(buf);
}

/** AudioEncoder で符号にして mux へ入れる（AAC → Opus の順に試す）。使えなければ null */
export async function encodeInto(mux, pcm, { AudioEncoderC = globalThis.AudioEncoder, AudioDataC = globalThis.AudioData } = {}) {
  if (typeof AudioEncoderC === 'undefined' || !AudioEncoderC) return null;
  const sr = pcm.sr;
  const tries = [{ codec: 'mp4a.40.2', kind: 'aac', bitrate: 192000 }, { codec: 'opus', kind: 'opus', bitrate: 160000 }];
  for (const t of tries) {
    const cfg = { codec: t.codec, sampleRate: sr, numberOfChannels: 2, bitrate: t.bitrate };
    try { const r = await AudioEncoderC.isConfigSupported(cfg); if (!r || !r.supported) continue; } catch (_) { continue; }
    let err = null, set = false;
    const enc = new AudioEncoderC({
      output: (ch, meta) => {
        if (!set) { mux.setAudio({ codec: t.kind, sampleRate: sr, channels: 2, description: meta && meta.decoderConfig ? meta.decoderConfig.description || null : null }); set = true; }
        const u = new Uint8Array(ch.byteLength); ch.copyTo(u);
        mux.addAudio(u, Math.max(1, Math.round((ch.duration || 0) * sr / 1e6)) || (t.kind === 'aac' ? 1024 : 960));
      },
      error: (e) => { err = e; },
    });
    try {
      enc.configure(cfg);
      const step = 4800;
      for (let i = 0; i < pcm.L.length; i += step) {
        const n = Math.min(step, pcm.L.length - i), data = new Float32Array(n * 2);
        data.set(pcm.L.subarray(i, i + n), 0); data.set(pcm.R.subarray(i, i + n), n);
        const ad = new AudioDataC({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / sr), data });
        enc.encode(ad); ad.close();
        while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 2));
        if (err) throw err;
      }
      await enc.flush(); enc.close();
      if (err) throw err;
      if (set) return t.kind;
    } catch (e) { try { enc.close(); } catch (_) { /* */ } if (set) throw e; }
  }
  return null;
}
