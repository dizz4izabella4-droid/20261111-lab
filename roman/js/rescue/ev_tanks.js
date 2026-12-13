// ORBITAL LANCER — Rescue Event: Loose Fuel Tanks (id: 'tanks')
// Plain ES module for Three.js r187. Zero external assets; all geometry built in code.
import * as THREE from 'three';
import { rng, clamp } from '../util.js';

const GROUP_COUNT = 11; // 11 in main stream + 1 straggler = 12 tanks (10..14)
const TANK_COUNT = GROUP_COUNT + 1;
const DRIFT_SPEED = 25; // m/s across ctx.dir
const TANK_RADIUS = 7; // hit radius (matching hostiles.js HOSTILE.prop.tank.r)
const CHAIN_RADIUS = 130; // m
const CHAIN_DELAY = 0.15; // s between chain steps
const STRAGGLER_OFFSET = 500; // m away from the rest
const ENGAGE_DIST = 1500; // m
const HARU_DIST = 150; // m from straggler
const BLAST_LIFE = 0.85; // s for long-range flash/ring visibility
const CANCEL_FADE = 1.0;

// Module-level scratch objects (reused across update() for zero per-frame allocations)
const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _scale = new THREE.Vector3(1, 1, 1);
const _q0 = new THREE.Quaternion();
const _m0 = new THREE.Matrix4();
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
const _up = new THREE.Vector3(0, 1, 0);
const _altUp = new THREE.Vector3(1, 0, 0);
const _haruShotTimes = [0.5, 1.2, 1.9];

function makeGlowTexture(stops) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Procedural warning-stripe texture for cylinder tanks (matches hostiles.js cylinder look + hazard bands)
function makeTankStripeTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  if (!g) return null;

  // Base warm industrial metallic body
  g.fillStyle = '#c4bab0';
  g.fillRect(0, 0, 256, 128);

  // Subtle panel seam lines
  g.fillStyle = '#9a9086';
  g.fillRect(0, 0, 256, 14);
  g.fillRect(0, 114, 256, 14);
  g.fillStyle = '#7c746c';
  g.fillRect(0, 62, 256, 4);

  // Two amber-and-black diagonal warning stripe bands
  const drawBand = (y0, h) => {
    g.save();
    g.beginPath();
    g.rect(0, y0, 256, h);
    g.clip();
    g.fillStyle = '#e89d1c';
    g.fillRect(0, y0, 256, h);
    g.fillStyle = '#232428';
    for (let x = -64; x < 320; x += 32) {
      g.beginPath();
      g.moveTo(x, y0);
      g.lineTo(x + 14, y0);
      g.lineTo(x + 14 - h, y0 + h);
      g.lineTo(x - h, y0 + h);
      g.closePath();
      g.fill();
    }
    g.restore();
  };
  drawBand(22, 18);
  drawBand(88, 18);

  // Reddish fuel hazard band in middle
  g.fillStyle = '#b94122';
  g.fillRect(0, 50, 256, 10);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// Merge collar rings & end-cap valves for PC tank detail (1 geometry -> 1 InstancedMesh)
