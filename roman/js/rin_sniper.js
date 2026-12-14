// [G8] Rin (L3) Sniper Beam & Distant Kill Explosion
// Instant (一瞬) / One hit (一撃) / Far (遠く) / Known by the explosion (爆発でわかる)
// Self-contained ES module: zero external textures/audio, zero extra render targets, zero per-frame allocations.
import * as THREE from 'three';

export const RIN = {
  // Hang-back position in player-local space (+Z is behind player, -Z is ahead)
  hangBack: [140, 85, 720],      // 720 m behind (within 500..1000 m), offset right & up
  hangBackMin: 500,
  hangBackMax: 1000,
  hangBackRate: 1.0,             // smooth damping rate into/out of sniper perch
  range: 5000,                   // max engagement range from Rin (m)
  preferDist: 600,               // prefer targets in camera view and > 600 m from player
  reload: [3.5, 6.0],            // random reload between shots (s)
  initialDelay: 1.2,             // initial cooldown before first shot (s)

  // Beam appearance (HDR colors for UnrealBloomPass; gone within 0.2 s)
  beamColor: [4.4, 0.42, 1.85],          // outer magenta-crimson plasma sheath
  beamCoreColor: [5.0, 4.4, 4.7],        // white-hot needle core
  afterglowColor: [1.5, 0.28, 1.05],     // faint ionized afterglow (PC only)
  beamLife: 0.18,                        // main beam visible duration (<= 0.2 s)
  afterglowLife: 0.22,                   // faint afterglow duration (< 0.25 s)
  muzzleLife: 0.12,                      // muzzle starburst duration (s)
  beamCoreRadius: 0.55,
  beamGlowRadius: 2.1,
  afterglowRadius: 3.4,
  beamCoreMinAng: 0.00085,               // min angular radius so thin beam stays crisp at 4500 m
  beamGlowMinAng: 0.0030,
  afterglowMinAng: 0.0040,

  // Distant sniper-kill explosion (distinct from standard orange explosions; readable at 3000 m)
  explosionSize: 32,
  explosionLife: 1.35,
  flashLife: 0.24,
  ringLife: 0.58,
  ringMaxRadius: 135,
  debrisSpeed: [160, 460],
  sparkSpeed: [220, 620],

  // Quality tiers (PC: Apple M4 / 1440p / 60fps; Phone: PHONE_TUNE / 30fps)
  pc: {
    maxExplosions: 6,
    debrisPerKill: 28,
    sparksPerKill: 40,
    beamSegs: 12,
    afterglow: true,
  },
  phone: {
    maxExplosions: 3,
    debrisPerKill: 12,
    sparksPerKill: 16,
    beamSegs: 8,
    afterglow: false,
  },
};

// Module-level scratch objects (zero per-frame allocations)
const _muzzle = new THREE.Vector3();
const _hitPos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _fwd = new THREE.Vector3(0, 0, -1);
const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

// Unit cylinder along -Z (0 to -1) with camera-distance minimum screen-space thickness
function makeBeamMaterial(colorArr, radius, minAng, power, isAfterglow) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLen: { value: 1000 },
      uRadius: { value: radius },
      uMinAng: { value: minAng },
      uAlpha: { value: 0 },
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorArr[0], colorArr[1], colorArr[2]) },
      uPower: { value: power },
    },
    vertexShader: /* glsl */`
      uniform float uLen;
      uniform float uRadius;
      uniform float uMinAng;
      varying vec3 vN;
      varying vec3 vV;
      varying float vZ;
      void main() {
        vZ = -position.z * uLen;
        vec4 centerMV = modelViewMatrix * vec4(0.0, 0.0, position.z * uLen, 1.0);
        float dist = max(1.0, -centerMV.z);
        float r = max(uRadius, dist * uMinAng);
        vec3 p = vec3(position.x * r, position.y * r, position.z * uLen);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: isAfterglow
      ? /* glsl */`
        uniform float uAlpha;
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uPower;
        varying vec3 vN;
        varying vec3 vV;
        varying float vZ;
        void main() {
          float f = abs(dot(normalize(vN), normalize(vV)));
          float wisp = 0.65 + 0.35 * sin(vZ * 0.035 - uTime * 22.0) * cos(vZ * 0.013 + uTime * 9.0);
          float a = pow(f, uPower) * wisp * uAlpha;
          gl_FragColor = vec4(uColor * a, 1.0);
        }
      `
      : /* glsl */`
        uniform float uAlpha;
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uPower;
        varying vec3 vN;
        varying vec3 vV;
        varying float vZ;
        void main() {
          float f = abs(dot(normalize(vN), normalize(vV)));
          float ripple = 0.90 + 0.10 * sin(vZ * 0.06 - uTime * 90.0);
          float a = pow(f, uPower) * ripple * uAlpha;
          vec3 c = mix(uColor, vec3(5.2, 4.9, 5.1), pow(f, 5.0) * 0.65);
          gl_FragColor = vec4(c * a, 1.0);
        }
      `,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Camera-facing billboard vertex shader (no JS per-frame orientation needed)
const BILLBOARD_VERT = /* glsl */`
  uniform float uScale;
  uniform float uMinAng;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float dist = max(1.0, -mvCenter.z);
    float s = max(uScale, dist * uMinAng);
    mvCenter.xy += position.xy * s;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

