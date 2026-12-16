// [RESCUE G10] Open-space random civilian rescue event director & shared helpers
import * as THREE from 'three';

export const RESCUE = {
  ids: ['cargo', 'pods', 'tug', 'tanks', 'miner', 'robot', 'buoy'],
  firstMin: 90,
  firstMax: 150,
  coolMin: 240,
  coolMax: 420,
  maxPerSortie: 2,
  distMin: 2500,
  distMax: 4000,
  coneDeg: 35,
  minOrigin: 1500,
  placeTries: 12,
  retryDelay: 20,
  cancelDist: 8000,
  fadeSec: 1.0,
  devUrlDelay: 5,
  devModeDelay: 10,
  wingMaxSpeed: 600,
  wingReturnSec: 1.5,
  boltSpeed: 1500,
  boltLife: 0.7,
};

const EMPTY_ARR = Object.freeze([]);
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _q0 = new THREE.Quaternion();
const _m0 = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);

function inBoxes(p, boxes) {
  if (!boxes) return false;
  const x = p.x, y = p.y, z = p.z;
  for (let i = 0; i < boxes.length; i++) {
    const item = boxes[i];
    if (!item) continue;
    const b = item.b || item;
    if (Array.isArray(b) && b.length >= 6) {
      if (x >= b[0] && x <= b[3] && y >= b[1] && y <= b[4] && z >= b[2] && z <= b[5]) return true;
    } else if (item.min && item.max) {
      if (x >= item.min.x && x <= item.max.x && y >= item.min.y && y <= item.max.y && z >= item.min.z && z <= item.max.z) return true;
    }
  }
  return false;
}

function normalizeLines(raw) {
  const src = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.lines) ? raw.lines : []);
  const out = [];
  for (let i = 0; i < src.length; i++) {
    const l = src[i];
    if (!l) continue;
    out.push({
      id: l.id || '',
      event: l.event || '',
      trigger: l.trigger || '',
      payload: { s: l.s || '', ja: l.ja || '', en: '' },
    });
  }
  return out;
}

function readUrlEvParam() {
  if (typeof location === 'undefined' || !location || !location.search) return null;
  try {
    const p = new URLSearchParams(location.search).get('ev');
    return p ? p.trim() : null;
  } catch (_) {
    return null;
  }
}

function pickEventClass(mod, id) {
  if (!mod) return null;
  if (typeof mod === 'function') return mod;
  const vals = Object.values(mod);
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i];
    if (typeof v === 'function' && v.id === id) return v;
  }
  for (let i = 0; i < vals.length; i++) {
    if (typeof vals[i] === 'function') return vals[i];
  }
  return null;
}

// ---- Screen marker (DOM, inline styles only, z-index 6, pointer-events none)
class RescueMarker {
  constructor(pc) {
    this.pc = !!pc;
    this.on = false;
    this.pos = new THREE.Vector3();
    this.label = '';
    this._lastLabel = '';
    this._lastDist = -1;
    this._lastOff = null;
    this._root = null;
    this._arrow = null;
    this._diamond = null;
    this._text = null;
    this._dist = null;
    if (typeof document !== 'undefined' && document.body) this._buildDom();
  }

  _buildDom() {
    const root = document.createElement('div');
    root.style.cssText = [
      'position:fixed',
      'left:0',
      'top:0',
      'z-index:6',
      'pointer-events:none',
      'display:none',
      'transform:translate(-50%,-50%)',
      'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
      'color:#ffe29a',
      'text-shadow:0 1px 4px rgba(0,0,0,0.92)',
      'user-select:none',
      'will-change:left,top',
    ].join(';');

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:3px;';

    const iconRow = document.createElement('div');
    iconRow.style.cssText = 'position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;';

    const diamond = document.createElement('div');
    const sz = this.pc ? 11 : 13;
    diamond.style.cssText = `width:${sz}px;height:${sz}px;border:2px solid #ffd56b;background:rgba(255,213,107,0.22);transform:rotate(45deg);box-sizing:border-box;box-shadow:0 0 8px rgba(255,196,80,0.55);`;

    const arrow = document.createElement('div');
    arrow.style.cssText = 'position:absolute;left:50%;top:50%;width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-bottom:10px solid #ffd56b;display:none;transform-origin:50% 50%;filter:drop-shadow(0 0 4px rgba(255,196,80,0.7));';

    iconRow.appendChild(diamond);
    iconRow.appendChild(arrow);

    const text = document.createElement('div');
    text.style.cssText = `font-size:${this.pc ? 11 : 12}px;font-weight:700;letter-spacing:0.06em;white-space:nowrap;line-height:1.15;`;

    const dist = document.createElement('div');
    dist.style.cssText = `font-size:${this.pc ? 10 : 11}px;font-weight:600;opacity:0.92;white-space:nowrap;line-height:1.1;`;

    wrap.appendChild(iconRow);
    wrap.appendChild(text);
    wrap.appendChild(dist);
    root.appendChild(wrap);
    document.body.appendChild(root);

    this._root = root;
    this._arrow = arrow;
    this._diamond = diamond;
    this._text = text;
    this._dist = dist;
  }

