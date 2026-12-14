import * as THREE from 'three';

export const CINE = {
  fov: 50,                // Default vertical field of view in degrees
  barH: 0.11,             // Letterbox bar height as fraction of window height (PC & phone landscape)
  barHPortrait: 0.06,     // Letterbox bar height as fraction of window height (phone portrait)
  barIn: 0.5,             // Letterbox slide-in duration in seconds
  barOut: 0.6,            // Letterbox slide-out duration in seconds
  barZ: 42,               // CSS z-index for letterbox bars and cut overlay (above HUD, below #subs=45)
  flashSec: 0.35,         // White flash cut duration in seconds
  dipSec: 0.4,            // Black dip cut duration in seconds
  blendSec: 0.45,         // Camera blend transition duration in seconds
  handheld: 0.25,         // Default handheld wobble intensity (0..1)
  handRot: 0.55,          // Max handheld rotation wobble amplitude in degrees (at handheld = 1)
  handFreq: 0.7,          // Primary handheld wobble frequency in Hz
  handLag: 9.0,           // Anchor follow damping rate when handheld > 0 (1/s; lower = more lag)
  slowIn: 0.08,           // Default slow-motion ramp-in duration in seconds
  slowOut: 0.35,          // Default slow-motion ramp-out duration in seconds
  slowFilterThresh: 0.95, // timeScale below which lowpass filter engages on world audio
  filterMaxHz: 20000,     // Normal lowpass filter cutoff frequency in Hz
  filterMinHz: 900,       // Minimum lowpass filter cutoff frequency in Hz during slow motion
  filterExp: 1.5,         // Exponent for slow-motion lowpass cutoff (20000 * s^1.5)
  duckIn: 0.4,            // Default audio duck fade-in duration in seconds
  duckOut: 0.5,           // Default audio duck fade-out duration in seconds
};

const DEG2RAD = Math.PI / 180;
const TAU = Math.PI * 2;

// Module-level scratch objects (zero per-frame allocations)
const _posA = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _lookA = new THREE.Vector3();
const _lookB = new THREE.Vector3();
const _look = new THREE.Vector3();
const _up = new THREE.Vector3();
const _tmp = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _qWob = new THREE.Quaternion();
const _eWob = new THREE.Euler(0, 0, 0, 'YXZ');
const _mat = new THREE.Matrix4();

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function moveTowards(a, b, step) {
  const d = b - a;
  return Math.abs(d) <= step ? b : a + (d > 0 ? step : -step);
}

function easeVal(t, mode) {
  const u = clamp(t, 0, 1);
  if (mode === 'linear') return u;
  if (mode === 'in') return u * u;
  if (mode === 'out') return 1 - (1 - u) * (1 - u);
  return u * u * (3 - 2 * u); // 'inOut' default
}

function readVec(src, out, fallback) {
  if (!src) {
    if (fallback) out.copy(fallback);
    else out.set(0, 0, 0);
    return out;
  }
  if (Array.isArray(src)) {
    out.set(src[0] || 0, src[1] || 0, src[2] || 0);
  } else {
    out.set(src.x || 0, src.y || 0, src.z || 0);
  }
  return out;
}

