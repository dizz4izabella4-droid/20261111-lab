// StageHost: runs a ground/air StageGame, provides ctx, radio, HUD marker/bar,
// moving collision with carry, wingman holds, PC automatic step-down, and ?perf=1 runner (G14).

import { EndCard } from '../ember/endcard.js';
import { createSpaceLook } from './stage_space.js';
import { isDevMode as isDevModeShared } from '../devmode.js';

const ACTIVE_R = 3500;
const EMPTY_ARR = Object.freeze([]);
const STEP_NAMES = Object.freeze([
  'heat_haze_off',
  'particles_half',
  'shadow_1024',
  'far_075',
  'dpr_125',
]);

function readUrlParam(name) {
  try {
    if (typeof location === 'undefined' || !location.search) return null;
    return new URLSearchParams(location.search).get(name);
  } catch {
    return null;
  }
}

function isDevMode(deps) {
  if (deps && typeof deps.devMode === 'function') return !!deps.devMode();
  return isDevModeShared();   // [2026-12-16] オン判定は devmode.js の1か所に
}

export class StageHost {
  constructor(deps, info) {
    this.deps = deps || {};
    this.info = info || {};
    this.THREE = this.deps.THREE;
    this.pc = this.deps.pc != null ? !!this.deps.pc : !this.deps.phone;
    this.phone = !this.pc;
    this.base = (info && info.base && info.base.isVector3)
      ? info.base.clone()
      : new this.THREE.Vector3(...(info && Array.isArray(info.base) ? info.base : [0, 0, 0]));

    this.game = null;
    this.started = false;
    this.ended = false;
    this.done = false;
    this.disposed = false;

    // Pre-allocated scratch vectors/objects (zero per-frame allocations)
    this._v0 = new this.THREE.Vector3();
    this._v1 = new this.THREE.Vector3();
    this._v2 = new this.THREE.Vector3();
    this._v3 = new this.THREE.Vector3();
    this._pushAcc = new this.THREE.Vector3();
    this._lastDt = 1 / 60;
    this._lastSurface = null;
    this._rinCd = 0;

    // G18 space mode & moving/turning surface state (73 §2, §3)
    this._surface = {
      on: false,
      point: new this.THREE.Vector3(),
      normal: new this.THREE.Vector3(0, 1, 0),
      vel: new this.THREE.Vector3(),
    };
    this.isSpace = this.info.space === true;
    this._addedGroup = false;
    this.spaceLook = null;
    this._origFog = (this.deps.scene && this.deps.scene.fog) ? this.deps.scene.fog : null;
    this._fogActive = false;
    this._fogTgtNear = 600;
    this._fogTgtFar = 12000;
    this._fogTgtCol = new this.THREE.Color(0x000000);
    if (this.isSpace) {
      if (this.info.group && this.deps.scene && !this.info.group.parent) {
        this.deps.scene.add(this.info.group);
        this._addedGroup = true;
      }
      this.spaceLook = createSpaceLook(this.THREE, this.deps.space, this.deps.renderer);
    }

    // Wingman hold slots (0 = Haru, 1 = Rin)
    this._holds = [
      { active: false, goal: new this.THREE.Vector3(), look: new this.THREE.Vector3(), hasLook: false, mover: null },
      { active: false, goal: new this.THREE.Vector3(), look: new this.THREE.Vector3(), hasLook: false, mover: null },
    ];

    // Rifle / sniper bolt visual pool in main scene
    this._bolts = [];
    this._initBoltPool();

    // Dynamic static box parts & movers
    this._dynParts = [];
    this._movers = [];
    this._moverMap = new Map();

    // Radio state (per 60 §9, same pattern as ember_line.js)
    this._lines = Array.isArray(info.lines) ? info.lines.slice() : [];
    this._said = new Set();
    this._radioQueue = [];
    this._radioActive = false;

    // HUD elements (marker, progress bar, perf panel)
    this._markerEl = null;
    this._markerPos = new this.THREE.Vector3();
    this._markerLabel = '';
    this._markerOn = false;
    this._barEl = null;
    this._barFill = null;
    this._barLbl = null;
    this._endCard = null;
    this._endTimer = null;

    // PC automatic step-down (60 §8.2): 120-frame ring buffer
    this._ftBuf = new Float32Array(120);
    this._ftSort = new Float32Array(120);
    this._ftIdx = 0;
    this._ftCount = 0;
    this._overSec = 0;
    this._coolSec = 0;
    this._stepIdx = 0;
    this.stepsOff = [];
    this._origFar = (info.stage && info.stage.cam) ? info.stage.cam.far : 14000;

    // ?perf=1 measurement state (60 §8.3)
    this._perfOn = readUrlParam('perf') === '1';
    this._perfT = 0;
    this._perfDur = 60;
    this._perfDone = false;
    this._perfPanel = null;
    this._perfSumMs = 0;
    this._perfFrames = 0;
    this._perfWorst = 0;
    this._perfMaxCalls = 0;
    this._perfMaxTris = 0;
    this._perfMaxParticles = 0;
    // [2026-12-19] 計測用：?nostep=1 で自動軽量化を止める（新旧を同じ画質のまま比べる）。遅いコマ（20ms 超＝60Hz で 1 コマ落ち）を数える
    this._noStep = readUrlParam('nostep') === '1';
    this._perfSlow = 0;

    // Dev phase parameter
    const phRaw = readUrlParam('stagephase');
    const phNum = phRaw !== null && phRaw !== '' && !Number.isNaN(Number(phRaw)) ? Number(phRaw) : null;
    this._dev = { on: isDevMode(this.deps) || phNum !== null, phase: phNum };

    // Build ctx ONCE (zero per-call object allocations)
    this.ctx = this._buildCtx();

    // Instantiate StageGame
    if (typeof info.game === 'function') {
      this.game = info.game(this.ctx);
    } else if (info.game && typeof info.game === 'object') {
      this.game = info.game;
    }
  }

