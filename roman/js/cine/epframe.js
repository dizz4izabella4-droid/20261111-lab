// Episode frame presentation layer: title card (M-01), eyecatch (M-02), and outro (M-03).
// Plain ES module, no external dependencies, safe to run without DOM (headless Node tests).

export const EPF = {
  // Timing — M-01 title card
  typeSec: 0.07, // Seconds per character while typing the episode code name
  confirmWait: 0.12, // Delay in seconds after the last letter before the confirm sound
  lineGrowSec: 0.35, // Duration in seconds for the center underline to grow
  titleHold: 1.1, // Hold duration in seconds before the title card fades out
  titleFade: 0.7, // Fade-out duration in seconds for the title card

  // Timing — M-02 eyecatch
  eyeSec: 2.2, // Total duration of the eyecatch in seconds
  eyeInSec: 0.25, // Fade-in and silhouette slide-in duration in seconds
  eyeOutSec: 0.3, // Fade-out duration in seconds at the end of the eyecatch

  // Timing & camera — M-03 outro
  outroSec: 6.5, // Aerial pull-back camera shot duration in seconds
  outroFromUp: 20, // Starting camera height offset above the player in world units
  outroFromBack: 60, // Starting camera distance behind the player in world units
  outroUp: 420, // Ending camera height offset above the player in world units
  outroBack: 950, // Ending camera distance behind the player in world units
  outroFovStart: 50, // Starting vertical FOV in degrees for the outro shot
  outroFovEnd: 34, // Ending vertical FOV in degrees for the outro shot
  outroBlackFade: 0.8, // Seconds to fade the screen to black after the camera shot
  endCardIn: 0.6, // Seconds to fade in the end card text
  endWait: 1.2, // Minimum seconds before the end card accepts dismissal input
  endCardOut: 0.5, // Seconds to fade out the end card after dismissal input
  endUnduckSec: 0.5, // Seconds to unduck audio when leaving the end card

  // Cine shot parameters — M-03 outro
  shotAnchor: 'world', // Cine shot anchor mode
  shotTarget: 'player', // Cine shot look target
  shotEase: 'inOut', // Cine shot easing curve
  shotCut: 'black', // Cine shot cut style
  shotUp: 'world', // Cine shot up-vector mode
  shotLook: [0, 0, 0], // Cine shot local look offset on the player

  // Layer, colors & typography
  zIndex: 44, // Fixed layer z-index (above HUD and CINE letterbox bars at 42)
  font: '"Hiragino Sans", "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif', // System font stack
  bgBlack: '#000000', // Solid black background for title and end cards
  bgEye: 'rgba(0, 0, 0, 0.78)', // 78% black backdrop for eyecatch
  textColor: '#ffffff', // Primary white text color
  lineColor: 'rgba(255, 255, 255, 0.6)', // 60% white underline color
  eyeSvgFill: 'rgba(255, 255, 255, 0.85)', // 85% white fill for eyecatch silhouette
  endSubColor: 'rgba(255, 255, 255, 0.7)', // 70% white color for 'END' label

  // Layout — M-01 title card
  titleFontPc: 6, // Title card code name font size on PC (vmin)
  titleFontPhone: 8, // Title card code name font size on phone (vmin)
  titleTrack: '0.35em', // Title card code name letter-spacing
  lineWidthVmin: 30, // Target width of the title card underline (vmin)
  lineHeightPx: 1, // Thickness of the title card underline (px)
  titleLineGap: '2.4vmin', // Space between title text and underline

  // Layout — M-02 eyecatch
  eyeFontPc: 3.2, // Eyecatch code name font size on PC (vmin)
  eyeFontPhone: 4.2, // Eyecatch code name font size on phone (vmin)
  eyeTrack: '0.3em', // Eyecatch code name letter-spacing
  eyePadRight: '5vmin', // Eyecatch code name right margin
  eyePadBottom: '4vmin', // Eyecatch code name bottom margin
  eyeSvgWidthVmin: 30, // Eyecatch fighter silhouette width (vmin)
  eyeSlideVmin: 6, // Eyecatch silhouette slide-in travel distance from left (vmin)
  svgNs: 'http://www.w3.org/2000/svg', // Inline SVG namespace URI
  eyeSvgViewBox: '0 0 240 200', // ViewBox for the original top-down fighter silhouette
  eyeSvgPoints: '120,8 131,42 136,78 228,128 228,144 148,134 139,158 164,178 164,190 132,180 126,192 114,192 108,180 76,190 76,178 101,158 92,134 12,144 12,128 104,78 109,42', // Original angular fighter outline polygon coordinates

  // Layout — M-03 end card
  endFontPc: 5, // End card code name font size on PC (vmin)
  endFontPhone: 6.5, // End card code name font size on phone (vmin)
  endTrack: '0.35em', // End card code name letter-spacing
  endSubText: 'END', // End card bottom label text
  endSubFontPc: 2.6, // End card 'END' font size on PC (vmin)
  endSubFontPhone: 3.2, // End card 'END' font size on phone (vmin)
  endSubTrack: '0.6em', // End card 'END' letter-spacing
  endSubGap: '2.8vmin', // Vertical gap between code name and 'END'

  // WebAudio — M-01 tick & confirm, M-02 swish & chime
  tickFreq: 1900, // Per-letter tick square-wave frequency (Hz)
  tickDur: 0.012, // Per-letter tick duration (s)
  tickGain: 0.025, // Per-letter tick gain
  tickLpFreq: 4000, // Per-letter tick lowpass cutoff (Hz)
  confirmFreq1: 660, // First confirm sine tone frequency (Hz)
  confirmFreq2: 990, // Second confirm sine tone frequency (Hz)
  confirmToneDur: 0.06, // Duration of each confirm sine tone (s)
  confirmGain: 0.06, // Confirm sound gain
  eyeSwishDur: 0.3, // Eyecatch filtered noise swish duration (s)
  eyeSwishFreq: 1200, // Eyecatch swish bandpass frequency (Hz)
  eyeSwishQ: 1.8, // Eyecatch swish bandpass Q factor
  eyeToneFreq: 1320, // Eyecatch sine accent frequency (Hz)
  eyeToneDur: 0.08, // Eyecatch sine accent duration (s)
  eyeSoundGain: 0.05, // Eyecatch start sound gain
  audioMinGain: 0.0001, // Non-zero floor for WebAudio exponential ramps
  audioTailSec: 0.005, // Extra stop margin after envelope ends (s)

  // Input handling
  skipKeys: ['Enter', 'NumpadEnter', 'Space'], // Keys that skip the title card to fade
  padConfirmBtn: 0, // Standard gamepad A button index
};

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function rotateYawOffset(player, ox, oy, oz) {
  const pos = (player && player.pos) || { x: 0, y: 0, z: 0 };
  const q = (player && player.quat) || { x: 0, y: 0, z: 0, w: 1 };
  // Rotate local forward (0, 0, -1) by player.quat, then keep horizontal yaw only.
  const fx = -2 * (q.x * q.z + q.w * q.y);
  const fz = -(1 - 2 * (q.x * q.x + q.y * q.y));
  const yaw = Math.atan2(-fx, -fz);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  return [
    pos.x + ox * cy + oz * sy,
    pos.y + oy,
    pos.z - ox * sy + oz * cy,
  ];
}

