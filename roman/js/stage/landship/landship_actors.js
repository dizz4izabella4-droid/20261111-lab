// Landship stage actors: ship targets (turrets, covers, hubs, valves, core),
// moving collision, swarms, enemy squads, bolts, beam hit tests, and support surfaces.
// Layer 3 (actors): imports only config, world shape, actor modules, and stage kit.
// Does NOT know phases or radio lines (never calls ctx.say).

import { BoltPool, SwarmGroup } from '../stage_foes.js';
import { Burst } from '../stage_fx.js';
import { DRIVES } from './landship_actors_ship.js';
import { rayBoxT, StageEnemyPool } from './landship_actors_enemies.js';
import { CONFIG, TIER } from './landship_config.js';
import { DECK_Y_ABOVE, pathH, SHIP_X0, SHIP_X1, V0 } from './landship_world_shape.js';

const DEG = Math.PI / 180;
const S = CONFIG.ship;
const A = CONFIG.actors;
const F = CONFIG.flow;
const TU = A.turret;
const BM = A.beam;
const CV = A.cover;
const HB = A.hub;
const VL = A.valve;
const CR = A.core;
const SW = A.swarm;
const EN = A.enemy;
const COL = A.colors;

const TURRET_RANGE2 = TU.range * TU.range;

export class LandshipActors {
  constructor(THREE, opts = {}) {
    this.THREE = THREE;
    this.ship = opts.ship;
    this.pc = opts.pc !== undefined ? !!opts.pc : true;
    this.tier = this.pc ? TIER.pc : TIER.phone;
    this.base = opts.base || new THREE.Vector3();
    this.stageScene = opts.stageScene || null;
    this._onShipStep = opts.onShipStep || null;
    this._onHitPlayer = opts.onHitPlayer || null;
    this._onExplode = opts.onExplode || null;
    this._onShake = opts.onShake || null;

    // Ship kinematics & counters (readable state)
    this.shipX = SHIP_X0;
    this.shipY = pathH(SHIP_X0) + DECK_Y_ABOVE;
    this.v = V0;
    this.hubsLost = 0;
    this.turretsDown = 0;
    this.valvesDown = 0;
    this.breakupSplit = false;
    this.coreLockable = false;

    this._lurchTimer = 0;
    this._hangarDoorTimer = [0, 0];
    this._hatchT = 0;

    // Pre-allocated event queue (primitive strings only, zero allocation)
    this.events = [];

    // Ship collision boxes in stage-local metres (shifted in place by mover)
    this.shipBoxes = this.ship.boxes.map((b) => [
      b[0] + this.shipX, b[1] + this.shipY, b[2],
      b[3] + this.shipX, b[4] + this.shipY, b[5],
    ]);
    if (typeof opts.createMover === 'function') {
      this.mover = opts.createMover('ship', this.shipBoxes);
    } else {
      this.mover = {
        move: (dx, dy, dz) => {
          for (let i = 0; i < this.shipBoxes.length; i++) {
            const b = this.shipBoxes[i];
            b[0] += dx; b[3] += dx;
            b[1] += dy; b[4] += dy;
            b[2] += dz; b[5] += dz;
          }
        },
      };
    }
    this.ship.group.position.set(this.shipX, this.shipY, 0);

    // Pre-allocated burst FX & bolt pool
    this._ownsBurst = !opts.burst;
    this.burst = opts.burst || new Burst(THREE, { pc: this.pc, max: this.tier.burstMax });
    if (this._ownsBurst && this.stageScene) this.stageScene.add(this.burst.mesh);

    this.bolts = new BoltPool(THREE, { pc: this.pc, max: this.tier.boltMax });
    if (this.stageScene) this.stageScene.add(this.bolts.mesh);

    // Pre-allocated targets: 8 turrets, 4 covers, 4 hubs, 3 valves, 1 core
    this.turrets = this.ship.turrets.map((tm, i) => ({
      id: `turret_${i}`,
      kind: 'turret',
      index: i,
      model: tm,
      localPos: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      r: TU.r,
      hp: tm.hp,
      maxHp: tm.hp,
      alive: true,
      stage: true,
      rin: false,
      cd: TU.interval * (TU.cdBase + (i % TU.cdMod) * TU.cdStep),
    }));

    this.covers = this.ship.covers.map((cm, i) => ({
      id: `cover_${i}`,
      kind: 'cover',
      index: i,
      trackIndex: cm.trackIndex,
      model: cm,
      localPos: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      r: CV.r,
      hp: cm.hp,
      maxHp: cm.hp,
      alive: true,
      stage: true,
      rin: false,
    }));

    this.hubs = this.ship.hubs.map((hm, i) => ({
      id: `hub_${i}`,
      kind: 'hub',
      index: i,
      trackIndex: hm.trackIndex,
      model: hm,
      localPos: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      r: HB.r,
      hp: hm.hp,
      maxHp: hm.hp,
      alive: true,
      exposed: false,
      rinDelay: 0,
      stage: true,
      rin: true,
    }));

    this.valves = this.ship.valves.map((vm, i) => ({
      id: `valve_${i}`,
      kind: 'valve',
      index: i,
      stackIndex: vm.stackIndex,
      model: vm,
      localPos: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      r: VL.r,
      hp: vm.hp,
      maxHp: vm.hp,
      alive: true,
      stage: true,
      rin: false,
    }));

    this.core = {
      id: 'bow_core',
      kind: 'core',
      model: this.ship.core,
      localPos: new THREE.Vector3(),
      pos: new THREE.Vector3(),
      r: CR.r,
      hp: this.ship.core.hp,
      maxHp: this.ship.core.hp,
      alive: true,
      stage: true,
      rin: false,
    };

    // Pre-allocated hangar swarm pools (4 groups of 6, inactive at start)
    this.swarms = [];
    for (let g = 0; g < SW.poolGroups; g++) {
      const sg = new SwarmGroup(THREE, {
        count: SW.countPerGroup,
        base: this.base,
        fogU: opts.fogU,
        pc: this.pc,
        center: new THREE.Vector3(this.shipX, this.shipY + SW.spawnCenterY, 0),
        spread: SW.spread,
      });
      for (let k = 0; k < sg.units.length; k++) {
        sg.units[k].alive = false;
        sg.units[k].hp = 0;
      }
      sg._syncMatrices();
      sg.group.visible = false;
      if (this.stageScene) this.stageScene.add(sg.group);
      this.swarms.push(sg);
    }

    // Pre-allocated enemy humanoid squads (2 squads of 3 + 2 deck units)
    this.enemyPool = new StageEnemyPool(THREE, this.base, this.stageScene, opts.fogU, this.pc);

    // Pre-allocated target arrays (rebuilt in place with zero allocation)
    this._foes = [];
    this._rinFoes = [];
    this._foesDirty = true;

    this.syncTargets();
    this.rebuildTargetLists();
  }