// Sharp starburst flash (muzzle & initial sniper-kill detonation, readable at 3000 m)
function makeFlashMaterial(scale, minAng, colorCore, colorOuter) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uScale: { value: scale },
      uMinAng: { value: minAng },
      uAlpha: { value: 0 },
      uCore: { value: new THREE.Color(colorCore[0], colorCore[1], colorCore[2]) },
      uOuter: { value: new THREE.Color(colorOuter[0], colorOuter[1], colorOuter[2]) },
    },
    vertexShader: BILLBOARD_VERT,
    fragmentShader: /* glsl */`
      uniform float uAlpha;
      uniform vec3 uCore;
      uniform vec3 uOuter;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float core = exp(-r * r * 26.0);
        float halo = exp(-r * 4.2) * 0.85;
        float spikeH = exp(-abs(p.y) * 24.0) * exp(-abs(p.x) * 3.0) * 1.15;
        float spikeV = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 4.8) * 0.65;
        float edge = smoothstep(1.0, 0.72, r);
        vec3 col = uCore * (core * 2.2 + (spikeH + spikeV) * 0.7) + uOuter * (halo + spikeH * 0.45);
        gl_FragColor = vec4(col * edge * uAlpha, 1.0);
      }
    `,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Expanding sharp shockwave ring (readable at 3000 m)
function makeRingMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uScale: { value: 20 },
      uMinAng: { value: 0.012 },
      uAlpha: { value: 0 },
      uProgress: { value: 0 },
    },
    vertexShader: BILLBOARD_VERT,
    fragmentShader: /* glsl */`
      uniform float uAlpha;
      uniform float uProgress;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ringR = 0.86;
        float thick = mix(0.11, 0.045, uProgress);
        float d = abs(r - ringR);
        float rim = smoothstep(thick, 0.0, d);
        float inner = smoothstep(ringR, ringR - 0.24, r) * step(r, ringR) * 0.28;
        vec3 cRim = mix(vec3(4.2, 3.6, 4.0), vec3(3.4, 0.55, 1.85), uProgress);
        vec3 cIn = vec3(2.4, 0.45, 1.45);
        vec3 col = cRim * rim * 1.6 + cIn * inner;
        gl_FragColor = vec4(col * uAlpha, 1.0);
      }
    `,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// High-visibility spark burst points
function makeSparkMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uScale: { value: 900 },
    },
    vertexShader: /* glsl */`
      attribute vec3 aColor;
      attribute float aSize;
      uniform float uScale;
      varying vec3 vColor;
      void main() {
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize > 0.0 ? clamp(aSize * uScale / max(1.0, -mv.z), 2.0, 14.0) : 0.0;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vColor * a * a, 1.0);
      }
    `,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}