export class EpFrame {
  constructor({ cine = null, audio = null, pc = true } = {}) {
    this._cine = cine;
    this._audio = audio;
    this._pc = !!pc;

    this._mode = null; // null | 'title' | 'eyecatch' | 'outro'
    this._phase = null;
    this._phaseT = 0;
    this._chars = [];
    this._shown = 0;
    this._onDone = null;
    this._padPrev = false;
    this._noiseBuf = null;
    this._disposed = false;

    this._root = null;
    this._titleWrap = null;
    this._titleText = null;
    this._titleLine = null;
    this._eyeWrap = null;
    this._eyeSvg = null;
    this._eyeCode = null;
    this._endWrap = null;
    this._endCode = null;
    this._endSub = null;

    this._onKeyDown = (e) => this._handleKeyDown(e);
    this._onPointerDown = (e) => this._handlePointerDown(e);

    if (typeof document !== 'undefined' && document.body) {
      this._buildDom();
      if (typeof window !== 'undefined') {
        window.addEventListener('keydown', this._onKeyDown, true);
      }
      this._root.addEventListener('pointerdown', this._onPointerDown, true);
      this._root.addEventListener('click', this._onPointerDown, true);
    }
  }

  get holding() {
    if (this._mode === 'title') {
      return this._phase !== 'fade';
    }
    if (this._mode === 'eyecatch') {
      return true;
    }
    if (this._mode === 'outro') {
      return this._phase !== 'cam';
    }
    return false;
  }

