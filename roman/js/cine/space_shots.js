// Directed open-space camera moments for ORBITAL LANCER (TASK G23)
// Moments: A-01 (catapult launch side), B-01 (backlit formation), C-01+H-01/02/03 (enemy fleet wake), D-01 (first transform)
import * as THREE from 'three';
import { CARRIER } from '../models.js';
import { SUN_DIR } from '../space.js';
import { FLEET } from '../enemies.js';
import { FLIGHT } from '../player.js';
import { CINE } from './cine.js';

export const SHOTS = {
  // A-01: launch seen from beside the catapult
  a01Delay: 0.25,       // delay after launch start before cutting to deck camera (s)
  a01Side: 34,          // lateral offset right of launch catapult (m)
  a01Low: 2.5,          // height above carrier deck (m)
  a01Ahead: 160,        // distance ahead of launch position toward -Z (m)
  a01Fov: 40,           // field of view for deck-side launch shot (deg)
  a01Dur: 1.6,          // duration of deck-side launch shot (s)
  a01Handheld: 0.6,     // handheld camera tremor amplitude
  a01ReturnDur: 0.1,    // cockpit return shot duration (s)

  // B-01: formation silhouetted against the sun
  b01After: 22,         // minimum flight time since launch before triggering (s)
  b01RadioQuiet: 2.0,   // minimum continuous radio silence before triggering (s)
  b01Dist: 320,         // distance opposite SUN_DIR from formation midpoint (m)
  b01Up: 25,            // vertical lift above formation plane (m)
  b01FovFrom: 18,       // starting telephoto field of view (deg)
  b01FovTo: 26,         // ending wider field of view (deg)
  b01Dur: 4.5,          // duration of backlit formation shot (s)
  b01Handheld: 0.3,     // handheld camera tremor amplitude
  b01Duck: 0.45,        // audio duck factor during formation shot
  b01ReturnDur: 0.1,    // cockpit return shot duration (s)

  // C-01 + H-01 + H-02 + H-03: enemy fleet wake-up
  c01Back: 60,          // camera offset behind player at shot 1 start (m)
  c01Above: 15,         // camera offset above player at shot 1 start (m)
  c01Fov1: 11,          // telephoto field of view for silhouette shot (deg)
  c01Dur1: 2.4,         // duration of silhouette and lamp-ignition shot (s)
  c01LampDur: 1.8,      // duration over which stern-to-bow lamps ignite (s)
  c01LampSteps: 3,      // fallback lamp count when ship lamp metadata is absent
  c01ClickHz: 140,      // sine click frequency on lamp ignition (Hz)
  c01ClickDur: 0.04,    // click envelope duration on lamp ignition (s)
  c01ClickGain: 0.12,   // click gain routed into audio.world
  c01ClickEndGain: 0.0001, // exponential ramp target gain for click release
  c01ClickStopPad: 0.005,  // extra time before stopping click oscillator (s)
  c01Below: 28,         // distance below ship lowest hull box for shot 2 (m)
  c01LookUp: 40,        // upward look offset for under-hull shot (m)
  c01LookBow: 30,       // bow-ward look offset for under-hull shot (m)
  c01DefaultHalfL: 160, // fallback half-length when ship has no boxes (m)
  c01DefaultMinY: -35,  // fallback lowest hull local Y when ship has no boxes (m)
  c01Fov2: 72,          // wide field of view for under-hull pass (deg)
  c01Dur2: 3.0,         // duration of under-hull pass shot (s)
  c01Handheld2: 0.5,    // handheld camera tremor amplitude for under-hull shot
  c01Duck: 0.3,         // audio duck factor during fleet wake sequence
  c01ReturnDur: 0.1,    // cockpit return shot duration (s)

  // H-02: ship type name tag overlay during C-01 shot 2
  tagFadeIn: 0.3,       // name tag fade-in duration (s)
  tagHold: 2.0,         // name tag full-opacity hold duration (s)
  tagFadeOut: 0.4,      // name tag fade-out duration (s)
  tagZIndex: 43,        // CSS z-index above letterbox bars
  tagMarginPx: 14,      // gap above bottom letterbox bar (px)
  tagLeftPx: 28,        // left screen inset (px)
  tagOpacity: 0.85,     // peak white text opacity
  tagFontSizePx: 13,    // text font size (px)
  tagLineW: 22,         // leading thin red bar width (px)
  tagLineH: 1,          // leading thin red bar height (px)
  tagGapPx: 10,         // gap between red bar and label text (px)
  tags: {
    fleetShip: 'KR-3  CARRIER', // enemy fleet flagship type code
  },

  // D-01: first transformation seen from outside
  d01SafeDist: 1500,    // minimum clear distance from live enemies (m)
  d01FromX: -16,        // starting local X offset left-front of aircraft (m)
  d01FromY: 3,          // starting local Y offset (m)
  d01FromZ: -18,        // starting local Z offset ahead of aircraft (m)
  d01ToX: 16,           // ending local X offset right-front of aircraft (m)
  d01ToY: 5,            // ending local Y offset (m)
  d01ToZ: -18,          // ending local Z offset ahead of aircraft (m)
  d01LookY: 1,          // local Y look target on aircraft torso (m)
  d01Fov: 42,           // field of view for transformation shot (deg)
  d01Slow: 0.35,        // slow-motion time scale during transformation
  d01PadDur: 0.3,       // extra real-time hold after transformation ends (s)
  d01Duck: 0.6,         // audio duck factor during transformation shot
  d01ReturnDur: 0.1,    // cockpit return shot duration (s)
};