  _initBoltPool() {
    const scene = this.deps.scene;
    if (!scene || !this.THREE || typeof this.THREE.Line !== 'function') return;
    for (let i = 0; i < 6; i++) {
      const arr = new Float32Array(6);
      const geo = new this.THREE.BufferGeometry();
      geo.setAttribute('position', new this.THREE.BufferAttribute(arr, 3));
      const mat = new this.THREE.LineBasicMaterial({ color: 0x80f0ff, transparent: true, opacity: 0.9 });
      const line = new this.THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      scene.add(line);
      this._bolts.push({ line, geo, mat, arr, life: 0, maxLife: 0.18 });
    }
  }

  _spawnBoltVisual(fromW, toW, hexColor, dur) {
    for (let i = 0; i < this._bolts.length; i++) {
      const b = this._bolts[i];
      if (b.life <= 0) {
        b.arr[0] = fromW.x; b.arr[1] = fromW.y; b.arr[2] = fromW.z;
        b.arr[3] = toW.x; b.arr[4] = toW.y; b.arr[5] = toW.z;
        b.geo.attributes.position.needsUpdate = true;
        b.mat.color.setHex(hexColor);
        b.mat.opacity = 1;
        b.life = dur;
        b.maxLife = dur;
        b.line.visible = true;
        return;
      }
    }
  }

  _buildCtx() {
    const self = this;
    const d = this.deps;

    const marker = {
      set(localPos, label = '') {
        if (!localPos) return;
        self._markerPos.copy(localPos).add(self.base);
        self._markerLabel = label;
        self._markerOn = true;
        self._ensureMarkerEl();
      },
      clear() {
        self._markerOn = false;
        if (self._markerEl) self._markerEl.style.display = 'none';
      },
    };

    const bar = {
      set(v, label = '') {
        self._ensureBarEl();
        if (!self._barEl) return;
        const k = v < 0 ? 0 : v > 1 ? 1 : v;
        self._barEl.style.display = 'block';
        self._barFill.style.width = `${(k * 100).toFixed(1)}%`;
        self._barLbl.textContent = label;
      },
      clear() {
        if (self._barEl) self._barEl.style.display = 'none';
      },
    };

    return {
      THREE: this.THREE,
      scene: d.scene || null,
      stageScene: this.info.stage ? this.info.stage.scene : null,
      camera: d.camera || null,
      player: d.player || null,
      wing: d.wing || null,
      pc: this.pc,
      phone: this.phone,
      base: this.base,

      say(trigger) {
        return self._say(trigger);
      },

      // [2026-12-15] 開発者モードの見どころの説明で、ゲームを一時停止する（main.js の deps.pause）
      pause(on) {
        if (typeof d.pause === 'function') d.pause(!!on);
      },

      talking() {
        return self._talking();
      },

      explode(localPos, size = 8, tint = null) {
        if (!d.explosions || !localPos) return;
        self._v0.copy(localPos).add(self.base);
        d.explosions.spawn(self._v0.clone(), size, tint);
      },

      shake(k) {
        if (d.shake && typeof d.shake.add === 'function') d.shake.add(k);
      },

      sfx: d.audio || null,

      hitPlayer(dmg, localPos, kind = 'stage') {
        if (typeof d.hitPlayer !== 'function') return;
        if (localPos) {
          self._v0.copy(localPos).add(self.base);
          d.hitPlayer(dmg, self._v0, kind);
        } else {
          d.hitPlayer(dmg, undefined, kind);
        }
      },

      holdWing(i, goalLocal, lookLocal = null, moverName = null) {
        const slot = self._holds[i];
        if (!slot) return;
        if (!goalLocal) {
          slot.active = false;
          slot.mover = null;
          return;
        }
        slot.active = true;
        slot.goal.copy(goalLocal);
        if (lookLocal) {
          slot.look.copy(lookLocal);
          slot.hasLook = true;
        } else {
          slot.hasLook = false;
        }
        slot.mover = moverName || null;
      },

      wingShot(_i, fromLocal, toLocal) {
        if (!fromLocal || !toLocal) return;
        self._v0.copy(fromLocal).add(self.base);
        self._v1.copy(toLocal).add(self.base);
        self._spawnBoltVisual(self._v0, self._v1, 0x7ef5ff, 0.14);
      },

      rinSnipe(target) {
        if (!target || !target.alive) return false;
        if (typeof d.rinSnipe === 'function') {
          const ok = d.rinSnipe(target);
          if (ok) return true;
        }
        if (self._rinCd > 0) return false;
        self._rinCd = 1.6;
        const wArr = Array.isArray(d.wing) ? d.wing : (d.wing && d.wing.units); const rin = wArr && wArr[1];
        if (rin && rin.pos) self._v0.copy(rin.pos);
        else if (d.player && d.player.pos) self._v0.copy(d.player.pos).addScaledVector(self._v1.set(25, 10, 40), 1);
        else self._v0.copy(self.base);
        self._spawnBoltVisual(self._v0, target.pos, 0x55e8ff, 0.28);
        self.kill(target);
        return true;
      },

      marker,
      bar,

      addBoxes(list) {
        return self._addBoxes(list);
      },

      removeBoxes(list) {
        self._removeBoxes(list);
      },

      mover(name, boxes) {
        return self._createMover(name, boxes);
      },

      dev: this._dev,

      end(kind = 'clear') {
        self._end(kind);
      },

      push(ax, ay, az) {
        self._pushAcc.x += ax || 0;
        self._pushAcc.y += ay || 0;
        self._pushAcc.z += az || 0;
      },

      surface(point, normal, vel) {
        if (!point || !normal) {
          self._surface.on = false;
          return;
        }
        self._surface.on = true;
        self._surface.point.copy(point);
        self._surface.normal.copy(normal).normalize();
        if (vel) self._surface.vel.copy(vel);
        else self._surface.vel.set(0, 0, 0);
      },

      space: {
        tint(color, k = 1) {
          if (self.spaceLook) self.spaceLook.tint(color, k);
        },
        dim(k = 0) {
          if (self.spaceLook) self.spaceLook.dim(k);
        },
        altitude(km = 400) {
          if (self.spaceLook) self.spaceLook.altitude(km);
        },
      },

      fogRange(near, far, color) {
        const sc = d.scene;
        if (!sc) return;
        if (!self._fogActive) {
          self._origFog = sc.fog || null;
          self._fogActive = true;
        }
        const c = color != null ? color : (sc.fog && sc.fog.color ? sc.fog.color.getHex() : 0x000000);
        self._fogTgtCol.set(c);
        self._fogTgtNear = near != null ? near : 600;
        self._fogTgtFar = far != null ? far : 12000;
        if (!sc.fog || !sc.fog.isFog) {
          sc.fog = new self.THREE.Fog(self._fogTgtCol.getHex(), self._fogTgtNear, self._fogTgtFar);
        }
      },
    };
  }

