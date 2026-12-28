// [2026-12-17] 試し撮り（開発者モードだけ）。Mac でテスト版を遊びながら写真を撮り、あとで写真を見て見た目の乱れを直すための道具。
//   本人「公開前にテスト版をMacに落としてプレイ、プレイ中に不定期に撮影、プレイ後その写真で分析、修正」
//   本人「開発者モードのときは、右スティック押し込みでも撮れるようにして。データ保存先はデスクトップでいいや」
// ・遊んでいる間（タイトル・一時停止を除く）は 4〜14 秒おきにランダムで自動撮影。R3（右スティック押し込み）か F8 でその場で 1 枚。
// ・tools/devshot/server.mjs から開いたときは、その受け取り役へ送る（Mac のデスクトップの orbital_shots/日時/ に JPEG と JSON）。
//   受け取り役がいないとき（公開版など）は、ブラウザのダウンロードに JPEG を落とす（控えは JPEG の中のコメント。読み出しは tools/devshot/read_meta.mjs）。
// ・各写真の控え：ステージ・話・場面・自機の位置と向き・カメラ・時刻・FPS・画質・撮った理由（ビルドのコミットは受け取り役が足す）。
// ・開発者モードがオフのときは何もしない（受け取り役への問い合わせもしない）。画面の文字（HUD）は写らない（3D の画面だけ）。
export const DEVSHOT = Object.freeze({ autoMin: 4, autoMax: 14, quality: 0.9, maxInFlight: 2, dlGapMs: 1500 });

/**
 * @param {object} o - { canvas, isDevMode, S, player, camera, input, quality, phone, fetch, now, random, download }
 */
export function createDevShot(o) {
  const S = o.S, player = o.player, camera = o.camera, input = o.input;
  const rnd = o.random || Math.random;
  const fetchFn = o.fetch || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
  const nowISO = o.now || (() => new Date().toISOString());
  let next = DEVSHOT.autoMin + rnd() * (DEVSHOT.autoMax - DEVSHOT.autoMin);
  let pending = null, inFlight = 0, seq = 0, server = null, pinged = false, toastEl = null, toastT = 0;
  const stats = { taken: 0, sent: 0, downloaded: 0, failed: 0 };
  const dlGap = o.dlGap != null ? o.dlGap : DEVSHOT.dlGapMs;
  let dlChain = Promise.resolve();

  function ping() {
    pinged = true;
    if (!fetchFn || typeof location === 'undefined' || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { server = false; return; }
    fetchFn('/__devshot/ping').then((r) => r.ok ? r.json() : null).then((j) => { server = !!(j && j.ok); if (server) toast('試し撮り：デスクトップへ保存します'); }).catch(() => { server = false; });
  }
  function playing() { return !S.title && !S.paused && !S.warping; }
  function stageName() { return (S.dest && S.dest.gate && S.dest.gate.d && S.dest.gate.d.id) || (S.dest && S.dest.id) || (S.title ? 'title' : 'space'); }   // [2026-12-17] 行き先の外（母艦・発艦・宇宙）は space

  /** 毎コマ、入力を読んだ後に呼ぶ */
  function frame(raw) {
    if (o.phone) return;   // [2026-12-28] 本人「スマホだと毎度止まるので、無い方がいい」：スマホでは自動も R3／F8 も撮らない（問い合わせ・知らせも出さない）
    if (!o.isDevMode()) { pending = null; return; }
    if (!pinged) ping();
    const manual = (input.hit && (input.hit('F8'))) ? 'f8' : (input.gpHit && input.gpHit.r3) ? 'r3' : null;
    if (manual) { pending = manual; return; }
    if (!playing()) return;
    next -= Math.min(0.1, Math.max(0, raw || 0));
    if (next <= 0) { next = DEVSHOT.autoMin + rnd() * (DEVSHOT.autoMax - DEVSHOT.autoMin); if (inFlight < DEVSHOT.maxInFlight) pending = 'auto'; }
  }

  function meta(reason) {
    const p = player && player.pos, q = player && player.quat;
    const r2 = (v) => Math.round(v * 100) / 100;
    let yaw = null, pitch = null, roll = null;
    if (q) {   // 機首は -Z。YXZ の順で角度に
      const x = q.x, y = q.y, z = q.z, w = q.w;
      const m11 = 1 - 2 * (y * y + z * z), m13 = 2 * (x * z + y * w), m21 = 2 * (x * y + z * w), m22 = 1 - 2 * (x * x + z * z), m23 = 2 * (y * z - x * w), m31 = 2 * (x * z - y * w), m33 = 1 - 2 * (x * x + y * y);
      const s = Math.max(-1, Math.min(1, m23));
      pitch = -Math.asin(s); yaw = Math.abs(s) < 0.9999 ? Math.atan2(m13, m33) : Math.atan2(-m31, m11); roll = Math.abs(s) < 0.9999 ? Math.atan2(m21, m22) : 0;
      const d = 180 / Math.PI; yaw = r2(yaw * d); pitch = r2(pitch * d); roll = r2(roll * d);
    }
    const cp = camera && camera.position, cd = camera && camera.getWorldDirection ? camera.getWorldDirection(new camera.position.constructor()) : null;
    return {
      seq: ++seq, reason, time: nowISO(),
      stage: stageName(), episode: S.episode || null, mode: S.mode || null, form: player ? player.form || null : null,
      pos: p ? [r2(p.x), r2(p.y), r2(p.z)] : null, yaw, pitch, roll,
      cam: cp ? { pos: [r2(cp.x), r2(cp.y), r2(cp.z)], dir: cd ? [r2(cd.x), r2(cd.y), r2(cd.z)] : null, fov: camera.fov || null } : null,
      fps: S.perf ? Math.round(S.perf.fps) : null, calls: S.perf ? S.perf.calls : null, quality: o.quality ? o.quality.level : null,
      size: o.canvas ? [o.canvas.width, o.canvas.height] : null,
      url: typeof location !== 'undefined' ? location.pathname + location.search : null,
    };
  }

  function fileBase(m) {
    const t = m.time.replace(/[-:]/g, '').replace(/\..*$/, '').replace('T', '_');
    return `${String(m.seq).padStart(4, '0')}_${t}_${(m.stage || m.episode || m.mode || 'title').replace(/[^a-z0-9_-]/gi, '')}_${m.reason}`;
  }

  function deliver(blob, m) {
    if (server) {
      inFlight++;
      fetchFn('/__devshot/shot', { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'X-Devshot-Meta': encodeURIComponent(JSON.stringify(m)) }, body: blob })
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); stats.sent++; if (m.reason !== 'auto') toast(`試し撮り #${m.seq}`); })
        .catch(() => { stats.failed++; toast('試し撮り：送れませんでした'); })
        .finally(() => { inFlight--; });
      return;
    }
    // [2026-12-18] ダウンロードは 1 枚につき JPEG 1 つだけ（控えは JPEG のコメント欄に入れる）。間を空けて 1 つずつ落とす。
    //   前は JPEG と JSON を同じ瞬間に 2 つ落としていて、Mac のブラウザが先の JPEG を捨て、JSON だけ残っていた（12/18 の試遊：JSON 149件・JPEG 0件）。
    const dl = o.download || downloadBlob;
    const name = fileBase(m) + '.jpg';
    dlChain = dlChain.then(() => withMeta(blob, m)).then((b) => { dl(b, name); stats.downloaded++; if (m.reason !== 'auto') toast(`試し撮り #${m.seq}（ダウンロード）`); })
      .catch(() => { stats.failed++; }).then(() => wait(dlGap));
  }

  /** 描いた直後に呼ぶ（描いたコマをそのまま取る） */
  function afterRender() {
    if (!pending) return;
    const reason = pending; pending = null;
    if (!o.isDevMode() || server === null && pinged && reason === 'auto') return;   // 受け取り役の返事待ちの間の自動は飛ばす
    const c = o.canvas; if (!c || !c.toBlob) return;
    const m = meta(reason); stats.taken++;
    c.toBlob((b) => { if (b) deliver(b, m); else stats.failed++; }, 'image/jpeg', DEVSHOT.quality);
  }

  function toast(msg) {
    if (typeof document === 'undefined') return;
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:70;background:rgba(6,12,20,.8);color:#ffd27a;font:12px system-ui,sans-serif;padding:4px 10px;border-radius:4px;pointer-events:none;transition:opacity .4s'; document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.style.opacity = '1'; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.opacity = '0'; }, 1500);
  }

  return { frame, afterRender, stats, flush: () => dlChain, get server() { return server; }, _meta: meta, _fileBase: fileBase };
}