function buildTankTrimGeo() {
  const parts = [
    new THREE.CylinderGeometry(4.35, 4.35, 0.9, 12).rotateZ(Math.PI / 2).translate(-4.0, 0, 0),
    new THREE.CylinderGeometry(4.35, 4.35, 0.9, 12).rotateZ(Math.PI / 2).translate(4.0, 0, 0),
    new THREE.BoxGeometry(1.4, 2.2, 2.2).translate(-6.4, 0, 0),
    new THREE.BoxGeometry(1.4, 2.2, 2.2).translate(6.4, 0, 0),
  ];
  let totalVerts = 0;
  let totalIdx = 0;
  for (let i = 0; i < parts.length; i++) {
    totalVerts += parts[i].attributes.position.count;
    totalIdx += parts[i].index ? parts[i].index.count : parts[i].attributes.position.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const idx = new Uint32Array(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const pA = g.attributes.position;
    const nA = g.attributes.normal;
    for (let v = 0; v < pA.count; v++) {
      const k = (vOff + v) * 3;
      pos[k] = pA.getX(v);
      pos[k + 1] = pA.getY(v);
      pos[k + 2] = pA.getZ(v);
      nrm[k] = nA.getX(v);
      nrm[k + 1] = nA.getY(v);
      nrm[k + 2] = nA.getZ(v);
    }
    if (g.index) {
      const src = g.index.array;
      for (let j = 0; j < src.length; j++) idx[iOff + j] = src[j] + vOff;
      iOff += src.length;
    } else {
      for (let j = 0; j < pA.count; j++) idx[iOff + j] = vOff + j;
      iOff += pA.count;
    }
    vOff += pA.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

export class TanksEvent {
  static id = 'tanks';

  constructor(ctx) {
    this.ctx = ctx;
    this._pc = ctx.pc !== false;
    this._foes = [];
    this._propList = [];
    this._props = {
      list: this._propList,
      hit: (p, dmg, at) => this._hitProp(p, dmg, at),
    };

    this._started = false;
    this._disposed = false;
    this._cancelling = false;
    this._cancelT = 0;

    this.group = new THREE.Group();
    this.driftDir = new THREE.Vector3(1, 0, 0);
    this._fwdDir = new THREE.Vector3(0, 0, -1);
    this._streamOrigin = new THREE.Vector3();
    this._markerPos = new THREE.Vector3();
    this._wingGoal = new THREE.Vector3();
    this._shotFrom = new THREE.Vector3();

    this._time = 0;
    this._saidEngage = false;
    this._stragglerStarted = false;
    this._haruTimer = 0;
    this._haruShots = 0;
    this._endState = 'run'; // 'run' | 'clear_wait' | 'thanks_wait' | 'done'

    this._geoms = [];
    this._mats = [];
    this._texs = [];
    this._instanced = [];

    this._tankMesh = null;
    this._trimMesh = null;
    this._lightPoints = null;
    this._lightPosArr = null;
    this._lightColArr = null;
    this._guideGroup = new THREE.Group();
    this._guideMat = null;
    this._guideGlowMat = null;

    // Pre-allocated long-range chain blast flash & shockwave pool
    this._blasts = [];
    this._blastFlashMesh = null;
    this._blastRingMesh = null;
  }

  _say(trigger) {
    if (this.ctx && typeof this.ctx.say === 'function') this.ctx.say(trigger);
  }

  _talking() {
    return !!(this.ctx && typeof this.ctx.talking === 'function' && this.ctx.talking());
  }

  start() {
    if (this._started) return;
    this._started = true;

    const { scene, at, dir } = this.ctx;
    if (at) this._streamOrigin.copy(at);
    else this._streamOrigin.set(0, 0, 0);

    if (dir && dir.lengthSq() > 1e-6) this._fwdDir.copy(dir).normalize();
    else this._fwdDir.set(0, 0, -1);

    // Stream drifts across ctx.dir (perpendicular horizontal axis)
    const upRef = Math.abs(this._fwdDir.y) > 0.92 ? _altUp : _up;
    this.driftDir.crossVectors(this._fwdDir, upRef);
    if (this.driftDir.lengthSq() < 1e-6) this.driftDir.set(1, 0, 0);
    else this.driftDir.normalize();

    // Orthogonal axis in the cross-plane for subtle vertical/lateral spread
    _v1.crossVectors(this.driftDir, this._fwdDir).normalize();

    const rand = rng(1214);
    this._propList.length = 0;

    // 11 main-stream tanks: ~96 m step along driftDir (strictly < 130 m neighbor distance
    // so hitting any tank in the group chain-detonates the entire group reliably)
    const halfSpan = ((GROUP_COUNT - 1) * 96) * 0.5;
    for (let i = 0; i < GROUP_COUNT; i++) {
      const along = i * 96 - halfSpan;
      const lat = (rand() - 0.5) * 28;
      const vert = (rand() - 0.5) * 24;
      const pos = new THREE.Vector3()
        .copy(this._streamOrigin)
        .addScaledVector(this.driftDir, along)
        .addScaledVector(this._fwdDir, lat)
        .addScaledVector(_v1, vert);

      this._propList.push({
        prop: true,
        kind: 'tank',
        rescue: true,
        idx: i,
        pos,
        r: TANK_RADIUS,
        alive: true,
        hp: 1,
        straggler: false,
        pending: false,
        fuse: 0,
        rot: new THREE.Euler(rand() * 6.28, rand() * 6.28, rand() * 6.28),
        spinX: (rand() - 0.5) * 0.45,
        spinY: (rand() - 0.5) * 0.35,
        blinkPh: rand() * 6.28,
      });
    }

    // 1 straggler tank: 500 m away from the rest (well beyond 130 m chain radius)
    const stragPos = new THREE.Vector3()
      .copy(this._streamOrigin)
      .addScaledVector(this._fwdDir, -STRAGGLER_OFFSET)
      .addScaledVector(_v1, 80);

    this._propList.push({
      prop: true,
      kind: 'tank',
      rescue: true,
      idx: GROUP_COUNT,
      pos: stragPos,
      r: TANK_RADIUS,
      alive: true,
      hp: 1,
      straggler: true,
      pending: false,
      fuse: 0,
      rot: new THREE.Euler(rand() * 6.28, rand() * 6.28, rand() * 6.28),
      spinX: 0.22,
      spinY: -0.18,
      blinkPh: 0,
    });

    this._buildScene();
    this._syncTankVisuals(1);

    if (scene) scene.add(this.group);

    this._markerPos.copy(this._streamOrigin);
    if (this.ctx.marker && this.ctx.marker.set) {
      this.ctx.marker.set(this._markerPos, 'FUEL TANKS');
    }
    this._say('start');
  }

  _buildScene() {
    const pc = this._pc;

    // 1. Cylinder fuel tanks (InstancedMesh, 1 draw call)
    const tankGeo = new THREE.CylinderGeometry(4, 4, 12, pc ? 14 : 8);
    tankGeo.rotateZ(Math.PI / 2);
    const stripeTex = makeTankStripeTexture();
    if (stripeTex) this._texs.push(stripeTex);

    const tankMat = new THREE.MeshStandardMaterial({
      color: 0xd8cfc0,
      map: stripeTex,
      roughness: 0.45,
      metalness: 0.55,
      emissive: new THREE.Color(0.32, 0.1, 0.02),
      transparent: true,
      opacity: 1,
    });
    this._tankMesh = new THREE.InstancedMesh(tankGeo, tankMat, TANK_COUNT);
    this._tankMesh.frustumCulled = false;
    this._tankMesh.castShadow = false;
    this._tankMesh.receiveShadow = false;
    this.group.add(this._tankMesh);
    this._geoms.push(tankGeo);
    this._mats.push(tankMat);
    this._instanced.push(this._tankMesh);

    // 2. PC-only collar rings & end caps (InstancedMesh, 1 draw call)
    if (pc) {
      const trimGeo = buildTankTrimGeo();
      const trimMat = new THREE.MeshStandardMaterial({
        color: 0x3b4048,
        roughness: 0.55,
        metalness: 0.65,
        transparent: true,
        opacity: 1,
      });
      this._trimMesh = new THREE.InstancedMesh(trimGeo, trimMat, TANK_COUNT);
      this._trimMesh.frustumCulled = false;
      this.group.add(this._trimMesh);
      this._geoms.push(trimGeo);
      this._mats.push(trimMat);
      this._instanced.push(this._trimMesh);
    }

    // 3. Blinking amber lights on every tank (Points, 1 draw call, readable at 2000 m)
    const glowTex = makeGlowTexture([
      [0, 'rgba(255,245,210,1)'],
      [0.3, 'rgba(255,170,35,0.92)'],
      [1, 'rgba(255,90,0,0)'],
    ]);
    if (glowTex) this._texs.push(glowTex);

    this._lightPosArr = new Float32Array(TANK_COUNT * 3);
    this._lightColArr = new Float32Array(TANK_COUNT * 3);
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(this._lightPosArr, 3).setUsage(THREE.DynamicDrawUsage));
    lGeo.setAttribute('color', new THREE.BufferAttribute(this._lightColArr, 3).setUsage(THREE.DynamicDrawUsage));
    const lMat = new THREE.PointsMaterial({
      map: glowTex,
      size: pc ? 18 : 14,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this._lightPoints = new THREE.Points(lGeo, lMat);
    this._lightPoints.frustumCulled = false;
    this.group.add(this._lightPoints);
    this._geoms.push(lGeo);
    this._mats.push(lMat);

    // 4. Faint dotted guide line ahead of the stream (toward residential side)
    const dashCount = pc ? 24 : 12;
    const lineStart = ((GROUP_COUNT - 1) * 96) * 0.5 + 40;
    const stepLen = 58;
    const dashLen = 28;
    const lineVerts = new Float32Array(dashCount * 6);
    for (let i = 0; i < dashCount; i++) {
      const d0 = lineStart + i * stepLen;
      const d1 = d0 + dashLen;
      lineVerts[i * 6] = this.driftDir.x * d0;
      lineVerts[i * 6 + 1] = this.driftDir.y * d0;
      lineVerts[i * 6 + 2] = this.driftDir.z * d0;
      lineVerts[i * 6 + 3] = this.driftDir.x * d1;
      lineVerts[i * 6 + 4] = this.driftDir.y * d1;
      lineVerts[i * 6 + 5] = this.driftDir.z * d1;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(lineVerts, 3));
    this._guideMat = new THREE.LineBasicMaterial({
      color: 0xffaa44,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const guideLine = new THREE.LineSegments(gGeo, this._guideMat);
    guideLine.frustumCulled = false;
    this._guideGroup.add(guideLine);
    this._geoms.push(gGeo);
    this._mats.push(this._guideMat);

    if (pc) {
      // Soft twin outer glow lines on PC for clear readability
      const glowVerts = new Float32Array(dashCount * 12);
      for (let i = 0; i < dashCount; i++) {
        const d0 = lineStart + i * stepLen;
        const d1 = d0 + dashLen;
        for (let s = 0; s < 2; s++) {
          const sign = s === 0 ? -1 : 1;
          const ox = this._fwdDir.x * 3.5 * sign;
          const oy = this._fwdDir.y * 3.5 * sign;
          const oz = this._fwdDir.z * 3.5 * sign;
          const off = (i * 2 + s) * 6;
          glowVerts[off] = this.driftDir.x * d0 + ox;
          glowVerts[off + 1] = this.driftDir.y * d0 + oy;
          glowVerts[off + 2] = this.driftDir.z * d0 + oz;
          glowVerts[off + 3] = this.driftDir.x * d1 + ox;
          glowVerts[off + 4] = this.driftDir.y * d1 + oy;
          glowVerts[off + 5] = this.driftDir.z * d1 + oz;
        }
      }
      const ggGeo = new THREE.BufferGeometry();
      ggGeo.setAttribute('position', new THREE.BufferAttribute(glowVerts, 3));
      this._guideGlowMat = new THREE.LineBasicMaterial({
        color: 0xff7722,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ggLine = new THREE.LineSegments(ggGeo, this._guideGlowMat);
      ggLine.frustumCulled = false;
      this._guideGroup.add(ggLine);
      this._geoms.push(ggGeo);
      this._mats.push(this._guideGlowMat);
    }

    this._guideGroup.position.copy(this._streamOrigin);
    this.group.add(this._guideGroup);

    // 5. Long-range chain explosion flash & shockwave pool (reads clearly at 2000 m)
    const flashGeo = new THREE.IcosahedronGeometry(1, pc ? 2 : 1);
    const flashMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.2, 1.85, 0.55),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this._blastFlashMesh = new THREE.InstancedMesh(flashGeo, flashMat, TANK_COUNT);
    this._blastFlashMesh.frustumCulled = false;
    this.group.add(this._blastFlashMesh);
    this._geoms.push(flashGeo);
    this._mats.push(flashMat);
    this._instanced.push(this._blastFlashMesh);

    if (pc) {
      const ringGeo = new THREE.TorusGeometry(1, 0.08, 6, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.6, 1.35, 0.45),
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this._blastRingMesh = new THREE.InstancedMesh(ringGeo, ringMat, TANK_COUNT);
      this._blastRingMesh.frustumCulled = false;
      this.group.add(this._blastRingMesh);
      this._geoms.push(ringGeo);
      this._mats.push(ringMat);
      this._instanced.push(this._blastRingMesh);
    }

    this._blasts.length = 0;
    for (let i = 0; i < TANK_COUNT; i++) {
      this._blasts.push({
        active: false,
        t: 0,
        pos: new THREE.Vector3(),
        quat: new THREE.Quaternion(),
      });
      this._blastFlashMesh.setMatrixAt(i, _zeroMat);
      if (this._blastRingMesh) this._blastRingMesh.setMatrixAt(i, _zeroMat);
    }
    this._blastFlashMesh.instanceMatrix.needsUpdate = true;
    if (this._blastRingMesh) this._blastRingMesh.instanceMatrix.needsUpdate = true;
  }

  _hitProp(p, dmg, _at) {
    if (!p || !p.alive || this._cancelling || this._disposed) return false;
    const d = typeof dmg === 'number' ? dmg : 1;
    p.hp -= d;
    if (p.hp > 0) return false;
    this._detonate(p);
    return true;
  }

  _detonate(p) {
    if (!p.alive) return;
    p.alive = false;
    p.pending = false;
    p.fuse = 0;

    if (this.ctx.explode) this.ctx.explode(p.pos, this._pc ? 24 : 18);
    if (this.ctx.sfx && this.ctx.sfx.explosion) this.ctx.sfx.explosion(0.85);
    if (this.ctx.shake) this.ctx.shake(0.16);

    // Activate long-range visual blast in pre-allocated slot
    const b = this._blasts[p.idx];
    if (b) {
      b.active = true;
      b.t = 0;
      b.pos.copy(p.pos);
      b.quat.setFromEuler(p.rot);
    }

    // Schedule chain detonation for every alive tank within 130 m
    const r2 = CHAIN_RADIUS * CHAIN_RADIUS;
    for (let i = 0; i < this._propList.length; i++) {
      const q = this._propList[i];
      if (!q.alive || q.pending) continue;
      if (q.pos.distanceToSquared(p.pos) <= r2) {
        q.pending = true;
        q.fuse = CHAIN_DELAY;
      }
    }
  }

  _syncTankVisuals(fade) {
    const t = this._time;
    const lp = this._lightPosArr;
    const lc = this._lightColArr;

    for (let i = 0; i < this._propList.length; i++) {
      const p = this._propList[i];
      if (!p.alive) {
        this._tankMesh.setMatrixAt(i, _zeroMat);
        if (this._trimMesh) this._trimMesh.setMatrixAt(i, _zeroMat);
        lp[i * 3] = lp[i * 3 + 1] = lp[i * 3 + 2] = 1e7;
        lc[i * 3] = lc[i * 3 + 1] = lc[i * 3 + 2] = 0;
        continue;
      }

      _q0.setFromEuler(p.rot);
      _scale.set(1, 1, 1);
      _m0.compose(p.pos, _q0, _scale);
      this._tankMesh.setMatrixAt(i, _m0);
      if (this._trimMesh) this._trimMesh.setMatrixAt(i, _m0);

      // Blinking amber warning light on top of each tank (fast blink when fuse pending)
      _v0.set(0, 4.6, 0).applyQuaternion(_q0).add(p.pos);
      lp[i * 3] = _v0.x;
      lp[i * 3 + 1] = _v0.y;
      lp[i * 3 + 2] = _v0.z;
      const rate = p.pending ? 26.0 : 4.2;
      const blink = p.pending ? 1.0 : (Math.sin(t * rate + p.blinkPh) > 0.05 ? 1.0 : 0.12);
      const k = blink * fade;
      lc[i * 3] = 1.0 * k;
      lc[i * 3 + 1] = (p.pending ? 0.35 : 0.68) * k;
      lc[i * 3 + 2] = 0.08 * k;
    }

    this._tankMesh.instanceMatrix.needsUpdate = true;
    if (this._trimMesh) this._trimMesh.instanceMatrix.needsUpdate = true;
    this._lightPoints.geometry.attributes.position.needsUpdate = true;
    this._lightPoints.geometry.attributes.color.needsUpdate = true;
  }

  _updateBlasts(dt) {
    let any = false;
    for (let i = 0; i < this._blasts.length; i++) {
      const b = this._blasts[i];
      if (!b.active) {
        this._blastFlashMesh.setMatrixAt(i, _zeroMat);
        if (this._blastRingMesh) this._blastRingMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      b.t += dt;
      if (b.t >= BLAST_LIFE) {
        b.active = false;
        this._blastFlashMesh.setMatrixAt(i, _zeroMat);
        if (this._blastRingMesh) this._blastRingMesh.setMatrixAt(i, _zeroMat);
        any = true;
        continue;
      }
      any = true;
      const u = b.t / BLAST_LIFE;
      // Expanding bright core that peaks early and shrinks out
      const fScale = (1 - u) * (16 + u * 64);
      _scale.setScalar(Math.max(0.01, fScale));
      _m0.compose(b.pos, b.quat, _scale);
      this._blastFlashMesh.setMatrixAt(i, _m0);

      if (this._blastRingMesh) {
        const rScale = 12 + u * 118;
        _scale.setScalar(rScale);
        _m0.compose(b.pos, b.quat, _scale);
        this._blastRingMesh.setMatrixAt(i, _m0);
      }
    }
    if (any) {
      this._blastFlashMesh.instanceMatrix.needsUpdate = true;
      if (this._blastRingMesh) this._blastRingMesh.instanceMatrix.needsUpdate = true;
    }
  }

  update(dt) {
    if (this._disposed || !this._started) return 'done';
    if (this._endState === 'done') return 'done';
    if (!(dt > 0)) return 'run';

    this._time += dt;

    // Quiet cancel fade-out over 1 s
    if (this._cancelling) {
      this._cancelT += dt;
      const fade = clamp(1 - this._cancelT / CANCEL_FADE, 0, 1);
      for (let i = 0; i < this._mats.length; i++) {
        const m = this._mats[i];
        if (m.transparent) m.opacity = Math.min(m.opacity, fade);
      }
      this._syncTankVisuals(fade);
      this._updateBlasts(dt);
      if (this._cancelT >= CANCEL_FADE) {
        this._endState = 'done';
        return 'done';
      }
      return 'run';
    }

    // Drift all alive tanks & advance chain detonation fuses
    this._streamOrigin.addScaledVector(this.driftDir, DRIFT_SPEED * dt);
    this._guideGroup.position.copy(this._streamOrigin);

    for (let i = 0; i < this._propList.length; i++) {
      const p = this._propList[i];
      if (!p.alive) continue;
      p.pos.addScaledVector(this.driftDir, DRIFT_SPEED * dt);
      p.rot.x += p.spinX * dt;
      p.rot.y += p.spinY * dt;
      if (p.pending) {
        p.fuse -= dt;
        if (p.fuse <= 0) {
          this._detonate(p);
        }
      }
    }

    // Count alive tanks, compute centroid for marker, check engage distance
    let aliveCount = 0;
    let straggler = null;
    let nearestDistSq = Infinity;
    const playerPos = this.ctx.player && this.ctx.player.pos ? this.ctx.player.pos : null;
    _v2.set(0, 0, 0);

    for (let i = 0; i < this._propList.length; i++) {
      const p = this._propList[i];
      if (!p.alive) continue;
      aliveCount++;
      _v2.add(p.pos);
      if (p.straggler) straggler = p;
      if (playerPos) {
        const d2 = p.pos.distanceToSquared(playerPos);
        if (d2 < nearestDistSq) nearestDistSq = d2;
      }
    }

    // Trigger 'engage' when player first comes within 1500 m
    if (!this._saidEngage && aliveCount > 0 && nearestDistSq <= ENGAGE_DIST * ENGAGE_DIST) {
      this._saidEngage = true;
      this._say('engage');
    }

    // Update marker to centroid of remaining tanks
    if (aliveCount > 0) {
      this._markerPos.copy(_v2).divideScalar(aliveCount);
      if (this.ctx.marker && this.ctx.marker.set) {
        this.ctx.marker.set(this._markerPos, 'FUEL TANKS');
      }
      const guidePulse = 0.32 + 0.14 * Math.sin(this._time * 2.5);
      if (this._guideMat) this._guideMat.opacity = guidePulse;
      if (this._guideGlowMat) this._guideGlowMat.opacity = guidePulse * 0.5;
    } else {
      this._guideGroup.visible = false;
    }

    // Straggler sequence: when only the straggler is left, Haru handles it over 2 s
    if (aliveCount === 1 && straggler && straggler.alive) {
      if (!this._stragglerStarted) {
        this._stragglerStarted = true;
        this._haruTimer = 0;
        this._haruShots = 0;
        this._say('straggler');
      }

      this._haruTimer += dt;
      // Hold Haru 150 m from the straggler
      this._wingGoal.copy(straggler.pos).addScaledVector(this._fwdDir, -HARU_DIST);
      if (this.ctx.holdWing) this.ctx.holdWing(0, this._wingGoal, straggler.pos);

      // Fire 3 wingShot bolts over 2 s
      if (this._haruShots < _haruShotTimes.length && this._haruTimer >= _haruShotTimes[this._haruShots]) {
        const haru = this.ctx.wing && this.ctx.wing[0];
        if (haru && haru.pos) this._shotFrom.copy(haru.pos);
        else this._shotFrom.copy(this._wingGoal);
        if (this.ctx.wingShot) this.ctx.wingShot(0, this._shotFrom, straggler.pos);
        this._haruShots++;
      }

      // Explode the straggler right after the 3rd bolt (~2.0 s)
      if (this._haruShots >= _haruShotTimes.length && this._haruTimer >= 2.0) {
        this._detonate(straggler);
        aliveCount = 0;
        if (this.ctx.holdWing) this.ctx.holdWing(0, null);
      }
    }

    // Completion chain: no tank left -> clear -> thanks -> done
    if (aliveCount === 0 && this._endState === 'run') {
      if (this.ctx.holdWing) this.ctx.holdWing(0, null);
      if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
      this._guideGroup.visible = false;
      this._say('clear');
      this._endState = 'clear_wait';
    } else if (this._endState === 'clear_wait') {
      if (!this._talking()) {
        this._say('thanks');
        this._endState = 'thanks_wait';
      }
    } else if (this._endState === 'thanks_wait') {
      if (!this._talking()) {
        this._endState = 'done';
        this._syncTankVisuals(1);
        this._updateBlasts(dt);
        return 'done';
      }
    }

    this._syncTankVisuals(1);
    this._updateBlasts(dt);
    return 'run';
  }

  get foes() {
    return this._foes;
  }

  kill(_t) {
    // No foes in tanks event
  }

  get props() {
    return this._props;
  }

  cancel() {
    if (this._cancelling || this._disposed) return;
    this._cancelling = true;
    this._cancelT = 0;
    if (this.ctx.holdWing) this.ctx.holdWing(0, null);
    if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this.ctx.holdWing) this.ctx.holdWing(0, null);
    if (this.ctx.marker && this.ctx.marker.clear) this.ctx.marker.clear();
    if (this.ctx.scene && this.group) this.ctx.scene.remove(this.group);

    for (let i = 0; i < this._instanced.length; i++) this._instanced[i].dispose();
    for (let i = 0; i < this._geoms.length; i++) this._geoms[i].dispose();
    for (let i = 0; i < this._mats.length; i++) this._mats[i].dispose();
    for (let i = 0; i < this._texs.length; i++) this._texs[i].dispose();

    this._instanced.length = 0;
    this._geoms.length = 0;
    this._mats.length = 0;
    this._texs.length = 0;
    this._propList.length = 0;
  }
}