export class RinSniper {
  constructor(scene, opts = {}) {
    this.scene = scene;
    this.pc = opts.pc !== false;
    this.audio = opts.audio || null;
    this.cfg = this.pc ? RIN.pc : RIN.phone;

    this.group = new THREE.Group();
    this.group.frustumCulled = false;
    scene.add(this.group);

    // ---- Beam meshes (pre-allocated)
    const beamGeo = new THREE.CylinderGeometry(1, 1, 1, this.cfg.beamSegs, 1, true);
    beamGeo.translate(0, 0.5, 0);
    beamGeo.rotateX(-Math.PI / 2); // extends from 0 to -1 along -Z
    this._beamGeo = beamGeo;

    this.beamCore = new THREE.Mesh(
      beamGeo,
      makeBeamMaterial(RIN.beamCoreColor, RIN.beamCoreRadius, RIN.beamCoreMinAng, 1.5, false),
    );
    this.beamOuter = new THREE.Mesh(
      beamGeo,
      makeBeamMaterial(RIN.beamColor, RIN.beamGlowRadius, RIN.beamGlowMinAng, 2.2, false),
    );
    this.beamAfterglow = new THREE.Mesh(
      beamGeo,
      makeBeamMaterial(RIN.afterglowColor, RIN.afterglowRadius, RIN.afterglowMinAng, 2.0, true),
    );
    for (const m of [this.beamCore, this.beamOuter, this.beamAfterglow]) {
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 8;
      this.group.add(m);
    }

    // ---- Muzzle flash billboard
    this._quadGeo = new THREE.PlaneGeometry(2, 2);
    this.muzzleFlash = new THREE.Mesh(
      this._quadGeo,
      makeFlashMaterial(16, 0.008, [5.0, 4.4, 4.8], RIN.beamColor),
    );
    this.muzzleFlash.visible = false;
    this.muzzleFlash.frustumCulled = false;
    this.muzzleFlash.renderOrder = 9;
    this.group.add(this.muzzleFlash);

    // Beam state
    this.beamActive = false;
    this.beamT = 0;
    this.beamLen = 0;
    this.cooldown = RIN.initialDelay;
    this.lastShotDist = 0;
    this.onShot = null; // [CINE G25]
    this._glowDur = 0; // [CINE G25]
    this._glowT = 0; // [CINE G25]

    // ---- Pooled sniper-kill explosions (zero per-frame allocation)
    const maxE = this.cfg.maxExplosions;
    const dPer = this.cfg.debrisPerKill;
    const sPer = this.cfg.sparksPerKill;

    this.explosions = [];
    for (let i = 0; i < maxE; i++) {
      const flash = new THREE.Mesh(
        this._quadGeo,
        makeFlashMaterial(RIN.explosionSize * 2.2, 0.022, [5.8, 5.2, 5.4], [4.2, 0.55, 1.9]),
      );
      const ring = new THREE.Mesh(this._quadGeo, makeRingMaterial());
      flash.visible = false;
      ring.visible = false;
      flash.frustumCulled = false;
      ring.frustumCulled = false;
      flash.renderOrder = 10;
      ring.renderOrder = 9;
      this.group.add(flash, ring);
      this.explosions.push({
        active: false,
        t: 0,
        pos: new THREE.Vector3(),
        flash,
        ring,
        dStart: i * dPer,
        sStart: i * sPer,
      });
    }
    this._expCursor = 0;

    // ---- Shared InstancedMesh for explosion debris shards
    const totalDebris = maxE * dPer;
    this._debGeo = new THREE.BoxGeometry(1.8, 0.75, 3.4);
    this._debMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.debrisMesh = new THREE.InstancedMesh(this._debGeo, this._debMat, totalDebris);
    this.debrisMesh.frustumCulled = false;
    for (let i = 0; i < totalDebris; i++) {
      this.debrisMesh.setMatrixAt(i, _zeroMat);
      this.debrisMesh.setColorAt(i, _c.setRGB(1, 1, 1));
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    this.group.add(this.debrisMesh);

    this._debPos = new Float32Array(totalDebris * 3);
    this._debVel = new Float32Array(totalDebris * 3);
    this._debRot = new Float32Array(totalDebris * 3);
    this._debSpin = new Float32Array(totalDebris * 3);
    this._debScale = new Float32Array(totalDebris);
    this._debLife = new Float32Array(totalDebris);
    this._debMaxLife = new Float32Array(totalDebris);

    // ---- Shared Points for explosion sparks
    const totalSparks = maxE * sPer;
    this._spkPos = new Float32Array(totalSparks * 3);
    this._spkVel = new Float32Array(totalSparks * 3);
    this._spkCol = new Float32Array(totalSparks * 3);
    this._spkSize = new Float32Array(totalSparks);
    this._spkLife = new Float32Array(totalSparks);
    this._spkMaxLife = new Float32Array(totalSparks);

    this._spkGeo = new THREE.BufferGeometry();
    this._spkGeo.setAttribute('position', new THREE.BufferAttribute(this._spkPos, 3).setUsage(THREE.DynamicDrawUsage));
    this._spkGeo.setAttribute('aColor', new THREE.BufferAttribute(this._spkCol, 3).setUsage(THREE.DynamicDrawUsage));
    this._spkGeo.setAttribute('aSize', new THREE.BufferAttribute(this._spkSize, 1).setUsage(THREE.DynamicDrawUsage));
    this._spkMat = makeSparkMaterial();
    this.sparksMesh = new THREE.Points(this._spkGeo, this._spkMat);
    this.sparksMesh.frustumCulled = false;
    this.sparksMesh.renderOrder = 8;
    this.group.add(this.sparksMesh);

    this._anyDebris = false;
    this._anySparks = false;
    this._rngState = 13379;
  }

  // Deterministic-fast PRNG (avoids any extra overhead; mixed with Math.random for reload)
  _rand() {
    let s = this._rngState | 0;
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    this._rngState = s || 1;
    return (s >>> 0) / 4294967296;
  }

  /** Whether any part of the sniper beam is currently visible. */
  isBeamVisible() {
    return this.beamCore.visible || this.beamOuter.visible || this.beamAfterglow.visible;
  }

  /** Compute Rin's rifle muzzle world position into `out` (zero allocation). */
  _getMuzzle(rin, out) {
    const J = rin && rin.model && rin.model.userData && rin.model.userData.J;
    const src = J && (J.muzzle || J.rifle);
    if (src && typeof src.getWorldPosition === 'function') {
      src.getWorldPosition(out);
    } else if (rin && rin.pos) {
      out.copy(rin.pos);
    } else {
      out.set(0, 0, 0);
    }
    return out;
  }

  /** Pick the best alive, non-warden, unblocked enemy within RIN.range. */
  _pickTarget(rin, player, foes, camera, blocked) {
    if (!foes || foes.length === 0) return null;
    const maxR2 = RIN.range * RIN.range;
    const prefD2 = RIN.preferDist * RIN.preferDist;
    const hasCam = !!(camera && camera.projectionMatrix && camera.matrixWorldInverse);
    const pPos = player && player.pos ? player.pos : rin.pos;

    let bestPref = null;
    let bestPrefD2 = Infinity;
    let bestNear = null;
    let bestNearD2 = Infinity;

    for (let i = 0; i < foes.length; i++) {
      const f = foes[i];
      if (!f || !f.alive || f.warden || f.state === 'launch' || !f.pos) continue;
      const dRin2 = f.pos.distanceToSquared(_muzzle);
      if (dRin2 > maxR2 || dRin2 < 1) continue;
      if (blocked && blocked(_muzzle, f.pos)) continue;

      const dPl2 = f.pos.distanceToSquared(pPos);
      if (dPl2 < bestNearD2) {
        bestNearD2 = dPl2;
        bestNear = f;
      }

      if (hasCam && dPl2 > prefD2) {
        _proj.copy(f.pos).project(camera);
        if (_proj.z >= -1 && _proj.z <= 1 && Math.abs(_proj.x) <= 0.95 && Math.abs(_proj.y) <= 0.95) {
          if (dPl2 < bestPrefD2) {
            bestPrefD2 = dPl2;
            bestPref = f;
          }
        }
      }
    }
    return bestPref || bestNear;
  }

  /** Trigger beam + explosion + audio immediately in the same frame. */
  _fire(rin, player, target, kill) {
    _hitPos.copy(target.pos);
    const dist = _dir.copy(_hitPos).sub(_muzzle).length();
    if (dist > 1e-3) _dir.divideScalar(dist);
    else _dir.set(0, 0, -1);

    // One hit: destroy target in the same frame
    if (kill) kill(target);

    // Orient & show beam immediately
    _q.setFromUnitVectors(_fwd, _dir);
    for (const m of [this.beamCore, this.beamOuter, this.beamAfterglow]) {
      m.position.copy(_muzzle);
      m.quaternion.copy(_q);
      m.material.uniforms.uLen.value = dist;
      m.material.uniforms.uTime.value = 0;
    }
    this.beamCore.material.uniforms.uRadius.value = RIN.beamCoreRadius;
    this.beamOuter.material.uniforms.uRadius.value = RIN.beamGlowRadius;
    this.beamCore.material.uniforms.uAlpha.value = 1.0;
    this.beamOuter.material.uniforms.uAlpha.value = 1.0;
    this.beamCore.visible = true;
    this.beamOuter.visible = true;

    if (this.cfg.afterglow) {
      this.beamAfterglow.material.uniforms.uRadius.value = RIN.afterglowRadius;
      this.beamAfterglow.material.uniforms.uAlpha.value = 0.55;
      this.beamAfterglow.visible = true;
    } else {
      this.beamAfterglow.visible = false;
    }

    this.muzzleFlash.position.copy(_muzzle);
    this.muzzleFlash.material.uniforms.uAlpha.value = 1.0;
    this.muzzleFlash.material.uniforms.uScale.value = 18;
    this.muzzleFlash.visible = true;

    this.beamActive = true;
    this.beamT = 0;
    this.beamLen = dist;
    this.lastShotDist = dist;
    this._glowDur = 0; // [CINE G25]
    this._glowT = 0; // [CINE G25]

    // Spawn distinct distant-readable sniper explosion
    this._spawnExplosion(_hitPos);

    // Synthesized audio (sharp crack + distant boom)
    if (this.audio && this.audio.ready) {
      let panShot = 0;
      let panBoom = 0;
      let boomDist = dist;
      if (player && player.pos) {
        boomDist = _hitPos.distanceTo(player.pos);
        if (player.quat) {
          _qInv.copy(player.quat).invert();
          _v1.copy(_muzzle).sub(player.pos).applyQuaternion(_qInv);
          panShot = Math.max(-1, Math.min(1, _v1.x / (Math.abs(_v1.z) + Math.abs(_v1.x) + 1)));
          _v2.copy(_hitPos).sub(player.pos).applyQuaternion(_qInv);
          panBoom = Math.max(-1, Math.min(1, _v2.x / (Math.abs(_v2.z) + Math.abs(_v2.x) + 1)));
        }
      }
      if (this.audio.rinShot) this.audio.rinShot(panShot);
      if (this.audio.rinBoom) this.audio.rinBoom(boomDist, panBoom);
    }
    if (this.onShot) this.onShot(_muzzle, _hitPos, target); // [CINE G25]
  }

  /** Keep a faint afterglow of the last beam visible for `sec` seconds without altering the first 0.2 s. */
  holdGlow(sec) { // [CINE G25]
    if (!(sec > 0) || !(this.beamLen > 0)) return;
    this._glowDur = sec;
    this._glowT = 0;
  }

  _updateGlow(dt) { // [CINE G25]
    if (!(this._glowDur > 0)) return;
    this._glowT += dt;
    if (this._glowT >= this._glowDur) {
      this._glowDur = 0;
      this._glowT = 0;
      if (!this.beamActive) this.beamAfterglow.visible = false;
      return;
    }
    if (this.beamActive && this.beamT < 0.2) return;
    const rem = this._glowDur - this._glowT;
    const fade = rem < 0.3 ? Math.max(0, rem / 0.3) : 1;
    this.beamAfterglow.visible = true;
    this.beamAfterglow.material.uniforms.uRadius.value = RIN.afterglowRadius;
    this.beamAfterglow.material.uniforms.uAlpha.value = 0.25 * fade;
    this.beamAfterglow.material.uniforms.uTime.value = this.beamT + this._glowT;
  }

  _spawnExplosion(pos) {
    const slot = this.explosions[this._expCursor];
    this._expCursor = (this._expCursor + 1) % this.explosions.length;
    slot.active = true;
    slot.t = 0;
    slot.pos.copy(pos);

    slot.flash.position.copy(pos);
    slot.flash.material.uniforms.uAlpha.value = 1.0;
    slot.flash.material.uniforms.uScale.value = RIN.explosionSize * 2.4;
    slot.flash.visible = true;

    slot.ring.position.copy(pos);
    slot.ring.material.uniforms.uAlpha.value = 0.95;
    slot.ring.material.uniforms.uScale.value = 16;
    slot.ring.material.uniforms.uProgress.value = 0;
    slot.ring.visible = true;

    // Populate debris shards for this slot
    const dPer = this.cfg.debrisPerKill;
    const dMin = RIN.debrisSpeed[0];
    const dSpan = RIN.debrisSpeed[1] - dMin;
    for (let k = 0; k < dPer; k++) {
      const idx = slot.dStart + k;
      const o = idx * 3;
      this._debPos[o] = pos.x;
      this._debPos[o + 1] = pos.y;
      this._debPos[o + 2] = pos.z;

      // Uniform random direction on sphere
      const u = this._rand() * 2 - 1;
      const th = this._rand() * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - u * u));
      const spd = dMin + this._rand() * dSpan;
      this._debVel[o] = r * Math.cos(th) * spd;
      this._debVel[o + 1] = u * spd;
      this._debVel[o + 2] = r * Math.sin(th) * spd;

      this._debRot[o] = this._rand() * 6.28;
      this._debRot[o + 1] = this._rand() * 6.28;
      this._debRot[o + 2] = this._rand() * 6.28;
      this._debSpin[o] = (this._rand() - 0.5) * 14;
      this._debSpin[o + 1] = (this._rand() - 0.5) * 14;
      this._debSpin[o + 2] = (this._rand() - 0.5) * 14;

      this._debScale[idx] = 2.2 + this._rand() * 3.4;
      const life = RIN.explosionLife * (0.55 + this._rand() * 0.45);
      this._debLife[idx] = life;
      this._debMaxLife[idx] = life;
    }
    this._anyDebris = true;