export class SpaceShots {
  constructor({ cine, player, wing, fleet, radio, pc = true, audio = null }) {
    this.cine = cine;
    this.player = player;
    this.wing = wing || [];
    this.fleet = fleet || null;
    this.radio = radio || null;
    this.pc = !!pc;
    this.audio = audio || (cine && cine.audio) || null;

    this.done = new Set();

    // Runtime timers & flags (zero per-frame allocations)
    this._a01Armed = false;
    this._a01T = 0;
    this._a01X = 0;
    this._a01Z = 0;

    this._flightT = 0;
    this._radioQuietT = 0;

    this._c01Active = false;
    this._c01T = 0;
    this._c01Lit = 0;
    this._c01LampCount = SHOTS.c01LampSteps;
    this._c01ShipIdx = 0;

    this._lastCtx = { mode: 'title', inDest: false, foesNear: 0, foesNear1500: undefined, start: null };

    // Scratch vectors
    this._v1 = new THREE.Vector3();
    this._b01C = new THREE.Vector3();
    this._shipCenter = new THREE.Vector3();
    this._shipStern = new THREE.Vector3();
    this._shipMid = new THREE.Vector3();
    this._tmpCenter = new THREE.Vector3();

    // Pre-allocated shot data: A-01
    this._a01From = [0, 0, 0];
    this._a01Shots = [
      {
        anchor: 'world',
        target: 'player',
        look: [0, 0, 0],
        from: this._a01From,
        to: this._a01From,
        fov: SHOTS.a01Fov,
        dur: SHOTS.a01Dur,
        cut: 'hard',
        handheld: SHOTS.a01Handheld,
      },
      { cockpit: true, dur: SHOTS.a01ReturnDur, cut: 'white' },
    ];
    this._a01Opts = { letterbox: true, lock: true, skippable: true, duck: null, tag: 'a01' };

    // Pre-allocated shot data: B-01
    this._b01From = [0, 0, 0];
    this._b01To = [0, 0, 0];
    this._b01Shots = [
      {
        anchor: 'world',
        from: this._b01From,
        to: this._b01To,
        targetMid: ['player', 'wing0', 'wing1'],
        look: [0, 0, 0],
        fov: SHOTS.b01FovFrom,
        fovTo: SHOTS.b01FovTo,
        dur: SHOTS.b01Dur,
        cut: 'black',
        handheld: SHOTS.b01Handheld,
      },
      { cockpit: true, dur: SHOTS.b01ReturnDur },
    ];
    this._b01Opts = { letterbox: true, lock: true, skippable: true, duck: SHOTS.b01Duck, tag: 'b01' };

    // Pre-allocated shot data: C-01
    this._c01From1 = [0, 0, 0];
    this._c01To1 = [0, 0, 0];
    this._c01Target = { pos: this._shipCenter };
    this._c01From2 = [0, 0, 0];
    this._c01To2 = [0, 0, 0];
    this._c01Look2 = [0, 0, 0];
    this._c01LookTo2 = [0, 0, 0];
    this._c01Shots = [
      {
        anchor: 'world',
        from: this._c01From1,
        to: this._c01To1,
        target: this._c01Target,
        look: [0, 0, 0],
        fov: SHOTS.c01Fov1,
        dur: SHOTS.c01Dur1,
        cut: 'black',
      },
      {
        anchor: 'world',
        up: 'world',
        from: this._c01From2,
        to: this._c01To2,
        look: this._c01Look2,
        lookTo: this._c01LookTo2,
        fov: SHOTS.c01Fov2,
        dur: SHOTS.c01Dur2,
        cut: 'hard',
        handheld: SHOTS.c01Handheld2,
      },
      { cockpit: true, dur: SHOTS.c01ReturnDur, cut: 'blend' },
    ];
    this._onC01Done = () => {
      this._c01Active = false;
      this._hideTag();
      if (this.fleet) {
        this.fleet.hold = false;
        if (this.fleet.lampsReset) this.fleet.lampsReset();
      }
    };
    this._c01Opts = {
      letterbox: true,
      lock: true,
      skippable: true,
      duck: SHOTS.c01Duck,
      onDone: this._onC01Done,
      tag: 'c01',
    };

    // Pre-allocated shot data: D-01
    this._d01Shots = [
      {
        anchor: 'player',
        up: 'anchor',
        from: [SHOTS.d01FromX, SHOTS.d01FromY, SHOTS.d01FromZ],
        to: [SHOTS.d01ToX, SHOTS.d01ToY, SHOTS.d01ToZ],
        look: [0, SHOTS.d01LookY, 0],
        fov: SHOTS.d01Fov,
        slow: SHOTS.d01Slow,
        dur: FLIGHT.transformTime / SHOTS.d01Slow + SHOTS.d01PadDur,
        cut: 'white',
        ease: 'inOut',
      },
      { cockpit: true, dur: SHOTS.d01ReturnDur, cut: 'blend' },
    ];
    this._d01Opts = { letterbox: true, lock: true, skippable: true, duck: SHOTS.d01Duck, tag: 'd01' };

    // H-02 DOM name tag (created only in browser)
    this._tagEl = null;
    this._tagShown = false;
    if (typeof document !== 'undefined' && document.body) {
      this._initTagDom();
    }
  }