export class Cine {
  constructor({ camera = null, cockpit = null, playerModel = null, player = null, wing = null, audio = null, bgm = null, pc = true, input = null } = {}) {
    this.mainCamera = camera;
    this.cockpit = cockpit;
    this.playerModel = playerModel;
    this.player = player;
    this.wing = wing;
    this.audio = audio;
    this.bgm = bgm;
    this.pc = pc !== false;
    this.input = input;

    this._nextId = 0;
    this._seq = null;
    this._time = 0;

    // Slow-motion state
    this._shotScale = 1;
    this._shotScaleTarget = 1;
    this._shotScaleRate = 0;
    this._cmdScale = 1;
    this._slowCmd = null;
    this._timeScale = 1;

    // Duck state
    this._seqDuck = 1;
    this._seqDuckTarget = 1;
    this._seqDuckRate = 0;
    this._manDuck = 1;
    this._duckCmd = null;
    this._duckVal = 1;

    // Audio nodes (inserted lazily when audio.ready becomes true)
    this._audioWired = false;
    this._filter = null;
    this._duckGain = null;

    // Camera blend & follow-lag state (pre-allocated)
    this._lastPos = new THREE.Vector3();
    this._lastQuat = new THREE.Quaternion();
    this._lastFov = CINE.fov;
    this._hasLast = false;

    this._normPos = new THREE.Vector3();
    this._normQuat = new THREE.Quaternion();

    this._lagPos = new THREE.Vector3();
    this._lagInit = false;

    this._shotBlend = {
      active: false,
      t: 0,
      dur: CINE.blendSec,
      needCapture: false,
      pos: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      fov: CINE.fov,
    };

    this._exitBlend = {
      active: false,
      t: 0,
      dur: CINE.blendSec,
      pos: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      fov: CINE.fov,
    };

    // Letterbox & cut overlay state
    this._barManual = false;
    this._barT = 0;
    this._subsMoved = false;
    this._flash = { active: false, type: 'white', t: 0, dur: CINE.flashSec };

    // Skip edge-detection state
    this._prevFire = false;
    this._prevBoost = false;

    // Create letterbox & overlay DOM if in a browser environment
    this._barTop = null;
    this._barBot = null;
    this._overlay = null;
    this._initDom();
  }

  _initDom() {
    if (typeof document === 'undefined' || !document.body) return;
    const z = String(CINE.barZ);

    const top = document.createElement('div');
    top.style.position = 'fixed';
    top.style.left = '0';
    top.style.right = '0';
    top.style.top = '0';
    top.style.height = '0px';
    top.style.background = '#000';
    top.style.pointerEvents = 'none';
    top.style.zIndex = z;
    top.style.transform = 'translateY(-100%)';
    top.style.willChange = 'transform';

    const bot = document.createElement('div');
    bot.style.position = 'fixed';
    bot.style.left = '0';
    bot.style.right = '0';
    bot.style.bottom = '0';
    bot.style.height = '0px';
    bot.style.background = '#000';
    bot.style.pointerEvents = 'none';
    bot.style.zIndex = z;
    bot.style.transform = 'translateY(100%)';
    bot.style.willChange = 'transform';

    const ov = document.createElement('div');
    ov.style.position = 'fixed';
    ov.style.inset = '0';
    ov.style.background = '#000';
    ov.style.opacity = '0';
    ov.style.pointerEvents = 'none';
    ov.style.zIndex = z;
    ov.style.display = 'none';

    document.body.appendChild(top);
    document.body.appendChild(bot);
    document.body.appendChild(ov);

    this._barTop = top;
    this._barBot = bot;
    this._overlay = ov;
  }

  _wireAudio() {
    if (this._audioWired) return;
    const a = this.audio;
    if (!a || !a.ready || !a.ctx || !a.world || !a.master) return;
    try {
      const ctx = a.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = CINE.filterMaxHz;
      filter.Q.value = 0.707;

      const gain = ctx.createGain();
      gain.gain.value = this._duckVal;

      try {
        a.world.disconnect(a.master);
      } catch (e) {
        try { a.world.disconnect(); } catch (_) { /* ignore */ }
      }
      a.world.connect(filter);
      filter.connect(gain);
      gain.connect(a.master);

      this._filter = filter;
      this._duckGain = gain;
      this._audioWired = true;
    } catch (e) {
      // Leave unwired if AudioContext rejects node wiring
    }
  }

  _resolveAnchor(ref) {
    if (!ref || ref === 'world') return null;
    if (ref === 'player') return this.player || null;
    if (ref === 'wing0') return (this.wing && this.wing[0]) || null;
    if (ref === 'wing1') return (this.wing && this.wing[1]) || null;
    if (typeof ref === 'object' && ref.pos) return ref;
    return null;
  }

