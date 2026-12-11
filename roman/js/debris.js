import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, makeNoise3D, fbm3, clamp } from './util.js';
import { convexGeo, buildHulk } from './models.js';

const TABLE = 8192, CELL = 120;
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();

export function rockGeo(detail, seed, squash) {   // [2026-12-11] 初回任務の道中の岩でも使う
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g);
  const n = makeNoise3D(seed), n2 = makeNoise3D(seed + 9);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    _v.fromBufferAttribute(p, i).normalize();
    let d = 1 + fbm3(n, _v.x * 1.4, _v.y * 1.4, _v.z * 1.4, 5) * 0.75;
    const ridge = 1 - Math.abs(fbm3(n2, _v.x * 3, _v.y * 3, _v.z * 3, 3));
    d += (ridge - 0.6) * 0.12;
    // craters
    d -= Math.max(0, n2(_v.x * 5 + 7, _v.y * 5, _v.z * 5) - 0.55) * 0.5;
    _v.multiplyScalar(d).multiply(squash);
    p.setXYZ(i, _v.x, _v.y, _v.z);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

function chunkGeo(seed) {
  const r = rng(seed); const parts = [];
  const k = 3 + (r() * 3 | 0);
  for (let i = 0; i < k; i++) {
    const w = 0.6 + r() * 1.6, h = 0.08 + r() * 0.5, d = 0.6 + r() * 1.8;
    const pts = [];
    for (let j = 0; j < 10; j++) pts.push(new THREE.Vector3((r() - 0.5) * w, (r() - 0.5) * h, (r() - 0.5) * d));
    pts.push(new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, 0, d / 2));
    const g = convexGeo(pts, 0.25);
    g.rotateX((r() - 0.5) * 2); g.rotateY(r() * 6); g.rotateZ((r() - 0.5) * 2);
    g.translate((r() - 0.5) * 1.0, (r() - 0.5) * 0.8, (r() - 0.5) * 1.0);
    parts.push(g);
  }
  // a broken pipe
  const pipe = new THREE.CylinderGeometry(0.12, 0.12, 2.2, 10, 1, true).toNonIndexed();
  pipe.rotateZ(1.2); pipe.translate(0.2, 0.3, 0);
  parts.push(pipe);
  const g = mergeGeometries(parts.map(x => (x.index ? x.toNonIndexed() : x)));
  g.computeBoundingSphere();
  return g;
}

function trussGeo() {
  const parts = []; const L = 12, R = 0.7;
  const corners = [0, 1, 2].map(i => new THREE.Vector3(Math.cos(i * 2.094) * R, Math.sin(i * 2.094) * R, 0));
  const up = new THREE.Vector3(0, 1, 0);
  const bar = (a, b, rad) => {
    const d = _v.copy(b).sub(a); const len = d.length();
    const g = new THREE.CylinderGeometry(rad, rad, len, 6, 1, true).toNonIndexed();
    g.applyQuaternion(_q.setFromUnitVectors(up, d.normalize()));
    const mid = a.clone().add(b).multiplyScalar(0.5); g.translate(mid.x, mid.y, mid.z);
    parts.push(g);
  };
  for (const c of corners) bar(new THREE.Vector3(c.x, c.y, -L / 2), new THREE.Vector3(c.x, c.y, L / 2), 0.13);
  for (let z = -L / 2; z < L / 2 - 0.1; z += 2) for (let i = 0; i < 3; i++) {
    const a = corners[i], b = corners[(i + 1) % 3];
    bar(new THREE.Vector3(a.x, a.y, z), new THREE.Vector3(b.x, b.y, z + 2), 0.06);
    bar(new THREE.Vector3(a.x, a.y, z), new THREE.Vector3(b.x, b.y, z), 0.06);
  }
  const g = mergeGeometries(parts); g.computeBoundingSphere(); return g;
}

