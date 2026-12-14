// Reveal outline ping for space stages (G18): draws BackSide shell pushed out 0.6 m
// along vertex normals in a flat colour, then hides automatically after the timer expires.
// Zero per-frame allocations during update(dt).

import { lookLevel } from './stage_look.js';

/**
 * Outline ping helper per 73 §5 & G18 Step 9.
 * API:
 *   new Outline(THREE, opts)
 *   show(objects, color, seconds)
 *   update(dt)
 *   hide()
 *   dispose()
 */
export class Outline {
  constructor(THREE, opts = {}) {
    this.THREE = THREE;
    this._lookLevel = lookLevel('outlineScanLook', opts);
    this._widthU = { value: opts.width ?? 0.6 };
    this._pulseU = { value: 0 };
    this._elapsed = 0;
    this._mat = new THREE.MeshBasicMaterial({
      color: opts.color ?? 0x66f0ff,
      side: THREE.BackSide,
      transparent: true,
      opacity: opts.opacity ?? 0.85,
      depthWrite: false,
      fog: false,
    });
    const scanOn = this._lookLevel >= 2;
    this._mat.onBeforeCompile = (shader) => {
      shader.uniforms.uOutlineWidth = this._widthU;
      if (scanOn) shader.uniforms.uOutlinePulse = this._pulseU;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uOutlineWidth;${scanOn ? '\nvarying float vOutlineY;' : ''}`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed += normalize(objectNormal) * uOutlineWidth;${scanOn ? '\nvOutlineY = (modelMatrix * vec4(transformed, 1.0)).y;' : ''}`,
        );
      if (scanOn) {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>
            uniform float uOutlinePulse;
            varying float vOutlineY;`,
          )
          .replace(
            '#include <dithering_fragment>',
            `{
              float _olWave = 0.5 + 0.5 * sin(vOutlineY * 0.45 - uOutlinePulse * 9.0);
              gl_FragColor.rgb *= (0.90 + 0.30 * _olWave);
              gl_FragColor.a = clamp(gl_FragColor.a * (0.88 + 0.22 * _olWave), 0.0, 1.0);
            }
            #include <dithering_fragment>`,
          );
      }
    };
    this._mat.customProgramCacheKey = () => (scanOn ? 'stage_outline_shell_v2' : 'stage_outline_shell_v1');

    this._shells = new Map(); // source Mesh -> shell Mesh
    this._activeList = [];
    this._targets = [];
    this._timeLeft = 0;
    this._duration = 0;
  }

  get active() {
    return this._timeLeft > 0;
  }

  get visibleCount() {
    let n = 0;
    for (let i = 0; i < this._activeList.length; i++) {
      if (this._activeList[i].visible) n++;
    }
    return n;
  }

  _collectMeshes(obj, out) {
    if (!obj) return;
    if (obj.isMesh && obj.geometry && !obj.userData._isStageOutline) {
      out.push(obj);
    }
    if (Array.isArray(obj.children)) {
      for (let i = 0; i < obj.children.length; i++) {
        this._collectMeshes(obj.children[i], out);
      }
    }
  }

  /**
   * Show outline shells on `objects` (Object3D or array of Object3D) in `color` for `seconds`.
   */
  show(objects, color = 0x66f0ff, seconds = 3.0) {
    this.hide();
    if (!objects || !(seconds > 0)) return;

    this._mat.color.set(color);
    this._mat.opacity = this._lookLevel >= 1 ? 0.96 : 0.85;
    this._timeLeft = seconds;
    this._duration = seconds;
    this._elapsed = 0;
    this._pulseU.value = 0;

    const targets = this._targets;
    targets.length = 0;
    if (Array.isArray(objects)) {
      for (let i = 0; i < objects.length; i++) {
        this._collectMeshes(objects[i], targets);
      }
    } else {
      this._collectMeshes(objects, targets);
    }

    for (let i = 0; i < targets.length; i++) {
      const src = targets[i];
      let shell = this._shells.get(src);
      if (!shell) {
        shell = new this.THREE.Mesh(src.geometry, this._mat);
        shell.userData._isStageOutline = true;
        shell.castShadow = false;
        shell.receiveShadow = false;
        shell.renderOrder = 6;
        src.add(shell);
        this._shells.set(src, shell);
      }
      shell.visible = true;
      this._activeList.push(shell);
    }
  }

  hide() {
    this._timeLeft = 0;
    for (let i = 0; i < this._activeList.length; i++) {
      this._activeList[i].visible = false;
    }
    this._activeList.length = 0;
  }

  update(dt) {
    if (this._timeLeft <= 0) return;
    if (dt > 0) {
      this._timeLeft -= dt;
      this._elapsed += dt;
      this._pulseU.value = this._elapsed;
    }
    if (this._timeLeft <= 0) {
      this.hide();
      return;
    }
    // Smooth fade out in final 0.4 s (with optional 0.15 s snap-in flash)
    const fade = this._timeLeft < 0.4 ? this._timeLeft / 0.4 : 1.0;
    const snap = (this._lookLevel >= 1 && this._elapsed < 0.15)
      ? (1.0 + 0.15 * (1.0 - this._elapsed / 0.15))
      : 1.0;
    const op = 0.85 * fade * snap;
    this._mat.opacity = op > 1.0 ? 1.0 : op;
  }

  dispose() {
    this.hide();
    for (const [src, shell] of this._shells.entries()) {
      if (shell.parent) shell.parent.remove(shell);
      else if (src && typeof src.remove === 'function') src.remove(shell);
    }
    this._shells.clear();
    this._mat.dispose();
  }
}
