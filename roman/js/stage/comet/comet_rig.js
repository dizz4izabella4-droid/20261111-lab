// comet_rig.js — Layer 3 (actor) for COLD WAKE (stage id: comet).
// The harvester rig hovering 140 m above vent J0: boxy iron/rust/brass hull, belly intake
// funnel, 4 surface anchors 300 m from J0, 4 cables of 20 instanced capsules with red lamps,
// 4 dorsal Turrets (hp 12) firing red bolts, and glowing blue-white core (visible after flip).
// Pose setters setFlip(t) and setBreakUp(t) are driven by comet_cine.js.

import { CONFIG, TIER } from './comet_config.js';
import { surfacePoint } from './comet_world.js';
import { Turret, BoltPool } from '../stage_foes.js';

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function mergeBoxList(THREE, specs) {
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const posAttr = unit.attributes.position;
  const nrmAttr = unit.attributes.normal;
  const idxAttr = unit.index;
  const vCount = posAttr.count;
  const iCount = idxAttr.count;
  const stride = CONFIG.math.three;

  const positions = new Float32Array(specs.length * vCount * stride);
  const normals = new Float32Array(specs.length * vCount * stride);
  const colors = new Float32Array(specs.length * vCount * stride);
  const indices = new Uint32Array(specs.length * iCount);
  const col = new THREE.Color();

  for (let s = 0; s < specs.length; s++) {
    const sp = specs[s];
    col.setHex(sp.c);
    const vOff = s * vCount;
    for (let i = 0; i < vCount; i++) {
      const o = (vOff + i) * stride;
      positions[o] = posAttr.getX(i) * sp.w + sp.x;
      positions[o + 1] = posAttr.getY(i) * sp.h + sp.y;
      positions[o + 2] = posAttr.getZ(i) * sp.d + sp.z;
      normals[o] = nrmAttr.getX(i);
      normals[o + 1] = nrmAttr.getY(i);
      normals[o + 2] = nrmAttr.getZ(i);
      colors[o] = col.r;
      colors[o + 1] = col.g;
      colors[o + 2] = col.b;
    }
    const iOff = s * iCount;
    for (let i = 0; i < iCount; i++) {
      indices[iOff + i] = idxAttr.getX(i) + vOff;
    }
  }
  unit.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, stride));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, stride));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, stride));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

export class CometRig {
  constructor(THREE, tier = TIER.pc, base = null, collider = null) {
    this.THREE = THREE;
    this.tier = tier || TIER.pc;
    this.base = base ? base.clone() : new THREE.Vector3();
    this.group = new THREE.Group();
    this.group.name = 'comet_rig_root';

    const rCfg = CONFIG.rig;
    const j0Dir = CONFIG.jets.dirs[rCfg.jetIndex];

    // Vent J0 position and surface normal
    this.vent = new THREE.Vector3();
    this.ventNormal = new THREE.Vector3();
    surfacePoint(j0Dir, this.vent, this.ventNormal);

    // Orthonormal surface basis: longAxis (+X), sideAxis (+Z), ventNormal (+Y)
    const refUp = Math.abs(this.ventNormal.y) < 0.5
      ? new THREE.Vector3(0, 1, 0)
      : new THREE.Vector3(1, 0, 0);
    this.longAxis = new THREE.Vector3().crossVectors(refUp, this.ventNormal).normalize();
    this.sideAxis = new THREE.Vector3().crossVectors(this.ventNormal, this.longAxis).normalize();

    // Base rig pose: hovering 140 m above J0 vent, belly (-Y) toward vent
    this.basePos = this.vent.clone().addScaledVector(this.ventNormal, rCfg.hoverHeight);
    this.baseQuat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(this.longAxis, this.ventNormal, this.sideAxis),
    );

    this.rigFrame = new THREE.Group();
    this.rigFrame.name = 'comet_rig_frame';
    this.rigFrame.position.copy(this.basePos);
    this.rigFrame.quaternion.copy(this.baseQuat);
    this.group.add(this.rigFrame);

