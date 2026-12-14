// comet_ping.js — Layer 3 (actor) for COLD WAKE (stage id: comet).
// Mio's 8 s reveal ping: expanding flat additive torus ring in the camera plane (to 3000 m in 1 s),
// red stage_outline on hostiles within 3000 m for 3 s, amber stage_outline on uncut rig cables
// for 3 s, and `revealed` list of outlined hostiles (used by flow as rinFoes).

import { CONFIG } from './comet_config.js';
import { Outline } from '../stage_outline.js';

export class CometPing {
  constructor(THREE) {
    this.THREE = THREE;
    this.group = new THREE.Group();
    this.group.name = 'comet_ping_root';

    const pCfg = CONFIG.ping;

    // Expanding flat torus ring in the camera plane (additive)
    this._ringGeo = new THREE.TorusGeometry(
      1,
      pCfg.ringTubeFrac,
      pCfg.ringRadialSegs,
      pCfg.ringTubularSegs,
    );
    this._ringMat = new THREE.MeshBasicMaterial({
      color: pCfg.ringColor,
      transparent: true,
      opacity: pCfg.ringOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
    this.ringMesh = new THREE.Mesh(this._ringGeo, this._ringMat);
    this.ringMesh.name = 'comet_ping_ring';
    this.ringMesh.visible = false;
    this.ringMesh.frustumCulled = false;
    this.ringMesh.renderOrder = CONFIG.math.six;
    this.group.add(this.ringMesh);

    // Two stage_outline instances: red for hostiles, amber for uncut cables
    this._hostileOutline = new Outline(THREE, {
      width: pCfg.outlineWidth,
      color: pCfg.hostileColor,
      opacity: pCfg.outlineOpacity,
    });
    this._cableOutline = new Outline(THREE, {
      width: pCfg.outlineWidth,
      color: pCfg.cableColor,
      opacity: pCfg.outlineOpacity,
    });

    // Readable state
    this.enabled = false;
    this.timer = 0;
    this.ringTimer = 0;
    this.ringActive = false;
    this.revealTimer = 0;
    this.pingCount = 0;
    this.justPinged = false;
    this.revealed = [];

    // Preallocated scratch lists & vectors (zero per-frame allocation)
    this._hostileMeshes = [];
    this._cableMeshes = [];
    this._ringOrigin = new THREE.Vector3();
  }

  setEnabled(on) {
    const next = !!on;
    if (this.enabled === next) return;
    this.enabled = next;
    if (!next) {
      this.timer = 0;
      this.revealTimer = 0;
      this.revealed.length = 0;
      this.ringActive = false;
      this.ringMesh.visible = false;
      this._hostileOutline.hide();
      this._cableOutline.hide();
    }
  }

  /**
   * Execute one ping immediately from `origin` against `skimmers` and `rig`.
   */
  trigger(origin, skimmers, rig) {
    const pCfg = CONFIG.ping;
    const range2 = pCfg.range * pCfg.range;
    const ox = origin ? origin.x : 0;
    const oy = origin ? origin.y : 0;
    const oz = origin ? origin.z : 0;

    this._ringOrigin.set(ox, oy, oz);
    this.ringActive = true;
    this.ringTimer = 0;
    this.ringMesh.visible = true;
    this.ringMesh.position.copy(this._ringOrigin);
    this.ringMesh.scale.setScalar(pCfg.ringMinRadius);
    this._ringMat.opacity = pCfg.ringOpacity;

    this.revealed.length = 0;
    this._hostileMeshes.length = 0;

    if (skimmers && Array.isArray(skimmers.units)) {
      const units = skimmers.units;
      for (let i = 0; i < units.length; i++) {
        const u = units[i];
        if (!u.alive) continue;
        const dx = u.localPos.x - ox;
        const dy = u.localPos.y - oy;
        const dz = u.localPos.z - oz;
        if (dx * dx + dy * dy + dz * dz <= range2) {
          this.revealed.push(u);
          if (u.outlineMesh) this._hostileMeshes.push(u.outlineMesh);
        }
      }
      if (typeof skimmers.setOutlineActive === 'function') {
        skimmers.setOutlineActive(this._hostileMeshes.length > 0);
      }
    }

    if (this._hostileMeshes.length > 0) {
      this._hostileOutline.show(this._hostileMeshes, pCfg.hostileColor, pCfg.outlineDuration);
    } else {
      this._hostileOutline.hide();
    }

    this._cableMeshes.length = 0;
    if (rig && typeof rig.getUncutCableOutlineMeshes === 'function') {
      rig.getUncutCableOutlineMeshes(this._cableMeshes);
      if (typeof rig.setCableOutlineActive === 'function') {
        rig.setCableOutlineActive(this._cableMeshes.length > 0);
      }
    }
    if (this._cableMeshes.length > 0) {
      this._cableOutline.show(this._cableMeshes, pCfg.cableColor, pCfg.outlineDuration);
    } else {
      this._cableOutline.hide();
    }

    this.revealTimer = pCfg.outlineDuration;
    this.pingCount++;
    this.justPinged = true;
  }

  update(dt, origin, camera, skimmers, rig) {
    this.justPinged = false;
    if (dt <= 0) return;

    const pCfg = CONFIG.ping;

    // Advance 8 s ping timer only while enabled
    if (this.enabled) {
      this.timer += dt;
      if (this.timer >= pCfg.interval) {
        this.timer -= pCfg.interval;
        this.trigger(origin, skimmers, rig);
      }
    }

    // Expanding ping ring animation (0 -> 3000 m in 1 s, oriented in camera plane)
    if (this.ringActive) {
      this.ringTimer += dt;
      const t = this.ringTimer / pCfg.ringDuration;
      if (t >= 1) {
        this.ringActive = false;
        this.ringMesh.visible = false;
      } else {
        const rad = pCfg.ringMinRadius + (pCfg.range - pCfg.ringMinRadius) * t;
        this.ringMesh.position.copy(this._ringOrigin);
        this.ringMesh.scale.setScalar(rad);
        if (camera && camera.quaternion) {
          this.ringMesh.quaternion.copy(camera.quaternion);
        }
        this._ringMat.opacity = pCfg.ringOpacity * (1 - t);
      }
    }

    // Maintain 3 s reveal window and prune dead targets in place
    if (this.revealTimer > 0 && !this.justPinged) {
      this.revealTimer -= dt;
      if (this.revealTimer <= 0) {
        this.revealTimer = 0;
        this.revealed.length = 0;
        if (skimmers && typeof skimmers.setOutlineActive === 'function') {
          skimmers.setOutlineActive(false);
        }
        if (rig && typeof rig.setCableOutlineActive === 'function') {
          rig.setCableOutlineActive(false);
        }
      } else {
        let i = 0;
        while (i < this.revealed.length) {
          if (!this.revealed[i].alive) {
            const last = this.revealed.length - 1;
            if (i < last) this.revealed[i] = this.revealed[last];
            this.revealed.length = last;
          } else {
            i++;
          }
        }
      }
    }

    this._hostileOutline.update(dt);
    this._cableOutline.update(dt);
  }

  dispose() {
    this._hostileOutline.dispose();
    this._cableOutline.dispose();
    this._ringGeo.dispose();
    this._ringMat.dispose();
    this.revealed.length = 0;
  }
}