  title(code, onDone = null) {
    if (this._disposed) return;
    this._resetState();
    this._mode = 'title';
    this._phase = 'type';
    this._phaseT = 0;
    this._chars = Array.from(String(code ?? ''));
    this._shown = 0;
    this._onDone = typeof onDone === 'function' ? onDone : null;
    this._syncPadPrev();

    if (this._root) {
      this._showOnly('title');
      this._root.style.background = EPF.bgBlack;
      this._root.style.opacity = '1';
      this._root.style.pointerEvents = 'auto';
      this._root.style.display = 'flex';
      this._titleText.textContent = '';
      this._titleLine.style.width = '0vmin';
      this._titleLine.style.opacity = '0';
    }
  }

  eyecatch(code, onDone = null) {
    if (this._disposed) return;
    this._resetState();
    this._mode = 'eyecatch';
    this._phase = 'run';
    this._phaseT = 0;
    this._onDone = typeof onDone === 'function' ? onDone : null;
    this._playEyeSound();

    if (this._root) {
      this._showOnly('eyecatch');
      this._root.style.background = EPF.bgEye;
      this._root.style.opacity = '0';
      this._root.style.pointerEvents = 'none';
      this._root.style.display = 'flex';
      this._eyeCode.textContent = String(code ?? '');
      this._eyeSvg.style.transform = `translateX(${-EPF.eyeSlideVmin}vmin)`;
    }
  }

  outro(code, { player = null, onDone = null } = {}) {
    if (this._disposed) return;
    this._resetState();
    this._mode = 'outro';
    this._phase = 'cam';
    this._phaseT = 0;
    this._onDone = typeof onDone === 'function' ? onDone : null;
    this._syncPadPrev();

    const shot = {
      anchor: EPF.shotAnchor,
      from: rotateYawOffset(player, 0, EPF.outroFromUp, EPF.outroFromBack),
      to: rotateYawOffset(player, 0, EPF.outroUp, EPF.outroBack),
      target: EPF.shotTarget,
      look: EPF.shotLook.slice(),
      fov: EPF.outroFovStart,
      fovTo: EPF.outroFovEnd,
      dur: EPF.outroSec,
      ease: EPF.shotEase,
      cut: EPF.shotCut,
      up: EPF.shotUp,
    };

    if (this._cine) {
      this._cine.play([shot], { letterbox: true, lock: true, duck: null, skippable: false });
      this._cine.duck(0, EPF.outroSec, null);
    }

    if (this._root) {
      this._showOnly('outro');
      this._root.style.background = EPF.bgBlack;
      this._root.style.opacity = '0';
      this._root.style.pointerEvents = 'none';
      this._root.style.display = 'none';
      this._endCode.textContent = String(code ?? '');
      this._endWrap.style.opacity = '0';
    }
  }

  update(raw) {
    if (this._disposed || !this._mode) return;
    if (!(raw > 0)) return;

    this._pollGamepad();

    if (this._mode === 'title') {
      this._updateTitle(raw);
    } else if (this._mode === 'eyecatch') {
      this._updateEyecatch(raw);
    } else if (this._mode === 'outro') {
      this._updateOutro(raw);
    }
  }

  // Programmatic click/confirm trigger (used by DOM listeners, gamepad A, and headless tests).
  triggerInput() {
    if (this._disposed || !this._mode) return false;
    if (this._mode === 'title' && this._phase !== 'fade') {
      this._phase = 'fade';
      this._phaseT = 0;
      if (this._root) {
        this._root.style.pointerEvents = 'none';
      }
      return true;
    }
    if (this._mode === 'outro' && this._phase === 'ready') {
      this._phase = 'out';
      this._phaseT = 0;
      if (this._root) {
        this._root.style.pointerEvents = 'none';
      }
      return true;
    }
    return false;
  }

  cancel() {
    this._resetState();
  }