    // Register moving collider box on rigFrame (design §8)
    this._colliderHandle = null;
    if (collider && typeof collider.addBox === 'function') {
      const half = new THREE.Vector3(rCfg.length * 0.5, rCfg.height * 0.5, rCfg.width * 0.5);
      this._colliderHandle = collider.addBox(new THREE.Vector3(0, 0, 0), half, this.rigFrame);
    }

    // 1. Merged hull + funnel geometry (1 draw call)
    const hullLen = rCfg.length;
    const hullH = rCfg.height;
    const hullW = rCfg.width;
    const halfL = hullLen * 0.5;
    const quarterL = halfL * 0.5;
    const halfH = hullH * 0.5;
    const halfW = hullW * 0.5;
    const fW = rCfg.funnelW;
    const fH = rCfg.funnelH;
    const fD = rCfg.funnelD;
    const fY = rCfg.funnelOffsetY;
    const wallT = CONFIG.math.ten;

    const hullSpecs = [
      // Main iron spine
      { w: hullLen, h: hullH, d: hullW, x: 0, y: 0, z: 0, c: rCfg.hullIron },
      // Rusted red side armour panels
      { w: hullLen * 0.5, h: hullH * 0.5, d: wallT, x: -quarterL * 0.5, y: 0, z: halfW, c: rCfg.hullRust },
      { w: hullLen * 0.5, h: hullH * 0.5, d: wallT, x: quarterL * 0.5, y: 0, z: -halfW, c: rCfg.hullRust },
      // Brass structural ribs
      { w: wallT * 2, h: hullH + wallT, d: hullW + wallT, x: -quarterL, y: 0, z: 0, c: rCfg.hullBrass },
      { w: wallT * 2, h: hullH + wallT, d: hullW + wallT, x: quarterL, y: 0, z: 0, c: rCfg.hullBrass },
      { w: wallT * 2, h: hullH + wallT, d: hullW + wallT, x: 0, y: 0, z: 0, c: rCfg.hullBrass },
      // Belly intake funnel (open-bottom box skirt facing -Y toward J0)
      { w: fW, h: fH, d: wallT, x: 0, y: fY, z: fD * 0.5, c: rCfg.funnelColor },
      { w: fW, h: fH, d: wallT, x: 0, y: fY, z: -fD * 0.5, c: rCfg.funnelColor },
      { w: wallT, h: fH, d: fD, x: fW * 0.5, y: fY, z: 0, c: rCfg.funnelColor },
      { w: wallT, h: fH, d: fD, x: -fW * 0.5, y: fY, z: 0, c: rCfg.funnelColor },
      // Brass funnel collar
      { w: fW + wallT, h: wallT, d: fD + wallT, x: 0, y: -halfH, z: 0, c: rCfg.hullBrass },
    ];