const wait = (ms) => new Promise((r) => (ms > 0 ? setTimeout(r, ms) : r()));

/** JPEG の頭（SOI と JFIF の APP0 の後ろ）に、控えの JSON をコメント（FF FE）として入れる。入れられなければそのまま返す */
export async function withMeta(blob, m) {
  try {
    const a = new Uint8Array(await blob.arrayBuffer());
    if (a.length < 4 || a[0] !== 0xff || a[1] !== 0xd8) return blob;
    const txt = new TextEncoder().encode('ORBITAL_DEVSHOT ' + JSON.stringify(m));
    if (txt.length > 65000) return blob;
    let at = 2;
    if (a[2] === 0xff && a[3] === 0xe0 && a.length > 6) at = 4 + ((a[4] << 8) | a[5]);
    const seg = new Uint8Array(4 + txt.length);
    seg[0] = 0xff; seg[1] = 0xfe; seg[2] = ((txt.length + 2) >> 8) & 0xff; seg[3] = (txt.length + 2) & 0xff; seg.set(txt, 4);
    return new Blob([a.subarray(0, at), seg, a.subarray(at)], { type: 'image/jpeg' });
  } catch (e) { return blob; }
}
/** JPEG から控えを読む（無ければ null） */
export function readMeta(a) {
  let i = 2;
  while (i + 4 <= a.length && a[i] === 0xff) {
    const mk = a[i + 1], len = (a[i + 2] << 8) | a[i + 3];
    if (mk === 0xda || mk === 0xd9) break;
    if (mk === 0xfe) { const t = new TextDecoder().decode(a.subarray(i + 4, i + 2 + len)); if (t.startsWith('ORBITAL_DEVSHOT ')) { try { return JSON.parse(t.slice(16)); } catch (e) { return null; } } }
    i += 2 + len;
  }
  return null;
}

function downloadBlob(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