  dispose() {
    if (this._disposed) return;
    this._resetState();
    this._disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown, true);
    }
    if (this._root) {
      this._root.removeEventListener('pointerdown', this._onPointerDown, true);
      this._root.removeEventListener('click', this._onPointerDown, true);
      if (this._root.parentNode) {
        this._root.parentNode.removeChild(this._root);
      }
    }
    this._root = null;
    this._noiseBuf = null;
  }

  _resetState() {
    this._mode = null;
    this._phase = null;
    this._phaseT = 0;
    this._chars = [];
    this._shown = 0;
    this._onDone = null;
    if (this._root) {
      this._root.style.display = 'none';
      this._root.style.opacity = '0';
      this._root.style.pointerEvents = 'none';
    }
  }

  _finishCurrent(unduck = false) {
    const cb = this._onDone;
    this._resetState();
    if (unduck && this._cine) {
      this._cine.unduck(EPF.endUnduckSec);
    }
    if (cb) cb();
  }

  _updateTitle(dt) {
    let rem = dt;
    while (rem > 0 && this._mode === 'title') {
      if (this._phase === 'type') {
        const total = this._chars.length * EPF.typeSec;
        const nextT = this._phaseT + rem;
        const clamped = nextT >= total ? total : nextT;
        const targetShown = EPF.typeSec > 0
          ? Math.min(this._chars.length, Math.floor((clamped + 1e-9) / EPF.typeSec))
          : this._chars.length;

        if (targetShown > this._shown) {
          for (let i = this._shown; i < targetShown; i++) {
            this._playTick();
          }
          this._shown = targetShown;
          if (this._titleText) {
            this._titleText.textContent = this._chars.slice(0, this._shown).join('');
          }
        }

        if (nextT >= total) {
          if (this._shown < this._chars.length) {
            for (let i = this._shown; i < this._chars.length; i++) {
              this._playTick();
            }
            this._shown = this._chars.length;
            if (this._titleText) {
              this._titleText.textContent = this._chars.join('');
            }
          }
          rem = nextT - total;
          this._phase = 'confirmWait';
          this._phaseT = 0;
        } else {
          this._phaseT = nextT;
          rem = 0;
        }
      } else if (this._phase === 'confirmWait') {
        const nextT = this._phaseT + rem;
        if (nextT >= EPF.confirmWait) {
          this._playConfirm();
          rem = nextT - EPF.confirmWait;
          this._phase = 'line';
          this._phaseT = 0;
          if (this._titleLine) {
            this._titleLine.style.opacity = '1';
          }
        } else {
          this._phaseT = nextT;
          rem = 0;
        }
      } else if (this._phase === 'line') {
        const nextT = this._phaseT + rem;
        const p = EPF.lineGrowSec > 0 ? clamp01(nextT / EPF.lineGrowSec) : 1;
        if (this._titleLine) {
          this._titleLine.style.width = `${(EPF.lineWidthVmin * p).toFixed(3)}vmin`;
        }
        if (nextT >= EPF.lineGrowSec) {
          rem = nextT - EPF.lineGrowSec;
          this._phase = 'hold';
          this._phaseT = 0;
        } else {
          this._phaseT = nextT;
          rem = 0;
        }
      } else if (this._phase === 'hold') {
        const nextT = this._phaseT + rem;
        if (nextT >= EPF.titleHold) {
          rem = nextT - EPF.titleHold;
          this._phase = 'fade';
          this._phaseT = 0;
          if (this._root) {
            this._root.style.pointerEvents = 'none';
          }
        } else {
          this._phaseT = nextT;
          rem = 0;
        }
      } else if (this._phase === 'fade') {
        const nextT = this._phaseT + rem;
        const p = EPF.titleFade > 0 ? clamp01(nextT / EPF.titleFade) : 1;
        if (this._root) {
          this._root.style.opacity = String(1 - p);
        }
        if (nextT >= EPF.titleFade) {
          this._finishCurrent(false);
          return;
        }
        this._phaseT = nextT;
        rem = 0;
      }
    }
  }

  _updateEyecatch(dt) {
    this._phaseT += dt;
    const t = this._phaseT;
    if (t >= EPF.eyeSec) {
      this._finishCurrent(false);
      return;
    }
    if (!this._root) return;

    let alpha = 1;
    let slide = 0;
    const outStart = EPF.eyeSec - EPF.eyeOutSec;
    if (t < EPF.eyeInSec) {
      const p = EPF.eyeInSec > 0 ? clamp01(t / EPF.eyeInSec) : 1;
      const easeOut = 1 - (1 - p) * (1 - p);
      alpha = p;
      slide = -EPF.eyeSlideVmin * (1 - easeOut);
    } else if (t > outStart) {
      alpha = EPF.eyeOutSec > 0 ? clamp01((EPF.eyeSec - t) / EPF.eyeOutSec) : 0;
    }
    this._root.style.opacity = String(alpha);
    this._eyeSvg.style.transform = `translateX(${slide.toFixed(3)}vmin)`;
  }

  _updateOutro(dt) {
    let rem = dt;
    while (rem > 0 && this._mode === 'outro') {
      if (this._phase === 'cam') {
        const nextT = this._phaseT + rem;
        if (nextT >= EPF.outroSec) {
          rem = nextT - EPF.outroSec;
          this._phase = 'black';
          this._phaseT = 0;
          if (this._root) {
            this._root.style.display = 'flex';
            this._root.style.opacity = '0';
            this._endWrap.style.opacity = '0';
          }
        } else {
          this._phaseT = nextT;
          rem = 0;
        }
      } else if (this._phase === 'black') {
        const nextT = this._phaseT + rem;
        const p = EPF.outroBlackFade > 0 ? clamp01(nextT / EPF.outroBlackFade) : 1;
        if (this._root) {
          this._root.style.opacity = String(p);
        }
        if (nextT >= EPF.outroBlackFade) {
          rem = nextT - EPF.outroBlackFade;
          this._phase = 'cardIn';
          this._phaseT = 0;
        } else {
          this._phaseT = nextT;
          rem = 0;
        }
      } else if (this._phase === 'cardIn') {
        const nextT = this._phaseT + rem;
        const p = EPF.endCardIn > 0 ? clamp01(nextT / EPF.endCardIn) : 1;
        if (this._endWrap) {
          this._endWrap.style.opacity = String(p);
        }
        if (nextT >= EPF.endCardIn) {
          rem = nextT - EPF.endCardIn;
          this._phase = 'wait';
          this._phaseT = 0;
        } else {
          this._phaseT = nextT;
          rem = 0;
        }
      } else if (this._phase === 'wait') {
        const nextT = this._phaseT + rem;
        if (nextT >= EPF.endWait) {
          this._phase = 'ready';
          this._phaseT = 0;
          this._syncPadPrev();
          if (this._root) {
            this._root.style.pointerEvents = 'auto';
          }
          rem = 0;
        } else {
          this._phaseT = nextT;
          rem = 0;
        }
      } else if (this._phase === 'ready') {
        rem = 0;
      } else if (this._phase === 'out') {
        const nextT = this._phaseT + rem;
        const p = EPF.endCardOut > 0 ? clamp01(nextT / EPF.endCardOut) : 1;
        if (this._root) {
          this._root.style.opacity = String(1 - p);
        }
        if (nextT >= EPF.endCardOut) {
          this._finishCurrent(true);
          return;
        }
        this._phaseT = nextT;
        rem = 0;
      }
    }
  }

  _handleKeyDown(e) {
    if (this._disposed || !this._mode) return;
    if (this._mode === 'title' && this._phase !== 'fade') {
      if (EPF.skipKeys.includes(e.code)) {
        e.preventDefault();
        e.stopPropagation();
        if (e.stopImmediatePropagation) e.stopImmediatePropagation();
        this.triggerInput();
      }
      return;
    }
    if (this._mode === 'outro' && this._phase === 'ready') {
      if (e.repeat) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
      this.triggerInput();
    }
  }

  _handlePointerDown(e) {
    if (this._disposed || !this._mode) return;
    const active =
      (this._mode === 'title' && this._phase !== 'fade') ||
      (this._mode === 'outro' && this._phase === 'ready');
    if (!active) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    this.triggerInput();
  }

  _readPadA() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return false;
    }
    try {
      const pads = navigator.getGamepads();
      if (!pads) return false;
      for (let i = 0; i < pads.length; i++) {
        const gp = pads[i];
        if (gp && gp.buttons && gp.buttons[EPF.padConfirmBtn] && gp.buttons[EPF.padConfirmBtn].pressed) {
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  _syncPadPrev() {
    this._padPrev = this._readPadA();
  }

  _pollGamepad() {
    const pressed = this._readPadA();
    const edge = pressed && !this._padPrev;
    this._padPrev = pressed;
    if (edge) {
      this.triggerInput();
    }
  }

  _playTick() {
    const a = this._audio;
    if (!a || !a.ready || !a.ctx || !a.master) return;
    try {
      const ctx = a.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(EPF.tickFreq, now);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(EPF.tickLpFreq, now);
      g.gain.setValueAtTime(EPF.tickGain, now);
      g.gain.exponentialRampToValueAtTime(EPF.audioMinGain, now + EPF.tickDur);
      osc.connect(lp);
      lp.connect(g);
      g.connect(a.master);
      osc.start(now);
      osc.stop(now + EPF.tickDur + EPF.audioTailSec);
    } catch (_) {}
  }

  _playConfirm() {
    const a = this._audio;
    if (!a || !a.ready || !a.ctx || !a.master) return;
    try {
      const ctx = a.ctx;
      const now = ctx.currentTime;
      const freqs = [EPF.confirmFreq1, EPF.confirmFreq2];
      for (let i = 0; i < freqs.length; i++) {
        const t0 = now + i * EPF.confirmToneDur;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqs[i], t0);
        g.gain.setValueAtTime(EPF.confirmGain, t0);
        g.gain.exponentialRampToValueAtTime(EPF.audioMinGain, t0 + EPF.confirmToneDur);
        osc.connect(g);
        g.connect(a.master);
        osc.start(t0);
        osc.stop(t0 + EPF.confirmToneDur + EPF.audioTailSec);
      }
    } catch (_) {}
  }

  _playEyeSound() {
    const a = this._audio;
    if (!a || !a.ready || !a.ctx || !a.master) return;
    try {
      const ctx = a.ctx;
      const now = ctx.currentTime;

      let buf = a.noise;
      if (!buf) {
        if (!this._noiseBuf) {
          const len = Math.max(1, Math.floor(ctx.sampleRate * EPF.eyeSwishDur));
          const nb = ctx.createBuffer(1, len, ctx.sampleRate);
          const data = nb.getChannelData(0);
          for (let i = 0; i < len; i++) {
            data[i] = Math.random() * 2 - 1;
          }
          this._noiseBuf = nb;
        }
        buf = this._noiseBuf;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(EPF.eyeSwishFreq, now);
      bp.Q.setValueAtTime(EPF.eyeSwishQ, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(EPF.eyeSoundGain, now);
      ng.gain.exponentialRampToValueAtTime(EPF.audioMinGain, now + EPF.eyeSwishDur);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(a.master);
      src.start(now);
      src.stop(now + EPF.eyeSwishDur + EPF.audioTailSec);

      const osc = ctx.createOscillator();
      const og = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(EPF.eyeToneFreq, now);
      og.gain.setValueAtTime(EPF.eyeSoundGain, now);
      og.gain.exponentialRampToValueAtTime(EPF.audioMinGain, now + EPF.eyeToneDur);
      osc.connect(og);
      og.connect(a.master);
      osc.start(now);
      osc.stop(now + EPF.eyeToneDur + EPF.audioTailSec);
    } catch (_) {}
  }

  _showOnly(mode) {
    if (!this._root) return;
    this._titleWrap.style.display = mode === 'title' ? 'flex' : 'none';
    this._eyeWrap.style.display = mode === 'eyecatch' ? 'flex' : 'none';
    this._endWrap.style.display = mode === 'outro' ? 'flex' : 'none';
  }

  _buildDom() {
    const root = document.createElement('div');
    root.style.position = 'fixed';
    root.style.inset = '0';
    root.style.zIndex = String(EPF.zIndex);
    root.style.display = 'none';
    root.style.alignItems = 'center';
    root.style.justifyContent = 'center';
    root.style.pointerEvents = 'none';
    root.style.userSelect = 'none';
    root.style.fontFamily = EPF.font;
    root.style.color = EPF.textColor;
    root.style.opacity = '0';

    // M-01 Title card container
    const titleWrap = document.createElement('div');
    titleWrap.style.display = 'none';
    titleWrap.style.flexDirection = 'column';
    titleWrap.style.alignItems = 'center';
    titleWrap.style.justifyContent = 'center';
    titleWrap.style.textAlign = 'center';
    titleWrap.style.padding = '0 4vmin';

    const titleText = document.createElement('div');
    const titleSize = this._pc ? EPF.titleFontPc : EPF.titleFontPhone;
    titleText.style.fontSize = `${titleSize}vmin`;
    titleText.style.letterSpacing = EPF.titleTrack;
    titleText.style.paddingLeft = EPF.titleTrack;
    titleText.style.fontWeight = '400';
    titleText.style.lineHeight = '1.2';
    titleText.style.minHeight = '1.2em';
    titleText.style.whiteSpace = 'pre';
    titleText.style.color = EPF.textColor;

    const titleLine = document.createElement('div');
    titleLine.style.marginTop = EPF.titleLineGap;
    titleLine.style.height = `${EPF.lineHeightPx}px`;
    titleLine.style.width = '0vmin';
    titleLine.style.background = EPF.lineColor;
    titleLine.style.opacity = '0';

    titleWrap.appendChild(titleText);
    titleWrap.appendChild(titleLine);

    // M-02 Eyecatch container
    const eyeWrap = document.createElement('div');
    eyeWrap.style.position = 'relative';
    eyeWrap.style.width = '100%';
    eyeWrap.style.height = '100%';
    eyeWrap.style.display = 'none';
    eyeWrap.style.alignItems = 'center';
    eyeWrap.style.justifyContent = 'center';

    const eyeSvg = document.createElementNS(EPF.svgNs, 'svg');
    eyeSvg.setAttribute('viewBox', EPF.eyeSvgViewBox);
    eyeSvg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    eyeSvg.style.width = `${EPF.eyeSvgWidthVmin}vmin`;
    eyeSvg.style.height = 'auto';
    eyeSvg.style.maxHeight = `${EPF.eyeSvgWidthVmin}vmin`;
    eyeSvg.style.display = 'block';

    const poly = document.createElementNS(EPF.svgNs, 'polygon');
    poly.setAttribute('points', EPF.eyeSvgPoints);
    poly.setAttribute('fill', EPF.eyeSvgFill);
    eyeSvg.appendChild(poly);

    const eyeCode = document.createElement('div');
    const eyeSize = this._pc ? EPF.eyeFontPc : EPF.eyeFontPhone;
    eyeCode.style.position = 'absolute';
    eyeCode.style.right = EPF.eyePadRight;
    eyeCode.style.bottom = EPF.eyePadBottom;
    eyeCode.style.fontSize = `${eyeSize}vmin`;
    eyeCode.style.letterSpacing = EPF.eyeTrack;
    eyeCode.style.color = EPF.textColor;
    eyeCode.style.fontWeight = '400';

    eyeWrap.appendChild(eyeSvg);
    eyeWrap.appendChild(eyeCode);

    // M-03 End card container
    const endWrap = document.createElement('div');
    endWrap.style.display = 'none';
    endWrap.style.flexDirection = 'column';
    endWrap.style.alignItems = 'center';
    endWrap.style.justifyContent = 'center';
    endWrap.style.textAlign = 'center';
    endWrap.style.padding = '0 4vmin';
    endWrap.style.opacity = '0';

    const endCode = document.createElement('div');
    const endSize = this._pc ? EPF.endFontPc : EPF.endFontPhone;
    endCode.style.fontSize = `${endSize}vmin`;
    endCode.style.letterSpacing = EPF.endTrack;
    endCode.style.paddingLeft = EPF.endTrack;
    endCode.style.color = EPF.textColor;
    endCode.style.fontWeight = '400';

    const endSub = document.createElement('div');
    const endSubSize = this._pc ? EPF.endSubFontPc : EPF.endSubFontPhone;
    endSub.textContent = EPF.endSubText;
    endSub.style.marginTop = EPF.endSubGap;
    endSub.style.fontSize = `${endSubSize}vmin`;
    endSub.style.letterSpacing = EPF.endSubTrack;
    endSub.style.paddingLeft = EPF.endSubTrack;
    endSub.style.color = EPF.endSubColor;
    endSub.style.fontWeight = '400';

    endWrap.appendChild(endCode);
    endWrap.appendChild(endSub);

    root.appendChild(titleWrap);
    root.appendChild(eyeWrap);
    root.appendChild(endWrap);

    const pauseEl = document.getElementById('pause');
    if (pauseEl && pauseEl.parentNode === document.body) {
      document.body.insertBefore(root, pauseEl);
    } else {
      document.body.appendChild(root);
    }

    this._root = root;
    this._titleWrap = titleWrap;
    this._titleText = titleText;
    this._titleLine = titleLine;
    this._eyeWrap = eyeWrap;
    this._eyeSvg = eyeSvg;
    this._eyeCode = eyeCode;
    this._endWrap = endWrap;
    this._endCode = endCode;
    this._endSub = endSub;
  }
}