  setPc(pc) {
    this.pc = !!pc;
    if (!this._root) return;
    const sz = this.pc ? 11 : 13;
    this._diamond.style.width = sz + 'px';
    this._diamond.style.height = sz + 'px';
    this._text.style.fontSize = (this.pc ? 11 : 12) + 'px';
    this._dist.style.fontSize = (this.pc ? 10 : 11) + 'px';
  }

  set(pos, label) {
    if (!pos) { this.clear(); return; }
    this.pos.copy(pos);
    this.label = label == null ? '' : String(label);
    this.on = true;
    if (this._root && this._text && this._lastLabel !== this.label) {
      this._lastLabel = this.label;
      this._text.textContent = this.label;
    }
  }

  clear() {
    this.on = false;
    this._lastOff = null;
    if (this._root) this._root.style.display = 'none';
  }

  update(camera, player) {
    if (!this.on || !this._root || !camera) return;
    const W = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const H = typeof window !== 'undefined' ? window.innerHeight : 720;
    if (W <= 0 || H <= 0) return;

    camera.updateMatrixWorld();
    _v0.copy(this.pos).applyMatrix4(camera.matrixWorldInverse);
    const behind = _v0.z > 0;

    _v1.copy(this.pos).project(camera);
    let nx = _v1.x;
    let ny = _v1.y;
    if (behind) {
      nx = -nx;
      ny = -ny;
    }

    const onScreen = !behind && nx >= -0.94 && nx <= 0.94 && ny >= -0.92 && ny <= 0.92;
    let sx, sy;
    if (onScreen) {
      sx = (nx * 0.5 + 0.5) * W;
      sy = (-ny * 0.5 + 0.5) * H;
      if (this._lastOff !== false) {
        this._lastOff = false;
        this._arrow.style.display = 'none';
      }
    } else {
      const pad = this.pc ? 44 : 36;
      const hx = Math.max(1, W * 0.5 - pad);
      const hy = Math.max(1, H * 0.5 - pad);
      let dx = nx * (W * 0.5);
      let dy = -ny * (H * 0.5);
      if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) dy = -1;
      const scale = Math.min(
        Math.abs(dx) > 1e-4 ? hx / Math.abs(dx) : 1e9,
        Math.abs(dy) > 1e-4 ? hy / Math.abs(dy) : 1e9
      );
      sx = W * 0.5 + dx * scale;
      sy = H * 0.5 + dy * scale;
      const ang = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
      if (this._lastOff !== true) {
        this._lastOff = true;
        this._arrow.style.display = 'block';
      }
      this._arrow.style.transform = `translate(-50%,-50%) rotate(${ang.toFixed(1)}deg) translateY(-16px)`;
    }

    this._root.style.display = 'block';
    this._root.style.left = sx.toFixed(1) + 'px';
    this._root.style.top = sy.toFixed(1) + 'px';

    if (player && player.pos) {
      const d = Math.round(player.pos.distanceTo(this.pos));
      if (d !== this._lastDist) {
        this._lastDist = d;
        this._dist.textContent = d + ' m';
      }
    }
  }

  dispose() {
    this.clear();
    if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
    this._root = null;
  }
}

// ---- Top-centre thin progress bar (DOM, inline styles only, phone-readable)
class RescueBar {
  constructor(pc) {
    this.pc = !!pc;
    this.on = false;
    this._lastPct = -1;
    this._lastLabel = '';
    this._root = null;
    this._labelEl = null;
    this._fillEl = null;
    if (typeof document !== 'undefined' && document.body) this._buildDom();
  }