  _enterShot(shot) {
    this._lagInit = false;
    this._shotBlend.active = false;
    if (!shot) return;

    const cut = shot.cut || 'hard';
    if (cut === 'white') {
      this._flash.active = true;
      this._flash.type = 'white';
      this._flash.t = 0;
      this._flash.dur = Math.max(0.01, CINE.flashSec);
    } else if (cut === 'black') {
      this._flash.active = true;
      this._flash.type = 'black';
      this._flash.t = 0;
      this._flash.dur = Math.max(0.01, CINE.dipSec);
    } else if (cut === 'blend') {
      this._shotBlend.active = true;
      this._shotBlend.t = 0;
      this._shotBlend.dur = Math.max(0.01, CINE.blendSec);
      if (this._hasLast) {
        this._shotBlend.pos.copy(this._lastPos);
        this._shotBlend.quat.copy(this._lastQuat);
        this._shotBlend.fov = this._lastFov;
        this._shotBlend.needCapture = false;
      } else {
        this._shotBlend.needCapture = true;
      }
    }
  }

  _finishSeq(fromReplace) {
    const seq = this._seq;
    if (!seq) return;
    const lastShot = seq.shots[Math.min(seq.idx, seq.shots.length - 1)];
    const wasCockpit = !!(lastShot && lastShot.cockpit);
    this._seq = null;
    this._shotBlend.active = false;

    if (!fromReplace && !wasCockpit && this._hasLast && CINE.blendSec > 0) {
      this._exitBlend.active = true;
      this._exitBlend.t = 0;
      this._exitBlend.dur = CINE.blendSec;
      this._exitBlend.pos.copy(this._lastPos);
      this._exitBlend.quat.copy(this._lastQuat);
      this._exitBlend.fov = this._lastFov;
    }

    if (!seq.doneCalled) {
      seq.doneCalled = true;
      if (seq.opts.onDone) seq.opts.onDone();
    }
  }

  play(shots, opts = {}) {
    if (this._seq) this._finishSeq(true);

    const id = ++this._nextId;
    const normOpts = {
      letterbox: opts.letterbox !== undefined ? !!opts.letterbox : true,
      lock: opts.lock !== undefined ? !!opts.lock : true,
      duck: opts.duck !== undefined ? opts.duck : null,
      skippable: !!opts.skippable,
      onDone: typeof opts.onDone === 'function' ? opts.onDone : null,
      tag: opts.tag || '',
    };

    if (!Array.isArray(shots) || shots.length === 0) {
      if (normOpts.onDone) normOpts.onDone();
      return id;
    }

    this._exitBlend.active = false;
    this._seq = {
      id,
      shots,
      idx: 0,
      t: 0,
      opts: normOpts,
      doneCalled: false,
    };

    // Snapshot button states so already-held buttons do not immediately skip
    const inp = this.input;
    if (inp && inp.out) {
      const o = inp.out;
      this._prevFire = !!(o.msl || o.laser || o.ndl || o.orb);
      this._prevBoost = !!o.boost;
    } else {
      this._prevFire = false;
      this._prevBoost = false;
    }

    this._enterShot(shots[0]);
    return id;
  }

  stop() {
    if (this._seq) this._finishSeq(false);
  }

  get active() {
    return !!(this._seq || this._exitBlend.active);
  }

  get locked() {
    return !!(this._seq && this._seq.opts.lock);
  }

  get timeScale() {
    return this._timeScale;
  }

  slow(scale, holdSec = 0, inSec = CINE.slowIn, outSec = CINE.slowOut) {
    const target = clamp(scale, 0.1, 1);
    const inS = Math.max(0.001, inSec !== undefined ? inSec : CINE.slowIn);
    const outS = Math.max(0.001, outSec !== undefined ? outSec : CINE.slowOut);
    const hold = Math.max(0, holdSec || 0);
    const inRate = Math.max(0.01, Math.abs(target - this._cmdScale)) / inS;
    const outRate = Math.max(0.01, Math.abs(1 - target)) / outS;
    this._slowCmd = { target, hold, inRate, outRate, phase: 'in' };
  }

