// [EMBER 骨組み 2026-12-13] Gemini の部品（G1 repair_drones.js／G2 cloud_wall.js／G5 autoflight.js・endcard.js）が届くまでの仮の部品。
// 名前と使い方（API）は各指示書と同じ。本物が roman/js/ember/ に置かれると ember_line.js がそちらを読み込み、ここは使われなくなる。
// 見た目は仮（箱と半透明の殻）。動き・当たり・判定だけは本物と同じ決まりで動く。
import * as THREE from 'three';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
function glowSprite(color, size) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false }));
  s.scale.setScalar(size); return s;
}

// ---------------------------------------------------------------- G1 の仮：修理ドローン
export const REPAIR = { r: 6, light: 0x4dff9a, pathSpeed: 90, waitDist: 1800, resumeDist: 1200, retireFade: 1.5, fallMax: 900, maxActive: 8, wreckPC: 300, wreckPhone: 120 };
export class RepairDrones {
  constructor(scene, opts = {}) {
    this.scene = scene; this.opts = opts; this.group = new THREE.Group(); scene.add(this.group);
    this.d = []; this._list = [];
    this.mat = new THREE.MeshStandardMaterial({ color: 0x55625a, roughness: 0.6, metalness: 0.5 });
    this.dark = new THREE.MeshStandardMaterial({ color: 0x23272a, roughness: 0.8, metalness: 0.3 });
    this.geo = [new THREE.BoxGeometry(2.4, 1.4, 2.4), new THREE.BoxGeometry(4, 0.4, 0.8), new THREE.BoxGeometry(0.8, 0.6, 1)];
    this.wreck = null;
  }
  _body(mat) {
    const o = new THREE.Group();
    const c = new THREE.Mesh(this.geo[0], mat); o.add(c);
    const a = new THREE.Mesh(this.geo[1], mat); a.position.y = -0.2; o.add(a);
    const s = new THREE.Mesh(this.geo[2], this.dark); s.position.set(0, 0.2, -1.5); o.add(s);
    return o;
  }
  spawn(defs) {
    for (const df of defs) {
      if (this.d.length >= REPAIR.maxActive) break;
      const obj = this._body(this.mat); const glow = glowSprite(REPAIR.light, 0.05); glow.position.set(0, 0.3, -1.9); obj.add(glow);
      obj.position.set(...df.pos); this.group.add(obj);
      this.d.push({ id: df.id, pos: obj.position, r: REPAIR.r, alive: true, hp: Infinity, repair: true, lockable: false,
        obj, glow, job: df.job, at: new THREE.Vector3(...(df.at || df.pos)), to: df.to ? new THREE.Vector3(...df.to) : null,
        mode: 'work', t: Math.random() * 6, light: 1, blink: 0, wob: 0, path: null, seg: 0, segT: 0, len: 0, prog: 0, waiting: false,
        goal: new THREE.Vector3(), speed: 60, look: null, fall: 0, fade: 0, spin: new THREE.Vector3() });
    }
  }
  get list() { const L = this._list; L.length = 0; for (const d of this.d) if (d.mode !== 'shell' && d.mode !== 'retire') L.push(d); return L; }
  _get(id) { return this.d.find(d => d.id === id) || null; }
  hit(p, dmg, at) { const d = this._get(p.id); if (!d) return false; d.wob = 0.3; if (this.opts.onShot) this.opts.onShot(p.id); return false; }
  setPath(id, pts) { const d = this._get(id); if (!d) return; d.path = pts.map(p => new THREE.Vector3(...p)); d.len = 0; for (let i = 1; i < d.path.length; i++) d.len += d.path[i].distanceTo(d.path[i - 1]); d.seg = 0; d.segT = 0; d.prog = 0; }
  follow(id) { const d = this._get(id); if (d && d.path) { d.mode = 'path'; d.path[0].copy(d.pos); } }
  progress(id) { const d = this._get(id); return d ? d.prog : 0; }
  waiting(id) { const d = this._get(id); return !!(d && d.waiting); }
  moveTo(id, pos, speed) { const d = this._get(id); if (!d) return; d.mode = 'move'; d.goal.set(pos[0] ?? pos.x, pos[1] ?? pos.y, pos[2] ?? pos.z); d.speed = speed || 60; }
  lookAt(id, pos) { const d = this._get(id); if (d) d.look = (d.look || new THREE.Vector3()).set(pos[0] ?? pos.x, pos[1] ?? pos.y, pos[2] ?? pos.z); }
  setLight(id, level, blinkHz = 0) { const d = this._get(id); if (d) { d.light = level; d.blink = blinkHz; } }
  retire(id) { const d = this._get(id); if (d && d.mode !== 'shell') { d.mode = 'retire'; d.fade = 0; d.fall = 0; d.vy = 0; d.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); } }
  makeWreckField(center, radius, count) {
    const n = Math.min(count, this.opts.pc === false ? REPAIR.wreckPhone : REPAIR.wreckPC);
    const im = new THREE.InstancedMesh(this.geo[0], this.dark, n);
    const c = center.isVector3 ? center : new THREE.Vector3(...center);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * radius;
      _v.set(c.x + Math.cos(a) * r, c.y + (Math.random() - 0.5) * 6, c.z + Math.sin(a) * r);
      _q.setFromAxisAngle(_v2.set(Math.random(), Math.random(), Math.random()).normalize(), Math.random() * 6);
      im.setMatrixAt(i, _m.compose(_v, _q, _v2.setScalar(1)));
    }
    im.count = n; this.group.add(im); this.wreck = im; return im;
  }
  update(dt, player) {
    for (const d of this.d) {
      d.t += dt;
      const o = d.obj;
      if (d.mode === 'work') {
        if (d.job === 'carry' && d.to) { const k = 0.5 - 0.5 * Math.cos(d.t * 0.25); d.pos.lerpVectors(d.at, d.to, k); }
        else d.pos.set(d.at.x + Math.sin(d.t * 0.7) * 3, d.at.y + 8 + Math.sin(d.t * 1.3) * 1.5, d.at.z + Math.cos(d.t * 0.6) * 3);
      } else if (d.mode === 'path' && d.path) {
        const far = player && player.pos.distanceTo(d.pos);
        if (d.waiting) { if (far < REPAIR.resumeDist) d.waiting = false; }
        else if (far > REPAIR.waitDist) d.waiting = true;
        if (d.waiting) { if (player) (d.look = d.look || new THREE.Vector3()).copy(player.pos); }
        else if (d.seg < d.path.length - 1) {
          let step = REPAIR.pathSpeed * dt;
          while (step > 0 && d.seg < d.path.length - 1) {
            const b = d.path[d.seg + 1], L = d.pos.distanceTo(b);
            if (L <= step) { d.pos.copy(b); d.seg++; step -= L; } else { d.pos.addScaledVector(_v.copy(b).sub(d.pos).divideScalar(L), step); step = 0; }
            d.look = (d.look || new THREE.Vector3()).copy(b);
          }
          let done = 0; for (let i = 1; i <= d.seg; i++) done += d.path[i].distanceTo(d.path[i - 1]);
          done += d.seg < d.path.length - 1 ? d.path[d.seg].distanceTo(d.pos) : 0;
          d.prog = d.seg >= d.path.length - 1 ? 1 : Math.min(0.999, done / Math.max(1, d.len));
        } else d.prog = 1;
      } else if (d.mode === 'move') {
        _v.copy(d.goal).sub(d.pos); const L = _v.length(), s = d.speed * dt;
        if (L > s) { d.pos.addScaledVector(_v, s / L); } else d.pos.copy(d.goal);
      } else if (d.mode === 'retire') {
        d.fade += dt; d.light = Math.max(0, 1 - d.fade / REPAIR.retireFade);
        if (d.fade > REPAIR.retireFade) {
          d.vy = (d.vy || 0) + 9.8 * dt; const dy = d.vy * dt; d.pos.y -= dy; d.fall += dy;
          o.rotation.x += d.spin.x * dt; o.rotation.z += d.spin.z * dt;
          if (d.fall >= REPAIR.fallMax || (this.opts.groundY != null && d.pos.y <= this.opts.groundY)) { d.mode = 'shell'; o.traverse(m => { if (m.isMesh) m.material = this.dark; }); }
        }
      }
      if (d.look && d.mode !== 'retire' && d.mode !== 'shell') { _m.lookAt(d.pos, d.look, THREE.Object3D.DEFAULT_UP); _q.setFromRotationMatrix(_m); o.quaternion.slerp(_q, Math.min(1, dt * 3)); }
      if (d.wob > 0) { d.wob -= dt; o.rotation.z = Math.sin(d.t * 40) * 0.17 * (d.wob / 0.3); }
      const lv = d.blink > 0 ? d.light * (Math.sin(d.t * d.blink * 6.283) > 0 ? 1 : 0.15) : d.light;
      d.glow.visible = lv > 0.01; d.glow.material.opacity = lv;
    }
  }
  setVisible(on) { this.group.visible = on; }
  dispose() { this.scene.remove(this.group); }
}

