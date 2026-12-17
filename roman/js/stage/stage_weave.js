// [2026-12-17] G47 H6：炭素テープの織り目（G46 T2 の LONG LINE のリボン）。
// 法線マップ（接空間）を持つ材質に、細かい織り目の法線を重ねる（whiteout）。材質に userData.carbonWeave = { rep: [x, y] } を付けたものだけ。
// 絵は textures/g47/carbon_n_{pc 512, sp 256}.webp（tools/g47/bake_carbon.py）。読み込み前は 1×1 の平らな絵を渡すので、読み込み後に作り直しは起きない。
import { loadShared } from '../tex_shared.js';

export const WEAVE = Object.freeze({ k: 0.8, kPhone: 0.6 });

let _flat = null;
function flatTex(THREE) {
  if (!_flat) { _flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, THREE.RGBAFormat); _flat.needsUpdate = true; }
  return _flat;
}

export const WEAVE_DECL = 'uniform sampler2D cwTex;\nuniform vec2 cwRep;\nuniform float cwK;\n';
export const WEAVE_ANCHOR = 'mapN.xy *= normalScale;';
export const WEAVE_ADD = 'mapN.xy *= normalScale;\n\t{ vec3 cwN = texture2D( cwTex, vNormalMapUv * cwRep ).xyz * 2.0 - 1.0; mapN = vec3( mapN.xy + cwN.xy * cwK, mapN.z ); }';

/** シェーダーの差し込み（文字列だけ。試験からも呼ぶ） */
export function patchWeaveShader(sh) {
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\n' + WEAVE_DECL)
    .replace('#include <normal_fragment_maps>', () => sh.__cwMaps || '#include <normal_fragment_maps>');
  return sh;
}

/**
 * root の中で userData.carbonWeave の付いた材質に織り目を足す。返り値 { materials }
 * @param {object} opts - { phone }
 */
export function addCarbonWeave(THREE, root, opts = {}) {
  const phone = !!opts.phone;
  const mats = new Set();
  if (!root) return { materials: 0 };
  root.traverse((o) => { if (!o.isMesh) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && m.normalMap && m.userData.carbonWeave) mats.add(m); });
  if (!mats.size) return { materials: 0 };
  const shared = { cwTex: { value: flatTex(THREE) }, cwK: { value: phone ? WEAVE.kPhone : WEAVE.k } };
  for (const m of mats) {
    const rep = m.userData.carbonWeave.rep || [1, 1];
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev.call(m, sh, r);
      Object.assign(sh.uniforms, { cwTex: shared.cwTex, cwK: shared.cwK, cwRep: { value: new THREE.Vector2(rep[0], rep[1]) } });
      const chunk = THREE.ShaderChunk.normal_fragment_maps;
      sh.__cwMaps = chunk.includes(WEAVE_ANCHOR) ? chunk.replace(WEAVE_ANCHOR, WEAVE_ADD) : chunk;
      patchWeaveShader(sh);
      delete sh.__cwMaps;
    };
    m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + '|cw';
    m.needsUpdate = true;
  }
  if (typeof document !== 'undefined') {
    loadShared(`textures/g47/carbon_n_${phone ? 'sp' : 'pc'}.webp`, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = phone ? 2 : 8; shared.cwTex.value = t;
    });
  }
  return { materials: mats.size };
}