  _say(trigger) {
    if (!trigger || this._said.has(trigger)) return false;
    this._said.add(trigger);
    let matched = 0;
    for (let i = 0; i < this._lines.length; i++) {
      const ln = this._lines[i];
      if (ln && ln.trigger === trigger) {
        this._radioQueue.push(ln);
        matched++;
      }
    }
    if (matched === 0 && this._dev.on && typeof this.deps.mlog === 'function') {
      this.deps.mlog(`[STAGE] ${trigger}`, 'i');
    }
    this._pumpRadio();
    return true;
  }

  _talking() {
    if (this._radioQueue.length > 0) return true;
    const r = this.deps.radio;
    if (!r) return false;
    if (typeof r.talking === 'function') return !!r.talking();
    return !!r.showing;
  }

  _pumpRadio() {
    const r = this.deps.radio;
    if (!r || this._radioQueue.length === 0) return;
    const nx = this._radioQueue[0];   // [2026-12-16] 台詞の間：同じきっかけの行どうしは短く、別のきっかけの行は長くあける（radio.js の RADIO_GAP）
    const busy = typeof r.ready === 'function' ? !r.ready(nx && nx.trigger ? 'stage:' + nx.trigger : null) : typeof r.talking === 'function' ? r.talking() : !!r.showing;
    if (busy) return;
    const ln = this._radioQueue.shift();
    if (!ln) return;
    if (typeof r.external === 'function') {
      r.external({ s: ln.s || 'MIO', ja: ln.ja || '', en: ln.en || '', grp: ln.trigger ? 'stage:' + ln.trigger : undefined }, null, true, true);
    } else {
      r.external = true;
      r.textOnly = true;
      if (typeof r.say === 'function') {
        r.say(ln);
      } else if (typeof r.show === 'function') {
        r.show(ln.s || 'MIO', ln.ja || '', ln.en || '');
      }
    }
    this._radioActive = true;
  }

  async _loadRadioFile() {
    if (this._lines.length > 0 || !this.info.id) return;
    if (typeof fetch !== 'function') return;
    const url = `conversation/stage_${this.info.id}_lines.json`;
    try {
      const res = await fetch(url);
      if (!res || !res.ok) return;
      const data = await res.json();
      if (data && Array.isArray(data.lines)) {
        this._lines = data.lines;
      }
    } catch {
      // Missing or offline radio file is non-fatal
    }
  }