// ---------------------------------------------------------------- G2 の仮：雲の壁
export const WALL = { radii: [1150, 650, 1150], thick: 260, holeR0: 34, holeFastTo: 24, fastSec: 2.0, closeSec: 22, passScale: 1.6, closeBehind: 1.0, openPower: 0.5 };
export class CloudWall {
  constructor(parent, opts = {}) {
    this.parent = parent; this.c = new THREE.Vector3(...(opts.center || [100, 732, -3790]));
    this.group = new THREE.Group(); this.group.position.copy(this.c); parent.add(this.group);
    const [ax, ay, az] = WALL.radii, t = WALL.thick;
    const layers = opts.pc === false ? 3 : 6;
    for (let i = 0; i < layers; i++) {
      const k = i / (layers - 1), s = 1 - (t / ax) * k;
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(0.6, 0.12, 0.82 + 0.1 * (1 - k)), transparent: true, opacity: i === 0 ? 0.97 : 0.55, depthWrite: i === 0, side: THREE.FrontSide, fog: false }));
      m.scale.set(ax * s, ay * (1 - (t / ay) * k * 0.6), az * s); this.group.add(m);
    }
    // 内側の澄んだ空から見える雲の内壁（外からは外側の殻に隠れる）
    const inner = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ color: 0xdfe6ee, transparent: true, opacity: 0.9, side: THREE.BackSide, depthWrite: false, fog: false }));
    inner.scale.set(ax - t, ay - t * 0.6, az - t); this.group.add(inner);
    this.hole = null; this.holeMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x8fb4d8, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthTest: false }));
    this.holeMesh.visible = false; this.holeMesh.renderOrder = 3; parent.add(this.holeMesh);
    this._ph = false; this._passT = -1;
  }
  _e(p, inner) { const [ax, ay, az] = WALL.radii, sh = inner ? WALL.thick : 0; const x = (p.x - this.c.x) / (ax - sh), y = (p.y - this.c.y) / (ay - sh * 0.6), z = (p.z - this.c.z) / (az - sh); return Math.sqrt(x * x + y * y + z * z); }
  hitByBeam(origin, dir, power) {
    // 外側の楕円体との交点（線形に縮めて単位球で解く）
    const [ax, ay, az] = WALL.radii;
    const ox = (origin.x - this.c.x) / ax, oy = (origin.y - this.c.y) / ay, oz = (origin.z - this.c.z) / az, dx = dir.x / ax, dy = dir.y / ay, dz = dir.z / az;
    const a = dx * dx + dy * dy + dz * dz, b = 2 * (ox * dx + oy * dy + oz * dz), c = ox * ox + oy * oy + oz * oz - 1, D = b * b - 4 * a * c;
    if (D < 0) return false; const tt = (-b - Math.sqrt(D)) / (2 * a); if (tt < 0) return false;
    if (power < WALL.openPower) return false;
    if (this.hole && (this.hole.state === 'open' || this.hole.state === 'held')) return true;
    const pos = origin.clone().addScaledVector(dir, tt);
    const n = new THREE.Vector3((pos.x - this.c.x) / (ax * ax), (pos.y - this.c.y) / (ay * ay), (pos.z - this.c.z) / (az * az)).normalize();
    this.hole = { pos, normal: n, r: WALL.holeR0, passR: WALL.holeR0 * WALL.passScale, age: 0, state: 'open', urgency: 0 };
    this._passT = -1; return true;
  }
  _inTunnel(p, r) { const h = this.hole; if (!h || h.state === 'closed') return false; _v.copy(p).sub(h.pos); const along = _v.dot(h.normal); _v.addScaledVector(h.normal, -along); return _v.length() + r * 0.3 < h.passR; }
  blocks(pos, r, out) {
    const eo = this._e(pos, false), ei = this._e(pos, true);
    if (eo > 1 + r / WALL.radii[2] || ei < 1) return false;
    if (this._inTunnel(pos, r)) { if (this.hole.state === 'open') this.hole.state = 'held'; return false; }
    out.copy(pos).sub(this.c); out.x /= WALL.radii[0] ** 2; out.y /= WALL.radii[1] ** 2; out.z /= WALL.radii[2] ** 2; out.normalize().multiplyScalar(Math.max(1, (1 + r / WALL.radii[2] - eo) * WALL.radii[2]));
    return true;
  }
  whiteness(pos) { const eo = this._e(pos, false), ei = this._e(pos, true); if (eo >= 1 || ei <= 1) return 0; const k = (1 - eo) / Math.max(1e-6, (1 - eo) + (ei - 1)); return Math.min(1, Math.sin(Math.PI * k) * 1.4); }
  inside(pos) { return this._e(pos, true) < 1; }
  hides(eye, point) { if (this.inside(eye)) return false; for (let i = 1; i < 24; i++) { _v.lerpVectors(eye, point, i / 24); if (this._e(_v, false) < 1) return true; } return false; }
  update(dt, playerPos) {
    const h = this.hole; if (!h) { this.holeMesh.visible = false; return; }
    h.age += dt;
    if (h.state === 'open') {
      const t = h.age;
      h.r = t < WALL.fastSec ? WALL.holeR0 + (WALL.holeFastTo - WALL.holeR0) * (1 - (1 - t / WALL.fastSec) ** 2)
        : WALL.holeFastTo * Math.max(0, 1 - ((t - WALL.fastSec) / (WALL.closeSec - WALL.fastSec)) ** 2);
      h.urgency = Math.min(1, t / WALL.closeSec);
      if (t >= WALL.closeSec) { h.r = 0; h.state = 'closed'; }
    }
    if (playerPos && h.state === 'held' && this.inside(playerPos)) { h.state = 'closing'; this._passT = 0; }
    if (h.state === 'closing') { this._passT += dt; h.r = Math.max(0, h.r * (1 - this._passT / WALL.closeBehind)); if (this._passT >= WALL.closeBehind) { h.r = 0; h.state = 'closed'; } }
    h.passR = h.r * WALL.passScale;
    this.holeMesh.visible = h.r > 0.5; this.holeMesh.position.copy(h.pos).addScaledVector(h.normal, 2);
    this.holeMesh.lookAt(_v.copy(h.pos).add(h.normal)); this.holeMesh.scale.setScalar(Math.max(0.01, h.r));
  }
  reset() { this.hole = null; this.holeMesh.visible = false; }
  setVisible(on) { this.group.visible = on; if (!on) this.holeMesh.visible = false; }
  dispose() { this.parent.remove(this.group); this.parent.remove(this.holeMesh); }
}