  duck(level, sec = CINE.duckIn, holdSec = null) {
    const target = clamp(level, 0, 1);
    const dur = sec !== undefined ? sec : CINE.duckIn;
    const hold = holdSec === undefined ? null : holdSec;
    if (dur <= 0) {
      this._manDuck = target;
      this._duckCmd = { target, hold, rate: 0, phase: hold === null ? 'held' : 'hold' };
    } else {
      const rate = Math.max(0.01, Math.abs(target - this._manDuck)) / dur;
      this._duckCmd = { target, hold, rate, phase: 'in' };
    }
  }

  unduck(sec = CINE.duckOut) {
    const dur = sec !== undefined ? sec : CINE.duckOut;
    if (dur <= 0) {
      this._manDuck = 1;
      this._duckCmd = null;
    } else {
      const rate = Math.max(0.01, Math.abs(1 - this._manDuck)) / dur;
      this._duckCmd = { target: 1, hold: 0, rate, phase: 'out' };
    }
  }

  letterbox(on) {
    this._barManual = !!on;
  }

  _checkSkip(inp) {
    if (!inp) return false;
    const o = inp.out || inp;
    const fireNow = !!(o.msl || o.laser || o.ndl || o.orb);
    const boostNow = !!o.boost;
    const fireHit = !!o.atkHit || (fireNow && !this._prevFire);
    const boostHit = boostNow && !this._prevBoost;
    const pauseHit = (typeof inp.hit === 'function' && inp.hit('Escape')) || !!(inp.gpHit && inp.gpHit.menu);
    this._prevFire = fireNow;
    this._prevBoost = boostNow;
    return fireHit || boostHit || pauseHit;
  }

  _updateSlow(dt) {
    // 1. Current shot slow target
    const curShot = this._seq ? this._seq.shots[this._seq.idx] : null;
    const wantShot = (curShot && curShot.slow !== undefined) ? clamp(curShot.slow, 0.1, 1) : 1;
    if (wantShot !== this._shotScaleTarget) {
      const dur = wantShot < this._shotScale ? Math.max(0.001, CINE.slowIn) : Math.max(0.001, CINE.slowOut);
      this._shotScaleTarget = wantShot;
      this._shotScaleRate = Math.max(0.01, Math.abs(wantShot - this._shotScale)) / dur;
    }
    if (this._shotScale !== this._shotScaleTarget) {
      this._shotScale = moveTowards(this._shotScale, this._shotScaleTarget, this._shotScaleRate * dt);
    }

    // 2. Standalone slow() command ramp
    const sc = this._slowCmd;
    if (sc) {
      if (sc.phase === 'in') {
        this._cmdScale = moveTowards(this._cmdScale, sc.target, sc.inRate * dt);
        if (this._cmdScale === sc.target) sc.phase = 'hold';
      } else if (sc.phase === 'hold') {
        sc.hold -= dt;
        if (sc.hold <= 0) sc.phase = 'out';
      } else if (sc.phase === 'out') {
        this._cmdScale = moveTowards(this._cmdScale, 1, sc.outRate * dt);
        if (this._cmdScale === 1) this._slowCmd = null;
      }
    }

    this._timeScale = this._shotScale < this._cmdScale ? this._shotScale : this._cmdScale;
  }

  _updateDuck(dt) {
    // 1. Sequence duck
    const wantSeq = (this._seq && this._seq.opts.duck !== null && this._seq.opts.duck !== undefined)
      ? clamp(this._seq.opts.duck, 0, 1)
      : 1;
    if (wantSeq !== this._seqDuckTarget) {
      const dur = wantSeq < this._seqDuck ? Math.max(0.001, CINE.duckIn) : Math.max(0.001, CINE.duckOut);
      this._seqDuckTarget = wantSeq;
      this._seqDuckRate = Math.max(0.01, Math.abs(wantSeq - this._seqDuck)) / dur;
    }
    if (this._seqDuck !== this._seqDuckTarget) {
      this._seqDuck = moveTowards(this._seqDuck, this._seqDuckTarget, this._seqDuckRate * dt);
    }

    // 2. Manual duck() command
    const dc = this._duckCmd;
    if (dc) {
      if (dc.phase === 'in') {
        this._manDuck = moveTowards(this._manDuck, dc.target, dc.rate * dt);
        if (this._manDuck === dc.target) {
          dc.phase = dc.hold === null ? 'held' : 'hold';
        }
      } else if (dc.phase === 'hold') {
        dc.hold -= dt;
        if (dc.hold <= 0) {
          dc.phase = 'out';
          dc.target = 1;
          dc.rate = Math.max(0.01, Math.abs(1 - this._manDuck)) / Math.max(0.001, CINE.duckOut);
        }
      } else if (dc.phase === 'out') {
        this._manDuck = moveTowards(this._manDuck, 1, dc.rate * dt);
        if (this._manDuck === 1) this._duckCmd = null;
      }
    }

    this._duckVal = this._seqDuck < this._manDuck ? this._seqDuck : this._manDuck;

    if (this.bgm) this.bgm.cineK = this._duckVal;
  }

