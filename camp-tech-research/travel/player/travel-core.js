// 旅プレイヤーの中核（ブラウザ・試験の両方で同じコードを使う）。
// renderer / camera / scene / 入力 / 音 は一度だけ作り、景色（ステージ）だけを入れ替える。
// 外の世界（fetch・モジュール読み込み・履歴・音声）は引数で受け取るので、node でも動かせる。

export const BGM_FADE = 1.2; // 秒。資料の候補 0.5〜2秒の中ほど

/* ---------------- 音：AudioContext は一つ、GainNode でクロスフェード ---------------- */
export function createAudioDirector({ createContext, fetchArrayBuffer, storage, log = () => {} }) {
  const KEY = 'camp-travel-lab.bgm-v1'; // 本編の 'camp-world.bgm.choice-v1' とは別の鍵（本編に影響させない）
  let wanted = true;
  try { wanted = storage?.getItem(KEY) !== 'off'; } catch {}
  let ctx = null, master = null, desired = null;
  const raw = new Map();     // url -> Promise<ArrayBuffer>（先読み）
  const decoded = new Map(); // url -> Promise<AudioBuffer>
  let voices = [];           // {url, src, gain}
  let token = 0;

  function ensureCtx() {
    if (ctx || !wanted) return ctx;
    ctx = createContext();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    return ctx;
  }
  function prefetch(url, signal) {
    if (!url) return null;
    if (!raw.has(url)) {
      const p = fetchArrayBuffer(url, signal);
      raw.set(url, p);
      p.catch(() => { if (raw.get(url) === p) raw.delete(url); });
    }
    return raw.get(url);
  }
  function decode(url) {
    if (!decoded.has(url)) {
      const p = prefetch(url).then((ab) => ctx.decodeAudioData(ab.slice(0)));
      decoded.set(url, p);
      p.catch(() => decoded.delete(url));
    }
    return decoded.get(url);
  }
  function stopVoice(v, at) {
    try { v.src.stop(at); } catch {}
  }
  async function apply() {
    const my = ++token;
    if (!wanted || !desired || !ensureCtx() || ctx.state === 'closed') return;
    const top = voices[voices.length - 1];
    if (top && top.url === desired && !top.fading) return; // 同じ曲なら続けて鳴らす
    let buf;
    try { buf = await decode(desired); } catch (e) { log({ type: 'bgm-error', url: desired, error: String(e?.message || e) }); return; }
    if (my !== token || !wanted) return; // 連打・戻るで古い要求は捨てる
    const t = ctx.currentTime;
    // 3本目が重ならないように、フェード中の古い声は即座に止める
    for (const v of voices) {
      if (v.fading) { stopVoice(v, t); v.dead = true; }
    }
    voices = voices.filter((v) => !v.dead);
    for (const v of voices) {
      v.fading = true;
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setValueAtTime(v.gain.gain.value, t);
      v.gain.gain.linearRampToValueAtTime(0, t + BGM_FADE);
      stopVoice(v, t + BGM_FADE + 0.05);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + BGM_FADE);
    src.connect(gain).connect(master);
    src.start(t);
    const voice = { url: desired, src, gain, fading: false };
    src.onended = () => { voices = voices.filter((v) => v !== voice); };
    voices.push(voice);
    log({ type: 'bgm-crossfade', to: desired, voices: voices.length, at: t });
  }
  return {
    get wanted() { return wanted; },
    get state() { return !wanted ? 'off' : !ctx ? 'waiting' : ctx.state; },
    get voiceCount() { return voices.length; },
    prefetch,
    setTrack(url) { desired = url || null; if (ctx) apply(); },
    unlock() { // ユーザー操作の中で呼ぶ
      if (!wanted) return;
      ensureCtx();
      if (ctx.state === 'suspended') ctx.resume?.();
      apply();
    },
    toggle() {
      wanted = !wanted;
      try { storage?.setItem(KEY, wanted ? 'on' : 'off'); } catch {}
      if (!wanted) {
        token++;
        if (ctx) { const t = ctx.currentTime; for (const v of voices) stopVoice(v, t); voices = []; }
      } else { this.unlock(); }
      return wanted;
    },
    suspend() { ctx?.suspend?.(); },
    resume() { if (wanted && ctx?.state === 'suspended') ctx.resume(); },
    release(keepUrls) { // 隣の景色以外の音データを手放す
      for (const url of [...raw.keys()]) if (!keepUrls.includes(url)) { raw.delete(url); decoded.delete(url); }
    },
    cachedUrls: () => [...raw.keys()],
  };
}