// ---------------------------------------------------------------- G5 の仮：自動飛行と終了画面
export const AUTO = { speed: 160, maxTurn: 0.6, maxBank: 0.45, ease: 1.5 };
export class AutoFlight {
  constructor() { this.p = null; this.pts = null; this.i = 0; this._on = false; this.k = 0; this.prog = 0; this.done = false; }
  start(player, pts, opts = {}) { this.p = player; this.pts = pts.map(p => new THREE.Vector3(...p)); this.i = 0; this._on = true; this.k = 0; this.prog = 0; this.done = false; this.opts = opts; this.speed = opts.speed || AUTO.speed; }
  stop() { this._on = false; }
  get active() { return this._on; }
  get progress() { return this.prog; }
  update(dt) {
    if (!this._on) return; const p = this.p;
    this.k = Math.min(1, this.k + dt / AUTO.ease);
    const tgt = this.pts[Math.min(this.i, this.pts.length - 1)];
    if (this.i < this.pts.length && p.pos.distanceTo(tgt) < 120) { this.i++; this.prog = this.i / this.pts.length; if (this.i >= this.pts.length && !this.done) { this.done = true; this.prog = 1; this.opts.onDone && this.opts.onDone(); } }
    if (this.i < this.pts.length) _v.copy(this.pts[this.i]).sub(p.pos).normalize(); else _v.set(0, 0, -1).applyQuaternion(p.quat);
    _v2.set(0, 0, -1).applyQuaternion(p.quat);
    const ang = _v2.angleTo(_v), mx = AUTO.maxTurn * dt * this.k;
    _m.lookAt(_v2.set(0, 0, 0), _v, THREE.Object3D.DEFAULT_UP); _q.setFromRotationMatrix(_m);
    if (ang > 1e-4) p.quat.slerp(_q, Math.min(1, mx / ang));
    _v2.set(0, 0, -1).applyQuaternion(p.quat);
    const sp = p.vel.length() + (this.speed - p.vel.length()) * Math.min(1, dt * 1.5);
    p.vel.copy(_v2).multiplyScalar(sp); p.pos.addScaledVector(p.vel, dt);
    if (p.angVel) p.angVel.set(0, 0, 0);
  }
}
export class EndCard {
  constructor(parent = document.body) {
    if (!document.getElementById('emberEndStyle')) {
      const st = document.createElement('style'); st.id = 'emberEndStyle';
      st.textContent = '.emberEnd{position:fixed;inset:0;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;pointer-events:none;z-index:60;transition:opacity 1s linear;font-family:"Hiragino Sans","Yu Gothic","Meiryo","Noto Sans JP",sans-serif;color:#e8e8e8}'
        + '.emberEnd .t{font-size:clamp(28px,6vw,72px);letter-spacing:.35em;font-weight:300;margin-left:.35em}.emberEnd .s{margin-top:2vh;font-size:clamp(12px,1.6vw,18px);letter-spacing:.5em;opacity:.7;margin-left:.5em}';
      document.head.appendChild(st);
    }
    this.el = document.createElement('div'); this.el.className = 'emberEnd'; this.el.lang = 'ja';
    this.el.innerHTML = '<div class="t"></div><div class="s"></div>'; parent.appendChild(this.el); this._vis = false; this._tm = [];
    this._skip = () => { if (this._ready && this._done) { const f = this._done; this._done = null; f(); } };
    this.el.addEventListener('click', this._skip); addEventListener('keydown', this._skip);
  }
  show(title, sub, o = {}) {
    const fi = o.fadeIn ?? 2.5, hold = o.hold ?? 4, fo = o.fadeOut ?? 1.5;
    this.el.querySelector('.t').textContent = title; this.el.querySelector('.s').textContent = sub || '';
    this._vis = true; this._ready = false; this._done = o.onDone || null;
    this.el.style.transition = `opacity ${fi}s linear`; requestAnimationFrame(() => (this.el.style.opacity = '1'));
    this._tm.push(setTimeout(() => { this._ready = true; this.el.style.pointerEvents = 'auto'; }, fi * 1000));
    this._tm.push(setTimeout(() => { if (this._done) { const f = this._done; this._done = null; f(); } }, (fi + hold) * 1000));
    this._fo = fo;
  }
  hide() { this._tm.forEach(clearTimeout); this._tm.length = 0; this.el.style.transition = `opacity ${this._fo || 1}s linear`; this.el.style.opacity = '0'; this.el.style.pointerEvents = 'none'; this._vis = false; }
  get visible() { return this._vis; }
  dispose() { this.hide(); removeEventListener('keydown', this._skip); this.el.remove(); }
}