  _updateAudioNodes() {
    this._wireAudio();
    if (!this._audioWired || !this.audio || !this.audio.ctx) return;
    const t = this.audio.ctx.currentTime;
    const s = this._timeScale;
    const hz = s < CINE.slowFilterThresh
      ? Math.max(CINE.filterMinHz, CINE.filterMaxHz * Math.pow(s, CINE.filterExp))
      : CINE.filterMaxHz;
    this._filter.frequency.setTargetAtTime(hz, t, 0.04);
    this._duckGain.gain.setTargetAtTime(this._duckVal, t, 0.04);
  }

  _updateDom(dt) {
    if (!this._barTop || !this._barBot || !this._overlay) return;

    const wantBar = this._barManual || !!(this._seq && this._seq.opts.letterbox);
    if (wantBar) {
      this._barT = Math.min(1, this._barT + dt / Math.max(0.001, CINE.barIn));
    } else {
      this._barT = Math.max(0, this._barT - dt / Math.max(0.001, CINE.barOut));
    }

    const k = easeVal(this._barT, 'inOut');
    const winH = (typeof window !== 'undefined' && window.innerHeight) ? window.innerHeight : 720;
    const winW = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1280;
    const frac = (!this.pc && winH > winW) ? CINE.barHPortrait : CINE.barH;
    const hPx = Math.round(winH * frac);

    this._barTop.style.height = hPx + 'px';
    this._barBot.style.height = hPx + 'px';
    this._barTop.style.transform = 'translateY(' + ((k - 1) * 100).toFixed(2) + '%)';
    this._barBot.style.transform = 'translateY(' + ((1 - k) * 100).toFixed(2) + '%)';

    const subs = typeof document !== 'undefined' ? document.getElementById('subs') : null;
    if (subs) {
      if (k > 0.001) {
        const touch = !!(document.body && document.body.classList.contains('touchmode'));
        const sc = touch ? 'calc(.8 * var(--subS,1))' : 'var(--subS,1)';
        if (touch) subs.style.marginBottom = (hPx * k).toFixed(1) + 'px';   // [2026-12-14] スマホは transform を使わない（中の僚機の窓が画面基準で脇に出るため）。下の余白で持ち上げる
        else subs.style.transform = 'translateX(-50%) translateY(' + (-hPx * k).toFixed(1) + 'px) scale(' + sc + ')';
        this._subsMoved = true;
      } else if (this._subsMoved) {
        subs.style.transform = ''; subs.style.marginBottom = '';
        this._subsMoved = false;
      }
    }

    const fl = this._flash;
    if (fl.active) {
      fl.t += dt;
      if (fl.t >= fl.dur) {
        fl.active = false;
        this._overlay.style.display = 'none';
        this._overlay.style.opacity = '0';
      } else {
        const u = clamp(fl.t / fl.dur, 0, 1);
        this._overlay.style.display = 'block';
        if (fl.type === 'white') {
          this._overlay.style.background = '#fff';
          this._overlay.style.opacity = (1 - u).toFixed(3);
        } else {
          this._overlay.style.background = '#000';
          this._overlay.style.opacity = Math.sin(Math.PI * u).toFixed(3);
        }
      }
    }
  }