  _initTagDom() {
    const el = document.createElement('div');
    const barPct = Math.round(CINE.barH * 100);
    el.style.cssText =
      'position:fixed;display:none;align-items:center;pointer-events:none;user-select:none;opacity:0;' +
      `left:${SHOTS.tagLeftPx}px;` +
      `bottom:calc(${barPct}vh + ${SHOTS.tagMarginPx}px);` +
      `z-index:${SHOTS.tagZIndex};` +
      `gap:${SHOTS.tagGapPx}px;` +
      'font-family:"Hiragino Sans","Yu Gothic","Meiryo","Noto Sans JP",sans-serif;' +
      `font-size:${SHOTS.tagFontSizePx}px;` +
      'font-weight:500;letter-spacing:0.2em;' +
      `color:rgba(255,255,255,${SHOTS.tagOpacity});` +
      'text-shadow:0 1px 4px rgba(0,0,0,0.75);';

    const line = document.createElement('span');
    line.style.cssText =
      `display:inline-block;width:${SHOTS.tagLineW}px;height:${SHOTS.tagLineH}px;` +
      'background:#e03c2f;flex-shrink:0;';

    const text = document.createElement('span');
    text.textContent = SHOTS.tags.fleetShip;

    el.appendChild(line);
    el.appendChild(text);
    document.body.appendChild(el);
    this._tagEl = el;
  }

  _showTag(alpha) {
    if (!this._tagEl) return;
    if (alpha <= 0) {
      this._hideTag();
      return;
    }
    if (!this._tagShown) {
      this._tagShown = true;
      const portrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
      const barPct = Math.round((portrait ? CINE.barHPortrait : CINE.barH) * 100);
      this._tagEl.style.bottom = `calc(${barPct}vh + ${SHOTS.tagMarginPx}px)`;
      this._tagEl.style.display = 'flex';
    }
    this._tagEl.style.opacity = alpha.toFixed(3);
  }

  _hideTag() {
    if (!this._tagEl || !this._tagShown) return;
    this._tagShown = false;
    this._tagEl.style.opacity = '0';
    this._tagEl.style.display = 'none';
  }