  _buildDom() {
    const root = document.createElement('div');
    root.style.cssText = [
      'position:fixed',
      `top:${this.pc ? 54 : 46}px`,
      'left:50%',
      'transform:translateX(-50%)',
      'z-index:6',
      'pointer-events:none',
      'display:none',
      `width:${this.pc ? '280px' : 'min(78vw,260px)'}`,
      'padding:6px 10px 7px',
      'border-radius:6px',
      'background:rgba(10,16,26,0.68)',
      'border:1px solid rgba(255,213,107,0.4)',
      'font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
      'color:#fff2cc',
      'text-shadow:0 1px 3px rgba(0,0,0,0.9)',
      'box-sizing:border-box',
      'user-select:none',
    ].join(';');

    const labelEl = document.createElement('div');
    labelEl.style.cssText = `font-size:${this.pc ? 11 : 13}px;font-weight:700;letter-spacing:0.05em;text-align:center;margin-bottom:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;

    const track = document.createElement('div');
    track.style.cssText = `width:100%;height:${this.pc ? 5 : 6}px;border-radius:3px;background:rgba(255,255,255,0.16);overflow:hidden;`;

    const fill = document.createElement('div');
    fill.style.cssText = 'width:0%;height:100%;border-radius:3px;background:linear-gradient(90deg,#f5b942,#ffe69a);box-shadow:0 0 8px rgba(255,213,107,0.6);';

    track.appendChild(fill);
    root.appendChild(labelEl);
    root.appendChild(track);
    document.body.appendChild(root);

    this._root = root;
    this._labelEl = labelEl;
    this._fillEl = fill;
  }

  setPc(pc) {
    this.pc = !!pc;
    if (!this._root) return;
    this._root.style.top = (this.pc ? 54 : 46) + 'px';
    this._root.style.width = this.pc ? '280px' : 'min(78vw,260px)';
    this._labelEl.style.fontSize = (this.pc ? 11 : 13) + 'px';
  }

  set(p, label) {
    const v = p < 0 ? 0 : p > 1 ? 1 : p;
    const pct = Math.round(v * 1000) / 10;
    const text = label == null ? '' : String(label);
    this.on = true;
    if (!this._root) return;
    this._root.style.display = 'block';
    if (this._lastLabel !== text) {
      this._lastLabel = text;
      this._labelEl.textContent = text;
    }
    if (this._lastPct !== pct) {
      this._lastPct = pct;
      this._fillEl.style.width = pct + '%';
    }
  }

  clear() {
    this.on = false;
    if (this._root) this._root.style.display = 'none';
  }

  dispose() {
    this.clear();
    if (this._root && this._root.parentNode) this._root.parentNode.removeChild(this._root);
    this._root = null;
  }
}

// ---- Main RescueDirector
export class RescueDirector {
  constructor(c) {
    this.c = c || {};
    this._rng = typeof this.c.rng === 'function' ? this.c.rng : Math.random;
    this._loader = typeof this.c.loader === 'function'
      ? this.c.loader
      : (id) => import(`./ev_${id}.js`);
    this._evParam = this.c.evParam !== undefined ? this.c.evParam : readUrlEvParam();
    this._evParamUsed = false;

    // Lines
    this._lines = [];
    this._linesLoaded = false;
    if (this.c.lines !== undefined) {
      this._lines = normalizeLines(this.c.lines);
      this._linesLoaded = true;
    } else if (typeof fetch === 'function') {
      const url = new URL('../../conversation/random_event_lines.json', import.meta.url);
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j) this._lines = normalizeLines(j);
          this._linesLoaded = true;
        })
        .catch(() => {
          this._linesLoaded = true;
        });
    }

    // Session-persistent shuffled bag
    this._bag = [];
    this._missing = new Set();   // [作業側] 読み込めなかったイベントは、このプレイ中はもう取りに行かない（届いていない ev_*.js を20秒ごとに取りに行かないため）

    // Active run state
    this._state = 'idle'; // 'idle' | 'loading' | 'active' | 'fading'
    this._ev = null;
    this._evId = null;
    this._lineKey = null;
    this._ctx = null;
    this._at = new THREE.Vector3();
    this._dir = new THREE.Vector3(0, 0, -1);
    this._fadeT = 0;
    this._gen = 0;
    this._loadTries = 0;

    // Radio queue state (zero per-frame alloc)
    this._q = [];
    this._qHead = 0;
    this._said = new Set();
    this._playingOwnLine = false;

    // Sortie timer state
    this._sortieCount = 0;
    this._timer = 0;
    this._nextDelay = this._initialDelay();

    // Shared UI helpers
    const pc = this.c.pc !== undefined ? !!this.c.pc : true;
    this._marker = new RescueMarker(pc);
    this._bar = new RescueBar(pc);

    // Wingman smooth hold state (0 = Haru, 1 = Rin)
    this._wingHold = [0, 1].map(() => ({
      active: false,
      returning: false,
      returnT: 0,
      hasLook: false,
      goal: new THREE.Vector3(),
      look: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      fromPos: new THREE.Vector3(),
      fromQuat: new THREE.Quaternion(),
    }));

    // Wingman bolt pool (matches WingGuns look in enemies.js without editing enemies.js)
    this._bolts = [];
    this._boltNext = 0;
    this._boltGeom = null;
    this._boltMats = null;
    this._boltGroup = null;
    if (this.c.scene && typeof this.c.scene.add === 'function') {
      this._boltGroup = new THREE.Group();
      this.c.scene.add(this._boltGroup);
      this._boltGeom = new THREE.BoxGeometry(0.9, 0.9, 16);
      this._boltMats = [
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.6, 1.4, 4.5),
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(4.5, 0.7, 0.8),
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ];
      for (let i = 0; i < 12; i++) {
        const mesh = new THREE.Mesh(this._boltGeom, this._boltMats[0]);
        mesh.visible = false;
        mesh.frustumCulled = false;
        this._boltGroup.add(mesh);
        this._bolts.push({
          on: false,
          mesh,
          pos: mesh.position,
          vel: new THREE.Vector3(),
          life: 0,
        });
      }
    }

    // Stable propSet for propMux.add
    const self = this;
    this.propSet = {
      get list() {
        const p = self._ev && self._ev.props;
        return p && p.list ? p.list : EMPTY_ARR;
      },
      hit(p, dmg, at) {
        const pr = self._ev && self._ev.props;
        return pr && typeof pr.hit === 'function' ? pr.hit(p, dmg, at) : false;
      },
    };
  }

  _randRange(a, b) {
    return a + this._rng() * (b - a);
  }

  _isDevMode() {
    return !!(this.c.devMode && this.c.devMode());
  }

  _isEligible() {
    return !!(this.c.eligible && this.c.eligible());
  }

  _radioBusy() {
    const r = this.c.radio;
    return !!(r && typeof r.busy === 'function' && r.busy());
  }

  _initialDelay() {
    if (this._evParam && !this._evParamUsed) return RESCUE.devUrlDelay;
    if (this._isDevMode()) return RESCUE.devModeDelay;
    return this._randRange(RESCUE.firstMin, RESCUE.firstMax);
  }

  _drawFromBag() {
    if (this._bag.length === 0) {
      const ids = RESCUE.ids;
      for (let i = 0; i < ids.length; i++) this._bag.push(ids[i]);
      // Fisher-Yates shuffle
      for (let i = this._bag.length - 1; i > 0; i--) {
        const j = Math.floor(this._rng() * (i + 1));
        const tmp = this._bag[i];
        this._bag[i] = this._bag[j];
        this._bag[j] = tmp;
      }
    }
    return this._bag.pop();
  }

  _pickPlace(outAt, outDir) {
    const player = this.c.player;
    if (!player || !player.pos) return false;

    // Player heading: flight velocity if moving, else ship forward (-Z)
    if (player.vel && player.vel.lengthSq() > 1) {
      outDir.copy(player.vel).normalize();
    } else if (player.quat) {
      outDir.set(0, 0, -1).applyQuaternion(player.quat).normalize();
    } else {
      outDir.set(0, 0, -1);
    }

    // Orthonormal basis (outDir, _v2, _v3)
    if (Math.abs(outDir.y) < 0.9) _v1.set(0, 1, 0);
    else _v1.set(1, 0, 0);
    _v2.crossVectors(_v1, outDir).normalize();
    _v3.crossVectors(outDir, _v2).normalize();

    const boxes = this.c.worldBoxes ? this.c.worldBoxes() : null;
    const cosMax = Math.cos((RESCUE.coneDeg * Math.PI) / 180);

    for (let t = 0; t < RESCUE.placeTries; t++) {
      const dist = this._randRange(RESCUE.distMin, RESCUE.distMax);
      const cosTheta = cosMax + this._rng() * (1 - cosMax);
      const sinTheta = Math.sqrt(Math.max(0, 1 - cosTheta * cosTheta));
      const phi = this._rng() * Math.PI * 2;
      const cPhi = Math.cos(phi);
      const sPhi = Math.sin(phi);

      _v4.copy(outDir).multiplyScalar(cosTheta)
        .addScaledVector(_v2, sinTheta * cPhi)
        .addScaledVector(_v3, sinTheta * sPhi)
        .normalize();

      outAt.copy(player.pos).addScaledVector(_v4, dist);

      if (outAt.length() < RESCUE.minOrigin) continue;
      if (inBoxes(outAt, boxes)) continue;
      return true;
    }
    return false;
  }

  _buildCtx(at, dir) {
    const c = this.c;
    const self = this;
    const atCopy = at.clone();
    const dirCopy = dir.clone();
    const markerApi = {
      set(pos, label) { self._marker.set(pos, label); },
      clear() { self._marker.clear(); },
    };
    const barApi = {
      set(p, label) { self._bar.set(p, label); },
      clear() { self._bar.clear(); },
    };
    return {
      THREE,
      scene: c.scene,
      camera: c.camera,
      player: c.player,
      wing: c.wing,
      pc: c.pc !== undefined ? !!c.pc : true,
      at: atCopy,
      dir: dirCopy,
      say(trigger) { self._say(trigger); },
      talking() { return self._talking(); },
      explode(pos, size) {
        if (c.explosions && typeof c.explosions.spawn === 'function') {
          c.explosions.spawn(pos ? pos.clone() : new THREE.Vector3(), size);
        }
      },
      shake(k) {
        if (c.shake && typeof c.shake.add === 'function') c.shake.add(k);
        else if (typeof c.shake === 'function') c.shake(k);
      },
      sfx: c.audio || null,
      hitPlayer(dmg, hitAt, kind) {
        if (typeof c.hitPlayer === 'function') c.hitPlayer(dmg, hitAt, kind);
      },
      holdWing(i, goal, look) { self._holdWing(i, goal, look); },
      wingShot(i, from, to) { self._wingShot(i, from, to); },
      rinSnipe(target, kill) {   // [作業側] main.js の rinSnipe(t, kill) を使う（G8 の RinSniper.shoot）
        if (typeof c.rinSnipe === 'function') return !!c.rinSnipe(target, kill);
        if (c.sniper && typeof c.sniper.shoot === 'function') return !!c.sniper.shoot(target);
        return false;
      },
      marker: markerApi,
      bar: barApi,
    };
  }

  _say(trigger) {
    if (this._state !== 'active') return;
    if (this._said.has(trigger)) return;
    this._said.add(trigger);
    const key = this._lineKey;
    const lines = this._lines;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (l.event === key && l.trigger === trigger) this._q.push(l);
    }
    this._talk();
  }

  _talking() {
    if (this._playingOwnLine && !this._radioBusy()) this._playingOwnLine = false;
    return this._qHead < this._q.length || this._playingOwnLine;
  }

  _talk() {
    if (this._playingOwnLine && !this._radioBusy()) this._playingOwnLine = false;
    if (this._qHead >= this._q.length) return;
    if (this._radioBusy()) return;
    const r = this.c.radio;
    if (!r || typeof r.external !== 'function') return;
    { const nx = this._q[this._qHead]; if (typeof r.ready === 'function' && !r.ready('rescue:' + nx.event + ':' + nx.trigger)) return; }   // [2026-12-16] 台詞の間（radio.js の RADIO_GAP）
    const l = this._q[this._qHead++];
    if (this._qHead >= this._q.length) {
      this._q.length = 0;
      this._qHead = 0;
    }
    const ok = r.external(Object.assign({ grp: 'rescue:' + l.event + ':' + l.trigger }, l.payload), null, false);
    if (ok !== false) {
      this._playingOwnLine = true;
      if (typeof r.textOnly === 'function') r.textOnly();
    }
  }

  _holdWing(i, goal, look) {
    if (i !== 0 && i !== 1) return;
    const wing = this.c.wing;
    const w = wing && wing[i];
    if (!w) return;
    const h = this._wingHold[i];
    if (goal) {
      if (!h.active) {
        h.pos.copy(w.pos);
        if (w.vel) h.vel.copy(w.vel);
        else h.vel.set(0, 0, 0);
        if (w.quat) h.quat.copy(w.quat);
        else h.quat.identity();
      }
      h.active = true;
      h.returning = false;
      h.goal.copy(goal);
      if (look) {
        h.hasLook = true;
        h.look.copy(look);
      } else {
        h.hasLook = false;
      }
    } else if (h.active) {
      h.active = false;
      h.returning = true;
      h.returnT = 0;
      h.fromPos.copy(h.pos);
      h.fromQuat.copy(h.quat);
    }
  }

  _releaseAllWings(immediate) {
    for (let i = 0; i < 2; i++) {
      const h = this._wingHold[i];
      if (immediate) {
        h.active = false;
        h.returning = false;
        h.returnT = 0;
      } else if (h.active) {
        this._holdWing(i, null);
      }
    }
  }

  _updateWings(dt) {
    const wing = this.c.wing;
    if (!wing) return;
    const maxSpd = RESCUE.wingMaxSpeed;
    const maxSpdSq = maxSpd * maxSpd;
    const omega = 3.2;

    for (let i = 0; i < 2; i++) {
      const h = this._wingHold[i];
      const w = wing[i];
      if (!w) continue;

      if (h.active) {
        // Critically damped spring toward h.goal, speed-clamped to wingMaxSpeed
        _v0.copy(h.pos).sub(h.goal); // x0
        _v1.copy(h.vel).addScaledVector(_v0, omega); // temp = v0 + w * x0
        const e = Math.exp(-omega * dt);

        // New velocity: (v0 - w * temp * dt) * e
        _v2.copy(h.vel).addScaledVector(_v1, -omega * dt).multiplyScalar(e);
        const vSq = _v2.lengthSq();
        if (vSq > maxSpdSq) {
          _v2.multiplyScalar(maxSpd / Math.sqrt(vSq));
          h.vel.copy(_v2);
          h.pos.addScaledVector(h.vel, dt);
        } else {
          // New position: goal + (x0 + temp * dt) * e
          _v3.copy(_v0).addScaledVector(_v1, dt).multiplyScalar(e).add(h.goal);
          _v4.copy(_v3).sub(h.pos);
          const maxStep = maxSpd * dt;
          const stepSq = _v4.lengthSq();
          if (stepSq > maxStep * maxStep && stepSq > 1e-12) {
            _v4.multiplyScalar(maxStep / Math.sqrt(stepSq));
            h.pos.add(_v4);
          } else {
            h.pos.copy(_v3);
          }
          h.vel.copy(_v2);
        }

        // Facing direction: look target if given, else motion direction
        if (h.hasLook) {
          _v2.copy(h.look).sub(h.pos);
        } else if (h.vel.lengthSq() > 4) {
          _v2.copy(h.vel);
        } else {
          _v2.copy(h.goal).sub(h.pos);
        }
        if (_v2.lengthSq() > 1e-4) {
          _v2.normalize();
          _v3.set(0, 0, 0);
          _m0.lookAt(_v3, _v2, _up);
          _q0.setFromRotationMatrix(_m0);
          h.quat.slerp(_q0, 1 - Math.exp(-6 * dt));
        }

        w.pos.copy(h.pos);
        if (w.vel) w.vel.copy(h.vel);
        if (w.quat) w.quat.copy(h.quat);
        if (w.model) {
          w.model.position.copy(h.pos);
          w.model.quaternion.copy(h.quat);
        }
      } else if (h.returning) {
        h.returnT += dt;
        const u = h.returnT / RESCUE.wingReturnSec;
        if (u >= 1) {
          h.returning = false;
        } else {
          const t = u * u * (3 - 2 * u);
          h.pos.lerpVectors(h.fromPos, w.pos, t);
          if (w.quat) h.quat.slerpQuaternions(h.fromQuat, w.quat, t);
          w.pos.copy(h.pos);
          if (w.quat) w.quat.copy(h.quat);
          if (w.model) {
            w.model.position.copy(h.pos);
            w.model.quaternion.copy(h.quat);
          }
        }
      }
    }
  }

  _wingShot(i, from, to) {
    if (!this._bolts.length || !from || !to) return;
    _v0.copy(to).sub(from);
    const dist = _v0.length();
    if (dist < 1e-3) return;
    _v0.divideScalar(dist);

    let b = null;
    for (let k = 0; k < this._bolts.length; k++) {
      if (!this._bolts[k].on) { b = this._bolts[k]; break; }
    }
    if (!b) {
      b = this._bolts[this._boltNext];
      this._boltNext = (this._boltNext + 1) % this._bolts.length;
    }

    b.on = true;
    b.mesh.material = this._boltMats[i === 1 ? 1 : 0];
    b.pos.copy(from);
    b.vel.copy(_v0).multiplyScalar(RESCUE.boltSpeed);
    b.life = Math.min(RESCUE.boltLife, dist / RESCUE.boltSpeed);
    _v1.set(0, 0, 0);
    _m0.lookAt(_v1, _v0, _up);
    b.mesh.quaternion.setFromRotationMatrix(_m0);
    b.mesh.visible = true;
  }

  _updateBolts(dt) {
    const bolts = this._bolts;
    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i];
      if (!b.on) continue;
      b.life -= dt;
      b.pos.addScaledVector(b.vel, dt);
      if (b.life <= 0) {
        b.on = false;
        b.mesh.visible = false;
      }
    }
  }

  _clearBolts() {
    for (let i = 0; i < this._bolts.length; i++) {
      this._bolts[i].on = false;
      this._bolts[i].mesh.visible = false;
    }
  }

  _tryStart() {
    if (!this._pickPlace(this._at, this._dir)) {
      this._timer = 0;
      this._nextDelay = RESCUE.retryDelay;
      return;
    }

    if (this._evParam && !this._evParamUsed) {
      this._evParamUsed = true;
      this._loadTries = RESCUE.ids.length; // only try the requested id
      this._loadId(this._evParam);
      return;
    }

    this._loadTries = 0;
    this._tryNextFromBag();
  }

  _tryNextFromBag() {
    if (this._missing.size >= RESCUE.ids.length) {   // [作業側] 全部まだ無い：何もしない
      this._state = 'idle';
      this._timer = 0;
      this._nextDelay = Infinity;
      return;
    }
    if (this._loadTries >= RESCUE.ids.length) {
      // Every id in this cycle failed to load; retry later without throwing
      this._state = 'idle';
      this._timer = 0;
      this._nextDelay = RESCUE.retryDelay;
      return;
    }
    this._loadTries++;
    let id = this._drawFromBag();
    for (let k = 0; k < 16 && this._missing.has(id); k++) id = this._drawFromBag();
    this._loadId(id);
  }

  _loadId(id) {
    this._state = 'loading';
    const gen = this._gen;
    let res;
    try {
      res = this._loader(id);
    } catch (_) {
      this._missing.add(id);
      this._onLoadFail(gen);
      return;
    }
    if (res && typeof res.then === 'function') {
      res.then(
        (mod) => this._onLoadSuccess(gen, id, mod),
        () => { this._missing.add(id); this._onLoadFail(gen); }
      );
    } else {
      this._onLoadSuccess(gen, id, res);
    }
  }

  _onLoadFail(gen) {
    if (gen !== this._gen || this._state !== 'loading') return;
    this._tryNextFromBag();
  }

  _onLoadSuccess(gen, id, mod) {
    if (gen !== this._gen || this._state !== 'loading') return;
    const Cls = pickEventClass(mod, id);
    if (!Cls) {
      this._missing.add(id);
      this._tryNextFromBag();
      return;
    }
    if (!this._isEligible()) {
      this._state = 'idle';
      return;
    }

    this._evId = id;
    this._lineKey = id === 'test' ? 'buoy' : id;
    this._q.length = 0;
    this._qHead = 0;
    this._said.clear();
    this._playingOwnLine = false;
    this._ctx = this._buildCtx(this._at, this._dir);
    this._state = 'active';
    this._sortieCount++;

    try {
      this._ev = new Cls(this._ctx);
      if (typeof this._ev.start === 'function') this._ev.start();
    } catch (_) {
      // Clean up silently and move on if construction/start fails
      if (this._ev && typeof this._ev.dispose === 'function') {
        try { this._ev.dispose(); } catch (__) {}
      }
      this._ev = null;
      this._state = 'idle';
      this._timer = 0;
      this._nextDelay = RESCUE.retryDelay;
    }
  }

  _cancelQuiet() {
    this._q.length = 0;
    this._qHead = 0;
    this._playingOwnLine = false;
    this._marker.clear();
    this._bar.clear();
    this._releaseAllWings(false);
    if (this._ev && typeof this._ev.cancel === 'function') {
      this._ev.cancel();
    }
    this._state = 'fading';
    this._fadeT = RESCUE.fadeSec;
    this._timer = 0;
    this._nextDelay = this._randRange(RESCUE.coolMin, RESCUE.coolMax);
  }

  _finishEvent() {
    this._q.length = 0;
    this._qHead = 0;
    this._playingOwnLine = false;
    this._marker.clear();
    this._bar.clear();
    this._releaseAllWings(false);
    if (this._ev && typeof this._ev.dispose === 'function') {
      this._ev.dispose();
    }
    this._ev = null;
    this._evId = null;
    this._ctx = null;
    this._state = 'idle';
    this._timer = 0;
    this._nextDelay = this._randRange(RESCUE.coolMin, RESCUE.coolMax);
  }

  update(dt) {
    if (dt <= 0) return;

    const eligible = this._isEligible();

    if (this._state === 'idle') {
      if (eligible && this._sortieCount < RESCUE.maxPerSortie) {
        this._timer += dt;
        if (this._timer >= this._nextDelay && !this._radioBusy()) {
          this._tryStart();
        }
      }
    } else if (this._state === 'active') {
      const player = this.c.player;
      const far = !!(player && player.pos && player.pos.distanceTo(this._at) > RESCUE.cancelDist);
      if (!eligible || far) {
        this._cancelQuiet();
      } else {
        this._talk();
        const status = this._ev && typeof this._ev.update === 'function' ? this._ev.update(dt) : 'done';
        if (status === 'done') {
          this._finishEvent();
        } else {
          this._talk();
        }
      }
    } else if (this._state === 'fading') {
      this._fadeT -= dt;
      if (this._ev && typeof this._ev.update === 'function') {
        this._ev.update(dt);
      }
      if (this._fadeT <= 0) {
        if (this._ev && typeof this._ev.dispose === 'function') {
          this._ev.dispose();
        }
        this._ev = null;
        this._evId = null;
        this._ctx = null;
        this._state = 'idle';
      }
    }

    this._updateWings(dt);
    this._updateBolts(dt);
    this._marker.update(this.c.camera, this.c.player);
  }

  get foes() {
    if (this._state !== 'active' || !this._ev) return EMPTY_ARR;
    return this._ev.foes || EMPTY_ARR;
  }

  kill(t) {
    if (!t) return;
    if (this._ev && typeof this._ev.kill === 'function') {
      this._ev.kill(t);
    }
    if (this.c.explosions && typeof this.c.explosions.spawn === 'function' && t.pos) {
      this.c.explosions.spawn(t.pos.clone(), t.r ? Math.max(8, t.r * 1.8) : 10);
    }
  }

  setPc(pc) {
    this.c.pc = !!pc;
    this._marker.setPc(this.c.pc);
    this._bar.setPc(this.c.pc);
  }

  reset() {
    this._gen++;
    this._q.length = 0;
    this._qHead = 0;
    this._said.clear();
    this._playingOwnLine = false;
    this._marker.clear();
    this._bar.clear();
    this._releaseAllWings(true);
    this._clearBolts();
    if (this._ev) {
      if (typeof this._ev.cancel === 'function') this._ev.cancel();
      if (typeof this._ev.dispose === 'function') this._ev.dispose();
      this._ev = null;
    }
    this._evId = null;
    this._ctx = null;
    this._state = 'idle';
    this._fadeT = 0;
    this._sortieCount = 0;
    this._timer = 0;
    this._evParamUsed = false;
    this._nextDelay = this._initialDelay();
  }
}