  update(raw, paused = false, inputOverride = null) {
    if (paused) return;
    const dt = raw > 0 ? raw : 0;
    this._time += dt;

    // Skippable sequence check
    if (this._seq && this._seq.opts.skippable) {
      if (this._checkSkip(inputOverride || this.input)) {
        this.stop();
      }
    }

    // Advance sequence shot timers
    if (this._seq) {
      this._seq.t += dt;
      while (this._seq) {
        const shot = this._seq.shots[this._seq.idx];
        const dur = Math.max(1e-4, shot && shot.dur ? shot.dur : 0.001);
        if (this._seq.t < dur) break;
        this._seq.t -= dur;
        this._seq.idx++;
        if (this._seq.idx >= this._seq.shots.length) {
          this._finishSeq(false);
          break;
        }
        this._enterShot(this._seq.shots[this._seq.idx]);
      }
    }

    // Advance shot blend
    if (this._shotBlend.active) {
      this._shotBlend.t += dt;
      if (this._shotBlend.t >= this._shotBlend.dur) {
        this._shotBlend.active = false;
      }
    }

    // Advance exit blend
    if (this._exitBlend.active) {
      this._exitBlend.t += dt;
      if (this._exitBlend.t >= this._exitBlend.dur) {
        this._exitBlend.active = false;
      }
    }

    this._updateSlow(dt);
    this._updateDuck(dt);
    this._updateAudioNodes();
    this._updateDom(dt);
  }

