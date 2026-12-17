// [2026-12-16] 撮影モードのゲーム側（main.js から呼ぶ所をまとめた）。本人の言葉：
//   「自機は映さない　あくまでも主観視点だし　なんなら目線だけ動かすのも含めて入れたい」
//   「オービタルでは操作記録を保存。別ツールで、操作記録から動画に録画。変換する前にどの部分を使うか編集できるようにしよう」
// ふつうの遊び（開発者モードがオフで、URL に ?shoot= が無い）では何もしない。
//   開発者モード：場面に入って動き出したところから、いつも操作記録を取る（メモリの中だけ）。
//     F6＝お手本の自動操縦（今の形でエース飛行）オン・オフ、F7＝いまの飛行を保存（撮影ツールで開ける）、一時停止の「開発者：」の行にも同じボタン＋「撮影ツール」。
//   ?shoot=demo&scene=<名前>：その場面へ自動で入り、自動操縦で飛んで、終わったら記録を保存（撮影ツールから開く）。
//   ?shoot=play：撮影ツール（shoot.html）の中で動く再生役。window.__shoot から記録を読み込み、範囲を再生・録画・書き出しする。
//     [2026-12-16] 本人「どちらもお願いします」（HUD と音）：書き出しのコマに HUD（画面の文字・枠・計器）を重ねる（opts.hud、区間ごと）。
//     音は別の回で録る（recordAudio）：音の時計に合わせて実時間で同じ範囲を流し、スピーカー行きの音（効果音・BGM・無線の声）を標本単位で切り出す。
//     1コマずつの書き出しの間と早送りの間は、スピーカーの音を消す（録音には関係ない）。
import { FlightRecorder, FlightTrack, seededRandom, saveRecord } from './flightrec.js';
import { createAutopilot, AP_SCENES } from './autopilot.js';
import { LiveRecorder } from './exporter.js';
import { installAudioTap } from './audio_tap.js';   // [2026-12-16] 撮影ツール：音を録る（再生役のときだけ）
import { createHudRaster } from './hud_raster.js';   // [2026-12-16] 撮影ツール：HUD を書き出しのコマへ描き写す

