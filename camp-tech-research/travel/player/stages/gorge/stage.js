// 仮の景色２「峡谷と吊り橋」：形がわかるだけの仮。美術は作らない。
export const STAGE_API = 1;

export async function createStage({ THREE, signal, yieldFrame }) {
  const own = [];
  const keep = (x) => (own.push(x), x);
  const mat = (o) => keep(new THREE.MeshStandardMaterial(o));
  const root = new THREE.Group();
  root.name = 'stage:gorge';

  // 谷底の道（z=+30 が草原へ戻る門、奥へ向かって -z）
  const floorG = keep(new THREE.PlaneGeometry(10, 90, 8, 60));
  floorG.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorG, mat({ color: 0x8b7a62, roughness: 1 }));
  floor.position.z = -10;
  root.add(floor);

  // 両側の崖：高さを少しずつ変えた箱を積む（重い所を分割して作る）
  const rock = mat({ color: 0x7c6f63, roughness: 1 });
  const boxG = keep(new THREE.BoxGeometry(1, 1, 1));
  const blocks = [];
  for (let z = 34; z > -56; z -= 4) {
    if (z % 20 === 0) { await yieldFrame(); if (signal?.aborted) throw signal.reason; }
    for (const side of [-1, 1]) {
      const h = 14 + ((z * 13 + side * 7) % 9 + 9) % 9 * 1.6;
      const w = 6 + (((z * 7) % 3) + 3) % 3;
      blocks.push([side * (5 + w / 2 + Math.sin(z * 0.3) * 0.6), h / 2, z, w, h, 4.2]);
    }
  }
  const cliffs = new THREE.InstancedMesh(boxG, rock, blocks.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
  blocks.forEach(([x, y, z, w, h, d], i) => cliffs.setMatrixAt(i, m.compose(v.set(x, y, z), q, s.set(w, h, d))));
  root.add(cliffs);

  // 谷を横切る川と吊り橋
  const waterG = keep(new THREE.PlaneGeometry(10, 6));
  waterG.rotateX(-Math.PI / 2);
  const water = new THREE.Mesh(waterG, mat({ color: 0x3f7f9a, roughness: 0.25, metalness: 0 }));
  water.position.set(0, -0.35, -14);
  root.add(water);
  const deck = new THREE.Mesh(keep(new THREE.BoxGeometry(2.4, 0.15, 7.5)), mat({ color: 0x7a5a3a }));
  deck.position.set(0, 0.05, -14);
  root.add(deck);
  const ropeG = keep(new THREE.CylinderGeometry(0.04, 0.04, 7.5, 5));
  ropeG.rotateX(Math.PI / 2);
  for (const x of [-1.2, 1.2]) {
    const rope = new THREE.Mesh(ropeG, mat({ color: 0xd9c9a3 }));
    rope.position.set(x, 1.0, -14);
    root.add(rope);
  }

  // 戻り門（草原へ）
  const stone = mat({ color: 0x9a948a, roughness: 0.95 });
  const pillarG = keep(new THREE.BoxGeometry(1, 4.2, 1));
  for (const x of [-2.2, 2.2]) {
    const pl = new THREE.Mesh(pillarG, stone); pl.position.set(x, 2.1, 32); root.add(pl);
  }
  const lintel = new THREE.Mesh(keep(new THREE.BoxGeometry(5.4, 0.8, 1.2)), stone);
  lintel.position.set(0, 4.5, 32);
  root.add(lintel);

  // 奥の明かり（行き止まりの目印）
  const glow = new THREE.Mesh(keep(new THREE.SphereGeometry(0.5, 12, 8)), mat({ color: 0xffe2a0, emissive: 0xffc860, emissiveIntensity: 2 }));
  glow.position.set(0, 1.4, -48);
  root.add(glow);

  return {
    id: 'gorge',
    title: '仮の峡谷',
    root,
    sky: { background: 0xd8b48c, fog: [0xc9a07a, 12, 70], sun: [-0.3, 0.9, -0.2], sunColor: 0xffd2a0, sunIntensity: 2.0, hemi: [0xffe0c0, 0x5a4636, 1.6] },
    anchors: {
      entries: {
        'from-meadow': { pos: [0, 0, 26], yaw: 0 },
      },
      exits: {
        'to-meadow': { pos: [0, 0, 32], yaw: Math.PI, to: 'meadow', entry: 'from-gorge', radius: 2.4, prefetch: 14, cancel: 22 },
      },
    },
    eyeHeight: 1.62,
    groundY: (x, z) => (Math.abs(z + 14) < 3.75 ? 0.13 : 0),
    walkable: (x, z) => Math.abs(x) < (Math.abs(z + 14) < 3.75 ? 1.0 : 4.2) && z < 33 && z > -50,
    update(dt, t) { glow.scale.setScalar(1 + Math.sin(t * 2.3) * 0.08); },
    dispose() {
      root.removeFromParent();
      cliffs.dispose();
      for (const x of own) x.dispose();
      own.length = 0;
      root.clear();
    },
  };
}