  _computeBB(boxes, out) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (b[0] < x0) x0 = b[0];
      if (b[1] < y0) y0 = b[1];
      if (b[2] < z0) z0 = b[2];
      if (b[3] > x1) x1 = b[3];
      if (b[4] > y1) y1 = b[4];
      if (b[5] > z1) z1 = b[5];
    }
    if (!Number.isFinite(x0)) { x0 = y0 = z0 = x1 = y1 = z1 = 0; }
    out[0] = x0; out[1] = y0; out[2] = z0;
    out[3] = x1; out[4] = y1; out[5] = z1;
    return out;
  }

  _addBoxes(list) {
    if (!Array.isArray(list) || list.length === 0) return null;
    const world = this.deps.world;
    const wrapped = list.map((b) => ({ b: b.slice(), graze: false }));
    let part = null;
    if (world && typeof world.addPart === 'function') {
      part = world.addPart(
        `stage_dyn_${this._dynParts.length}`,
        { boxes: wrapped },
        { origin: this.base },
        { dest: this.info.id || 'stage', keep: true, nowarp: true },
      );
      if (this.deps.player && typeof world.update === 'function') {
        world.update(this.deps.player.pos, true);
      }
    }
    const entry = { list, part, wrapped };
    this._dynParts.push(entry);
    return entry;
  }

  _removeBoxes(list) {
    const world = this.deps.world;
    for (let i = this._dynParts.length - 1; i >= 0; i--) {
      if (this._dynParts[i].list === list) {
        const entry = this._dynParts[i];
        if (entry.part && entry.part.own) entry.part.own.boxes.length = 0;
        if (world && Array.isArray(world.parts) && entry.part) {
          const idx = world.parts.indexOf(entry.part);
          if (idx >= 0) world.parts.splice(idx, 1);
        }
        this._dynParts.splice(i, 1);
        if (world && this.deps.player && typeof world.update === 'function') {
          world.update(this.deps.player.pos, true);
        }
      }
    }
  }

  /**
   * Moving collision per 60 §7: translates boxes & part.bb in place (zero allocation),
   * updates world active set only on ACTIVE_R crossing, carries grounded MS player & held wingmen.
   */
  _createMover(name, boxes) {
    const self = this;
    const world = this.deps.world;
    const rawBoxes = Array.isArray(boxes) ? boxes : [];
    const wrapped = rawBoxes.map((b) => ({ b, graze: false }));

    let part = null;
    if (world && typeof world.addPart === 'function') {
      part = world.addPart(
        `stage_mover_${name}`,
        { boxes: wrapped },
        { origin: this.base },
        { dest: this.info.id || 'stage', keep: true, nowarp: true },
      );
      // Point wrapped boxes directly to caller's box arrays (shifted in world or local space)
      // Hakoniwa offsets part.own.boxes by origin on addPart, so align local boxes if needed
      if (part && part.own && Array.isArray(part.own.boxes)) {
        for (let i = 0; i < rawBoxes.length && i < part.own.boxes.length; i++) {
          part.own.boxes[i].b = rawBoxes[i];
        }
      }
      if (!part.bb) part.bb = this._computeBB(rawBoxes, [0, 0, 0, 0, 0, 0]);
    } else {
      part = {
        name: `stage_mover_${name}`,
        own: { boxes: wrapped },
        bb: this._computeBB(rawBoxes, [0, 0, 0, 0, 0, 0]),
        active: true,
      };
    }

    const vel = new this.THREE.Vector3();
    const bb = part.bb;

    function isNearActive(pPos) {
      if (!pPos || !bb) return true;
      const cx = (bb[0] + bb[3]) * 0.5;
      const cy = (bb[1] + bb[4]) * 0.5;
      const cz = (bb[2] + bb[5]) * 0.5;
      const dx = pPos.x - (cx + (world && world.addPart ? 0 : self.base.x));
      const dy = pPos.y - (cy + (world && world.addPart ? 0 : self.base.y));
      const dz = pPos.z - (cz + (world && world.addPart ? 0 : self.base.z));
      const rad = Math.hypot(bb[3] - bb[0], bb[4] - bb[1], bb[5] - bb[2]) * 0.5 + ACTIVE_R;
      return (dx * dx + dy * dy + dz * dz) <= rad * rad;
    }

    const moverObj = {
      name,
      boxes: rawBoxes,
      part,
      vel,
      move(dx, dy, dz) {
        const wasNear = self.deps.player ? isNearActive(self.deps.player.pos) : true;

        // 1. Shift every box and part.bb in place (no new arrays)
        for (let i = 0; i < rawBoxes.length; i++) {
          const b = rawBoxes[i];
          b[0] += dx; b[3] += dx;
          b[1] += dy; b[4] += dy;
          b[2] += dz; b[5] += dz;
        }
        if (bb) {
          bb[0] += dx; bb[3] += dx;
          bb[1] += dy; bb[4] += dy;
          bb[2] += dz; bb[5] += dz;
        }

        const dt = self._lastDt > 1e-5 ? self._lastDt : 1 / 60;
        vel.set(dx / dt, dy / dt, dz / dt);

        // 2. Call world.update only when active boundary (3500 m) could have crossed
        const nowNear = self.deps.player ? isNearActive(self.deps.player.pos) : true;
        if (world && typeof world.update === 'function' && wasNear !== nowNear && self.deps.player) {
          world.update(self.deps.player.pos, true);
        }

        // 3. Carry grounded MS player (60 §7 item 2)
        const pl = self.deps.player;
        if (pl && pl.form === 'ms' && !pl.boosting && self._lastSurface === name) {
          pl.pos.x += dx;
          pl.pos.y += dy;
          pl.pos.z += dz;
          const pPrev = self.deps.S && self.deps.S.pPrev;
          if (pPrev) {
            pPrev.x += dx;
            pPrev.y += dy;
            pPrev.z += dz;
          }
        }

        // 4. Carry wingmen held on this mover (60 §7 item 3)
        for (let i = 0; i < self._holds.length; i++) {
          const h = self._holds[i];
          if (h.active && h.mover === name) {
            h.goal.x += dx; h.goal.y += dy; h.goal.z += dz;
            if (h.hasLook) {
              h.look.x += dx; h.look.y += dy; h.look.z += dz;
            }
            const wArr = Array.isArray(self.deps.wing) ? self.deps.wing : (self.deps.wing && self.deps.wing.units); const wu = wArr && wArr[i];
            if (wu && wu.pos) {
              wu.pos.x += dx; wu.pos.y += dy; wu.pos.z += dz;
            }
          }
        }
      },
    };

    this._movers.push(moverObj);
    this._moverMap.set(name, moverObj);
    return moverObj;
  }

  _ensureMarkerEl() {
    if (this._markerEl || typeof document === 'undefined') return;
    const hud = document.getElementById('hud') || document.body;
    if (!hud) return;
    const el = document.createElement('div');
    el.className = 'mk stage-mk';
    el.innerHTML = '<div class="d"></div><span></span><em></em>';
    el.style.display = 'none';
    hud.appendChild(el);
    this._markerEl = el;
  }

  _ensureBarEl() {
    if (this._barEl || typeof document === 'undefined') return;
    const hud = document.getElementById('hud') || document.body;
    if (!hud) return;
    const el = document.createElement('div');
    el.className = 'stage-bar';
    el.style.cssText = 'position:absolute;left:50%;top:11%;transform:translateX(-50%);width:min(360px,64vw);display:none;pointer-events:none;font-family:var(--mono,monospace);color:var(--hud,#8dffd6);text-align:center;';
    const lbl = document.createElement('div');
    lbl.style.cssText = 'font-size:12px;letter-spacing:.16em;margin-bottom:4px;text-shadow:0 0 6px rgba(0,0,0,.9);';
    const track = document.createElement('div');
    track.style.cssText = 'height:7px;background:rgba(141,255,214,.16);border:1px solid rgba(141,255,214,.45);';
    const fill = document.createElement('div');
    fill.style.cssText = 'height:100%;width:0%;background:var(--hud,#8dffd6);box-shadow:0 0 8px rgba(141,255,214,.7);';
    track.appendChild(fill);
    el.appendChild(lbl);
    el.appendChild(track);
    hud.appendChild(el);
    this._barEl = el;
    this._barFill = fill;
    this._barLbl = lbl;
  }

  _updateMarkerHud() {
    if (!this._markerOn || !this._markerEl || !this.deps.camera) return;
    if (typeof innerWidth === 'undefined') return;
    const W = innerWidth;
    const H = innerHeight;
    const cam = this.deps.camera;
    this._v0.copy(this._markerPos);
    const dist = this.deps.player && this.deps.player.pos
      ? this.deps.player.pos.distanceTo(this._v0)
      : cam.position.distanceTo(this._v0);

    this._v1.copy(this._v0).project(cam);
    const behind = this._v1.z > 1;
    let sx = (this._v1.x * 0.5 + 0.5) * W;
    let sy = (-this._v1.y * 0.5 + 0.5) * H;
    if (behind) {
      sx = W - sx;
      sy = H - sy;
    }
    const pad = 34;
    const off = behind || sx < pad || sx > W - pad || sy < pad || sy > H - pad;
    if (off) {
      const ang = Math.atan2(sy - H * 0.5, sx - W * 0.5);
      sx = Math.max(pad, Math.min(W - pad, sx));
      sy = Math.max(pad, Math.min(H - pad, sy));
      this._markerEl.classList.add('edge');
      this._markerEl.style.setProperty('--a', `${(ang + Math.PI * 0.5).toFixed(3)}rad`);
    } else {
      this._markerEl.classList.remove('edge');
    }
    this._markerEl.style.display = 'block';
    this._markerEl.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`;
    this._markerEl.children[1].textContent = this._markerLabel;
    this._markerEl.children[2].textContent = dist >= 1000 ? `${(dist / 1000).toFixed(1)}km` : `${Math.round(dist)}m`;
  }

  _end(kind) {
    if (this.ended) return;
    this.ended = true;
    this.done = true;
    this.ctx.marker.clear();
    this.ctx.bar.clear();

    if (kind !== 'clear') return;

    const toEpisodes = () => {
      if (this.disposed) return;
      if (typeof this.deps.toEpisodes === 'function') {
        this.deps.toEpisodes();
        return;
      }
      if (typeof document !== 'undefined') {
        const db = document.getElementById('destBack');
        if (db) db.click();
      }
    };

    if (typeof document !== 'undefined' && document.body) {
      const title = this.info.code || this.info.label || (this.info.id ? this.info.id.toUpperCase() : 'STAGE');
      this._endCard = new EndCard(document.body);
      this._endCard.show(title, 'MISSION COMPLETE', {
        fadeIn: 0.6,
        hold: 4.0,
        fadeOut: 0.6,
        onDone: toEpisodes,
      });
    } else {
      toEpisodes();
    }
  }

  /**
   * Record one frame duration (ms) for PC automatic step-down (60 §8.2) and ?perf=1 stats.
   * Exposed as a method so unit tests can drive step-down deterministically.
   */
  recordFrame(ms, dtSec = ms * 0.001) {
    this._ftBuf[this._ftIdx] = ms;
    this._ftIdx = (this._ftIdx + 1) % 120;
    if (this._ftCount < 120) this._ftCount++;

    if (this._perfOn && !this._perfDone) {
      this._perfSumMs += ms;
      this._perfFrames++;
      if (ms > this._perfWorst) this._perfWorst = ms;
      if (ms > 20) this._perfSlow++;
      if (this.info.stage && typeof this.info.stage.stats === 'function') {
        const st = this.info.stage.stats();
        if (st.calls > this._perfMaxCalls) this._perfMaxCalls = st.calls;
        if (st.tris > this._perfMaxTris) this._perfMaxTris = st.tris;
      }
      if (this.game && typeof this.game.particleCount === 'function') {
        const pc = this.game.particleCount();
        if (pc > this._perfMaxParticles) this._perfMaxParticles = pc;
      }
    }

    // Automatic step-down: PC only, never turns steps back on during a run
    if (!this.pc || this._noStep || this._stepIdx >= STEP_NAMES.length) return;
    if (this._coolSec > 0) {
      this._coolSec -= dtSec;
      return;
    }
    if (this._ftCount < 10) return;

    const p95 = this._computeP95();
    if (p95 > 18.0) {
      this._overSec += dtSec;
      if (this._overSec >= 3.0) {
        this._applyStepDown(this._stepIdx++);
        this._overSec = 0;
        this._coolSec = 5.0;
      }
    } else {
      this._overSec = 0;
    }
  }

  _computeP95() {
    const n = this._ftCount;
    if (n <= 0) return 0;
    for (let i = 0; i < n; i++) this._ftSort[i] = this._ftBuf[i];
    // Insertion sort on <=120 elements (zero allocation)
    for (let i = 1; i < n; i++) {
      const v = this._ftSort[i];
      let j = i - 1;
      while (j >= 0 && this._ftSort[j] > v) {
        this._ftSort[j + 1] = this._ftSort[j];
        j--;
      }
      this._ftSort[j + 1] = v;
    }
    const idx = Math.min(n - 1, Math.floor(n * 0.95));
    return this._ftSort[idx];
  }

  _applyStepDown(step) {
    const name = STEP_NAMES[step];
    if (!name) return;
    this.stepsOff.push(name);
    const st = this.info.stage;

    if (step === 0) {
      // (1) heat haze off
      if (st && typeof st.setHeatHaze === 'function') st.setHeatHaze(null);
      if (this.game && typeof this.game.onStepDown === 'function') this.game.onStepDown(step, name);
    } else if (step === 1) {
      // (2) sparkles and soft particles to half
      if (this.game && typeof this.game.onStepDown === 'function') this.game.onStepDown(step, name);
    } else if (step === 2) {
      // (3) shadow 2048 -> 1024
      if (st && typeof st.setShadowSize === 'function') st.setShadowSize(1024);
    } else if (step === 3) {
      // (4) stage far clip x 0.75
      if (st && typeof st.setFar === 'function') st.setFar(this._origFar * 0.75);
    } else if (step === 4) {
      // (5) pixel ratio 1.5 -> 1.25
      const r = this.deps.renderer;
      if (r && typeof r.setPixelRatio === 'function') {
        const cur = typeof r.getPixelRatio === 'function' ? r.getPixelRatio() : 1.5;
        r.setPixelRatio(Math.min(cur, 1.25));
      }
    }

    if (typeof this.deps.mlog === 'function') {
      this.deps.mlog(`[STAGE PERF] step-down: ${name}`, 'w');
    }
  }

  _updatePerf(dt) {
    if (!this._perfOn || this._perfDone) return;
    this._perfT += dt;
    const pts = this.game && Array.isArray(this.game.perfPoints) ? this.game.perfPoints : null;
    const cam = this.deps.camera;
    const pl = this.deps.player;
    if (pts && pts.length >= 2 && cam) {
      const frac = Math.min(1, this._perfT / this._perfDur);
      const segF = frac * (pts.length - 1);
      const i0 = Math.min(pts.length - 2, Math.floor(segF));
      const t = segF - i0;
      const a = pts[i0], b = pts[i0 + 1];
      this._v0.set(
        a.pos[0] + (b.pos[0] - a.pos[0]) * t,
        a.pos[1] + (b.pos[1] - a.pos[1]) * t,
        a.pos[2] + (b.pos[2] - a.pos[2]) * t,
      ).add(this.base);
      this._v1.set(
        a.look[0] + (b.look[0] - a.look[0]) * t,
        a.look[1] + (b.look[1] - a.look[1]) * t,
        a.look[2] + (b.look[2] - a.look[2]) * t,
      ).add(this.base);
      cam.position.copy(this._v0);
      cam.lookAt(this._v1);
      if (pl && pl.pos) {
        pl.pos.copy(this._v0);
        if (pl.vel) pl.vel.set(0, 0, 0);
      }
    }
    if (this._perfT >= this._perfDur) {
      this._perfDone = true;
      const avg = this._perfFrames > 0 ? this._perfSumMs / this._perfFrames : 0;
      const p95 = this._computeP95();
      const texMB = (this.info.stage && typeof this.info.stage.stats === 'function') ? this.info.stage.stats().texMB : 0;
      const summary = `[STAGE PERF] id=${this.info.id || 'stage'} avg=${avg.toFixed(2)}ms p95=${p95.toFixed(2)}ms worst=${this._perfWorst.toFixed(2)}ms calls=${this._perfMaxCalls} tris=${this._perfMaxTris} texMB=${texMB} particles=${this._perfMaxParticles} stepDown=${this.stepsOff.join(',') || 'none'} slow=${this._perfSlow}/${this._perfFrames} nostep=${this._noStep ? 1 : 0}`;
      if (typeof console !== 'undefined' && console.log) console.log(summary);
      if (typeof document !== 'undefined' && document.body) {
        const div = document.createElement('div');
        div.style.cssText = 'position:fixed;right:14px;top:14px;z-index:80;background:rgba(4,12,18,.88);border:1px solid #8dffd6;color:#dffdf2;padding:10px 14px;font:12px/1.6 ui-monospace,Menlo,monospace;white-space:pre;';
        div.textContent = `STAGE PERF (${this.info.id || 'stage'})\n`
          + `avg: ${avg.toFixed(2)} ms  p95: ${p95.toFixed(2)} ms  worst: ${this._perfWorst.toFixed(2)} ms\n`
          + `calls(max): ${this._perfMaxCalls}  tris(max): ${this._perfMaxTris}\n`
          + `texMB: ${texMB}  particles(max): ${this._perfMaxParticles}\n`
          + `stepDown: ${this.stepsOff.join(', ') || 'none'}${this._noStep ? ' (auto step-down off)' : ''}\n`
          + `slow frames (>20ms): ${this._perfSlow} / ${this._perfFrames}   (p95 = last 2 s only)`;
        document.body.appendChild(div);
        this._perfPanel = div;
      }
    }
  }

  start(_opts = { entry: 'air' }) {
    if (this.started || this.disposed) return;
    this.started = true;
    this._loadRadioFile();
    if (this.game && typeof this.game.start === 'function') {
      this.game.start();
    }
    if (this._dev.phase !== null && this.game && typeof this.game.jump === 'function') {
      this.game.jump(this._dev.phase);
    }
  }

  update(dt) {
    if (this.disposed || !this.started || dt <= 0) return 'done';
    this._lastDt = dt;
    if (this._rinCd > 0) this._rinCd -= dt;
    this._surface.on = false;

    this.recordFrame(dt * 1000, dt);

    // Update radio queue
    this._pumpRadio();

    // Update StageGame
    let status = 'run';
    if (this.game && typeof this.game.update === 'function') {
      status = this.game.update(dt) || 'run';
      if (status === 'done') this.done = true;
    }

    if (this.spaceLook) this.spaceLook.update(dt);
    if (this._fogActive && this.deps.scene && this.deps.scene.fog && this.deps.scene.fog.isFog) {
      const fk = 1 - Math.exp(-dt / 0.5);
      const fg = this.deps.scene.fog;
      fg.near += (this._fogTgtNear - fg.near) * fk;
      fg.far += (this._fogTgtFar - fg.far) * fk;
      fg.color.lerp(this._fogTgtCol, fk);
    }

    // Apply accumulated ctx.push acceleration to player velocity and reset
    const pl = this.deps.player;
    if (pl && pl.vel && (this._pushAcc.x !== 0 || this._pushAcc.y !== 0 || this._pushAcc.z !== 0)) {
      pl.vel.addScaledVector(this._pushAcc, dt);
      this._pushAcc.set(0, 0, 0);
    }

    // Apply wingman holds smoothly after normal wingman update
    const units = Array.isArray(this.deps.wing) ? this.deps.wing : (this.deps.wing && this.deps.wing.units);
    if (units) {
      const k = 1 - Math.exp(-2.5 * dt);
      for (let i = 0; i < this._holds.length; i++) {
        const h = this._holds[i];
        const wu = units[i];
        if (!h.active || !wu || !wu.pos) continue;
        this._v0.copy(h.goal).add(this.base);
        wu.pos.lerp(this._v0, k);
        if (h.hasLook && wu.quat) {
          this._v1.copy(h.look).add(this.base).sub(wu.pos);
          if (this._v1.lengthSq() > 1e-4) {
            this._v1.normalize();
            this._v2.set(0, 0, -1);
            wu.quat.setFromUnitVectors(this._v2, this._v1);
          }
        }
      }
    }

    // Fade bolt visuals
    for (let i = 0; i < this._bolts.length; i++) {
      const b = this._bolts[i];
      if (b.life > 0) {
        b.life -= dt;
        if (b.life <= 0) {
          b.line.visible = false;
        } else {
          b.mat.opacity = b.life / b.maxLife;
        }
      }
    }

    this._updateMarkerHud();
    this._updatePerf(dt);
    return this.done ? 'done' : status;
  }

  /**
   * Extra support height from StageGame (decks, pads) and tracks active surface/mover name for carry.
   */
  groundAt(lx, lz, ly) {
    this._lastSurface = null;
    if (!this.game || typeof this.game.groundAt !== 'function') return null;
    const res = this.game.groundAt(lx, lz, ly);
    if (res == null) return null;
    if (typeof res === 'number') {
      // Identify if a mover box supports (lx, lz, res)
      for (let i = 0; i < this._movers.length; i++) {
        const mv = this._movers[i];
        for (let j = 0; j < mv.boxes.length; j++) {
          const b = mv.boxes[j];
          if (lx >= b[0] - 2 && lx <= b[3] + 2 && lz >= b[2] - 2 && lz <= b[5] + 2 && Math.abs(res - b[4]) <= 4) {
            this._lastSurface = mv.name;
            return res;
          }
        }
      }
      return res;
    }
    if (typeof res === 'object' && typeof res.y === 'number') {
      this._lastSurface = res.mover || res.surface || null;
      return res.y;
    }
    return null;
  }

  get surface() {
    return this._surface;
  }

  set surface(v) {
    if (typeof v === 'string') {
      this._lastSurface = v;
    } else if (v == null) {
      this._lastSurface = null;
      this._surface.on = false;
    } else if (typeof v === 'object') {
      this._surface.on = !!v.on;
      if (v.point) this._surface.point.copy(v.point);
      if (v.normal) this._surface.normal.copy(v.normal);
      if (v.vel) this._surface.vel.copy(v.vel);
    }
  }

  get foes() {
    if (!this.game || !this.game.foes) return EMPTY_ARR;
    return this.game.foes;
  }

  get rinFoes() {
    if (!this.game || !this.game.rinFoes) return EMPTY_ARR;
    return this.game.rinFoes;
  }

  get props() {
    if (!this.game || !this.game.props) return null;
    return this.game.props;
  }

  kill(t) {
    if (this.game && typeof this.game.kill === 'function') {
      return this.game.kill(t);
    }
    return false;
  }

  beam(P, D, L, R, thin, hit) {
    if (!this.game || typeof this.game.beam !== 'function') return 0;
    this._v0.copy(P).sub(this.base);
    return this.game.beam(this._v0, D, L, R, thin, hit) || 0;
  }

  /** [2026-12-17] 自動操縦の目：ステージの当たり（ビームの止まる所＋各ステージの Collider）までの距離。当たらなければ L。
   *  ビームの clip だけだと、多くのステージ（ドック・リング・リボン）の構造物が見えず、自動操縦が突っ込んでいた */
  aiRay(P, D, L) {
    const g = this.game; if (!g) return L;
    this._v1.copy(P).sub(this.base);
    let r = L;
    if (typeof g.beamClip === 'function') { const c = g.beamClip(this._v1, D, r); if (typeof c === 'number' && c < r) r = Math.max(0, c); }
    // 各ステージの当たり（Collider・岩の群れ）。ステージで置き場所が違うので、あるものを全部見る
    if (!this._aiList || this._aiGame !== g) {
      this._aiGame = g; const seen = new Set(), list = [];
      const add = (c) => { if (c && typeof c.ray === 'function' && !seen.has(c)) { seen.add(c); list.push({ c, world: null }); } };
      try { add(g.collider); } catch (e) { /* getter が無い時期 */ }
      for (const o of [g.world, g.actors, g._actors]) if (o) { try { add(o.collider); add(o.colliders); add(o.chunks); add(o.rocks); } catch (e) { /* 無い */ } }
      try { add(g.chunks); add(g.rocks); } catch (e) { /* 無い */ }
      this._aiList = list;
    }
    const o = this._aiOut || (this._aiOut = { normal: new this.THREE.Vector3(), point: new this.THREE.Vector3() });
    for (const e of this._aiList) {
      // 形が世界の座標のもの（リング）と、行き先の中の座標のもの（ドック）がある。最初の形の中心がどちらに近いかで決める（形の無い岩の群れは行き先の中）
      if (e.world === null) { const sh = e.c._shapes && e.c._shapes.find((x) => x && x.worldCenter); e.world = sh ? sh.worldCenter.distanceToSquared(this.base) < sh.worldCenter.lengthSq() : false; if (!sh && e.c._shapes) e.world = null; }
      const c = e.c.ray(e.world ? P : this._v1, D, r, o, true); if (typeof c === 'number' && c >= 0 && c < r) r = c;
    }
    return r;
  }

  /** [2026-12-17] 自動操縦の道しるべ（ステージが持っていれば）：P（世界）から ahead m 先の通り道の点（世界）。無ければ null */
  aiRoute(P, ahead) {
    const g = this.game; if (!g || typeof g.aiRoute !== 'function') return null;
    this._v1.copy(P).sub(this.base);
    const o = this._aiRt || (this._aiRt = new this.THREE.Vector3());
    const r = g.aiRoute(this._v1.x, this._v1.y, this._v1.z, ahead, o);
    return r ? o.add(this.base) : null;
  }

  clip(P, D, L) {
    if (!this.game || typeof this.game.beamClip !== 'function') return L;
    this._v0.copy(P).sub(this.base);
    const clipped = this.game.beamClip(this._v0, D, L);
    return typeof clipped === 'number' && clipped < L ? Math.max(0, clipped) : L;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;

    if (this.game && typeof this.game.dispose === 'function') {
      this.game.dispose();
    }
    this.game = null;

    this._surface.on = false;
    if (this.spaceLook) {
      this.spaceLook.reset();
      this.spaceLook.dispose();
      this.spaceLook = null;
    }
    if (this._addedGroup && this.info.group && this.deps.scene) {
      this.deps.scene.remove(this.info.group);
      this._addedGroup = false;
    }
    if (this._fogActive && this.deps.scene) {
      this.deps.scene.fog = this._origFog;
      this._fogActive = false;
    }

    if (this.deps.radio && this._radioActive && typeof this.deps.radio.external !== 'function') {
      this.deps.radio.external = false;
      this.deps.radio.textOnly = false;
    }

    if (this._endCard) {
      this._endCard.dispose();
      this._endCard = null;
    }
    if (this._markerEl && this._markerEl.parentNode) {
      this._markerEl.parentNode.removeChild(this._markerEl);
      this._markerEl = null;
    }
    if (this._barEl && this._barEl.parentNode) {
      this._barEl.parentNode.removeChild(this._barEl);
      this._barEl = null;
    }
    if (this._perfPanel && this._perfPanel.parentNode) {
      this._perfPanel.parentNode.removeChild(this._perfPanel);
      this._perfPanel = null;
    }

    const scene = this.deps.scene;
    for (let i = 0; i < this._bolts.length; i++) {
      const b = this._bolts[i];
      if (scene) scene.remove(b.line);
      b.geo.dispose();
      b.mat.dispose();
    }
    this._bolts.length = 0;

    // Remove dynamic boxes and movers from world
    const world = this.deps.world;
    if (world && Array.isArray(world.parts)) {
      for (let i = 0; i < this._dynParts.length; i++) {
        const idx = world.parts.indexOf(this._dynParts[i].part);
        if (idx >= 0) world.parts.splice(idx, 1);
      }
      for (let i = 0; i < this._movers.length; i++) {
        const idx = world.parts.indexOf(this._movers[i].part);
        if (idx >= 0) world.parts.splice(idx, 1);
      }
    }
    this._dynParts.length = 0;
    this._movers.length = 0;
    this._moverMap.clear();
  }
}