const ONE_SHOT = ['msl', 'xform', 'flip', 'barrel', 'qb', 'jump', 'dodge', 'land', 'view', 'drift', 'selHit', 'selDenied', 'atkHit', 'ndl', 'orb'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createShoot(G) {
  const { THREE, S, player, input, cockpit, wing } = G;
  const Q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');
  const MODE = Q.get('shoot');                       // 'demo' | 'play' | null
  const SCENE = Q.get('scene');
  const devOn = () => !!MODE || G.isDevMode();
  const rec = new FlightRecorder();
  const origRandom = Math.random;
  let ap = null, apScene = null, demoSaved = false;
  let wasTitle = true, placeKey = null;
  const look = { yaw: 0, pitch: 0 };
  // ---- 再生（?shoot=play）
  const R = { track: null, rec: null, opts: null, state: 'idle', t: 0, i: -1, inS: null, gate: false, onDone: null, onProg: null, exp: null, live: null, fixed: 0, ffK: 8, pose: {}, pose2: {}, look: { yaw: 0, pitch: 0 }, outT: 0, wantT: 0 };
  const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();

  const msg = (t, k) => G.mlog && G.mlog(t, k || 'i');
  // ---- 音を録る係（再生役のときだけ。AudioContext ができる前に、スピーカー行きの音を1本にまとめる仕掛けを入れる）
  const AT = MODE === 'play' ? installAudioTap() : null;
  let TP = null;
  const tapOf = () => { if (!AT || !G.audio || !G.audio.ctx) return null; return TP || (TP = AT.tap(G.audio.ctx)); };
  const mute = (on) => { const t = tapOf(); if (t) t.mute(on); };

  // ---- 自動操縦の周り（env）
  const env = {
    probe(o, d, L) {
      let r = G.rayObstacle(o, d, L);
      const sh = S.stageHost; if (sh && sh.aiRay) r = Math.min(r, sh.aiRay(o, d, Math.min(r, L))); else if (sh && sh.clip) r = Math.min(r, sh.clip(o, d, L));   // [2026-12-17] ステージの構造物も見る
      if (S.dest) {   // 地面（峡谷の壁・起伏）：粗く刻んで、最初に潜った区間を二分して詰める（壁沿いに飛ぶとき距離が正確に要る）
        const Lr = Math.min(r, L); let k0 = 0;
        for (const k of [0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
          _v2.copy(o).addScaledVector(d, Lr * k);
          if (_v2.y < G.groundY(_v2) + 2) { let a = k0, b = k; for (let it = 0; it < 5; it++) { const m = (a + b) / 2; _v2.copy(o).addScaledVector(d, Lr * m); if (_v2.y < G.groundY(_v2) + 2) b = m; else a = m; } r = Math.min(r, Lr * a); break; }
          k0 = k;
        }
      }
      return r;
    },
    obstacles(pos, Rr) {
      const out = [], R2 = Rr * Rr;
      for (const it of G.field.items || []) { if (it.dead || !(it.r > 0)) continue; const dx = it.pos.x - pos.x, dy = it.pos.y - pos.y, dz = it.pos.z - pos.z; if (dx * dx + dy * dy + dz * dz > R2) continue; const e = it.r + (it.h || 0); out.push({ c: [it.pos.x, it.pos.y, it.pos.z], h: [e, e, e], s: !(it.h > 0) }); }   // s：球（脇の距離は半径そのまま）
      for (const bx of G.world.boxes || []) { const b = bx.b; const cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, cz = (b[2] + b[5]) / 2; const dx = cx - pos.x, dy = cy - pos.y, dz = cz - pos.z; if (dx * dx + dy * dy + dz * dz > R2) continue; out.push({ c: [cx, cy, cz], h: [(b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2] }); }
      return out;
    },
    ground: (p) => G.groundY(p),
    route: (p, ahead) => { const sh = S.stageHost; return sh && sh.aiRoute ? sh.aiRoute(p, ahead) : null; },   // [2026-12-17] ステージの通り道（谷など）
    foes() { const out = []; for (const t of G.weapons.targets && G.weapons.targets.list ? G.weapons.targets.list : []) if (t.alive && t.pos) out.push(t); return out; },
    get bounds() { const D = S.dest; if (D && D.base) return { c: [D.base.x, D.base.y, D.base.z], r: D.radius || G.DEST_R }; return G.field && G.field.radius ? { c: [0, 0, 0], r: G.field.radius } : null; },   // 宇宙：岩の広がり（半径8.5km）の外へ出ない
    weapons: { lzState: () => G.weapons.lz.state, lzFull: () => !!G.weapons.lz.full },
  };
  const apState = () => ({ pos: player.pos, quat: player.quat, vel: player.vel, form: player.form, xf: player.xf, mode: S.mode, taxiHold: !!S.taxiHold });

  function startAP(scene) {
    const city = G.curStart && G.curStart() === 'icarus';   // [2026-12-17] イカロスの街なら街の飛び方（低く・ビルの合間）
    apScene = scene || (player.form === 'ms' ? (city ? 'city_af' : 'ace_af') : (city ? 'city_of' : 'ace_of'));
    ap = createAutopilot({ THREE, scene: apScene, phone: !!G.phone });
    G.weapons.unlimited = true; rec.note(0, 'autopilot', apScene); rec.unlimited = true;
    msg(`お手本の自動操縦：${ap.label}（F6 で止める）`);
  }
  function stopAP(say = true) { if (!ap) return; ap = null; if (say) msg('お手本の自動操縦：止めました'); }

  async function saveNow(name) {
    if (!rec.on || rec.n < 30) { msg('操作記録：まだ記録がありません（場面に入って飛び始めてから）', 'w'); return null; }
    rec.mark('保存');
    const r = rec.toRecord(name || `自分の飛行 ${new Date().toLocaleString('ja-JP')}`, { unlimited: !!rec.unlimited, destQ: G.destQ || null, scene: apScene || null });
    try { const id = await saveRecord(r); msg(`操作記録を保存しました（${Math.round(r.sec)}秒）。撮影ツールで開けます`, 'g'); notifyTool('saved', id); return id; }
    catch (e) { msg(`操作記録を保存できませんでした（${e.message}）`, 'w'); return null; }
  }
  function notifyTool(kind, data) { try { if (window.parent !== window && window.parent.__shootTool) window.parent.__shootTool.notify(kind, data); } catch (_) { /* 別のサイトの枠の中なら何もしない */ } }

  // ---- 場面に入ったか（記録の始まり）
  function gateOpen(dt) { return !S.title && S.mode !== 'title' && !S.destLoading && dt > 0 && !!G.curStart(); }
  function onGate() {
    const ctx = { start: G.curStart(), episode: S.episode || null, destQ: G.destQ || null, phone: !!G.phone, quality: G.quality ? G.quality.level : null };
    rec.reset(ctx); rec.unlimited = !!ap;
    Math.random = seededRandom(rec.seed);   // 再生で同じ並びになるよう、記録の始めから決まった乱数に（開発者モード・撮影のときだけ）
    if (MODE === 'demo' && SCENE && !ap) startAP(SCENE);
  }

  // ---- 開発者の行（一時停止画面）
  function devButtons(row) {
    if (!row) return;
    const add = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', (e) => { e.stopPropagation(); fn(); }); row.appendChild(b); return b; };
    add('お手本の自動操縦（F6）', () => (ap ? stopAP() : startAP()));
    add('いまの飛行を保存（F7）', () => saveNow());
    add('撮影ツール', () => { try { window.open('shoot.html', '_blank'); } catch (_) { location.href = 'shoot.html'; } });
  }

  // =========================================================== 再生（?shoot=play）
  function poseAt(t, o) {   // 記録の t 秒の姿（コマの間はなめらかに）
    const T = R.track, i = T.indexAt(t), t0 = T.timeOf(i), dt = T.dt(i) || 1e-6, k = clamp((t - t0) / dt, 0, 1);
    const a = T.frame(i - 1, R.pose), b = T.frame(i, R.pose2);
    if (i === 0) { o.p = _v.set(b.px, b.py, b.pz).clone(); o.q = _q1.set(b.qx, b.qy, b.qz, b.qw).clone(); o.v = _v2.set(b.vx, b.vy, b.vz).clone(); o.ly = b.lookYaw; o.lp = b.lookPitch; o.i = i; return o; }
    o.p = new THREE.Vector3(a.px + (b.px - a.px) * k, a.py + (b.py - a.py) * k, a.pz + (b.pz - a.pz) * k);
    o.q = _q1.set(a.qx, a.qy, a.qz, a.qw).clone().slerp(_q2.set(b.qx, b.qy, b.qz, b.qw), k);
    o.v = new THREE.Vector3(a.vx + (b.vx - a.vx) * k, a.vy + (b.vy - a.vy) * k, a.vz + (b.vz - a.vz) * k);
    o.ly = a.lookYaw + (b.lookYaw - a.lookYaw) * k; o.lp = a.lookPitch + (b.lookPitch - a.lookPitch) * k; o.i = i;
    return o;
  }
  const cur = {};
  function applyPose() {
    if (!R.gate || !R.track) return;
    poseAt(R.t, cur); player.pos.copy(cur.p); player.quat.copy(cur.q); player.vel.copy(cur.v);
    player.hull = 100; player.shield = 100;
  }
  let inSt = null;
  function applyInput(out) {
    const T = R.track; const j = T.indexAt(R.t);
    const prev = R.i;
    inSt = T.inputAt(j, inSt);
    for (const k in out) if (typeof out[k] === 'number') out[k] = 0; else if (typeof out[k] === 'boolean') out[k] = false; else out[k] = null;
    Object.assign(out, inSt.out);
    // 1回だけの操作（変形・ミサイル…）は、そのコマに入ったときだけ。間のコマで押されていたものも拾う
    for (const k of ONE_SHOT) out[k] = (k === 'dodge' ? null : (typeof out[k] === 'number' ? 0 : false));
    if (j !== prev) {
      let st2 = T.inputAt(Math.max(0, prev), null);
      for (let x = Math.max(0, prev + 1); x <= j; x++) { st2 = T.inputAt(x, st2); for (const k of ONE_SHOT) { const v = st2.out[k]; if (v) out[k] = v; } }
      if (prev < 0) for (const k of ONE_SHOT) out[k] = inSt.out[k] != null ? inSt.out[k] : out[k];
    }
    R.i = j;
  }

  /** 音を録る回：音の時計 ct のときに、記録の何秒にいるべきか */
  function audTarget(ct) { return Math.min(R.outS, R.inS + Math.max(0, ct - R.t0a) * (R.opts.slow || 1)); }
  function setExportSize(on) {
    if (on) { S.shootSize = { w: R.opts.width, h: R.opts.height }; R._pr = G.renderer.getPixelRatio(); G.renderer.setPixelRatio(1); }
    else { S.shootSize = null; if (R._pr) G.renderer.setPixelRatio(R._pr); }
    G.resize();
  }
  function cockpitShow() { return !R.opts || R.opts.cockpit !== false; }

  const api = {
    /** 記録を読み込み、その場面へ入る（ページを開いた直後に1回） */
    load(record, opts = {}) {
      R.rec = record; R.track = new FlightTrack(record); R.opts = Object.assign({ gaze: 'rec', cockpit: true, slow: 1, width: 1920, height: 1080, fps: 60, hud: true }, opts);
      R.state = 'entering'; R.gate = false; R.t = 0; R.i = -1; inSt = null;
      if (record.unlimited) G.weapons.unlimited = true;
      const start = record.ctx && record.ctx.start;
      G.enter(start || 'free');
      return new Promise((res) => { R.onReady = res; });
    },
    setOpts(o) { Object.assign(R.opts, o); },
    get state() { return R.state; }, get time() { return R.t; }, get length() { return R.track ? R.track.sec : 0; },
    /** in〜out 秒を再生（rec＝録画もする） */
    play(inS, outS, { live = false } = {}) { return run('play', inS, outS, { live }); },
    /** 1コマずつ描いて sink へ渡す（sink＝{ busy(): bool, frame(canvas) }。動画にまとめるのは撮影ツールの側。いくつもの区間を1本につなぐため） */
    render(inS, outS, sink) { R.sink = sink; return run('pv', inS, outS, {}); },
    /** 同じ範囲を実時間で流して音だけ録る。終わると { pcm: { L, R, sr } }（長さ＝範囲÷スロー） */
    recordAudio(inS, outS) { if (!AT) return Promise.reject(new Error('このブラウザーでは音を録れません')); return run('aud', inS, outS, {}); },
    get canRecordAudio() { return !!AT; },
    stop() { if (['play', 'pv', 'ff', 'aud', 'arming'].includes(R.state)) { R.stopReq = true; } },
    onProgress(fn) { R.onProg = fn; },
  };
  function run(kind, inS, outS, { live }) {
    if (!R.track || !R.gate) return Promise.reject(new Error('まだ場面に入っていません'));
    inS = clamp(inS, 0, R.track.sec); outS = clamp(outS, inS + 0.1, R.track.sec);
    if (inS < R.t - 1e-3) return Promise.reject(new Error('もう過ぎた所です。読み込み直してから選んでください'));
    R.kind = kind; R.inS = inS; R.outS = outS; R.live = live; R.stopReq = false; R.state = 'ff'; R.outT = 0;
    mute(true);   // 早送りの間の音はスピーカーへ出さない
    return new Promise((res, rej) => { R.onDone = res; R.onErr = rej; });
  }
  async function beginRange() {
    R.state = R.kind; R.outT = 0;
    G.cockPassShow(cockpitShow());
    if (R.kind === 'aud') { R.state = 'arming'; armAudio().catch((e) => { R.state = 'ready'; mute(false); R.onErr && R.onErr(e); }); return; }
    mute(R.kind === 'pv');
    if (R.kind === 'pv') {
      setExportSize(true); R.nOut = 0;
    } else if (R.live) {
      const tp = tapOf();
      try { R.liveRec = new LiveRecorder({ canvas: G.canvas, fps: 60, audio: G.audio, source: tp ? tp.bus.inp : null }); } catch (e) { R.liveRec = null; msg(e.message, 'w'); }
    }
  }
  async function armAudio() {   // 音の部屋を起こし、録音の部品を読み込み、少し先の時刻から録り始める
    const A = G.audio; if (A.init) A.init();
    const ctx = A.ctx; if (!ctx) throw new Error('音の部屋（AudioContext）がありません');
    if (ctx.state !== 'running') { try { await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 1500))]); } catch (_) { /* 下で調べる */ } }
    if (ctx.state !== 'running') throw new Error('ブラウザーが音を止めています。撮影ツールの画面を一度クリックしてから、もう一度書き出してください');
    const tp = tapOf(); await tp.prepare();
    if (R.stopReq) { R.state = 'ready'; R.onDone && R.onDone({ blob: null, stopped: true, frames: 0, pcm: null }); return; }
    R.t0a = ctx.currentTime + 0.08; await tp.start(R.t0a);
    mute(false); R.state = 'aud';
  }
  function hudFrame() {   // 書き出しのコマ＝ゲームの絵＋HUD（画面の文字・枠・計器）
    const w = R.opts.width, h = R.opts.height;
    if (!R.hudCv) { R.hudCv = document.createElement('canvas'); R.hudR = createHudRaster(window, document); }
    const cv = R.hudCv; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext('2d'); g.drawImage(G.canvas, 0, 0, w, h); R.hudR.draw(g, w, h);
    return cv;
  }
  async function endRange(stopped) {
    const kind = R.state; R.state = 'ready';
    let blob = null, ext = 'mp4', pcm = null;
    try {
      if (kind === 'pv') { setExportSize(false); R.sink = null; }
      else if (kind === 'aud') { const tp = tapOf(); if (stopped) tp.abort(); else pcm = await tp.end(R.t0a + (R.outS - R.inS) / (R.opts.slow || 1)); }
      else if (R.liveRec) { blob = await R.liveRec.stop(); ext = R.liveRec.ext; R.liveRec = null; }
    } catch (e) { mute(false); R.onErr && R.onErr(e); return; }
    mute(false);
    R.onDone && R.onDone({ blob, ext, stopped: !!stopped, frames: R.nOut || 0, pcm });
  }

  // =========================================================== main.js から呼ぶ所
  return {
    get mode() { return MODE; }, get autopilot() { return ap; }, recorder: rec, api,
    /** 準備ができたとき（READY）。お手本・再生ならここで場面へ */
    ready() {
      if (MODE === 'play') { window.__shoot = api; notifyTool('ready'); }
      if (MODE === 'demo' && SCENE) { const s = AP_SCENES[SCENE] ? SCENE : 'ace_of'; const a = createAutopilot({ THREE, scene: s }); const at = Q.get('at'); msg(`お手本：${a.label} の場面へ入ります`); G.enter(at && /^[a-z0-9_]+$/.test(at) ? at : a.start); }   // [2026-12-17] &at=<入り方>：その場面の飛び方を、別のステージで試す（自動操縦の通し試験）
    },
    /** フレームの始め。{ skip, dt, noRender } を返す（null＝ふだんどおり） */
    frameBegin(raw) {
      if (MODE !== 'play' || !R.track) return null;
      if (!R.gate) return null;
      if (R.state === 'ff') {   // 範囲の始めまで描かずに早送り（1回の描画の間に何コマも進める）
        let n = 0;
        while (n < R.ffK && R.inS - R.t > 1e-4 && !R.stopReq) { const d = Math.min(R.track.dt(R.track.indexAt(R.t)) || 1 / 60, R.inS - R.t); G.step(d); n++; }
        if (R.stopReq) { R.state = 'ready'; R.onDone && R.onDone({ blob: null, stopped: true, frames: 0 }); return { skip: true }; }
        if (R.inS - R.t <= 1e-4) beginRange();
        else if (R.onProg) R.onProg({ t: R.t, k: 0, state: 'ff' });
        return { skip: true };
      }
      if (R.state === 'pv') {
        if (!R.sink || R.sink.busy()) return { skip: true };
        return { dt: (R.opts.slow || 1) / R.opts.fps, fixed: true };
      }
      if (R.state === 'play') return { dt: clamp(raw, 0, 0.05) * (R.opts.slow || 1) };
      if (R.state === 'aud') {   // 音を録る回：ゲームの時間を音の時計に合わせる（重くて遅れたら、描かずに追いつく）
        const tgt = audTarget(G.audio.ctx.currentTime);
        let n = 0; while (tgt - R.t > 0.05 && n < 6) { G.step(0.05); n++; }
        return { dt: clamp(tgt - R.t, 0, 0.05) };
      }
      if (R.state === 'ready' || R.state === 'entering' || R.state === 'arming') return { dt: 0 };
      return null;
    },
    /** 再生で使う：このフレームの時間を進める（main.js が simulate の前に呼ぶ） */
    advance(dt) { if (MODE === 'play' && R.gate && dt > 0) R.t = Math.min(R.track.sec, R.t + dt); },
    override(out) {
      if (input.hit && input.hit('F6') && devOn() && MODE !== 'play') { if (ap) stopAP(); else startAP(); }
      if (input.hit && input.hit('F7') && devOn() && MODE !== 'play') saveNow();
      if (MODE === 'play' && R.gate && R.track) { applyInput(out); return; }
      if (ap && !S.paused) {
        if (G.locked()) return;   // 演出で操作が止まっている間は触らない
        ap.update(Math.max(1 / 240, S.rawDt || 1 / 60), apState(), out, env);
        player.hull = 100; player.shield = 100;
      }
    },
    afterPilot() { if (MODE === 'play') applyPose(); },
    beforeCamera() { if (MODE === 'play') applyPose(); },
    /** 自動で見る先（見どころ）：僚機・すれすれで過ぎる物。無ければ null */
    lookTrack() {
      const gz = MODE === 'play' && R.opts ? R.opts.gaze : ap ? 'auto' : null;
      if (gz !== 'auto') return null;
      const t = MODE === 'play' ? R.t : rec.seconds, slot = Math.floor(t / 4.5), ph = t - slot * 4.5;
      const rnd = seededRandom(slot * 9301 + 49297)();
      if (ph > 2.4 || rnd < 0.35) return null;   // 半分くらいは正面
      const fw = _v.set(0, 0, -1).applyQuaternion(player.quat);
      if (rnd < 0.7) { const w = wing[slot % wing.length]; if (w && w.pos) { _v2.copy(w.pos).sub(player.pos); const d = _v2.length(); if (d > 60 && d < 1600) return { pos: w.pos, max: 1.25 }; } }
      if (ap && ap.waypoint) { _v2.copy(ap.waypoint).sub(player.pos); const d = _v2.length(); if (d > 30 && d < 500 && _v2.dot(fw) / d < 0.8) return { pos: ap.waypoint, max: 1.1 }; }
      return null;
    },
    /** 目線（記録どおり・正面）。cockpit.lookYaw/lookPitch を上書き */
    look(ck) {
      if (MODE !== 'play' || !R.gate || !R.opts) return;
      if (R.opts.gaze === 'rec') { poseAt(R.t, cur); ck.lookYaw = cur.ly; ck.lookPitch = cur.lp; }
      else if (R.opts.gaze === 'front') { ck.lookYaw = 0; ck.lookPitch = 0; }
    },
    /** シミュレーションのあと：記録を取る・場面に入ったかを見る */
    afterSim(dt) {
      if (!devOn()) return;
      const key = S.title ? null : (G.curStart() || null);
      if (key !== placeKey) { placeKey = key; if (!key) { rec.reset(null); Math.random = origRandom; stopAP(false); } }
      if (MODE === 'play') {
        if (!R.gate && R.track && gateOpen(dt)) { R.gate = true; R.t = 0; Math.random = seededRandom(R.rec.seed); R.state = 'ready'; R.onReady && R.onReady(); }
        return;
      }
      if (!rec.on) { if (key && gateOpen(dt)) onGate(); else return; }
      look.yaw = cockpit.lookYaw || 0; look.pitch = cockpit.lookPitch || 0;
      if (dt > 0) {
        rec.push(dt, player, look, input.out);
        if (input.out.msl) rec.note(0, 'msl', null);   // 撮影ツールが使う所を選ぶ手がかり
        const lz = G.weapons.lz; const ls = lz.state + (lz.thin ? 't' : ''); if (ls !== R.lzPrev) { if (lz.state === 'fire' && !lz.thin) rec.note(0, 'beam', null); R.lzPrev = ls; }
      }
      if (ap && ap.done && MODE === 'demo' && !demoSaved) { demoSaved = true; const name = `お手本：${ap.label}`; stopAP(false); saveNow(name).then((id) => notifyTool('demoDone', id)); }
    },
    /** 描いた直後：書き出しのコマを取る・範囲の終わり */
    afterRender(dt) {
      if (MODE !== 'play' || !R.gate) return;
      if (R.state === 'pv' && R.sink) {
        try { R.sink.frame(R.opts.hud !== false ? hudFrame() : G.canvas); R.nOut++; } catch (e) { setExportSize(false); R.state = 'ready'; R.sink = null; R.onErr && R.onErr(e); return; }
        R.outT = R.t - R.inS;
      } else if (R.state === 'play' || R.state === 'aud') R.outT = R.t - R.inS;
      if (R.state === 'pv' || R.state === 'play' || R.state === 'aud') {
        if (R.onProg) R.onProg({ t: R.t, k: clamp(R.outT / (R.outS - R.inS), 0, 1), state: R.state, frames: R.nOut || 0 });
        if (R.t >= R.outS - 1e-4 || R.stopReq) endRange(R.stopReq);
      }
    },
    /** 書き出し中は画質の自動調整を止める */
    get fixedQuality() { return MODE === 'play' && (R.state === 'pv' || R.state === 'ff' || R.state === 'aud'); },
    _audTarget: (ct, r) => { Object.assign(R, r); return audTarget(ct); },   // テスト用
    devButtons,
  };
}
