// perihelion_dest.js — PERIHELION の行き先。彗星の核・浮かぶ氷・塵は comet_world.js の buildWorld をそのまま呼ぶ。
// COLD WAKE の装置（リグ）・敵・煙の噴流は組み立てない。comet のファイルは書き換えない。
import { TIER } from '../comet/comet_config.js';
import { buildWorld } from '../comet/comet_world.js';
import { PH } from './perihelion_config.js';
import { fineNucleus, surf } from './perihelion_ice.js';
import { PerihelionGame } from './perihelion_game.js';

export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone, tier = pc ? TIER.pc : TIER.phone; let sun = null;
  try { const sp = await import('../../space.js'); if (sp && sp.SUN_DIR) sun = sp.SUN_DIR; } catch { /* 単体の試験では CONFIG の値 */ }
  const group = new THREE.Group(); group.name = 'dest_perihelion';
  const world = buildWorld(THREE, tier, sun); dress(THREE, world, pc); group.add(world.group, world.dust.mesh);   // 塵は機体のまわりだけの物なので、拡大しない
  clearRocks(THREE, world.chunks, world.tailDir);
  let game = null; const s = PH.spawn;
  return {
    group, boxes: [], spawn: [...s], yaw: Math.atan2(s[0], s[2]), ground: () => null, gravity: 0, space: true, radius: PH.radius, exit: null, wingFollow: true, keep: true,
    fog: { color: PH.fog.color, near: PH.fog.near, far: PH.fog.far }, world,
    game(ctx) { if (game) game.dispose(); game = new PerihelionGame(ctx, { group, world }); return game; },
    dispose() { if (game) game.dispose(); world.mesh.geometry.dispose(); world.dispose(); group.removeFromParent(); },
  };
}

/** 借りた彗星の装い（この行き先で組んだものだけ）：拡大、核の形を同じ式で細かく、色を夜の氷に。灰色の霞は出さない */
function dress(THREE, world, pc) {
  const L = PH.look, u = world.mesh.material.userData.uniforms; world.group.scale.setScalar(PH.scale); if (world.comaGlow) world.comaGlow.mesh.visible = false; world.dustSheets.group.visible = false;
  const g = fineNucleus(THREE, PH.detail[pc ? 0 : 1]); g.scale(1 / PH.scale, 1 / PH.scale, 1 / PH.scale); world.mesh.geometry.dispose(); world.mesh.geometry = g;
  u.uCrustColor.value.setHex(L.crust); u.uIceColor.value.setHex(L.ice); u.uCrackColor.value.setHex(L.crack); u.uRimColor.value.setHex(L.rim); u.uRimStrength.value = L.rimK;
  const seen = new Set(); world.chunks.group.traverse(o => { if (o.material && o.material.color && !seen.has(o.material)) { seen.add(o.material); o.material.color.multiply(new THREE.Color(L.rock)); } });
}

/** 地表すれすれと尾の通り道にかかる氷塊を、この行き先からだけ外す（配置の計算は comet と同じ） */
export function clearRocks(THREE, chunks, tail) {
  let n = 0; const o = new THREE.Vector3(), K = PH.scale;
  for (const r of chunks._rocks) {
    if (!r || !r.alive) continue; const h = surf(r.pos, o), R = r.radius * K, l = r.pos.length() * K, al = r.pos.dot(tail) * K, side = Math.sqrt(Math.max(0, l * l - al * al));
    if (l - h < PH.rockClear + R || (al > 0 && side < 900 + R)) { r.alive = false; chunks._aliveRocks--; n++; }
  }
  chunks._dirty = true; return n;
}