function rockMaterial(tex) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0.04 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.triTex = { value: tex }; m.userData.triU = sh.uniforms.triTex;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D triTex; varying vec3 vOP; varying vec3 vON;')
      .replace('#include <map_fragment>', `
        vec3 bw = pow(abs(normalize(vON)), vec3(4.0)); bw /= (bw.x+bw.y+bw.z);
        vec3 tc = texture2D(triTex, vOP.zy*1.3).rgb*bw.x + texture2D(triTex, vOP.xz*1.3).rgb*bw.y + texture2D(triTex, vOP.xy*1.3).rgb*bw.z;
        diffuseColor.rgb *= tc*1.5;`);
  };
  return m;
}

export class DebrisField {
  constructor(scene, t, { seed = 42, radius = 8500, clear = 1300, density = 1 } = {}) {
    this.scene = scene; this.radius = radius;
    this.items = []; this.meshes = []; this.hulks = []; this.clusters = [];
    const r = rng(seed);
    const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / 1.0; };

    // ---------- materials
    const rockM = rockMaterial(t.rock);
    const chunkM = new THREE.MeshStandardMaterial({ color: 0xd7dade, metalness: 0.5, roughness: 0.5, map: t.wreck.map, bumpMap: t.wreck.bump, bumpScale: 1, roughnessMap: t.wreck.rough });
    const metalM = new THREE.MeshStandardMaterial({ color: 0x6b7078, metalness: 0.85, roughness: 0.4 });
    const solarM = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.55, roughness: 0.22, map: t.solar });
    const contM = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.45, roughness: 0.55, map: t.container });
    const hulkM = new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.55, roughness: 0.6, map: t.hulk.map, bumpMap: t.hulk.bump, bumpScale: 2, roughnessMap: t.hulk.rough });

    // [2026-12-09] 実写系のテクスチャ（Gemini 指示書15）。読めるまでは上の作り物の模様のまま。画像が暗め・明るめなので色も合わせる
    // repeat：外板は UV が約83m で1周なので4回（＝1枚20m）。金属片の UV は約4m で1周、太陽電池・コンテナは面ごとに1枚
    const ld = new THREE.TextureLoader();
    const skin = (file, mat, repeat, extra) => ld.load(`textures/${file}.webp`, (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; tx.repeat.set(repeat, repeat);
      mat.map = tx; mat.bumpMap = null; mat.roughnessMap = null; if (extra) extra(mat); mat.needsUpdate = true;
    });
    // 小惑星の岩（指示書17）：三方向から貼る岩のシェーダーの画像を、実写の岩に差し替える
    ld.load('textures/tex_asteroid_rock.webp', (tx) => { tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; tx.generateMipmaps = true;
      const tryApply = () => { if (rockM.userData.triU) { rockM.userData.triU.value = tx; } else requestAnimationFrame(tryApply); }; tryApply(); });
    skin('tex_hull_plating', hulkM, 4, (m) => { m.color.set(0xf0f2f5); m.roughness = 0.6; });
    skin('tex_wreck_chunk', chunkM, 1, (m) => { m.color.set(0xe6e8ec); m.roughness = 0.5; });
    skin('tex_solar_cell', solarM, 1);
    skin('tex_cargo_container', contM, 1, (m) => { m.color.set(0xf2f4f6); });

    // ---------- clusters
    for (let i = 0; i < 16; i++) {
      const d = new THREE.Vector3(r() * 2 - 1, (r() * 2 - 1) * 0.35, r() * 2 - 1).normalize();
      const dist = 1900 + r() * 5600;
      this.clusters.push({ c: d.multiplyScalar(dist), sigma: 260 + r() * 420, announced: false });
    }
    // ---------- hulks
    const hulkSpots = [[1700, 120, -2700, 0.3], [-2700, -260, -1400, 1.9], [600, -180, 3700, 2.6], [-3300, 380, 2600, -0.8]];
    hulkSpots.forEach(([x, y, z, ry], i) => {
      const h = buildHulk(t, 100 + i * 17, hulkM);
      h.group.position.set(x, y, z); h.group.rotation.set(0.2 * (i - 1.5), ry, 0.15 * i);
      scene.add(h.group); h.group.updateMatrixWorld(true);
      for (const c of h.chunks) {
        const p = c.center.clone().applyMatrix4(h.group.matrixWorld);
        this.items.push({ pos: p, vel: new THREE.Vector3(), r: c.radius, h: 0, kind: 'hulk', static: true, mass: 1e9, near: 0, hulk: i });
      }
      this.hulks.push(h);
    });

    // ---------- instanced types
    const sq = () => new THREE.Vector3(1, 0.62 + r() * 0.35, 0.75 + r() * 0.25);
    const types = [
      { kind: 'rock', geo: rockGeo(2, 11, sq()), mat: rockM, n: 600, sc: [2, 14], rf: 0.92 },
      { kind: 'rock', geo: rockGeo(2, 23, sq()), mat: rockM, n: 550, sc: [2, 12], rf: 0.92 },
      { kind: 'rock', geo: rockGeo(4, 37, sq()), mat: rockM, n: 45, sc: [20, 60], rf: 0.9 },
      { kind: 'rock', geo: rockGeo(4, 51, sq()), mat: rockM, n: 30, sc: [25, 70], rf: 0.9 },
      { kind: 'chunk', geo: chunkGeo(3), mat: chunkM, n: 230, sc: [2.5, 9], rf: 0.65 },
      { kind: 'chunk', geo: chunkGeo(8), mat: chunkM, n: 230, sc: [2.5, 9], rf: 0.65 },
      { kind: 'chunk', geo: chunkGeo(15), mat: chunkM, n: 230, sc: [2.5, 9], rf: 0.65 },
      { kind: 'truss', geo: trussGeo(), mat: metalM, n: 190, sc: [0.8, 3], cap: { axis: new THREE.Vector3(0, 0, 1), half: 6, rad: 0.9 } },
      { kind: 'solar', geo: new THREE.BoxGeometry(1, 0.03, 0.55), mat: solarM, n: 220, sc: [5, 14], cap: { axis: new THREE.Vector3(1, 0, 0), half: 0.5, rad: 0.28 } },
      { kind: 'container', geo: new THREE.BoxGeometry(2.5, 2.6, 12), mat: contM, n: 150, sc: [1, 1], cap: { axis: new THREE.Vector3(0, 0, 1), half: 6, rad: 1.45 } },
    ];
    const contColors = [0xd2691e, 0x2f6db5, 0xb22a2a, 0x3c8a4a, 0x9a9a9a, 0xd8b23a].map(c => new THREE.Color(c));

    // [2026-12-11] density（画質「最軽量」で 0.4）：数を間引く。乱数は全部ぶん引くので、残ったデブリの位置・大きさは通常と同じ
    const keepI = (i) => density >= 1 || Math.floor((i + 1) * density) > Math.floor(i * density);
    for (const ty of types) {
      let nk = 0; for (let i = 0; i < ty.n; i++) if (keepI(i)) nk++;
      const mesh = new THREE.InstancedMesh(ty.geo, ty.mat, nk); let j = 0;
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      const br = ty.geo.boundingSphere ? ty.geo.boundingSphere.radius : (ty.geo.computeBoundingSphere(), ty.geo.boundingSphere.radius);
      for (let i = 0; i < ty.n; i++) {
        let pos;
        for (let tries = 0; tries < 30; tries++) {
          if (r() < 0.74) {
            const cl = this.clusters[r() * this.clusters.length | 0];
            pos = new THREE.Vector3(gauss(), gauss() * 0.6, gauss()).multiplyScalar(cl.sigma).add(cl.c);
          } else {
            const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius;
            pos = new THREE.Vector3(Math.cos(a) * d, (r() * 2 - 1) * 1300, Math.sin(a) * d);
          }
          if (pos.length() > clear && pos.length() < radius + 800) break;
        }
        const big = ty.sc[0] >= 20;
        const s = ty.sc[0] + Math.pow(r(), big ? 1 : 2.2) * (ty.sc[1] - ty.sc[0]);
        const item = {
          pos, vel: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(big ? 1 : 7),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)),
          axis: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(),
          spin: (r() - 0.5) * (big ? 0.06 : 0.9), scale: s, kind: ty.kind, mesh, idx: j, static: false,
          mass: s * s * s * (ty.kind === 'rock' ? 2.5 : 0.6), near: 0,
        };
        if (ty.cap) { item.capAxisL = ty.cap.axis; item.h = Math.max(0, ty.cap.half * s - ty.cap.rad * s); item.r = ty.cap.rad * s + (ty.kind === 'solar' ? 0 : 0.2); item.axisW = new THREE.Vector3(); }
        else { item.h = 0; item.r = br * s * ty.rf; }
        const cc = ty.kind === 'container' ? contColors[r() * contColors.length | 0] : null;
        if (!keepI(i)) continue;
        if (cc) mesh.setColorAt(j, cc);
        this.items.push(item); j++;
      }
      scene.add(mesh); this.meshes.push(mesh);
    }
    this.dynamic = this.items.filter(i => !i.static);
    this.maxR = this.items.reduce((m, i) => Math.max(m, i.r + i.h), 0);
    this.head = new Int32Array(TABLE); this.next = new Int32Array(this.items.length);
    this.update(0);
  }

  _hash(ix, iy, iz) { return ((Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663) ^ Math.imul(iz, 83492791)) >>> 0) & (TABLE - 1); }

  update(dt) {
    const R = this.radius + 1500;
    for (const it of this.dynamic) {
      if (dt > 0) {
        it.pos.addScaledVector(it.vel, dt);
        if (it.vel.lengthSq() > 64) it.vel.multiplyScalar(Math.exp(-0.3 * dt));
        if (it.pos.lengthSq() > R * R && it.pos.dot(it.vel) > 0) it.vel.multiplyScalar(-1);
        if (it.spin !== 0) it.quat.premultiply(_q.setFromAxisAngle(it.axis, it.spin * dt));
      }
      if (it.axisW) it.axisW.copy(it.capAxisL).applyQuaternion(it.quat);
      // 非表示（テスト場・ワープ先）でも移動と当たり判定は更新する。
      // 表示用の行列だけ省き、再表示したフレームで現在位置を反映する。
      if (it.mesh.visible) {
        _m.compose(it.pos, it.quat, _s.setScalar(it.scale));
        it.mesh.setMatrixAt(it.idx, _m);
      }
    }
    for (const m of this.meshes) if (m.visible) m.instanceMatrix.needsUpdate = true;
    // grid
    this.head.fill(-1);
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i].pos;
      const h = this._hash(Math.floor(p.x / CELL), Math.floor(p.y / CELL), Math.floor(p.z / CELL));
      this.next[i] = this.head[h]; this.head[h] = i;
    }
    for (const h of this.hulks) for (const sp of h.sparks) {
      sp.userData.ph += dt * (6 + Math.random() * 10);
      sp.material.opacity = Math.random() < 0.08 ? 0 : 0.5 + 0.5 * Math.sin(sp.userData.ph);
    }
  }

  /** call fn(item) for all items whose cell is within reach of sphere (p, r) */
  query(p, r, fn) {
    const reach = Math.ceil((r + this.maxR) / CELL);
    const cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL), cz = Math.floor(p.z / CELL);
    for (let x = cx - reach; x <= cx + reach; x++) for (let y = cy - reach; y <= cy + reach; y++) for (let z = cz - reach; z <= cz + reach; z++) {
      const h = this._hash(x, y, z);
      for (let i = this.head[h]; i !== -1; i = this.next[i]) {
        const it = this.items[i];
        const q = it.pos;
        if (Math.floor(q.x / CELL) !== x || Math.floor(q.y / CELL) !== y || Math.floor(q.z / CELL) !== z) continue;
        fn(it, i);
      }
    }
  }

  /** signed surface distance from p to item; writes closest axis point into out */
  dist(it, p, out) {
    out.copy(it.pos);
    if (it.h > 0) {
      const t = clamp(_v2.copy(p).sub(it.pos).dot(it.axisW), -it.h, it.h);
      out.addScaledVector(it.axisW, t);
    }
    return p.distanceTo(out) - it.r;
  }

  clusterAt(p) {
    for (const c of this.clusters) if (p.distanceTo(c.c) < c.sigma * 0.9) return c;
    return null;
  }
}