    this._hullGeo = mergeBoxList(THREE, hullSpecs);
    this._hullMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: rCfg.hullRoughness,
      metalness: rCfg.hullMetalness,
    });
    this.hullMesh = new THREE.Mesh(this._hullGeo, this._hullMat);
    this.hullMesh.name = 'comet_rig_hull';
    this.rigFrame.add(this.hullMesh);

    // 2. Intake core sphere inside funnel (visible only after flip)
    this._coreGeo = new THREE.SphereGeometry(rCfg.coreRadius, rCfg.coreSegs, rCfg.coreSegs);
    this._coreMat = new THREE.MeshBasicMaterial({ color: rCfg.coreColor, fog: false });
    this.coreMesh = new THREE.Mesh(this._coreGeo, this._coreMat);
    this.coreMesh.name = 'comet_rig_core';
    this.coreMesh.position.set(0, rCfg.coreOffsetY, 0);
    this.coreMesh.visible = false;
    this.rigFrame.add(this.coreMesh);

    this._coreHaloGeo = null;
    this._coreHaloMat = null;
    this.coreHaloMesh = null;
    if (this.tier.coreHalo) {
      this._coreHaloGeo = new THREE.SphereGeometry(rCfg.coreHaloRadius, rCfg.coreSegs, rCfg.coreSegs);
      this._coreHaloMat = new THREE.MeshBasicMaterial({
        color: rCfg.coreColor,
        transparent: true,
        opacity: rCfg.coreHaloOpacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      this.coreHaloMesh = new THREE.Mesh(this._coreHaloGeo, this._coreHaloMat);
      this.coreHaloMesh.position.copy(this.coreMesh.position);
      this.coreHaloMesh.visible = false;
      this.rigFrame.add(this.coreHaloMesh);
    }

    // 3. 4 surface anchors 300 m from J0 vent in 4 perpendicular directions
    this._anchors = [];
    const anchorSpecs = [];
    const tmpDir = new THREE.Vector3();
    const tmpPt = new THREE.Vector3();
    for (let i = 0; i < rCfg.cableCount; i++) {
      const ang = rCfg.anchorAngles[i];
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      tmpDir.copy(this.vent)
        .addScaledVector(this.longAxis, ca * rCfg.anchorDist)
        .addScaledVector(this.sideAxis, sa * rCfg.anchorDist);
      surfacePoint(tmpDir, tmpPt);
      const anchorPos = tmpPt.clone();
      this._anchors.push(anchorPos);
      anchorSpecs.push({
        w: rCfg.anchorSize,
        h: rCfg.anchorHeight,
        d: rCfg.anchorSize,
        x: anchorPos.x,
        y: anchorPos.y,
        z: anchorPos.z,
        c: rCfg.hullRust,
      });
    }
    this._anchorGeo = mergeBoxList(THREE, anchorSpecs);
    this.anchorMesh = new THREE.Mesh(this._anchorGeo, this._hullMat);
    this.anchorMesh.name = 'comet_rig_anchors';
    this.group.add(this.anchorMesh);

    // 4. 4 cables x 20 instanced capsules + red lamps along cables (C4 / §5)
    const totalCapsules = rCfg.cableCount * rCfg.capsulesPerCable;
    this._cableGeo = new THREE.CylinderGeometry(
      rCfg.capsuleRadius,
      rCfg.capsuleRadius,
      rCfg.capsuleLen,
      this.tier.cableRadialSegs,
      1,
    );
    this._cableMat = new THREE.MeshStandardMaterial({
      color: rCfg.cableColor,
      roughness: rCfg.cableRoughness,
      metalness: rCfg.cableMetalness,
      transparent: true,
      opacity: rCfg.cableFadeMaxOpacity,
    });
    this.cableInstMesh = new THREE.InstancedMesh(this._cableGeo, this._cableMat, totalCapsules);
    this.cableInstMesh.name = 'comet_rig_cables';
    this.cableInstMesh.frustumCulled = false;
    this.group.add(this.cableInstMesh);

    // Instanced red lamps along the cables (every 80 m -> ~5 per cable + 4 anchors)
    const lampsPerCable = Math.max(1, Math.floor((rCfg.capsulesPerCable * rCfg.capsuleLen) / rCfg.lampSpacing));
    this._lampsPerCable = lampsPerCable;
    const totalLamps = rCfg.cableCount * (lampsPerCable + 1);
    this._lampGeo = new THREE.BoxGeometry(rCfg.lampRadius, rCfg.lampRadius, rCfg.lampRadius);
    this._lampMat = new THREE.MeshBasicMaterial({ color: rCfg.lampColor, fog: false });
    this.lampInstMesh = new THREE.InstancedMesh(this._lampGeo, this._lampMat, totalLamps);
    this.lampInstMesh.name = 'comet_rig_lamps';
    this.lampInstMesh.frustumCulled = false;
    this.group.add(this.lampInstMesh);

    // Lightweight per-cable outline proxy meshes (visible only during ping outline)
    this._outlineProxyGeo = new THREE.CylinderGeometry(
      rCfg.capsuleRadius,
      rCfg.capsuleRadius,
      1,
      this.tier.cableRadialSegs,
      1,
    );
    this._outlineProxyMat = new THREE.MeshBasicMaterial({
      color: rCfg.cableColor,
      colorWrite: false,
      depthWrite: false,
    });

    // Build cable state records
    this.cables = [];
    for (let i = 0; i < rCfg.cableCount; i++) {
      const off = rCfg.cornerOffsets[i];
      const outlineMesh = new THREE.Mesh(this._outlineProxyGeo, this._outlineProxyMat);
      outlineMesh.visible = false;
      outlineMesh.name = `comet_cable_proxy_${i}`;
      this.group.add(outlineMesh);

      const capCenters = [];
      for (let k = 0; k < rCfg.capsulesPerCable; k++) {
        capCenters.push(new THREE.Vector3());
      }

      this.cables.push({
        index: i,
        hp: rCfg.cableHp,
        maxHp: rCfg.cableHp,
        cut: false,
        whipT: 0,
        cornerLocal: new THREE.Vector3(off[0], off[1], off[2]),
        startPos: new THREE.Vector3(),
        endPos: this._anchors[i].clone(),
        midPos: new THREE.Vector3(),
        capCenters,
        outlineMesh,
      });
    }

    // 5. 4 dorsal turrets (stage_foes Turret, hp 12) + BoltPool
    const tPositions = [];
    for (let i = 0; i < rCfg.turretCount; i++) {
      tPositions.push([rCfg.turretOffsetsX[i], rCfg.turretOffsetY, 0]);
    }
    this._turretGroup = new Turret(THREE, {
      positions: tPositions,
      base: this.base,
      pc: this.tier.pc,
    });
    if (!this.tier.turretEyes && this._turretGroup.eyeMesh) {
      this._turretGroup.eyeMesh.visible = false;
    }
    this.rigFrame.add(this._turretGroup.group);

    this.turrets = this._turretGroup.units;
    this._turretLocalRig = [];
    for (let i = 0; i < this.turrets.length; i++) {
      const u = this.turrets[i];
      u.hp = rCfg.turretHp;
      u.maxHp = rCfg.turretHp;
      u.r = rCfg.turretRadius;
      u.rin = false;
      this._turretLocalRig.push(new THREE.Vector3(rCfg.turretOffsetsX[i], rCfg.turretOffsetY, 0));
    }

    this.bolts = new BoltPool(THREE, { pc: this.tier.pc, max: this.tier.boltPool });
    this.group.add(this.bolts.mesh);

    // Readable state
    this.core = {
      open: false,
      hp: rCfg.coreHp,
      maxHp: rCfg.coreHp,
      alive: true,
      posLocal: new THREE.Vector3(),
      posWorld: new THREE.Vector3(),
      radius: rCfg.coreRadius,
    };

    this.turretsActive = false;
    this.cutCount = 0;
    this.allCablesCut = false;
    this.flipProgress = 0;
    this.flipped = false;
    this.breakupProgress = 0;
    this.destroyed = false;
    this._driftOffset = 0;
    this._flipPushOffset = 0;
    this._postFlipAngle = 0;
    this._outlineActive = false;

    // Preallocated scratch objects (zero per-frame allocation)
    this._m4 = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._qFlip = new THREE.Quaternion();
    this._qSpin = new THREE.Quaternion();
    this._s = new THREE.Vector3(1, 1, 1);
    this._zero = new THREE.Vector3(0, 0, 0);
    this._up = new THREE.Vector3(0, 1, 0);
    this._axisX = new THREE.Vector3(1, 0, 0);
    this._vA = new THREE.Vector3();
    this._vB = new THREE.Vector3();
    this._vDir = new THREE.Vector3();
    this._vMid = new THREE.Vector3();
    this._beamRes = { broken: 0, coreHit: false, cableCut: false, turretDown: false };

    this.rigFrame.updateMatrixWorld(true);
    this._syncTransforms(0);
  }

  get pos() {
    return this.rigFrame.position;
  }

  get aliveTurretCount() {
    return this._turretGroup.aliveCount;
  }

  setTurretsActive(on) {
    this.turretsActive = !!on;
  }

  setCableOutlineActive(on) {
    this._outlineActive = !!on;
    for (let i = 0; i < this.cables.length; i++) {
      this.cables[i].outlineMesh.visible = this._outlineActive && !this.cables[i].cut;
    }
  }

  getUncutCableOutlineMeshes(out) {
    out.length = 0;
    for (let i = 0; i < this.cables.length; i++) {
      if (!this.cables[i].cut) out.push(this.cables[i].outlineMesh);
    }
    return out;
  }

  /**
   * Pose setter for comet_cine.js: smoothstep 180 deg tumble about long axis + outward push.
   */
  setFlip(t) {
    const k = clamp01(t);
    this.flipProgress = k;
    const rCfg = CONFIG.rig;
    const s = k * k * (CONFIG.math.smoothA - CONFIG.math.smoothB * k);
    const angle = s * CONFIG.math.halfTurnRad;
    this._flipPushOffset = rCfg.flipPushSpeed * rCfg.flipDuration * k;

    this._qFlip.setFromAxisAngle(this._axisX, angle);
    this.rigFrame.quaternion.copy(this.baseQuat).multiply(this._qFlip);
    this.rigFrame.position.copy(this.basePos).addScaledVector(
      this.ventNormal,
      this._driftOffset + this._flipPushOffset,
    );
    this.rigFrame.updateMatrixWorld(true);

    if (k >= 1 && !this.flipped) {
      this.flipped = true;
      this.core.open = true;
      this.coreMesh.visible = this.core.alive;
      if (this.coreHaloMesh) this.coreHaloMesh.visible = this.core.alive;
    }
    this._syncTransforms(0);
  }

  /**
   * Pose setter for comet_cine.js: rig breaks apart over 6 s after core_hit.
   */
  setBreakUp(t) {
    const k = clamp01(t);
    this.breakupProgress = k;
    const s = 1 - k;
    this.hullMesh.scale.set(s, s, s);
    this.hullMesh.rotation.x = k * CONFIG.math.halfTurnRad;
    this.hullMesh.rotation.z = k * CONFIG.math.quarterTurnRad;
    this.coreMesh.visible = false;
    if (this.coreHaloMesh) this.coreHaloMesh.visible = false;

    if (k >= 1 && !this.destroyed) {
      this.destroyed = true;
      this.rigFrame.visible = false;
      if (this._colliderHandle) this._colliderHandle.setEnabled(false);
      for (let i = 0; i < this.turrets.length; i++) {
        if (this.turrets[i].alive) this._turretGroup.kill(this.turrets[i]);
      }
    }
  }

  /**
   * Instantly cut `count` cables (used by dev jump(4) to start with 3 cables cut).
   */
  forceCutCables(count) {
    const n = Math.min(this.cables.length, Math.max(0, count | 0));
    for (let i = 0; i < n; i++) {
      if (!this.cables[i].cut) {
        this.cables[i].hp = 0;
        this.cables[i].cut = true;
        this.cables[i].whipT = CONFIG.rig.cableWhipDuration;
        this.cables[i].outlineMesh.visible = false;
        this.cutCount++;
      }
    }
    this.allCablesCut = this.cutCount >= this.cables.length;
    this._syncTransforms(0);
  }

  hitCable(index, dmg) {
    const c = this.cables[index];
    if (!c || c.cut) return false;
    c.hp -= dmg;
    if (c.hp <= 0) {
      c.hp = 0;
      c.cut = true;
      c.whipT = 0;
      c.outlineMesh.visible = false;
      this.cutCount++;
      if (this.cutCount >= this.cables.length) {
        this.allCablesCut = true;
      }
      return true;
    }
    return false;
  }

  hitCore(dmg, isThick) {
    if (!isThick || !this.core.open || !this.core.alive) return false;
    this.core.hp -= dmg;
    if (this.core.hp <= 0) {
      this.core.hp = 0;
      this.core.alive = false;
      this.coreMesh.visible = false;
      if (this.coreHaloMesh) this.coreHaloMesh.visible = false;
      return true;
    }
    return false;
  }

  hitTurret(unit, dmg) {
    if (!unit || !unit.alive) return false;
    unit.hp -= dmg;
    if (unit.hp <= 0) {
      this._turretGroup.kill(unit);
      return true;
    }
    return false;
  }

  /**
   * Test beam (P + D * s, 0 <= s <= L, radius R) against core (thick only, after flip),
   * cable capsules (any beam), and turrets. Zero allocation.
   */
  beamTest(P, D, L, R, thin) {
    const rCfg = CONFIG.rig;
    const res = this._beamRes;
    res.broken = 0;
    res.coreHit = false;
    res.cableCut = false;
    res.turretDown = false;

    const beamR = R || CONFIG.collide.beamDefaultR;

    // 1. Core (thick laser only, after flip)
    if (!thin && this.core.open && this.core.alive) {
      const cp = this.core.posLocal;
      const dx = cp.x - P.x;
      const dy = cp.y - P.y;
      const dz = cp.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s >= -this.core.radius && s <= L + this.core.radius) {
        const cs = s < 0 ? 0 : (s > L ? L : s);
        const px = P.x + D.x * cs - cp.x;
        const py = P.y + D.y * cs - cp.y;
        const pz = P.z + D.z * cs - cp.z;
        const rr = this.core.radius + beamR;
        if (px * px + py * py + pz * pz <= rr * rr) {
          if (this.hitCore(rCfg.coreHp, true)) {
            res.coreHit = true;
            res.broken++;
          }
        }
      }
    }

    // 2. Cable capsules (any beam: thin = -1 hp per hit frame, thick = -4 hp)
    const cableDmg = thin ? rCfg.thinBeamCableDmg : rCfg.thickBeamCableDmg;
    const capHitR = rCfg.capsuleRadius + beamR;
    const capHitR2 = capHitR * capHitR;

    for (let c = 0; c < this.cables.length; c++) {
      const cable = this.cables[c];
      if (cable.cut) continue;
      let hitThisCable = false;
      const caps = cable.capCenters;
      for (let k = 0; k < caps.length; k++) {
        const cp = caps[k];
        const dx = cp.x - P.x;
        const dy = cp.y - P.y;
        const dz = cp.z - P.z;
        const s = dx * D.x + dy * D.y + dz * D.z;
        if (s < -capHitR || s > L + capHitR) continue;
        const cs = s < 0 ? 0 : (s > L ? L : s);
        const px = P.x + D.x * cs - cp.x;
        const py = P.y + D.y * cs - cp.y;
        const pz = P.z + D.z * cs - cp.z;
        if (px * px + py * py + pz * pz <= capHitR2) {
          hitThisCable = true;
          break;
        }
      }
      if (hitThisCable) {
        if (this.hitCable(c, cableDmg)) {
          res.cableCut = true;
          res.broken++;
        }
      }
    }

    // 3. Dorsal turrets
    const turretDmg = thin ? rCfg.thinBeamTurretDmg : rCfg.thickBeamTurretDmg;
    for (let i = 0; i < this.turrets.length; i++) {
      const u = this.turrets[i];
      if (!u.alive) continue;
      const tp = u.localPos;
      const dx = tp.x - P.x;
      const dy = tp.y - P.y;
      const dz = tp.z - P.z;
      const s = dx * D.x + dy * D.y + dz * D.z;
      if (s < -u.r || s > L + u.r) continue;
      const cs = s < 0 ? 0 : (s > L ? L : s);
      const px = P.x + D.x * cs - tp.x;
      const py = P.y + D.y * cs - tp.y;
      const pz = P.z + D.z * cs - tp.z;
      const rr = u.r + beamR;
      if (px * px + py * py + pz * pz <= rr * rr) {
        if (this.hitTurret(u, turretDmg)) {
          res.turretDown = true;
          res.broken++;
        }
      }
    }

    return res;
  }

  _syncTransforms(dt) {
    const rCfg = CONFIG.rig;

    // Update core world & stage-local positions
    this.core.posLocal.copy(this.coreMesh.position).applyMatrix4(this.rigFrame.matrixWorld);
    this.core.posWorld.copy(this.core.posLocal).add(this.base);

    // Update turret stage-local & world positions
    for (let i = 0; i < this.turrets.length; i++) {
      const u = this.turrets[i];
      u.localPos.copy(this._turretLocalRig[i]).applyMatrix4(this.rigFrame.matrixWorld);
      u.pos.copy(u.localPos).add(this.base);
    }

    // Update 4 cables x 20 capsules and red lamps
    let capSlot = 0;
    let lampSlot = 0;
    const capCount = rCfg.capsulesPerCable;
    const lampsPer = this._lampsPerCable;

    for (let c = 0; c < this.cables.length; c++) {
      const cable = this.cables[c];
      cable.startPos.copy(cable.cornerLocal).applyMatrix4(this.rigFrame.matrixWorld);
      cable.midPos.addVectors(cable.startPos, cable.endPos).multiplyScalar(0.5);

      if (cable.cut && dt > 0 && cable.whipT < rCfg.cableWhipDuration) {
        cable.whipT += dt;
      }

      const whipFrac = cable.cut ? clamp01(cable.whipT / rCfg.cableWhipDuration) : 0;
      const hideCut = cable.cut && whipFrac >= 1;

      this._vDir.subVectors(cable.endPos, cable.startPos);
      const fullLen = this._vDir.length() || 1;
      this._vDir.divideScalar(fullLen);
      this._q.setFromUnitVectors(this._up, this._vDir);

      // Update outline proxy cylinder
      cable.outlineMesh.position.copy(cable.midPos);
      cable.outlineMesh.quaternion.copy(this._q);
      cable.outlineMesh.scale.set(1, fullLen, 1);

      const segLen = fullLen / capCount;
      const sy = segLen / rCfg.capsuleLen;

      for (let k = 0; k < capCount; k++) {
        const frac = (k + 0.5) / capCount;
        const cp = cable.capCenters[k];
        if (hideCut) {
          this._m4.compose(cable.endPos, this._q, this._zero);
        } else {
          let tPos = frac;
          if (cable.cut) {
            // Both halves whip back toward rig corner and anchor
            const half = frac < 0.5;
            tPos = half ? frac * (1 - whipFrac) : 1 - (1 - frac) * (1 - whipFrac);
          }
          cp.lerpVectors(cable.startPos, cable.endPos, tPos);
          this._s.set(1, sy, 1);
          this._m4.compose(cp, this._q, this._s);
        }
        this.cableInstMesh.setMatrixAt(capSlot++, this._m4);
      }

      // Red lamps along cable + 1 on anchor
      for (let l = 0; l < lampsPer; l++) {
        if (cable.cut) {
          this._m4.compose(cable.endPos, this._q, this._zero);
        } else {
          const lf = (l + 1) / (lampsPer + 1);
          this._vMid.lerpVectors(cable.startPos, cable.endPos, lf);
          this._s.set(1, 1, 1);
          this._m4.compose(this._vMid, this._q, this._s);
        }
        this.lampInstMesh.setMatrixAt(lampSlot++, this._m4);
      }
      // Anchor lamp
      this._vA.copy(cable.endPos).addScaledVector(this.ventNormal, rCfg.anchorHeight * 0.5);
      this._s.set(1, 1, 1);
      this._m4.compose(this._vA, this._q, this._s);
      this.lampInstMesh.setMatrixAt(lampSlot++, this._m4);
    }

    this.cableInstMesh.instanceMatrix.needsUpdate = true;
    this.lampInstMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, playerLocal, playerVel, onHitPlayer) {
    if (this.destroyed) {
      this.bolts.update(dt, playerLocal, null, onHitPlayer);
      return;
    }

    const rCfg = CONFIG.rig;

    // Drift away at 2 m/s after all 4 cables are cut (before flip), or drift & slowly spin after flip
    if (dt > 0) {
      if (this.allCablesCut && this.flipProgress <= 0) {
        this._driftOffset += rCfg.driftSpeed * dt;
        this.rigFrame.position.copy(this.basePos).addScaledVector(this.ventNormal, this._driftOffset);
        this.rigFrame.updateMatrixWorld(true);
      } else if (this.flipped && this.breakupProgress <= 0) {
        this._driftOffset += rCfg.flipPostDrift * dt;
        this._postFlipAngle += rCfg.flipPostSpin * dt;
        this._qFlip.setFromAxisAngle(this._axisX, CONFIG.math.halfTurnRad + this._postFlipAngle);
        this.rigFrame.quaternion.copy(this.baseQuat).multiply(this._qFlip);
        this.rigFrame.position.copy(this.basePos).addScaledVector(
          this.ventNormal,
          this._driftOffset + this._flipPushOffset,
        );
        this.rigFrame.updateMatrixWorld(true);
      }
    }

    this._syncTransforms(dt);

    // Cable visibility in fog: full strength within 300 m or during ping outline
    if (playerLocal) {
      let minD = Infinity;
      for (let i = 0; i < this.cables.length; i++) {
        if (this.cables[i].cut) continue;
        const d = playerLocal.distanceTo(this.cables[i].midPos);
        if (d < minD) minD = d;
      }
      if (this._outlineActive) {
        this._cableMat.opacity = rCfg.cableFadeMaxOpacity;
      } else {
        const k = clamp01(1 - (minD - rCfg.cableVisibleDist) / rCfg.cableVisibleDist);
        this._cableMat.opacity = rCfg.cableFadeMinOpacity
          + (rCfg.cableFadeMaxOpacity - rCfg.cableFadeMinOpacity) * k;
      }
    }

    // Active dorsal turrets fire red bolts (0 damage, shake only per Prohibition 6)
    if (this.turretsActive && playerLocal && dt > 0) {
      const range2 = rCfg.turretRange * rCfg.turretRange;
      for (let i = 0; i < this.turrets.length; i++) {
        const u = this.turrets[i];
        if (!u.alive) continue;
        if (u.cd > 0) u.cd -= dt;
        const ax = playerLocal.x + (playerVel ? playerVel.x * rCfg.turretLeadT : 0);
        const ay = playerLocal.y + (playerVel ? playerVel.y * rCfg.turretLeadT : 0);
        const az = playerLocal.z + (playerVel ? playerVel.z * rCfg.turretLeadT : 0);
        const dx = ax - u.localPos.x;
        const dy = ay - u.localPos.y;
        const dz = az - u.localPos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > range2 || d2 < rCfg.turretRadius) continue;
        if (u.cd <= 0) {
          const d = Math.sqrt(d2) || 1;
          const inv = 1 / d;
          const ox = u.localPos.x + dx * inv * u.r;
          const oy = u.localPos.y + dy * inv * u.r;
          const oz = u.localPos.z + dz * inv * u.r;
          this.bolts.fire(
            ox, oy, oz,
            dx * inv * rCfg.turretBoltSpeed,
            dy * inv * rCfg.turretBoltSpeed,
            dz * inv * rCfg.turretBoltSpeed,
            0,
            rCfg.turretBoltLife,
          );
          u.cd = rCfg.turretFireEvery;
        }
      }
    }

    this.bolts.update(dt, playerLocal, null, onHitPlayer);
  }

  dispose() {
    if (this._colliderHandle) this._colliderHandle.remove();
    this._hullGeo.dispose();
    this._hullMat.dispose();
    this._coreGeo.dispose();
    this._coreMat.dispose();
    if (this._coreHaloGeo) this._coreHaloGeo.dispose();
    if (this._coreHaloMat) this._coreHaloMat.dispose();
    this._anchorGeo.dispose();
    this._cableGeo.dispose();
    this._cableMat.dispose();
    this._lampGeo.dispose();
    this._lampMat.dispose();
    this._outlineProxyGeo.dispose();
    this._outlineProxyMat.dispose();
    this._turretGroup.dispose();
    this.bolts.dispose();
  }
}