    // Populate spark burst for this slot
    const sPer = this.cfg.sparksPerKill;
    const sMin = RIN.sparkSpeed[0];
    const sSpan = RIN.sparkSpeed[1] - sMin;
    for (let k = 0; k < sPer; k++) {
      const idx = slot.sStart + k;
      const o = idx * 3;
      this._spkPos[o] = pos.x;
      this._spkPos[o + 1] = pos.y;
      this._spkPos[o + 2] = pos.z;

      const u = this._rand() * 2 - 1;
      const th = this._rand() * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - u * u));
      const spd = sMin + this._rand() * sSpan;
      this._spkVel[o] = r * Math.cos(th) * spd;
      this._spkVel[o + 1] = u * spd;
      this._spkVel[o + 2] = r * Math.sin(th) * spd;

      const life = 0.45 + this._rand() * 0.75;
      this._spkLife[idx] = life;
      this._spkMaxLife[idx] = life;
      this._spkSize[idx] = 5.0 + this._rand() * 8.0;
      this._spkCol[o] = 4.2;
      this._spkCol[o + 1] = 2.6;
      this._spkCol[o + 2] = 3.2;
    }
    this._anySparks = true;
  }

  _updateBeam(dt) {
    if (!this.beamActive) return;
    this.beamT += dt;
    const t = this.beamT;

    // Main core & outer glow: fast fade, completely gone within RIN.beamLife (<= 0.2 s)
    if (t < RIN.beamLife) {
      const k = 1 - t / RIN.beamLife;
      const fade = k * k;
      this.beamCore.visible = true;
      this.beamOuter.visible = true;
      this.beamCore.material.uniforms.uAlpha.value = fade;
      this.beamCore.material.uniforms.uRadius.value = RIN.beamCoreRadius * (0.35 + 0.65 * k);
      this.beamCore.material.uniforms.uTime.value = t;
      this.beamOuter.material.uniforms.uAlpha.value = fade * 0.95;
      this.beamOuter.material.uniforms.uRadius.value = RIN.beamGlowRadius * (0.55 + 0.45 * k);
      this.beamOuter.material.uniforms.uTime.value = t;
    } else {
      this.beamCore.visible = false;
      this.beamOuter.visible = false;
    }

    // Muzzle flash
    if (t < RIN.muzzleLife) {
      const km = 1 - t / RIN.muzzleLife;
      this.muzzleFlash.visible = true;
      this.muzzleFlash.material.uniforms.uAlpha.value = km * km;
      this.muzzleFlash.material.uniforms.uScale.value = 18 * (0.4 + 0.6 * km);
    } else {
      this.muzzleFlash.visible = false;
    }

    // Faint ionized afterglow (PC only, gone before 0.25 s)
    if (this.cfg.afterglow && t < RIN.afterglowLife) {
      const ka = 1 - t / RIN.afterglowLife;
      this.beamAfterglow.visible = true;
      this.beamAfterglow.material.uniforms.uAlpha.value = ka * ka * 0.48;
      this.beamAfterglow.material.uniforms.uRadius.value = RIN.afterglowRadius * (1.0 + 0.35 * (1 - ka));
      this.beamAfterglow.material.uniforms.uTime.value = t;
    } else {
      this.beamAfterglow.visible = false;
    }

    const endT = this.cfg.afterglow ? RIN.afterglowLife : RIN.beamLife;
    if (t >= endT && t >= RIN.muzzleLife) {
      this.beamActive = false;
      this.beamCore.visible = false;
      this.beamOuter.visible = false;
      this.beamAfterglow.visible = false;
      this.muzzleFlash.visible = false;
    }
  }

  _updateExplosions(dt) {
    // 1) Flash & Shock Ring per active explosion
    for (let i = 0; i < this.explosions.length; i++) {
      const e = this.explosions[i];
      if (!e.active) continue;
      e.t += dt;

      if (e.t < RIN.flashLife) {
        const kf = 1 - e.t / RIN.flashLife;
        e.flash.visible = true;
        e.flash.material.uniforms.uAlpha.value = kf * kf;
        e.flash.material.uniforms.uScale.value = RIN.explosionSize * (1.5 + 1.4 * Math.sqrt(e.t / RIN.flashLife));
      } else {
        e.flash.visible = false;
      }

      if (e.t < RIN.ringLife) {
        const kr = e.t / RIN.ringLife;
        const ease = 1 - (1 - kr) * (1 - kr) * (1 - kr);
        e.ring.visible = true;
        e.ring.material.uniforms.uScale.value = 14 + ease * RIN.ringMaxRadius;
        e.ring.material.uniforms.uProgress.value = kr;
        e.ring.material.uniforms.uAlpha.value = (1 - kr) * (1 - kr) * 0.95;
      } else {
        e.ring.visible = false;
      }

      if (e.t >= RIN.explosionLife) {
        e.active = false;
        e.flash.visible = false;
        e.ring.visible = false;
      }
    }

    // 2) Debris shards (InstancedMesh)
    if (this._anyDebris) {
      const n = this._debLife.length;
      const drag = Math.exp(-1.15 * dt);
      let aliveCount = 0;
      for (let i = 0; i < n; i++) {
        if (this._debLife[i] <= 0) continue;
        this._debLife[i] -= dt;
        if (this._debLife[i] <= 0) {
          this.debrisMesh.setMatrixAt(i, _zeroMat);
          continue;
        }
        aliveCount++;
        const o = i * 3;
        this._debVel[o] *= drag;
        this._debVel[o + 1] *= drag;
        this._debVel[o + 2] *= drag;
        this._debPos[o] += this._debVel[o] * dt;
        this._debPos[o + 1] += this._debVel[o + 1] * dt;
        this._debPos[o + 2] += this._debVel[o + 2] * dt;
        this._debRot[o] += this._debSpin[o] * dt;
        this._debRot[o + 1] += this._debSpin[o + 1] * dt;
        this._debRot[o + 2] += this._debSpin[o + 2] * dt;

        const f = this._debLife[i] / this._debMaxLife[i];
        const sc = this._debScale[i] * (0.25 + 0.75 * f);
        _v1.set(this._debPos[o], this._debPos[o + 1], this._debPos[o + 2]);
        _q.setFromAxisAngle(_v2.set(0.577, 0.577, 0.577), this._debRot[o]);
        _s.set(sc, sc, sc);
        _m.compose(_v1, _q, _s);
        this.debrisMesh.setMatrixAt(i, _m);

        // Hot white-magenta -> bright amber -> dark red ember
        const f2 = f * f;
        _c.setRGB(0.6 + 3.4 * f, 0.15 + 2.2 * f2, 0.1 + 2.4 * f2 * f);
        this.debrisMesh.setColorAt(i, _c);
      }
      this.debrisMesh.instanceMatrix.needsUpdate = true;
      if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
      this._anyDebris = aliveCount > 0;
    }

    // 3) Spark points
    if (this._anySparks) {
      const n = this._spkLife.length;
      const drag = Math.exp(-1.8 * dt);
      let aliveCount = 0;
      for (let i = 0; i < n; i++) {
        if (this._spkLife[i] <= 0) continue;
        this._spkLife[i] -= dt;
        if (this._spkLife[i] <= 0) {
          this._spkSize[i] = 0;
          continue;
        }
        aliveCount++;
        const o = i * 3;
        this._spkVel[o] *= drag;
        this._spkVel[o + 1] *= drag;
        this._spkVel[o + 2] *= drag;
        this._spkPos[o] += this._spkVel[o] * dt;
        this._spkPos[o + 1] += this._spkVel[o + 1] * dt;
        this._spkPos[o + 2] += this._spkVel[o + 2] * dt;

        const f = this._spkLife[i] / this._spkMaxLife[i];
        this._spkCol[o] = 4.2 * f;
        this._spkCol[o + 1] = 2.4 * f * f;
        this._spkCol[o + 2] = 3.0 * f * f * f;
      }
      this._spkGeo.attributes.position.needsUpdate = true;
      this._spkGeo.attributes.aColor.needsUpdate = true;
      this._spkGeo.attributes.aSize.needsUpdate = true;
      this._anySparks = aliveCount > 0;
    }
  }

  /**
   * Per-frame update. Zero heap allocations.
   * @param {number} dt
   * @param {object|null} rin Wingman object (L3)
   * @param {object|null} player Player object ({ pos, quat })
   * @param {Array|null} foes Candidate enemy array ({ pos, alive, warden? })
   * @param {function|null} kill Called once on the killed enemy in the same frame
   * @param {THREE.Camera|null} camera Active camera
   * @param {function|null} blocked Optional (a, b) => boolean LOS blocker check
   * @returns {object|null} The enemy killed this frame, or null
   */
  update(dt, rin, player, foes, kill, camera, blocked) {
    if (!(dt > 0)) return null;

    // Advance existing visuals first
    this._updateBeam(dt);
    this._updateGlow(dt); // [CINE G25]
    this._updateExplosions(dt);

    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    // Check whether Rin is eligible to fire this frame
    if (!rin || !foes || foes.length === 0) return null;
    if (rin.state !== undefined && rin.state !== 'formation') return null;
    if (rin.avoid) return null;
    if (this.cooldown > 0) return null;

    this._getMuzzle(rin, _muzzle);
    const target = this._pickTarget(rin, player, foes, camera, blocked);
    if (!target) return null;

    this._fire(rin, player, target, kill);
    this.cooldown = RIN.reload[0] + Math.random() * (RIN.reload[1] - RIN.reload[0]);
    return target;
  }

  /** Fire at one given target now (for scripted events such as the miner event): true when fired. Ignores the reload timer; still needs Rin in formation and the target alive. */
  shoot(rin, player, target, kill) { // [G8 作業側] ランダムイベント（G13）の ctx.rinSnipe 用
    if (!rin || !target || !target.alive || !target.pos) return false;
    if (rin.state !== undefined && rin.state !== 'formation') return false;
    this._getMuzzle(rin, _muzzle);
    this._fire(rin, player, target, kill);
    this.cooldown = RIN.reload[0] + Math.random() * (RIN.reload[1] - RIN.reload[0]);
    return true;
  }

  clear() {
    this.beamActive = false;
    this.beamT = 0;
    this._glowDur = 0; // [CINE G25]
    this._glowT = 0; // [CINE G25]
    this.beamCore.visible = false;
    this.beamOuter.visible = false;
    this.beamAfterglow.visible = false;
    this.muzzleFlash.visible = false;
    this.cooldown = RIN.initialDelay;

    for (let i = 0; i < this.explosions.length; i++) {
      const e = this.explosions[i];
      e.active = false;
      e.t = 0;
      e.flash.visible = false;
      e.ring.visible = false;
    }

    for (let i = 0; i < this._debLife.length; i++) {
      this._debLife[i] = 0;
      this.debrisMesh.setMatrixAt(i, _zeroMat);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    this._anyDebris = false;

    for (let i = 0; i < this._spkLife.length; i++) {
      this._spkLife[i] = 0;
      this._spkSize[i] = 0;
    }
    this._spkGeo.attributes.aSize.needsUpdate = true;
    this._anySparks = false;
  }

  dispose() {
    this.clear();
    if (this.group.parent) this.group.parent.remove(this.group);
    this._beamGeo.dispose();
    this.beamCore.material.dispose();
    this.beamOuter.material.dispose();
    this.beamAfterglow.material.dispose();
    this._quadGeo.dispose();
    this.muzzleFlash.material.dispose();
    for (let i = 0; i < this.explosions.length; i++) {
      this.explosions[i].flash.material.dispose();
      this.explosions[i].ring.material.dispose();
    }
    this._debGeo.dispose();
    this._debMat.dispose();
    this._spkGeo.dispose();
    this._spkMat.dispose();
  }
}