  _playLampClick() {
    if (!this.pc) return;
    const a = this.audio || (this.cine && this.cine.audio);
    if (!a || !a.ready || !a.ctx || !a.world) return;
    const now = a.ctx.currentTime;
    const osc = a.ctx.createOscillator();
    const g = a.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(SHOTS.c01ClickHz, now);
    g.gain.setValueAtTime(SHOTS.c01ClickGain, now);
    g.gain.exponentialRampToValueAtTime(SHOTS.c01ClickEndGain, now + SHOTS.c01ClickDur);
    osc.connect(g);
    g.connect(a.world);
    osc.start(now);
    osc.stop(now + SHOTS.c01ClickDur + SHOTS.c01ClickStopPad);
  }

  _blocked(ctx) {
    if (!this.cine || this.cine.active) return true;
    if (ctx && (ctx.inDest || ctx.start === 'tut')) return true;
    return false;
  }

  _shipCenterOf(sh, out) {
    if (sh.own && sh.own.boxes && sh.own.boxes.length > 0) {
      const boxes = sh.own.boxes;
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i].b;
        if (b[0] < minX) minX = b[0];
        if (b[1] < minY) minY = b[1];
        if (b[2] < minZ) minZ = b[2];
        if (b[3] > maxX) maxX = b[3];
        if (b[4] > maxY) maxY = b[4];
        if (b[5] > maxZ) maxZ = b[5];
      }
      out.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
      return minY;
    }
    const p = sh.pos || (sh.own && sh.own.group && sh.own.group.position);
    if (p) {
      out.copy(p);
      return p.y + SHOTS.c01DefaultMinY;
    }
    out.set(0, 0, 0);
    return SHOTS.c01DefaultMinY;
  }

  _fillShipGeom(sh) {
    if (sh.own && sh.own.boxes && sh.own.boxes.length > 0) {
      const boxes = sh.own.boxes;
      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i].b;
        if (b[0] < minX) minX = b[0];
        if (b[1] < minY) minY = b[1];
        if (b[2] < minZ) minZ = b[2];
        if (b[3] > maxX) maxX = b[3];
        if (b[4] > maxY) maxY = b[4];
        if (b[5] > maxZ) maxZ = b[5];
      }
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const cz = (minZ + maxZ) * 0.5;
      this._shipCenter.set(cx, cy, cz);
      this._shipStern.set(cx, cy, maxZ);
      this._shipMid.set(cx, cy, cz);
      return minY;
    }
    const p = sh.pos || (sh.own && sh.own.group && sh.own.group.position);
    if (p) {
      this._shipCenter.copy(p);
      this._shipStern.set(p.x, p.y, p.z + SHOTS.c01DefaultHalfL);
      this._shipMid.copy(p);
      return p.y + SHOTS.c01DefaultMinY;
    }
    this._shipCenter.set(0, 0, 0);
    this._shipStern.set(0, 0, SHOTS.c01DefaultHalfL);
    this._shipMid.set(0, 0, 0);
    return SHOTS.c01DefaultMinY;
  }

  _hasLiveFoeWithin(dist) {
    const d2 = dist * dist;
    if (this.fleet && this.fleet.list) {
      const list = this.fleet.list;
      for (let i = 0; i < list.length; i++) {
        const u = list[i];
        if (u && u.alive && u.pos && u.pos.distanceToSquared(this.player.pos) < d2) return true;
      }
    }
    return false;
  }

  resetSortie() {
    this.done.clear();
    this._a01Armed = false;
    this._a01T = 0;
    this._flightT = 0;
    this._radioQuietT = 0;
    this._c01Active = false;
    this._c01T = 0;
    this._c01Lit = 0;
    this._hideTag();
    if (this.fleet) {
      this.fleet.hold = false;
      if (this.fleet.lampsReset) this.fleet.lampsReset();
    }
  }

  onLaunchStart() {
    if (this.done.has('a01') || this._a01Armed) return;
    if (this._blocked(this._lastCtx)) return;
    this._a01X = this.player.pos.x;
    this._a01Z = this.player.pos.z;
    this._a01Armed = true;
    this._a01T = 0;
  }

  onXformStart(ctx) {
    const c = ctx || this._lastCtx;
    if (this.done.has('d01') || this._blocked(c)) return;
    if (c && c.foesNear1500 !== undefined && c.foesNear1500 > 0) return;
    if (this._hasLiveFoeWithin(SHOTS.d01SafeDist)) return;

    this.done.add('d01');
    this._d01Shots[0].dur = FLIGHT.transformTime / SHOTS.d01Slow + SHOTS.d01PadDur;
    this.cine.play(this._d01Shots, this._d01Opts);
  }

  update(dt, ctx) {
    if (ctx) {
      this._lastCtx.mode = ctx.mode;
      this._lastCtx.inDest = !!ctx.inDest;
      this._lastCtx.foesNear = ctx.foesNear | 0;
      this._lastCtx.foesNear1500 = ctx.foesNear1500;
      this._lastCtx.start = ctx.start;
    }
    const c = this._lastCtx;

    // 1) Active C-01 lamp ignition & H-02 name tag timeline
    if (this._c01Active) {
      this._c01T += dt;
      if (this._c01T <= SHOTS.c01Dur1) {
        const k = Math.min(1, Math.max(0, this._c01T / SHOTS.c01LampDur));
        if (this.fleet && this.fleet.lampOn) this.fleet.lampOn(k, this._c01ShipIdx);
        const targetLit = Math.floor(k * this._c01LampCount + 1e-6);
        while (this._c01Lit < targetLit) {
          this._c01Lit++;
          this._playLampClick();
        }
      } else {
        if (this._c01Lit < this._c01LampCount) {
          if (this.fleet && this.fleet.lampOn) this.fleet.lampOn(1, this._c01ShipIdx);
          while (this._c01Lit < this._c01LampCount) {
            this._c01Lit++;
            this._playLampClick();
          }
        }
        const t2 = this._c01T - SHOTS.c01Dur1;
        if (t2 >= 0 && t2 <= SHOTS.c01Dur2) {
          let a = 0;
          if (t2 < SHOTS.tagFadeIn) {
            a = t2 / SHOTS.tagFadeIn;
          } else if (t2 < SHOTS.tagFadeIn + SHOTS.tagHold) {
            a = 1;
          } else if (t2 < SHOTS.tagFadeIn + SHOTS.tagHold + SHOTS.tagFadeOut) {
            a = 1 - (t2 - SHOTS.tagFadeIn - SHOTS.tagHold) / SHOTS.tagFadeOut;
          }
          this._showTag(a);
        } else {
          this._hideTag();
        }
      }
    }

    // 2) Track flight time & radio silence
    if (c.mode === 'flight') {
      this._flightT += dt;
    }
    if (this.radio && this.radio.speaking && this.radio.speaking()) {
      this._radioQuietT = 0;
    } else {
      this._radioQuietT += dt;
    }

    // 3) Pending A-01 delay after launch start
    if (this._a01Armed) {
      if (c.inDest || c.start === 'tut') {
        this._a01Armed = false;
      } else {
        this._a01T += dt;
        if (this._a01T >= SHOTS.a01Delay) {
          this._a01Armed = false;
          if (!this.done.has('a01') && !this._blocked(c)) {
            this.done.add('a01');
            this._a01From[0] = this._a01X + SHOTS.a01Side;
            this._a01From[1] = CARRIER.deckY + SHOTS.a01Low;
            this._a01From[2] = this._a01Z - SHOTS.a01Ahead;
            this.cine.play(this._a01Shots, this._a01Opts);
          }
        }
      }
    }

    // Common guards for flight-triggered moments (B-01, C-01)
    if (c.mode !== 'flight' || this._blocked(c)) return;

    // 4) C-01 + H-01 + H-02 + H-03: Enemy fleet wake-up
    if (!this.done.has('c01') && this.fleet && this.fleet.active !== false && this.fleet.ships && this.fleet.ships.length > 0) {
      const wake2 = FLEET.wake * FLEET.wake;
      let bestIdx = -1;
      let bestD2 = Infinity;
      const ships = this.fleet.ships;
      for (let i = 0; i < ships.length; i++) {
        const sh = ships[i];
        if (!sh || sh.sunk) continue;
        this._shipCenterOf(sh, this._tmpCenter);
        const d2 = this.player.pos.distanceToSquared(this._tmpCenter);
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = i;
        }
      }
      const inWake = bestIdx >= 0 && (bestD2 < wake2 || (this.fleet.c && this.player.pos.distanceToSquared(this.fleet.c) < wake2));
      if (inWake) {
        const sh = ships[bestIdx];
        const y0 = this._fillShipGeom(sh);

        // Shot 1: silhouette + stern-to-bow lamps
        this._v1.set(0, SHOTS.c01Above, SHOTS.c01Back).applyQuaternion(this.player.quat).add(this.player.pos);
        this._c01From1[0] = this._v1.x;
        this._c01From1[1] = this._v1.y;
        this._c01From1[2] = this._v1.z;
        this._c01To1[0] = this._v1.x + this.player.vel.x * SHOTS.c01Dur1;
        this._c01To1[1] = this._v1.y + this.player.vel.y * SHOTS.c01Dur1;
        this._c01To1[2] = this._v1.z + this.player.vel.z * SHOTS.c01Dur1;

        // Shot 2: under the hull from stern centerline S to middle centerline M
        const yCam = y0 - SHOTS.c01Below;
        const bowDirX = sh.dir ? sh.dir.x : 0;
        const bowDirY = sh.dir ? sh.dir.y : 0;
        const bowDirZ = sh.dir ? sh.dir.z : -1;

        this._c01From2[0] = this._shipStern.x;
        this._c01From2[1] = yCam;
        this._c01From2[2] = this._shipStern.z;
        this._c01To2[0] = this._shipMid.x;
        this._c01To2[1] = yCam;
        this._c01To2[2] = this._shipMid.z;

        this._c01Look2[0] = this._c01From2[0] + bowDirX * SHOTS.c01LookBow;
        this._c01Look2[1] = this._c01From2[1] + SHOTS.c01LookUp + bowDirY * SHOTS.c01LookBow;
        this._c01Look2[2] = this._c01From2[2] + bowDirZ * SHOTS.c01LookBow;
        this._c01LookTo2[0] = this._c01To2[0] + bowDirX * SHOTS.c01LookBow;
        this._c01LookTo2[1] = this._c01To2[1] + SHOTS.c01LookUp + bowDirY * SHOTS.c01LookBow;
        this._c01LookTo2[2] = this._c01To2[2] + bowDirZ * SHOTS.c01LookBow;

        this.done.add('c01');
        this._c01Active = true;
        this._c01T = 0;
        this._c01Lit = 0;
        this._c01ShipIdx = bestIdx;
        this._c01LampCount = (sh.own && sh.own.lamps && sh.own.lamps.length) ? sh.own.lamps.length : SHOTS.c01LampSteps;
        this.fleet.hold = true;
        if (this.fleet.lampsOff) this.fleet.lampsOff(bestIdx);
        this.cine.play(this._c01Shots, this._c01Opts);
        return;
      }
    }

    // 5) B-01: Formation silhouetted against the sun
    if (
      !this.done.has('b01') &&
      this._flightT >= SHOTS.b01After &&
      c.foesNear === 0 &&
      this._radioQuietT >= SHOTS.b01RadioQuiet &&
      this.wing.length >= 2 &&
      this.wing[0].state === 'formation' &&
      this.wing[1].state === 'formation'
    ) {
      this.done.add('b01');
      this._b01C.copy(this.player.pos).add(this.wing[0].pos).add(this.wing[1].pos).multiplyScalar(1 / 3);
      this._b01From[0] = this._b01C.x - SUN_DIR.x * SHOTS.b01Dist;
      this._b01From[1] = this._b01C.y - SUN_DIR.y * SHOTS.b01Dist + SHOTS.b01Up;
      this._b01From[2] = this._b01C.z - SUN_DIR.z * SHOTS.b01Dist;
      this._b01To[0] = this._b01From[0] + this.player.vel.x * SHOTS.b01Dur;
      this._b01To[1] = this._b01From[1] + this.player.vel.y * SHOTS.b01Dur;
      this._b01To[2] = this._b01From[2] + this.player.vel.z * SHOTS.b01Dur;
      this.cine.play(this._b01Shots, this._b01Opts);
    }
  }

  dispose() {
    this._hideTag();
    if (this._tagEl && this._tagEl.parentNode) {
      this._tagEl.parentNode.removeChild(this._tagEl);
    }
    this._tagEl = null;
  }
}
