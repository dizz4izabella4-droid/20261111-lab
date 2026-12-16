// [2026-12-16] 撮影ツール：ゲームの音（効果音・BGM・無線の声）を録る。本人「どちらもお願いします」（HUD と音を書き出しに入れる）。
//   撮影ツールの再生役（?shoot=play）のときだけ install() する。
//   しくみ：
//     ゲームの音は、スピーカー（ctx.destination）へいろいろな所からつながる（master・BGM の要素の音など）。
//     install() で AudioNode の connect／disconnect を包み、スピーカー行きを全部1本の「まとめ」（bus）へ寄せる。
//     まとめ → スピーカー（書き出し中は音を消せる：mute）／まとめ → 録音の部品（AudioWorklet）。
//     録音は音の時計（ctx.currentTime）で t0〜t1 を標本単位で切り出す。映像のコマとは、撮影ツールの側で「コマ数÷コマの速さ」に合わせる。
//   ふだんの遊び・開発者モードでは使わない（何も変わらない）。

const WORKLET = `class ShootTap extends AudioWorkletProcessor {
  constructor() { super(); this.on = false; this.t0 = 0; this.t1 = 1e9; this.L = new Float32Array(8192); this.R = new Float32Array(8192); this.n = 0;
    this.port.onmessage = (e) => { const m = e.data; if (m.cmd === 'start') { this.on = true; this.t0 = m.t0; this.t1 = 1e9; this.n = 0; } else if (m.cmd === 'end') { this.t1 = m.t1; } else if (m.cmd === 'abort') { this.on = false; this.n = 0; } }; }
  flush(done) { const L = this.L.slice(0, this.n), R = this.R.slice(0, this.n); this.port.postMessage({ L, R, done: !!done }, [L.buffer, R.buffer]); this.n = 0; }
  process(inputs) {
    if (!this.on) return true;
    const a = inputs[0] || [], N = 128, t = currentTime, sr = sampleRate;
    const s = Math.max(0, Math.min(N, Math.round((this.t0 - t) * sr))), e = Math.max(0, Math.min(N, Math.round((this.t1 - t) * sr)));
    const l = a[0], r = a[1] || a[0];
    for (let i = s; i < e; i++) { this.L[this.n] = l ? l[i] : 0; this.R[this.n] = r ? r[i] : 0; this.n++; if (this.n === this.L.length) this.flush(false); }
    if (t + N / sr >= this.t1) { this.on = false; this.flush(true); }
    return true;
  }
}
registerProcessor('shoot-tap', ShootTap);`;

let installed = null;

/** スピーカー行きを「まとめ」へ寄せる（1回だけ）。返り値：tap(ctx) でその音の部屋の録音係 */
export function installAudioTap() {
  if (installed) return installed;
  if (typeof AudioNode === 'undefined' || typeof AudioDestinationNode === 'undefined') return null;
  const conn = AudioNode.prototype.connect, disc = AudioNode.prototype.disconnect;
  const buses = new WeakMap();
  function busOf(ctx) {
    let b = buses.get(ctx); if (b) return b;
    const inp = ctx.createGain(), out = ctx.createGain();
    b = { inp, out, ctx, node: null, ready: null, waiting: null, parts: [] };
    buses.set(ctx, b);   // 先に入れる（下の connect が自分を寄せないように）
    conn.call(inp, out); conn.call(out, ctx.destination);
    return b;
  }
  AudioNode.prototype.connect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode) { const b = busOf(dest.context); if (this !== b.out && this !== b.inp) return conn.call(this, b.inp, ...rest); }
    return conn.call(this, dest, ...rest);
  };
  AudioNode.prototype.disconnect = function (dest, ...rest) {
    if (dest instanceof AudioDestinationNode) { const b = buses.get(dest.context); if (b && this !== b.out) return disc.call(this, b.inp, ...rest); }
    return disc.call(this, dest, ...rest);
  };
  function tap(ctx) {
    const b = busOf(ctx);
    async function ensure() {
      if (b.node) return b.node;
      if (!b.ready) b.ready = (async () => {
        if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') throw new Error('このブラウザーでは音を録れません（AudioWorklet なし）');
        const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
        try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
        const node = new AudioWorkletNode(ctx, 'shoot-tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
        const z = ctx.createGain(); z.gain.value = 0;
        conn.call(b.inp, node); conn.call(node, z); conn.call(z, ctx.destination);   // 録音の部品を毎回動かすため（音は出さない）
        node.port.onmessage = (e) => { const m = e.data; b.parts.push(m); if (m.done && b.waiting) { const w = b.waiting; b.waiting = null; w(join(b.parts, ctx.sampleRate)); b.parts = []; } };
        b.node = node; return node;
      })();
      return b.ready;
    }
    return {
      bus: b,
      /** 準備（録音の部品を読み込む）。先に呼んでおくと始まりが遅れない */
      prepare: ensure,
      /** 音の時計の t0 秒から録り始める */
      async start(t0) { const n = await ensure(); b.parts = []; b.waiting = null; n.port.postMessage({ cmd: 'start', t0 }); },
      /** t1 秒で止める。録った音 { L, R, sr } を返す */
      end(t1) {
        if (!b.node) return Promise.resolve(null);
        return new Promise((res) => { b.waiting = res; b.node.port.postMessage({ cmd: 'end', t1 }); setTimeout(() => { if (b.waiting === res) { b.waiting = null; res(join(b.parts, ctx.sampleRate)); b.parts = []; } }, Math.max(1500, (t1 - ctx.currentTime) * 1000 + 1500)); });
      },
      abort() { if (b.node) b.node.port.postMessage({ cmd: 'abort' }); b.parts = []; b.waiting = null; },
      /** スピーカーの音を消す・戻す（録音には効かない） */
      mute(on) { try { b.out.gain.setValueAtTime(on ? 0 : 1, ctx.currentTime); } catch (_) { b.out.gain.value = on ? 0 : 1; } },
    };
  }
  installed = { tap, busOf };
  return installed;
}

/** 録った塊をつなぐ */
export function join(parts, sr) {
  let n = 0; for (const p of parts) n += p.L.length;
  const L = new Float32Array(n), R = new Float32Array(n); let o = 0;
  for (const p of parts) { L.set(p.L, o); R.set(p.R, o); o += p.L.length; }
  return { L, R, sr };
}