  camera(cam, dt = 0) {
    if (!cam) return false;
    if (!this._seq && !this._exitBlend.active) return false;

    if (this._seq) {
      const cur = this._seq.shots[this._seq.idx];
      if (cur && cur.cockpit) {
        this._lastPos.copy(cam.position);
        this._lastQuat.copy(cam.quaternion);
        this._lastFov = cam.fov;
        this._hasLast = true;
        return false;
      }
    }

    // Capture normal camera transform before overwriting
    this._normPos.copy(cam.position);
    this._normQuat.copy(cam.quaternion);
    const normFov = cam.fov;

    // Exit blend back to normal camera
    if (!this._seq && this._exitBlend.active) {
      const eb = this._exitBlend;
      const u = easeVal(eb.t / Math.max(1e-4, eb.dur), 'inOut');
      cam.position.lerpVectors(eb.pos, this._normPos, u);
      cam.quaternion.copy(eb.quat).slerp(this._normQuat, u);
      cam.fov = lerp(eb.fov, normFov, u);
      cam.updateProjectionMatrix();
      return true;
    }

    const shot = this._seq.shots[this._seq.idx];
    const dur = Math.max(1e-4, shot.dur || 0.001);
    const u = easeVal(this._seq.t / dur, shot.ease || 'inOut');
    const anchor = this._resolveAnchor(shot.anchor);

    // Camera position
    readVec(shot.from, _posA, null);
    readVec(shot.to, _posB, _posA);
    _pos.lerpVectors(_posA, _posB, u);
    if (anchor) {
      if (anchor.quat) _pos.applyQuaternion(anchor.quat);
      _pos.add(anchor.pos);
    }

    // Handheld follow lag (only when following a non-world anchor)
    const hh = shot.handheld !== undefined ? clamp(shot.handheld, 0, 1) : CINE.handheld;
    if (!this._lagInit) {
      this._lagPos.copy(_pos);
      this._lagInit = true;
    } else if (anchor && hh > 0 && dt > 0) {
      const dampK = CINE.handLag / Math.max(0.25, hh);
      this._lagPos.lerp(_pos, 1 - Math.exp(-dampK * dt));
      _pos.copy(this._lagPos);
    } else {
      this._lagPos.copy(_pos);
    }

    // Camera look target
    readVec(shot.look, _lookA, null);
    readVec(shot.lookTo, _lookB, _lookA);
    _look.lerpVectors(_lookA, _lookB, u);

    if (shot.targetMid && Array.isArray(shot.targetMid) && shot.targetMid.length > 0) {
      _tmp.set(0, 0, 0);
      let count = 0;
      for (let i = 0; i < shot.targetMid.length; i++) {
        const a = this._resolveAnchor(shot.targetMid[i]);
        if (a && a.pos) {
          _tmp.add(a.pos);
          count++;
        }
      }
      if (count > 0) {
        _tmp.multiplyScalar(1 / count);
        _look.add(_tmp);
      }
    } else if (shot.target) {
      const tgt = this._resolveAnchor(shot.target);
      if (tgt && tgt.pos) _look.add(tgt.pos);
    } else if (anchor) {
      if (anchor.quat) _look.applyQuaternion(anchor.quat);
      _look.add(anchor.pos);
    }

    // Up vector
    if (shot.up === 'world' || !anchor || !anchor.quat) {
      _up.set(0, 1, 0);
    } else {
      _up.set(0, 1, 0).applyQuaternion(anchor.quat);
    }

    // Orientation via lookAt
    _mat.lookAt(_pos, _look, _up);
    _q.setFromRotationMatrix(_mat);

    // Handheld slow rotation wobble
    if (hh > 0) {
      const amp = hh * CINE.handRot * (this.pc ? 1 : 0.5) * DEG2RAD;
      const f = CINE.handFreq;
      const t = this._time;
      const wx = (Math.sin(t * TAU * f) * 0.65 + Math.sin(t * TAU * f * 1.618 + 1.3) * 0.35) * amp;
      const wy = (Math.sin(t * TAU * f * 0.83 + 2.1) * 0.65 + Math.sin(t * TAU * f * 1.414 + 0.7) * 0.35) * amp;
      const wz = (Math.sin(t * TAU * f * 0.61 + 0.4) * 0.65 + Math.sin(t * TAU * f * 1.27 + 3.1) * 0.35) * amp * 0.5;
      _eWob.set(wx, wy, wz, 'YXZ');
      _qWob.setFromEuler(_eWob);
      _q.multiply(_qWob);
    }

    // FOV
    const f0 = shot.fov !== undefined ? shot.fov : CINE.fov;
    const f1 = shot.fovTo !== undefined ? shot.fovTo : f0;
    let fov = lerp(f0, f1, u);

    // Intra-sequence 'blend' cut
    if (this._shotBlend.active) {
      const sb = this._shotBlend;
      if (sb.needCapture) {
        sb.pos.copy(this._normPos);
        sb.quat.copy(this._normQuat);
        sb.fov = normFov;
        sb.needCapture = false;
      }
      const bu = easeVal(sb.t / Math.max(1e-4, sb.dur), 'inOut');
      _pos.lerpVectors(sb.pos, _pos, bu);
      _qA.copy(sb.quat).slerp(_q, bu);
      _q.copy(_qA);
      fov = lerp(sb.fov, fov, bu);
    }

    cam.position.copy(_pos);
    cam.quaternion.copy(_q);
    cam.fov = fov;
    cam.updateProjectionMatrix();

    this._lastPos.copy(_pos);
    this._lastQuat.copy(_q);
    this._lastFov = fov;
    this._hasLast = true;
    return true;
  }

  dispose() {
    if (this._barTop && this._barTop.parentNode) this._barTop.parentNode.removeChild(this._barTop);
    if (this._barBot && this._barBot.parentNode) this._barBot.parentNode.removeChild(this._barBot);
    if (this._overlay && this._overlay.parentNode) this._overlay.parentNode.removeChild(this._overlay);
    this._barTop = null;
    this._barBot = null;
    this._overlay = null;

    if (this._subsMoved && typeof document !== 'undefined') {
      const subs = document.getElementById('subs');
      if (subs) subs.style.transform = '';
      this._subsMoved = false;
    }

    if (this._audioWired && this.audio && this.audio.world && this.audio.master) {
      try { this.audio.world.disconnect(this._filter); } catch (_) { /* ignore */ }
      try { this._filter.disconnect(); } catch (_) { /* ignore */ }
      try { this._duckGain.disconnect(); } catch (_) { /* ignore */ }
      try { this.audio.world.connect(this.audio.master); } catch (_) { /* ignore */ }
      this._filter = null;
      this._duckGain = null;
      this._audioWired = false;
    }
  }
}
