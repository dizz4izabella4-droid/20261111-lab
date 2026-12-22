// 仮の景色１「草原と石の門」：形がわかるだけの仮。美術は作らない。
// 契約: createStage(env) -> stage。THREE は旅プレイヤーから受け取る（three を二重に読まない）。
export const STAGE_API = 1;

export async function createStage({ THREE, signal, yieldFrame }) {
  const own = [];
  const keep = (x) => (own.push(x), x);
  const mat = (o) => keep(new THREE.MeshStandardMaterial(o));
  const root = new THREE.Group();
  root.name = 'stage:meadow';

  // 地面：起伏は外周だけ（歩く所は平ら）。頂点を作る重い部分を数回に分ける。
  const ground = keep(new THREE.PlaneGeometry(120, 120, 96, 96));
  ground.rotateX(-Math.PI / 2);
  const p = ground.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (i % 2000 === 0) { await yieldFrame(); if (signal?.aborted) throw signal.reason; }
    const x = p.getX(i), z = p.getZ(i);
    const r = Math.max(Math.abs(x), Math.abs(z));
    const rim = Math.max(0, r - 34) / 26;
    p.setY(i, rim * rim * 9 + Math.sin(x * 0.21) * Math.cos(z * 0.17) * rim * 2);
  }
  ground.computeVertexNormals();
  root.add(new THREE.Mesh(ground, mat({ color: 0x6f9a4a, roughness: 1 })));

  // 小径：テクスチャ解放の確認用に小さなデータテクスチャを1枚使う。
  const N = 16, px = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const v = 150 + ((i * 7919) % 37);
    px.set([v, v - 18, v - 40, 255], i * 4);
  }
  const pathTex = keep(new THREE.DataTexture(px, N, N));
  pathTex.wrapS = pathTex.wrapT = THREE.RepeatWrapping;
  pathTex.repeat.set(2, 24);
  pathTex.colorSpace = THREE.SRGBColorSpace;
  pathTex.needsUpdate = true;
  const pathGeo = keep(new THREE.PlaneGeometry(3.2, 64));
  pathGeo.rotateX(-Math.PI / 2);
  const path = new THREE.Mesh(pathGeo, mat({ map: pathTex, roughness: 1 }));
  path.position.set(0, 0.02, -2);
  root.add(path);

  // 木：円錐＋幹を InstancedMesh で（描画回数を増やさない）。
  await yieldFrame();
  const trunkG = keep(new THREE.CylinderGeometry(0.18, 0.25, 1.6, 6));
  const crownG = keep(new THREE.ConeGeometry(1.4, 3.6, 7));
  const trees = [];
  for (let i = 0; i < 70; i++) {
    const a = i * 2.399, r = 10 + (i * 37 % 25);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 4 && z < 26 && z > -34) continue; // 道をふさがない
    if (Math.hypot(x - 18, z + 10) < 5) continue;      // 試験用の門の前を空ける
    trees.push([x, z, 0.8 + (i % 5) * 0.12]);
  }
  const trunks = new THREE.InstancedMesh(trunkG, mat({ color: 0x5b4330 }), trees.length);
  const crowns = new THREE.InstancedMesh(crownG, mat({ color: 0x2f5d34, roughness: 0.9 }), trees.length);
  const m = new THREE.Matrix4(), s = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  trees.forEach(([x, z, k], i) => {
    s.set(k, k, k);
    trunks.setMatrixAt(i, m.compose(v.set(x, 0.8 * k, z), q, s));
    crowns.setMatrixAt(i, m.compose(v.set(x, 3.2 * k, z), q, s));
  });
  root.add(trunks, crowns);

  // 門：石の柱２本と横木。北（-z）が峡谷への出口。
  const stone = mat({ color: 0x9a948a, roughness: 0.95 });
  const pillarG = keep(new THREE.BoxGeometry(1, 4.2, 1));
  const lintelG = keep(new THREE.BoxGeometry(5.4, 0.8, 1.2));
  function gate(x, z, rotY, material) {
    const g = new THREE.Group();
    const a = new THREE.Mesh(pillarG, material); a.position.set(-2.2, 2.1, 0);
    const b = new THREE.Mesh(pillarG, material); b.position.set(2.2, 2.1, 0);
    const c = new THREE.Mesh(lintelG, material); c.position.set(0, 4.5, 0);
    g.add(a, b, c); g.position.set(x, 0, z); g.rotation.y = rotY;
    root.add(g);
    return g;
  }
  gate(0, -32, 0, stone);
  // 試験用：行き先の読み込みに必ず失敗する門（赤）。失敗時に安全に戻れるかを見る。
  gate(18, -10, -Math.PI / 2, mat({ color: 0xa04a3a, roughness: 0.9 }));

  // 峡谷の岩が門の向こうに少し見える（行き先の予告。最低限の遠景）。
  const rockG = keep(new THREE.DodecahedronGeometry(6, 0));
  const rockM = mat({ color: 0x8a7f72, roughness: 1 });
  [[-9, -52, 1.6], [9, -55, 1.8], [-14, -66, 2.2], [14, -68, 2]].forEach(([x, z, k]) => {
    const r = new THREE.Mesh(rockG, rockM); r.position.set(x, 4 * k, z); r.scale.setScalar(k); root.add(r);
  });

  // 揺れる旗（毎フレーム更新の確認用）
  const flag = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.4, 0.8)), mat({ color: 0xe9d5ab, side: THREE.DoubleSide }));
  flag.position.set(2.2, 5.2, -32);
  root.add(flag);

  return {
    id: 'meadow',
    title: '仮の草原',
    root,
    sky: { background: 0x9cc9e8, fog: [0xb9d6e6, 25, 110], sun: [0.4, 0.8, 0.3], sunColor: 0xfff1d6, sunIntensity: 2.4, hemi: [0xcfe6ff, 0x4d6b35, 1.1] },
    anchors: {
      entries: {
        start: { pos: [0, 0, 22], yaw: 0 },
        'from-gorge': { pos: [0, 0, -26], yaw: Math.PI },
        'from-lost': { pos: [13, 0, -10], yaw: Math.PI / 2 },
      },
      exits: {
        'to-gorge': { pos: [0, 0, -32], yaw: 0, to: 'gorge', entry: 'from-meadow', radius: 2.4, prefetch: 16, cancel: 24 },
        'to-lost': { pos: [18, 0, -10], yaw: -Math.PI / 2, to: 'lost', entry: 'start', radius: 2.2, prefetch: 9, cancel: 14 },
      },
    },
    eyeHeight: 1.62,
    groundY: () => 0,
    walkable: (x, z) => Math.abs(x) < 33 && z < 33 && z > -34 && !trees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 0.6),
    update(dt, t) { flag.rotation.y = Math.sin(t * 1.7) * 0.35; },
    dispose() {
      root.removeFromParent();
      trunks.dispose(); crowns.dispose();
      for (const x of own) x.dispose();
      own.length = 0;
      root.clear();
    },
  };
}