/* ---------------- 待合所：全部失敗したときの安全な場所（本体に内蔵、通信不要） ---------------- */
export function createWaystation(THREE) {
  const own = [];
  const keep = (x) => (own.push(x), x);
  const root = new THREE.Group();
  root.name = 'stage:waystation';
  const floor = new THREE.Mesh(keep(new THREE.CylinderGeometry(7, 7.4, 0.4, 24)), keep(new THREE.MeshStandardMaterial({ color: 0x8d8778 })));
  floor.position.y = -0.2;
  const post = new THREE.Mesh(keep(new THREE.BoxGeometry(0.2, 2.2, 0.2)), keep(new THREE.MeshStandardMaterial({ color: 0x6b5138 })));
  post.position.set(0, 1.1, -3);
  const sign = new THREE.Mesh(keep(new THREE.BoxGeometry(1.6, 0.5, 0.08)), keep(new THREE.MeshStandardMaterial({ color: 0xd9c39a })));
  sign.position.set(0, 1.9, -3);
  root.add(floor, post, sign);
  return {
    id: 'waystation', title: '待合所', root, builtin: true,
    sky: { background: 0x6d7f93, fog: [0x6d7f93, 10, 40], sun: [0.3, 0.9, 0.2], sunColor: 0xffffff, sunIntensity: 1.6, hemi: [0xbfd0e0, 0x403a33, 1] },
    anchors: { entries: { start: { pos: [0, 0, 3], yaw: 0 } }, exits: { 'to-meadow': { pos: [0, 0, -5.6], yaw: 0, to: 'meadow', entry: 'start', radius: 1.4, prefetch: 5, cancel: 8 } } },
    eyeHeight: 1.62, groundY: () => 0, walkable: (x, z) => Math.hypot(x, z) < 6.4,
    update() {},
    dispose() { root.removeFromParent(); for (const x of own) x.dispose(); root.clear(); },
  };
}

/* ---------------- 入口と出口の対応：B_entry × inverse(A_exit) ---------------- */
export function mapThroughGate(THREE, player, exitA, entryB) {
  const mA = new THREE.Matrix4().compose(new THREE.Vector3(...exitA.pos), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), exitA.yaw), new THREE.Vector3(1, 1, 1));
  const mB = new THREE.Matrix4().compose(new THREE.Vector3(...entryB.pos), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), entryB.yaw), new THREE.Vector3(1, 1, 1));
  const local = new THREE.Vector3(player.x, 0, player.z).applyMatrix4(new THREE.Matrix4().copy(mA).invert());
  // 門をくぐった横のずれだけ残す（前後のずれは入口の位置に揃える）
  local.x = Math.max(-1.5, Math.min(1.5, local.x));
  local.z = 0;
  const out = local.applyMatrix4(mB);
  return { x: out.x, z: out.z, yaw: player.yaw - exitA.yaw + entryB.yaw, pitch: player.pitch };
}

