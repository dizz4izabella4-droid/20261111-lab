// fullsail_dest.js — FULL SAIL の行き先。艦とドックは drydock_world.js の buildWorld をそのまま呼ぶ（鋼材の質感・航空灯・溶接の火花も共通の部品）。
// 係留アーム・砲台・群れ・作業機は組み立てない。drydock のファイルは書き換えない。変えるのは、この行き先で組んだ物の大きさ・向き・灯りの色だけ。
import { buildWorld } from '../drydock/drydock_world.js';
import { applySurfaceDetail } from '../stage_surface.js';
import { addNavLights } from '../stage_navlights.js';
import { addWeldSparks } from '../stage_weld.js';
import { FS } from './fullsail_config.js';
import { FullsailGame } from './fullsail_game.js';

export async function build(THREE, opts = {}) {
  const pc = opts.pc != null ? !!opts.pc : !opts.phone, phone = !pc;
  const world = buildWorld(THREE, { pc, phone }), group = new THREE.Group(); group.name = 'dest_fullsail';
  // 艦の座標の枠。船首（+X）を月へ向ける
  const frame = new THREE.Group(), X = new THREE.Vector3(...FS.bow).normalize(), Z = new THREE.Vector3().crossVectors(X, new THREE.Vector3(0, 1, 0)).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
  frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); group.add(frame);
  const ship = new THREE.Group(), hull = new THREE.Group(), docks = [-1, 1].map(() => new THREE.Group()), own = []; ship.add(hull); frame.add(ship, ...docks);
  for (const g of [hull, ...docks]) g.scale.setScalar(FS.scale);
  for (const o of [...world.group.children]) {
    if (o.isLight) { o.removeFromParent(); continue; }
    if (!/^dock_/.test(o.name)) { hull.add(o); continue; }
    o.removeFromParent(); splitDock(THREE, o).forEach((m, i) => { docks[i].add(m); own.push(m); });   // 出航のとき左右へ開けるように、ドックを2つに分ける
  }
  dress(world, hull);
  applySurfaceDetail(THREE, frame, { phone });
  addNavLights(THREE, hull, { phone, size: 4, gap: 200 }); addWeldSparks(THREE, hull, { phone, size: 10, count: 6, gap: 150, scale: 3 });
  for (const d of docks) addNavLights(THREE, d, { phone, size: 4, gap: 200, beacons: 4 });

  const s = new THREE.Vector3(...FS.spawn).applyQuaternion(frame.quaternion), look = new THREE.Vector3(FS.hubX * 0.5, 0, 0).applyQuaternion(frame.quaternion).sub(s);
  let game = null;
  return {
    group, boxes: [], spawn: s.toArray(), yaw: Math.atan2(-look.x, -look.z), ground: () => null, gravity: 0, space: true, radius: FS.radius, exit: null, wingFollow: true, keep: true,
    fog: { color: FS.fog.color, near: FS.fog.near, far: FS.fog.far }, world,
    game(ctx) { if (game) game.dispose(); game = new FullsailGame(ctx, { group, frame, ship, docks, world }); return game; },
    dispose() {
      if (game) game.dispose(); for (const m of own) m.dispose();
      frame.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); }); world.dispose(); group.removeFromParent();
    },
  };
}

/** 赤い灯り（乗っ取りの印）を、出航前の暖かい灯りにする */
function dress(world, hull) {
  const warm = (n, c) => { const o = hull.getObjectByName(n); if (o) o.material.color.setHex(c); };
  warm('ship_red_lamps', 0xffc46a); warm('bridge_windows', 0xffe2ad); for (let i = 0; i < world.shipFloodCount; i++) world.setShipFloodLamp(i, 1);
}

/** まとめて描いているドックの部品を、左（z<0）と右（z>0）に分ける。両側にまたがる梁は半分ずつ */
export function splitDock(THREE, src) {
  const lists = [[], []], m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (let i = 0; i < src.count; i++) {
    src.getMatrixAt(i, m); m.decompose(p, q, s);
    if (Math.abs(p.z) > 1) lists[p.z > 0 ? 1 : 0].push(m.clone());
    else for (const k of [0, 1]) lists[k].push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, (k ? 1 : -1) * s.z / 4), q, new THREE.Vector3(s.x, s.y, s.z / 2)));
  }
  src.dispose();
  return lists.map(l => { const o = new THREE.InstancedMesh(src.geometry, src.material, l.length); o.name = src.name; l.forEach((x, i) => o.setMatrixAt(i, x)); o.instanceMatrix.needsUpdate = true; o.frustumCulled = false; return o; });
}