  get foes() {
    if (this._foesDirty) this.rebuildTargetLists();
    return this._foes;
  }

  get rinFoes() {
    if (this._foesDirty) this.rebuildTargetLists();
    return this._rinFoes;
  }

  setCoreLockable(flag) {
    const next = !!flag;
    if (this.coreLockable !== next) {
      this.coreLockable = next;
      this._foesDirty = true;
    }
  }

  markSplit() {
    this.breakupSplit = true;
  }

  resetHatch() {
    this._hatchT = 0;
  }

  syncTargets() {
    const sx = this.shipX;
    const sy = this.shipY;
    const b = this.base;

    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      const c = t.model.center;
      t.localPos.set(sx + c.x, sy + c.y, c.z);
      t.pos.set(t.localPos.x + b.x, t.localPos.y + b.y, t.localPos.z + b.z);
    }
    for (let i = 0; i < this.covers.length; i++) {
      const cv = this.covers[i];
      const c = cv.model.center;
      cv.localPos.set(sx + c.x, sy + c.y, c.z);
      cv.pos.set(cv.localPos.x + b.x, cv.localPos.y + b.y, cv.localPos.z + b.z);
    }
    for (let i = 0; i < this.hubs.length; i++) {
      const h = this.hubs[i];
      const c = h.model.center;
      h.localPos.set(sx + c.x, sy + c.y, c.z);
      h.pos.set(h.localPos.x + b.x, h.localPos.y + b.y, h.localPos.z + b.z);
    }
    for (let i = 0; i < this.valves.length; i++) {
      const v = this.valves[i];
      const c = v.model.center;
      v.localPos.set(sx + c.x, sy + c.y, c.z);
      v.pos.set(v.localPos.x + b.x, v.localPos.y + b.y, v.localPos.z + b.z);
    }
    const cc = this.core.model.center;
    this.core.localPos.set(sx + cc.x, sy + cc.y, cc.z);
    this.core.pos.set(this.core.localPos.x + b.x, this.core.localPos.y + b.y, this.core.localPos.z + b.z);
  }

  rebuildTargetLists() {
    this._foesDirty = false;
    const foes = this._foes;
    const rin = this._rinFoes;
    foes.length = 0;
    rin.length = 0;

    for (let g = 0; g < this.swarms.length; g++) {
      const units = this.swarms[g].units;
      for (let k = 0; k < units.length; k++) {
        const u = units[k];
        if (u.alive) {
          foes.push(u);
          rin.push(u);
        }
      }
    }

    const eUnits = this.enemyPool.units;
    for (let i = 0; i < eUnits.length; i++) {
      const u = eUnits[i];
      if (u.alive) {
        foes.push(u);
        rin.push(u);
      }
    }

    for (let i = 0; i < this.turrets.length; i++) {
      if (this.turrets[i].alive) foes.push(this.turrets[i]);
    }

    for (let i = 0; i < this.covers.length; i++) {
      if (this.covers[i].alive) foes.push(this.covers[i]);
      const h = this.hubs[i];
      if (h.alive && h.exposed) {
        foes.push(h);
        rin.push(h);
      }
    }

    for (let i = 0; i < this.valves.length; i++) {
      if (this.valves[i].alive) foes.push(this.valves[i]);
    }

    if (this.coreLockable && this.core.alive) {
      foes.push(this.core);
    }
  }

  _emitExplode(pos, size, tint) {
    if (this._onExplode) this._onExplode(pos, size, tint);
  }

  _emitShake(k) {
    if (this._onShake) this._onShake(k);
  }

  _onCoverBroken(c) {
    if (!c.alive) return;
    c.alive = false;
    c.hp = 0;
    c.model.mesh.visible = false;
    this.burst.emit(c.localPos, 'fire', this.tier.burstCoverFire, CV.burstLife);
    this._emitExplode(c.localPos, CV.explodeSize, COL.explodeOrange);

    const h = this.hubs[c.index];
    if (h && h.alive) {
      h.exposed = true;
      h.rinDelay = CV.rinDelayMin + Math.random() * CV.rinDelaySpan;
      this.events.push('hub_exposed');
    }
    this.events.push('cover_broken');
    this._foesDirty = true;
  }

  destroyHub(h, byRin = false) {
    if (!h || !h.alive) return false;
    h.alive = false;
    h.hp = 0;
    h.model.mesh.visible = false;
    this.hubsLost++;

    this.ship.setTrack(DRIVES[h.index], 'stopped');
    if (this.hubsLost >= F.p2HubTarget) {
      for (let i = 0; i < S.idlers.length; i++) {
        this.ship.setTrack(S.idlers[i], 'stopped');
      }
    }

    this._lurchTimer = HB.lurchDur;
    this.burst.emit(h.localPos, 'dust', this.tier.burstHubDust, HB.dustLife);
    this.burst.emit(h.localPos, 'fire', this.tier.burstHubFire, HB.fireLife);
    this._emitExplode(h.localPos, HB.explodeSize, COL.explodeOrange);
    this._emitShake(HB.shake);

    this.events.push(byRin ? 'hub_destroyed_rin' : 'hub_destroyed_player');
    this._foesDirty = true;
    return true;
  }

  _onTurretDestroyed(t) {
    if (!t.alive) return;
    t.alive = false;
    t.hp = 0;
    t.model.group.visible = false;
    this.turretsDown++;
    this.burst.emit(t.localPos, 'fire', this.tier.burstTurretFire, TU.burstLife);
    this._emitExplode(t.localPos, TU.explodeSize, COL.explodeTurret);
    this.events.push('turret_destroyed');
    this._foesDirty = true;
  }

  _onValveDestroyed(v) {
    if (!v.alive) return;
    v.alive = false;
    v.hp = 0;
    this.valvesDown++;
    this.ship.setStack(v.stackIndex, 'down');
    this.burst.emit(v.localPos, 'steam', this.tier.burstValveSteam, VL.steamLife);
    this._emitExplode(v.localPos, VL.explodeSize, COL.explodeOrange);
    this.events.push('valve_destroyed');
    this._foesDirty = true;
  }

  _onCoreDestroyed() {
    if (!this.core.alive) return;
    this.core.alive = false;
    this.core.hp = 0;
    this.core.model.mesh.visible = false;
    this.burst.emit(this.core.localPos, 'fire', this.tier.burstCoreFire, CR.fireLife);
    this._emitExplode(this.core.localPos, CR.explodeSize, COL.explodeOrange);
    this._emitShake(CR.shake);
    this.events.push('core_destroyed');
    this._foesDirty = true;
  }

  kill(t, byRin = false) {
    if (!t || !t.alive) return false;
    if (t.kind === 'swarm') {
      for (let g = 0; g < this.swarms.length; g++) {
        if (this.swarms[g].units.indexOf(t) >= 0) {
          this.swarms[g].kill(t);
          this._emitExplode(t.localPos, SW.explodeSize, COL.explodeFoe);
          this._foesDirty = true;
          return true;
        }
      }
      return false;
    }
    if (t.kind === 'enemy') {
      this.enemyPool.kill(t);
      this._emitExplode(t.localPos, EN.explodeSize, COL.explodeFoe);
      this._foesDirty = true;
      return true;
    }
    if (t.kind === 'turret') {
      this._onTurretDestroyed(t);
      return true;
    }
    if (t.kind === 'cover') {
      this._onCoverBroken(t);
      return true;
    }
    if (t.kind === 'hub') {
      return this.destroyHub(t, byRin);
    }
    if (t.kind === 'valve') {
      this._onValveDestroyed(t);
      return true;
    }
    if (t.kind === 'core') {
      this._onCoreDestroyed();
      return true;
    }
    return false;
  }

  /**
   * Deck / turret / stack support surface query in stage-local metres.
   */
  groundAt(lx, lz, ly) {
    if (this.breakupSplit) return null;
    const sx = lx - this.shipX;
    const sy = ly - this.shipY;
    const sz = lz;
    if (Math.abs(sx) > S.halfLen || Math.abs(sz) > S.halfBeam) return null;

    const deckTop = sx <= S.flatDeckEndX ? 0 : -S.bowSlopeDrop * ((sx - S.flatDeckEndX) / S.bowSlopeLen);
    if (sy < deckTop - S.groundMargin) return null;

    let best = deckTop;
    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      if (!t.alive) continue;
      const b = t.model.box;
      if (sx >= b[0] && sx <= b[3] && sz >= b[2] && sz <= b[5] && sy >= b[4] - S.groundMargin && b[4] > best) {
        best = b[4];
      }
    }
    for (let i = 0; i < this.ship.stacks.length; i++) {
      const b = this.ship.stacks[i].box;
      if (sx >= b[0] && sx <= b[3] && sz >= b[2] && sz <= b[5] && sy >= b[4] - S.groundMargin && b[4] > best) {
        best = b[4];
      }
    }
    return this.shipY + best;
  }

  /**
   * Stage-local ray test against turrets, covers, hubs, valves (with recess block),
   * stacks (thick only), and bow core.
   */
  beam(P, D, L, R, thin, lastDt) {
    if (!P || !D || L <= 0) return 0;
    const ox = P.x - this.shipX;
    const oy = P.y - this.shipY;
    const oz = P.z;
    const dx = D.x, dy = D.y, dz = D.z;
    const dmg = thin ? BM.thinDps * lastDt : Infinity;
    const pad = thin ? Math.min(R || 0, BM.thinPadMax) : Math.max(R || 0, BM.thickPadMin);
    let kills = 0;

    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      if (!t.alive) continue;
      if (rayBoxT(ox, oy, oz, dx, dy, dz, L, t.model.box, pad) >= 0) {
        t.hp -= dmg;
        if (t.hp <= 0) {
          this._onTurretDestroyed(t);
          kills++;
        }
      }
    }

    for (let i = 0; i < this.covers.length; i++) {
      const c = this.covers[i];
      if (c.alive) {
        if (rayBoxT(ox, oy, oz, dx, dy, dz, L, c.model.box, pad) >= 0) {
          c.hp -= dmg;
          if (c.hp <= 0) {
            this._onCoverBroken(c);
            kills++;
          }
        }
      } else {
        const h = this.hubs[i];
        if (h.alive && h.exposed && rayBoxT(ox, oy, oz, dx, dy, dz, L, h.model.box, pad) >= 0) {
          h.hp -= dmg;
          if (h.hp <= 0) {
            this.destroyHub(h, false);
            kills++;
          }
        }
      }
    }

    for (let i = 0; i < this.valves.length; i++) {
      const v = this.valves[i];
      if (!v.alive) continue;

      if (!thin && rayBoxT(ox, oy, oz, dx, dy, dz, L, this.ship.stacks[v.stackIndex].box, pad) >= 0) {
        this._onValveDestroyed(v);
        kills++;
        continue;
      }

      const tv = rayBoxT(ox, oy, oz, dx, dy, dz, L, v.model.box, thin ? BM.valvePadThin : BM.valvePadThick);
      if (tv >= 0) {
        const rBoxes = v.model.recessBoxes;
        let blocked = false;
        for (let k = 0; k < rBoxes.length; k++) {
          const tr = rayBoxT(ox, oy, oz, dx, dy, dz, tv, rBoxes[k], 0);
          if (tr >= 0 && tr < tv) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          v.hp -= dmg;
          if (v.hp <= 0) {
            this._onValveDestroyed(v);
            kills++;
          }
        }
      }
    }

    if (this.coreLockable && this.core.alive) {
      if (rayBoxT(ox, oy, oz, dx, dy, dz, L, this.core.model.box, pad) >= 0) {
        this.core.hp -= dmg;
        if (this.core.hp <= 0) {
          this._onCoreDestroyed();
          kills++;
        }
      }
    }

    return kills;
  }

  countActiveSwarms() {
    let n = 0;
    for (let g = 0; g < this.swarms.length; g++) {
      if (this.swarms[g].aliveCount > 0) n++;
    }
    return n;
  }

  releaseSwarm(sideIdx) {
    let slot = null;
    for (let g = 0; g < this.swarms.length; g++) {
      if (this.swarms[g].aliveCount === 0) { slot = this.swarms[g]; break; }
    }
    if (!slot) return false;

    this._hangarDoorTimer[sideIdx] = F.hangarDoorTotal;
    const hd = this.ship.hangarDoors[sideIdx];
    const baseX = this.shipX + hd.spawnPos.x;
    const baseY = this.shipY + hd.spawnPos.y;
    const baseZ = hd.spawnPos.z;
    slot.group.visible = true;
    for (let k = 0; k < slot.units.length; k++) {
      const u = slot.units[k];
      u.alive = true;
      u.hp = u.maxHp;
      u.localPos.set(baseX + (k - SW.spacingHalfCount) * SW.spacingX, baseY + (k % 2) * SW.spacingY, baseZ + hd.side * SW.sideOffset);
      u.pos.copy(u.localPos).add(this.base);
      u.vel.set(this.v + SW.launchVelXAdd, SW.launchVelY, hd.side * SW.launchVelZ);
      u.ramCd = 0;
    }
    slot._syncMatrices();
    this._foesDirty = true;
    this.events.push('swarm_released');
    return true;
  }

  launchCatapultSquad() {
    if (this.enemyPool.activeSquadCount() >= EN.squadCount) return false;
    const cp = EN.catapultPos;
    if (this.enemyPool.launchSquad(this.shipX + cp[0], this.shipY + cp[1], cp[2], this.v + EN.launchSpeedAdd)) {
      this._foesDirty = true;
      this.events.push('squad_launched');
      return true;
    }
    return false;
  }

  spawnDeckUnits() {
    this.enemyPool.spawnDeckUnits(this.shipX, this.shipY);
    this._foesDirty = true;
  }

  stepShip(dt) {
    if (this.valvesDown >= F.p3ValveTarget) {
      if (this.v > 0) {
        this.v = Math.max(0, this.v - (V0 * F.speedMinFactor / F.stopDecelDur) * dt);
      }
    } else {
      this.v = V0 * (this.hubsLost < F.p2HubTarget ? Math.pow(F.speedHubDecay, this.hubsLost) : F.speedMinFactor);
    }

    const oldX = this.shipX;
    this.shipX = Math.min(SHIP_X1, this.shipX + this.v * dt);
    const dx = this.shipX - oldX;
    const oldY = this.shipY;
    this.shipY = pathH(this.shipX) + DECK_Y_ABOVE;
    const dy = this.shipY - oldY;

    if (!this.breakupSplit && this.mover) {
      this.mover.move(dx, dy, 0);
    }
    this.ship.group.position.set(this.shipX, this.shipY, 0);
    this.ship.update(dt, this.v);

    if (this._lurchTimer > 0) {
      this._lurchTimer = Math.max(0, this._lurchTimer - dt);
      const u = this._lurchTimer / HB.lurchDur;
      this.ship.setLurch(Math.sin(u * Math.PI) * HB.lurchDeg * DEG);
    } else {
      this.ship.setLurch(0);
    }

    this.syncTargets();

    if (this._onShipStep) {
      this._onShipStep(this.shipX, this.shipY, this.v, dt);
    }
  }

  updateTurrets(dt, plLocal, plVel, haruLocal, hasHaru, allowDecoy, fireActive) {
    if (fireActive) {
      for (let i = 0; i < this.turrets.length; i++) {
        const tu = this.turrets[i];
        if (!tu.alive) continue;
        if (tu.cd > 0) tu.cd -= dt;

        let tgt = plLocal;
        let useHaru = false;
        if (hasHaru && allowDecoy) {
          const hdx = haruLocal.x - tu.localPos.x;
          const hdy = haruLocal.y - tu.localPos.y;
          const hdz = haruLocal.z - tu.localPos.z;
          if (hdx * hdx + hdy * hdy + hdz * hdz <= TURRET_RANGE2 && tu.cd <= 0 && Math.random() < TU.haruChance) {
            tgt = haruLocal;
            useHaru = true;
          }
        }
        if (!tgt) continue;

        const leadX = !useHaru && plVel ? plVel.x * TU.boltLead : 0;
        const leadY = !useHaru && plVel ? plVel.y * TU.boltLead : 0;
        const leadZ = !useHaru && plVel ? plVel.z * TU.boltLead : 0;
        const ax = tgt.x + leadX - tu.localPos.x;
        const ay = tgt.y + leadY - tu.localPos.y;
        const az = tgt.z + leadZ - tu.localPos.z;
        const d2 = ax * ax + ay * ay + az * az;
        if (d2 > TURRET_RANGE2 || d2 < TU.minDistSq) continue;

        tu.model.head.rotation.y = Math.atan2(ax, az);

        if (tu.cd <= 0) {
          const d = Math.sqrt(d2);
          const inv = 1 / d;
          this.bolts.fire(
            tu.localPos.x, tu.localPos.y + TU.muzzleY, tu.localPos.z,
            ax * inv * TU.boltSpeed, ay * inv * TU.boltSpeed, az * inv * TU.boltSpeed,
            TU.boltDmg, Math.min(TU.boltMaxLife, d / TU.boltSpeed + TU.boltLifePad),
          );
          tu.cd = TU.interval;
        }
      }
    }

    this.bolts.update(dt, plLocal, null, this._onHitPlayer);
    if (hasHaru && this.bolts.count > 0) {
      const bPos = this.bolts.pos;
      const bLife = this.bolts.life;
      for (let i = 0; i < this.bolts.count; i++) {
        const i3 = i * 3;
        const hx = bPos[i3] - haruLocal.x;
        const hy = bPos[i3 + 1] - haruLocal.y;
        const hz = bPos[i3 + 2] - haruLocal.z;
        if (hx * hx + hy * hy + hz * hz < TU.haruClearDistSq) {
          bLife[i] = 0;
        }
      }
    }
  }

  updateHangarDoors(dt) {
    for (let s = 0; s < 2; s++) {
      if (this._hangarDoorTimer[s] > 0) {
        this._hangarDoorTimer[s] = Math.max(0, this._hangarDoorTimer[s] - dt);
        const rem = this._hangarDoorTimer[s];
        const openT = rem > F.hangarDoorHoldEnd
          ? (F.hangarDoorTotal - rem)
          : rem > F.hangarDoorCloseStart ? 1.0 : rem;
        this.ship.setHangarOpen(s, openT);
      }
    }
  }

  updateHostiles(dt, plLocal) {
    for (let g = 0; g < this.swarms.length; g++) {
      const sg = this.swarms[g];
      if (sg.aliveCount > 0) {
        sg.update(dt, plLocal, this._onHitPlayer);
      } else if (sg.group.visible) {
        sg.group.visible = false;
      }
    }
    this.enemyPool.update(dt, plLocal, this.shipX, this.shipY, this.v, this.bolts);
  }

  updateHatch(dt) {
    if (this._hatchT < 1) {
      this._hatchT = Math.min(1, this._hatchT + dt / CR.hatchOpenDur);
      this.ship.openHatch(this._hatchT);
      if (this._hatchT < CR.steamCutoff) {
        this.burst.emit(this.core.localPos, 'steam', this.tier.burstHatchSteam, CR.steamLife);
      }
    }
  }

  updateBurst(dt) {
    this.burst.update(dt);
  }

  resetState({ turretsDownCount, hubsBroken, valvesDown, coreDead, hatchOpen, stopShip }) {
    this.breakupSplit = false;
    this.enemyPool.despawnAll();
    this.events.length = 0;

    this.turretsDown = 0;
    for (let i = 0; i < this.turrets.length; i++) {
      const t = this.turrets[i];
      t.alive = i >= turretsDownCount;
      t.hp = t.alive ? t.maxHp : 0;
      t.model.group.visible = t.alive;
      if (!t.alive) this.turretsDown++;
    }

    this.hubsLost = 0;
    for (let i = 0; i < this.covers.length; i++) {
      const c = this.covers[i];
      const h = this.hubs[i];
      c.alive = !hubsBroken;
      c.hp = c.alive ? c.maxHp : 0;
      c.model.mesh.visible = c.alive;
      h.alive = !hubsBroken;
      h.exposed = false;
      h.hp = h.alive ? h.maxHp : 0;
      h.model.mesh.visible = h.alive;
      this.ship.setTrack(DRIVES[i], hubsBroken ? 'stopped' : 'moving');
      if (hubsBroken) this.hubsLost++;
    }
    for (let i = 0; i < S.idlers.length; i++) {
      this.ship.setTrack(S.idlers[i], hubsBroken ? 'stopped' : 'moving');
    }

    this.valvesDown = 0;
    for (let i = 0; i < this.valves.length; i++) {
      const v = this.valves[i];
      v.alive = !valvesDown;
      v.hp = v.alive ? v.maxHp : 0;
      this.ship.setStack(i, valvesDown ? 'down' : 'active');
      if (valvesDown) this.valvesDown++;
    }

    this.core.alive = !coreDead;
    this.core.hp = this.core.alive ? this.core.maxHp : 0;
    this.core.model.mesh.visible = this.core.alive;
    this._hatchT = hatchOpen ? 1 : 0;
    this.ship.openHatch(this._hatchT);

    this.v = stopShip ? 0 : V0 * (this.hubsLost < F.p2HubTarget ? Math.pow(F.speedHubDecay, this.hubsLost) : F.speedMinFactor);

    this.syncTargets();
    this._foesDirty = true;
  }

  particleCount() {
    return this.burst.alive;
  }

  setParticleScale(factor) {
    this.burst.setScale(factor);
  }

  dispose() {
    this.enemyPool.dispose();
    if (this.stageScene) {
      this.stageScene.remove(this.bolts.mesh);
      if (this._ownsBurst) this.stageScene.remove(this.burst.mesh);
      for (let g = 0; g < this.swarms.length; g++) {
        this.stageScene.remove(this.swarms[g].group);
      }
    }
    this.bolts.dispose();
    if (this._ownsBurst) this.burst.dispose();
    for (let g = 0; g < this.swarms.length; g++) this.swarms[g].dispose();
  }
}
