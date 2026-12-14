// stage_space.js — Backdrop look controls for space stages (G18).
// Applies tint, dim, and altitude easing to the existing space.js backdrop
// without modifying roman/js/space.js.

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

const VERT_SHADER = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const FRAG_SHADER = /* glsl */ `
uniform vec3 uTint;
uniform float uTintK;
uniform float uDim;
void main() {
  vec3 mul = mix(vec3(1.0), uTint, uTintK) * (1.0 - uDim);
  gl_FragColor = vec4(mul, 1.0);
}
`;

export function createSpaceLook(THREE, spaceBackdrop, renderer) {
  const baseAlt = (spaceBackdrop && typeof spaceBackdrop.ALT === 'number')
    ? spaceBackdrop.ALT
    : 400;

  const curTint = new THREE.Color(1, 1, 1);
  const tgtTint = new THREE.Color(1, 1, 1);
  let curTintK = 0;
  let tgtTintK = 0;
  let curDim = 0;
  let tgtDim = 0;
  let curAlt = baseAlt;
  let tgtAlt = baseAlt;

  const uniforms = {
    uTint: { value: curTint },
    uTintK: { value: 0 },
    uDim: { value: 0 },
  };

  // Single full-screen quad using multiplicative blending (dstRGB * srcRGB)
  // so bgPass output is tinted/dimmed in place without an extra render target.
  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const quadMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT_SHADER,
    fragmentShader: FRAG_SHADER,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
  });
  const quadMesh = new THREE.Mesh(quadGeo, quadMat);
  quadMesh.frustumCulled = false;

  const quadScene = new THREE.Scene();
  quadScene.add(quadMesh);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const api = {
    get active() {
      return curTintK > 1e-4 || curDim > 1e-4;
    },
    get curTint() { return curTint; },
    get curTintK() { return curTintK; },
    get curDim() { return curDim; },
    get curAlt() { return curAlt; },
    get baseAlt() { return baseAlt; },

    tint(color, k = 1) {
      tgtTint.set(color);
      tgtTintK = clamp(Number(k) || 0, 0, 1);
    },

    dim(k = 0) {
      tgtDim = clamp(Number(k) || 0, 0, 1);
    },

    altitude(km = baseAlt) {
      tgtAlt = clamp(Number(km), 0, 400);
    },

    update(dt) {
      if (!(dt > 0)) return;
      const a = 1 - Math.exp(-3 * dt);
      curTint.lerp(tgtTint, a);
      curTintK += (tgtTintK - curTintK) * a;
      curDim += (tgtDim - curDim) * a;
      curAlt += (tgtAlt - curAlt) * a;
      uniforms.uTintK.value = curTintK;
      uniforms.uDim.value = curDim;
    },

    applyCamera() {
      if (!spaceBackdrop || !spaceBackdrop.camera) return;
      const offset = baseAlt - curAlt;
      if (Math.abs(offset) > 1e-5) {
        spaceBackdrop.camera.position.y -= offset;
      }
    },

    render(r = renderer, target = null) {
      if (!r || !api.active) return;
      const prevAuto = r.autoClear;
      r.autoClear = false;
      r.setRenderTarget(target);
      r.render(quadScene, quadCam);
      r.autoClear = prevAuto;
    },

    reset() {
      curTint.setRGB(1, 1, 1);
      tgtTint.setRGB(1, 1, 1);
      curTintK = 0;
      tgtTintK = 0;
      curDim = 0;
      tgtDim = 0;
      curAlt = baseAlt;
      tgtAlt = baseAlt;
      uniforms.uTintK.value = 0;
      uniforms.uDim.value = 0;
    },

    dispose() {
      api.reset();
      quadGeo.dispose();
      quadMat.dispose();
    },
  };

  return api;
}

export default createSpaceLook;