/* ---------------- 景色の入れ替え係 ---------------- */
export function createTravel(env) {
  const { THREE, renderer, scene, camera, loadModule, manifest, audio, history, now, log, message, resolveUrl } = env;
  const yieldFrame = env.yieldFrame || (() => new Promise((r) => setTimeout(r, 0)));
  const LOAD_TIMEOUT = env.loadTimeout ?? 10000;

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  scene.add(hemi, sun);
  scene.fog = new THREE.Fog(0xffffff, 20, 100);
  scene.background = new THREE.Color(0xffffff);
  const skyFrom = {}, skyTo = {};
  let skyT = 1;

  const player = { x: 0, z: 0, yaw: 0, pitch: 0 };
  let current = null;                 // {id, stage}
  const pending = new Map();          // id -> {promise, ac, stage, status, t0, readyMs}
  let transition = null;              // 移動中の要求
  let navToken = 0;
  let cooldownExit = null;            // 失敗した門：一度離れるまで再挑戦しない
  let holdAt = null;                  // 読み込み待ちで門の手前に留める
  const stats = { transitions: [], failures: [], swaps: 0 };

  function snapshotSky() {
    skyFrom.bg = scene.background.clone(); skyFrom.fog = scene.fog.color.clone();
    skyFrom.near = scene.fog.near; skyFrom.far = scene.fog.far;
    skyFrom.sun = sun.color.clone(); skyFrom.sunI = sun.intensity;
    skyFrom.h1 = hemi.color.clone(); skyFrom.h2 = hemi.groundColor.clone(); skyFrom.hI = hemi.intensity;
    skyFrom.dir = sun.position.clone();
  }
  function setSkyTarget(sky, instant) {
    snapshotSky();
    skyTo.bg = new THREE.Color(sky.background); skyTo.fog = new THREE.Color(sky.fog[0]);
    skyTo.near = sky.fog[1]; skyTo.far = sky.fog[2];
    skyTo.sun = new THREE.Color(sky.sunColor); skyTo.sunI = sky.sunIntensity;
    skyTo.h1 = new THREE.Color(sky.hemi[0]); skyTo.h2 = new THREE.Color(sky.hemi[1]); skyTo.hI = sky.hemi[2];
    skyTo.dir = new THREE.Vector3(...sky.sun).normalize().multiplyScalar(30);
    skyT = instant ? 1 : 0;
    applySky(instant ? 1 : 0);
  }
  function applySky(k) {
    const e = k * k * (3 - 2 * k);
    scene.background.copy(skyFrom.bg).lerp(skyTo.bg, e);
    scene.fog.color.copy(skyFrom.fog).lerp(skyTo.fog, e);
    scene.fog.near = skyFrom.near + (skyTo.near - skyFrom.near) * e;
    scene.fog.far = skyFrom.far + (skyTo.far - skyFrom.far) * e;
    sun.color.copy(skyFrom.sun).lerp(skyTo.sun, e); sun.intensity = skyFrom.sunI + (skyTo.sunI - skyFrom.sunI) * e;
    hemi.color.copy(skyFrom.h1).lerp(skyTo.h1, e); hemi.groundColor.copy(skyFrom.h2).lerp(skyTo.h2, e);
    hemi.intensity = skyFrom.hI + (skyTo.hI - skyFrom.hI) * e;
    sun.position.copy(skyFrom.dir).lerp(skyTo.dir, e);
  }

  const entryOf = (id) => manifest.stages[id];

  function withTimeout(p, ms, ac) {
    let timer;
    return Promise.race([p, new Promise((_, rej) => { timer = setTimeout(() => { ac.abort(new Error('timeout')); rej(new Error('読み込みが' + ms / 1000 + '秒で終わりませんでした')); }, ms); })]).finally(() => clearTimeout(timer));
  }

  // 先読み：モジュール読み込み → 形を作る → GPU へ送る準備。音も並行して取りに行く。
  function prefetch(id) {
    if (current?.id === id) return null;
    let job = pending.get(id);
    if (job) return job;
    const info = entryOf(id);
    const ac = new AbortController();
    job = { id, ac, status: 'loading', t0: now(), stage: null };
    if (!info) {
      job.promise = Promise.reject(new Error('目録にない行き先です: ' + id));
    } else {
      if (info.bgm) audio.prefetch(resolveUrl(info.bgm), ac.signal)?.catch(() => {});
      job.promise = withTimeout((async () => {
        const mod = await loadModule(resolveUrl(info.module), ac.signal);
        if (mod.STAGE_API !== 1 || typeof mod.createStage !== 'function') throw new Error('景色の約束（STAGE_API）が違います');
        const stage = await mod.createStage({ THREE, signal: ac.signal, yieldFrame });
        if (ac.signal.aborted) { stage.dispose(); throw ac.signal.reason || new Error('aborted'); }
        job.stage = stage;
        // シェーダーの準備（対応していれば非同期で）
        // 注意：three の compileAsync が終わる前に材質を捨てると three 側で例外になるので、捨てるのは終わってから
        if (renderer.compileAsync) { job.compiling = true; try { await renderer.compileAsync(stage.root, camera, scene); } finally { job.compiling = false; } }
        if (ac.signal.aborted) { stage.dispose(); job.stage = null; throw ac.signal.reason || new Error('aborted'); }
        job.readyMs = now() - job.t0;
        job.status = 'ready';
        log({ type: 'prefetch-ready', id, ms: Math.round(job.readyMs) });
        return stage;
      })(), LOAD_TIMEOUT, ac);
    }
    job.promise.catch((e) => { job.status = 'failed'; job.error = e; });
    pending.set(id, job);
    log({ type: 'prefetch-start', id });
    return job;
  }
  function cancel(id, why) {
    const job = pending.get(id);
    if (!job || transition?.id === id) return;
    pending.delete(id);
    job.ac.abort(new Error(why || 'cancel'));
    if (!job.compiling) { job.stage?.dispose(); job.stage = null; } // 準備中なら準備の終わりで捨てる
    log({ type: 'prefetch-cancel', id, why });
  }

  function place(stage, entryId, pose) {
    const e = stage.anchors.entries[entryId] || stage.anchors.entries.start || Object.values(stage.anchors.entries)[0];
    if (pose) Object.assign(player, pose);
    else Object.assign(player, { x: e.pos[0], z: e.pos[2], yaw: e.yaw, pitch: 0 });
    if (!stage.walkable(player.x, player.z)) Object.assign(player, { x: e.pos[0], z: e.pos[2] });
  }

  function swapTo(id, stage, entryId, pose, instantSky) {
    const t0 = now();
    const old = current;
    scene.add(stage.root);
    if (old) old.stage.dispose(); // 古い景色の形・材質・テクスチャを GPU から外す
    current = { id, stage };
    pending.delete(id);
    place(stage, entryId, pose);
    setSkyTarget(stage.sky, instantSky);
    const info = entryOf(id);
    audio.setTrack(info?.bgm ? resolveUrl(info.bgm) : null);
    // 隣の景色以外の先読みは捨てる（現区画＋隣だけを持つ）
    const neighbors = new Set(Object.values(stage.anchors.exits).map((x) => x.to));
    for (const k of [...pending.keys()]) if (!neighbors.has(k)) cancel(k, 'not-neighbor');
    audio.release([info?.bgm && resolveUrl(info.bgm), ...[...neighbors].map((n) => entryOf(n)?.bgm && resolveUrl(entryOf(n).bgm))].filter(Boolean));
    stats.swaps++;
    return now() - t0;
  }

  async function travel({ id, entryId, exit, viaHistory, initial, pose: histPose }) {
    const my = ++navToken;
    const tStart = now();
    transition = { id, exit };
    const job = prefetch(id);
    if (!job) { transition = null; return true; }
    holdAt = exit ? { ...player } : null;
    if (job.status !== 'ready') message(`「${entryOf(id)?.title || id}」を読み込み中…`, 'wait');
    let stage;
    try { stage = await job.promise; } catch (e) {
      if (my !== navToken) return false;
      transition = null; holdAt = null;
      pending.delete(id);
      const reason = String(e?.message || e);
      stats.failures.push({ id, reason, at: Math.round(now()) });
      log({ type: 'travel-failed', id, reason });
      if (exit) { // 門の手前へ戻して、離れるまで再挑戦しない
        const back = 3.2;
        const nx = player.x + Math.sin(exit.yaw) * back, nz = player.z + Math.cos(exit.yaw) * back;
        if (current.stage.walkable(nx, nz)) { player.x = nx; player.z = nz; }
        cooldownExit = exit;
      }
      if (!current) { // 最初の景色から失敗：内蔵の待合所へ
        const w = createWaystation(THREE);
        swapTo('waystation', w, 'start', null, true);
        history.replace({ stage: 'waystation', entry: 'start' });
      } else if (viaHistory) {
        history.replace({ stage: current.id, entry: 'start' }); // 表示中の場所とURLを揃える
      }
      message(env.explainFailure ? env.explainFailure(id, e) : `行けませんでした（${reason}）。今いる場所に留まります。`, 'error');
      return false;
    }
    if (my !== navToken) return false; // より新しい移動要求があった
    const waitMs = now() - tStart;
    const pose = histPose || (exit ? mapThroughGate(THREE, player, exit, stage.anchors.entries[entryId] || stage.anchors.entries.start) : null);
    // 「戻る」で門の内側に、門を背にして立てるよう、今の履歴項目に帰り位置を書いておく
    if (exit && !viaHistory && current) {
      history.replace({ stage: current.id, entry: 'return', pose: { x: exit.pos[0] + Math.sin(exit.yaw) * 3.5, z: exit.pos[2] + Math.cos(exit.yaw) * 3.5, yaw: exit.yaw + Math.PI, pitch: 0 } });
    }
    const swapMs = swapTo(id, stage, entryId, pose, !!initial);
    if (!viaHistory) {
      const state = { stage: id, entry: entryId };
      initial ? history.replace(state) : history.push(state);
    }
    transition = null; holdAt = null; cooldownExit = null;
    message('', 'clear');
    const rec = { from: env._from ?? null, to: id, entry: entryId, viaHistory: !!viaHistory, waitMs: Math.round(waitMs), swapMs: +swapMs.toFixed(2), prefetchMs: job.readyMs ? Math.round(job.readyMs) : null, preloaded: waitMs < 5 };
    stats.transitions.push(rec);
    log({ type: 'travel', ...rec });
    return true;
  }

  function step(dt, t, input) {
    if (!current) return;
    const st = current.stage;
    if (skyT < 1) { skyT = Math.min(1, skyT + dt / 1.0); applySky(skyT); }
    // 視点
    player.yaw -= input.lookX * 0.0032;
    player.pitch = Math.max(-1.2, Math.min(1.2, player.pitch - input.lookY * 0.0032));
    // 移動（読み込み待ちの間は門の手前に留める＝足止めしても景色は描き続ける）
    if (!holdAt) {
      const speed = input.run ? 7 : 4.2;
      const sx = Math.sin(player.yaw), cz = Math.cos(player.yaw);
      const dx = (-sx * input.z + cz * input.x) * speed * dt;
      const dz = (-cz * input.z - sx * input.x) * speed * dt;
      // 行けなかった門は、離れるまで通れない（門の向こうの「まだ無い世界」へ踏み出させない）
      const ok = (x, z) => st.walkable(x, z) && !(cooldownExit && Math.hypot(x - cooldownExit.pos[0], z - cooldownExit.pos[2]) < cooldownExit.radius + 0.3);
      if (ok(player.x + dx, player.z)) player.x += dx;
      if (ok(player.x, player.z + dz)) player.z += dz;
    }
    st.update(dt, t);
    camera.position.set(player.x, st.groundY(player.x, player.z) + st.eyeHeight, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
    // 出口：近づいたら先読み、離れたら取り消し、くぐったら移動
    for (const exit of Object.values(st.anchors.exits)) {
      const d = Math.hypot(player.x - exit.pos[0], player.z - exit.pos[2]);
      if (cooldownExit === exit) { if (d > exit.prefetch) cooldownExit = null; else continue; } // 失敗した門は、先読み範囲の外まで離れるまで再挑戦しない
      if (d < exit.prefetch) prefetch(exit.to);
      else if (d > exit.cancel && pending.get(exit.to)?.status !== 'ready') cancel(exit.to, 'walked-away');
      if (d < exit.radius && !transition) { env._from = current.id; travel({ id: exit.to, entryId: exit.entry, exit }); }
    }
  }

  return {
    THREE, player, stats, pending,
    get current() { return current; },
    get busy() { return !!transition; },
    start(id, entryId) { env._from = null; return travel({ id, entryId, initial: true }); },
    go(id, entryId, viaHistory, pose) { env._from = current?.id ?? null; return travel({ id, entryId, viaHistory, pose }); },
    step,
    prefetch, cancel,
  };
}
