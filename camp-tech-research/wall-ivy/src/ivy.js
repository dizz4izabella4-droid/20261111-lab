// ツタの表現。A/D=立体, B/C=写真の板, E=壁への焼き込み
import * as T from 'three';
import { U, HT, BAY, BAYS, H, plan, toWorld, archDist } from './wall.js';
import { rng } from './grow.js';

export const NP = 16, VN = 1 + NP * 2;
// ---- 葉の形: 輪郭16点を頂点テクスチャに入れ、葉の種類は番号で選ぶ（1回の描画で全種類）
export function leafShapes(json) {
  const all = [...json.photo, ...json.proc], pos = new Float32Array(VN * 16 * 4), uvn = new Float32Array(VN * 16 * 4);
  const z = (x, y) => .10 * Math.sqrt(x * x + .0016) - .13 * (x * x + y * y) + .018 * Math.sin(Math.atan2(y, x) * 5 + 1.3) * Math.min(1, Math.hypot(x, y) * 2);
  all.forEach((e, v) => { for (let i = 0; i < VN; i++) {
    const r = i ? (i - 1) % NP : 0, k = i === 0 ? 0 : i <= NP ? .55 : 1, x = e.p[r][0] * k, y = e.p[r][1] * k, o = (v * VN + i) * 4, d = .01;
    pos.set([x, y, z(x, y), 0], o);
    const nx = -(z(x + d, y) - z(x - d, y)) / (2 * d), ny = -(z(x, y + d) - z(x, y - d)) / (2 * d), l = Math.hypot(nx, ny, 1);
    uvn.set([e.buv[0] + (e.uv[r][0] - e.buv[0]) * k, e.buv[1] + (e.uv[r][1] - e.buv[1]) * k, nx / l, ny / l], o); } });
  const mk = a => { const t = new T.DataTexture(a, VN, 16, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t; };
  return { tPos: mk(pos), tUv: mk(uvn), pos };
}
// 索引は 近景48枚ぶん → 中景16枚ぶん の順。描く範囲だけを切り替える
function leafGeo() {
  const g = new T.BufferGeometry(), id = new Float32Array(VN), idx = []; for (let i = 0; i < VN; i++) id[i] = i;
  const m = i => 1 + i % NP, o = i => 1 + NP + i % NP;
  for (let i = 0; i < NP; i++) idx.push(0, m(i), m(i + 1), m(i), o(i), o(i + 1), m(i), o(i + 1), m(i + 1));
  for (let i = 0; i < NP; i++) idx.push(0, o(i), o(i + 1));
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(VN * 3), 3)); g.setAttribute('vid', new T.BufferAttribute(id, 1)); g.setIndex(idx); g.setDrawRange(NP * 9, NP * 3); return g;
}
export const shared = { uTime: { value: 0 }, uWind: { value: 0 }, uEye: { value: new T.Vector3() }, uFade: { value: new T.Vector2(1e6, 1e6) }, uVar: { value: 0 }, tPos: { value: null }, tUv: { value: null } };
const VH = `uniform highp sampler2D tPos,tUv; uniform float uVar,uTime,uWind; uniform vec3 uEye; uniform vec2 uFade; attribute float vid; attribute vec4 aInfo; varying vec3 vTint; varying float vAO;
`;
const V0 = `ivec2 ij=ivec2(int(vid+.5),int(aInfo.x+uVar+.5)); vec4 LP=texelFetch(tPos,ij,0),LQ=texelFetch(tUv,ij,0);
 float br=.78+.42*aInfo.y; vTint=vec3(br*(.94+.16*aInfo.z),br,br*(1.05-.22*aInfo.z)); vAO=mix(.42,1.,aInfo.w);
`;
const V1 = `vec3 transformed=LP.xyz; { vec3 bw=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float th=mix(uFade.x,uFade.y,aInfo.y),k=1.-smoothstep(th,th+1.,distance(uEye,bw));
 float w=sin(uTime*1.6+bw.x*1.3+aInfo.z*2.5)*.6+sin(uTime*3.7+aInfo.y*6.28)*.4; transformed.z+=uWind*w*.16*dot(LP.xy,LP.xy)-uWind*w*.08*LP.y; transformed*=k; }
`;
export function patchLeaf(m, depth) {
  m.onBeforeCompile = s => { for (const k in shared) s.uniforms[k] = shared[k];
    s.vertexShader = VH + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n' + V0 + (depth ? '' : 'vMapUv=LQ.xy;')).replace('#include <begin_vertex>', V1);
    if (!depth) { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(LQ.zw,sqrt(max(0.,1.-dot(LQ.zw,LQ.zw))));');
      s.fragmentShader = 'varying vec3 vTint; varying float vAO;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb*=vTint;').replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vAO; reflectedLight.indirectSpecular*=vAO; reflectedLight.directDiffuse*=mix(1.,vAO,.35);'); } };
  m.customProgramCacheKey = () => 'leaf' + (depth ? 'd' : 'c'); return m;
}
// 葉1枚の枠。w=true で実際の壁、false で展開図（焼き込み用）
const X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), P = new T.Vector3();
export function leafMatrix(l, m, world) {
  const c = Math.cos(l.dir), s = Math.sin(l.dir), st = Math.sin(l.tilt * .55), ct = Math.sqrt(1 - st * st), sr = Math.sin(l.roll) * .8, cr = Math.sqrt(1 - sr * sr);
  Y.set(-c * ct, -s * ct, -st); X.set(-s * cr, c * cr, sr); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y);
  P.set(l.u, l.y, l.h);
  if (world) { const p = plan(l.u); for (const v of [X, Y, Z]) v.set(v.x * p.c - v.z * p.s, v.y, v.x * p.s + v.z * p.c); toWorld(l.u, l.y, l.h, P); }
  return m.makeBasis(X.multiplyScalar(l.size), Y.multiplyScalar(l.size), Z.multiplyScalar(l.size)).setPosition(P);
}
function leafMesh(ls, geo, mat, world) {
  const g = geo.clone(), me = new T.InstancedMesh(g, mat, ls.length), info = new Float32Array(ls.length * 4), m = new T.Matrix4(), b = new T.Box3();
  ls.forEach((l, i) => { me.setMatrixAt(i, leafMatrix(l, m, world)); b.expandByPoint(P); info.set([l.young ? 6 + (l.rnd * 2 | 0) : l.rnd * 6 | 0, l.rnd2, (l.rnd * 7.13) % 1, Math.min(1, l.lay * .75 + .25 + .2 * l.rnd2)], i * 4); });
  g.setAttribute('aInfo', new T.InstancedBufferAttribute(info, 4)); b.expandByScalar(.12); me.boundingBox = b; me.boundingSphere = b.getBoundingSphere(new T.Sphere()); return me;
}
// ---- 茎と葉柄
function stemGeo(stems, leaves, world, sides, petiole) {
  const pos = [], nor = [], col = [], idx = [], o = new T.Vector3(), q = new T.Vector3(), t = new T.Vector3(), n = new T.Vector3(), b = new T.Vector3();
  const w = (p, v) => world ? toWorld(p[0], p[1], p[2], v) : v.set(p[0], p[1], p[2]);
  const tube = (pts, sd, cf) => { const base = pos.length / 3; for (let i = 0; i < pts.length; i++) {
      w(pts[i], o); w(pts[Math.min(pts.length - 1, i + 1)], q); w(pts[Math.max(0, i - 1)], t); q.sub(t).normalize(); const p = world ? plan(pts[i][0]) : { s: 0, c: 1 }; n.set(-p.s, 0, p.c); b.crossVectors(q, n).normalize(); n.crossVectors(b, q); const c = cf(i / (pts.length - 1));
      for (let k = 0; k < sd; k++) { const a = k / sd * 6.2832 + .5, r = pts[i][3], x = Math.cos(a), y = Math.sin(a); pos.push(o.x + (n.x * x + b.x * y) * r, o.y + (n.y * x + b.y * y) * r, o.z + (n.z * x + b.z * y) * r); nor.push(n.x * x + b.x * y, n.y * x + b.y * y, n.z * x + b.z * y); col.push(...c); }
      if (i) for (let k = 0; k < sd; k++) { const a = base + (i - 1) * sd + k, c2 = base + (i - 1) * sd + (k + 1) % sd; idx.push(a, c2, a + sd, c2, c2 + sd, a + sd); } } };
  for (const s of stems) { const st = s.filter((_, i) => i % 2 === 0 || i === s.length - 1); tube(st, sides, f => { const k = .8 + .2 * Math.sin(f * 37); return [.23 * k + .02 * f, .155 * k + .06 * f, .088 * k]; }); }
  if (petiole) for (const l of leaves) { const a = l.stem, e = [l.u, l.y, l.h, .0011 + l.size * .008], m = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2 + .006, Math.max(a[2], e[2]) + .006, e[3]]; tube([[...a, e[3] * 1.3], m, e], 3, () => [.17, .21, .07]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
export function buildSolid(data, texPhoto, texProc) {
  const geo = leafGeo(), grp = new T.Group(), CL = 9, clusters = [];
  const mat = patchLeaf(new T.MeshStandardMaterial({ map: texPhoto, roughness: .58, side: T.DoubleSide, envMapIntensity: .5 })), dep = patchLeaf(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }), true);
  const smat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85 });
  for (let i = 0; i < CL; i++) { const a = U * i / CL, b = U * (i + 1) / CL, ls = data.leaves.filter(l => l.u >= a && l.u < b); if (!ls.length) continue;
    const n = leafMesh(ls, geo, mat, true), st = data.stems.filter(s => s[0][0] >= a && s[0][0] < b), sn = new T.Mesh(stemGeo(st, ls, true, 5, true), smat), sf = new T.Mesh(stemGeo(st, ls, true, 3, false), smat);
    n.customDepthMaterial = dep; n.onBeforeShadow = () => n.geometry.setDrawRange(NP * 9, NP * 3); n.onAfterShadow = () => n.near && n.geometry.setDrawRange(0, NP * 9); sn.castShadow = false;
    for (const m of [n, sn, sf]) { m.castShadow = m !== sn; m.receiveShadow = true; grp.add(m); }
    clusters.push({ n, sn, sf, box: n.boundingBox }); }
  const eyeD = new T.Vector3();
  return { grp, set(v) { mat.map = v === 'A' ? texProc : texPhoto; shared.uVar.value = v === 'A' ? 8 : 0; }, lod(eye, fade) { for (const c of clusters) { const d = c.box.distanceToPoint(eye), on = d < fade.y + 1, near = d < 3; c.n.visible = on; c.n.near = near; c.n.geometry.setDrawRange(near ? 0 : NP * 9, near ? NP * 9 : NP * 3); c.sn.visible = on && near; c.sf.visible = on && !near; } } };
}
// ---- 焼き込み: 立体のツタを展開図へ正射影で描き、色と法線を1枚ずつ持つ
export function bakeFlat(renderer, data, tex) {
  const W = 3264, Hh = 752, mk = s => new T.WebGLRenderTarget(W, Hh, s ? { samples: 4, minFilter: T.NearestFilter, magFilter: T.NearestFilter } : { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 8 });
  const copy = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main(){gl_FragColor=texture2D(t,v);}' })); copy.frustumCulled = false; const cs = new T.Scene(); cs.add(copy);
  const cam = new T.OrthographicCamera(0, U, HT, 0, 0, 2); cam.position.z = 1; const sc = new T.Scene(), out = [];
  const fs = o => o ? 'gl_FragColor=vec4(n*.5+.5,1.);' : 'gl_FragColor=vec4(sqrt(c),1.);';
  for (const o of [0, 1]) {
    const lm = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...shared, map: { value: tex } }, vertexShader: VH + `varying vec2 vU; varying vec3 vN; varying float vH; void main(){ ${V0} vU=LQ.xy; mat3 m=mat3(instanceMatrix); vN=normalize(m*vec3(LQ.zw,sqrt(max(0.,1.-dot(LQ.zw,LQ.zw))))); vec4 p=instanceMatrix*vec4(LP.xyz,1.); vH=p.z; gl_Position=projectionMatrix*viewMatrix*p; }`,
      fragmentShader: `uniform sampler2D map; varying vec2 vU; varying vec3 vN,vTint; varying float vAO,vH; void main(){ vec3 c=texture2D(map,vU).rgb*vTint*mix(.7,1.,vAO)*mix(.7,1.,smoothstep(.0,.06,vH)),n=normalize(vN); ${fs(o)} }` });
    const sm = new T.ShaderMaterial({ vertexShader: 'attribute vec3 color; varying vec3 vC,vN; void main(){vC=color;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vC,vN; void main(){vec3 c=vC*.7,n=normalize(vN); ${fs(o)} }` });
    const a = leafMesh(data.leaves, leafGeo(), lm, false), b = new T.Mesh(stemGeo(data.stems, data.leaves, false, 5, true), sm); a.frustumCulled = b.frustumCulled = false; sc.clear(); sc.add(a, b);
    const ms = mk(1), rt = mk(0), f = shared.uVar.value; shared.uVar.value = 0; renderer.setRenderTarget(ms); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, cam); copy.material.uniforms.t.value = ms.texture; renderer.setRenderTarget(rt); renderer.render(cs, cam); ms.dispose(); renderer.setRenderTarget(null); shared.uVar.value = f; out.push(rt.texture); a.geometry.dispose(); b.geometry.dispose(); lm.dispose(); sm.dispose();
  }
  return out;
}
// ---- 接地の陰: 葉の落ちる位置をぼかした1枚
export function contactMap(paint) {
  const c = document.createElement('canvas'), W = c.width = 1632, Hh = c.height = 376, x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, Hh); paint(x, W / U, Hh / HT, Hh);
  const s = document.createElement('canvas'); s.width = W / 4; s.height = Hh / 4; const y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, s.width, s.height); x.globalAlpha = .6; x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, W, Hh);
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; return t;
}
export const paintLeaves = ls => (x, sx, sy, Hh) => { x.fillStyle = 'rgba(0,0,0,.42)'; for (const l of ls) { x.beginPath(); x.ellipse((l.u + Math.cos(l.dir) * l.size * .3) * sx, Hh - (l.y + Math.sin(l.dir) * l.size * .3 - .012) * sy, l.size * .62 * sx, l.size * .62 * sy, 0, 0, 7); x.fill(); } };
// ---- 写真の板の置き場所: 立体版と同じ範囲・同じ被覆になるまで、向きと大きさを変えて重ねる
export function placePhotos(data, alphaImg) {
  const K = 48, c = document.createElement('canvas'); c.width = c.height = K; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(alphaImg, 0, 0, K, K); const d = x.getImageData(0, 0, K, K).data, pts = [];
  for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const a = d[(j * K + i) * 4]; if (a > 110) pts.push([(i + .5) / K - .5, .5 - (j + .5) / K]); }
  const C = .03, W = Math.ceil(U / C), Hh = Math.ceil(HT / C), want = new Uint8Array(W * Hh), have = new Uint8Array(W * Hh), R = rng(5);
  for (const l of data.leaves) { const cu = l.u + Math.cos(l.dir) * l.size * .3, cy = l.y + Math.sin(l.dir) * l.size * .3, r = l.size * .55; for (let a = -r; a <= r; a += C * .6) for (let b = -r; b <= r; b += C * .6) if (a * a + b * b < r * r) { const i = (cu + a) / C | 0, j = (cy + b) / C | 0; if (i >= 0 && j >= 0 && i < W && j < Hh) want[j * W + i] = 1; } }
  let nw = 0; for (const v of want) nw += v; const list = []; let got = 0;
  for (let t = 0; t < 26000 && got < nw * .74; t++) {
    const p = { u: R() * U, y: R() * HT, a: (R() + R() - 1) * 1.1, s: .9 + .5 * R(), f: R() < .5 ? -1 : 1 }, cs = Math.cos(p.a) * p.s, sn = Math.sin(p.a) * p.s; let inn = 0, nu = 0, bad = 0; const cells = [];
    for (const [a, b] of pts) { const uu = p.u + a * p.f * cs - b * sn, yy = p.y + a * p.f * sn + b * cs; if (uu < 0 || uu >= U || yy < 0 || yy > HT + .02 || archDist(uu, yy) < -.01) { bad++; if (bad > 3) break; continue; } const k = Math.min(Hh - 1, yy / C | 0) * W + (uu / C | 0); if (want[k]) { inn++; if (!have[k]) { nu++; } } cells.push(k); }
    const need = .82 - .3 * t / 26000, nn = .5 - .38 * t / 26000; if (bad > 3 || inn < pts.length * need || nu < pts.length * nn) continue;
    for (const k of cells) if (want[k] && !have[k]) { have[k] = 1; got++; } p.lay = list.length; list.push(p);
  }
  return { list, cover: got / nw };
}
export function buildPhotos(list, texRaw, texFix) {
  const mk = (conform) => { const out = []; for (let bay = 0; bay < BAYS; bay++) {
      const pos = [], uv = [], idx = [], nor = [], n = conform ? 16 : 1, o = new T.Vector3();
      for (const p of list) { if ((p.u / BAY | 0) !== bay) continue; const base = pos.length / 3, cs = Math.cos(p.a) * p.s, sn = Math.sin(p.a) * p.s, pc = plan(p.u), hh = .012 + (p.lay % 5) * .009;
        for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const a = i / n - .5, b = j / n - .5, du = a * p.f * cs - b * sn, dy = a * p.f * sn + b * cs;
          if (conform) { const u = Math.min(U, Math.max(0, p.u + du)), y = p.y + dy, e = .04; toWorld(u, y, H(u, y) + hh, o); pos.push(o.x, o.y, o.z); const q = plan(u), gx = -(H(u + e, y) - H(u - e, y)) / (2 * e) * .6 + Math.sin(u * 31 + p.lay) * .18, gy = -(H(u, y + e) - H(u, y - e)) / (2 * e) * .6 + .25 + Math.sin(y * 37 + p.lay) * .18, l = Math.hypot(gx, gy, 1); nor.push((gx * q.c - q.s) / l, gy / l, (gx * q.s + q.c) / l); }
          else { pos.push(pc.x + du, p.y + dy, pc.z + .075 + (p.lay % 5) * .004); nor.push(0, 0, 1); }
          uv.push(i / n, j / n); if (i < n && j < n) { const k = base + j * (n + 1) + i; p.f > 0 ? idx.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1) : idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); } } }
      if (!pos.length) continue; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const m = new T.Mesh(g, conform ? mC : mB); m.castShadow = m.receiveShadow = true; out.push(m); } const G = new T.Group(); G.add(...out); return G; };
  const mB = new T.MeshStandardMaterial({ map: texRaw, alphaTest: .5, roughness: .58, side: T.DoubleSide, envMapIntensity: .5 }), mC = new T.MeshStandardMaterial({ map: texFix, alphaTest: .5, roughness: .58, side: T.DoubleSide, envMapIntensity: .5 });
  return { B: mk(false), C: mk(true) };
}
// 透過を整えた絵。縮小版ごとに葉の面積をそろえる
export function fixedPhoto(rgb, a) {
  const S = 1024, cv = im => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, S, S); return x.getImageData(0, 0, S, S).data; };
  const A = cv(rgb), B = cv(a); let d = new Uint8Array(S * S * 4); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const s = (j * S + i) * 4, o = ((S - 1 - j) * S + i) * 4; d[o] = A[s]; d[o + 1] = A[s + 1]; d[o + 2] = A[s + 2]; d[o + 3] = B[s]; }
  const cover = q => { let n = 0; for (let i = 3; i < q.length; i += 4) n += q[i] > 127; return n / (q.length / 4); }, c0 = cover(d), mips = [{ data: d, width: S, height: S }]; let prev = d, s = S;
  while (s > 1) { const h = s >> 1, n = new Uint8Array(h * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < h; i++) for (let k = 0; k < 4; k++) { const p = (j * 2 * s + i * 2) * 4 + k; n[(j * h + i) * 4 + k] = (prev[p] + prev[p + 4] + prev[p + s * 4] + prev[p + s * 4 + 4]) / 4; }
    let lo = .5, hi = 6; const out = n.slice(); if (h > 4) { for (let t = 0; t < 12; t++) { const m = (lo + hi) / 2; let c = 0; for (let i = 3; i < n.length; i += 4) c += n[i] * m > 127; c / (h * h) > c0 ? hi = m : lo = m; } for (let i = 3; i < n.length; i += 4) out[i] = Math.min(255, n[i] * hi); } mips.push({ data: out, width: h, height: h }); prev = n; s = h; }
  const t = new T.DataTexture(d, S, S); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// 計測用: 画面に塗られる葉の三角形の面積（画素）。重なりも数える
export function solidArea(data, pos, mvp, w, h) {
  const m = new T.Matrix4(), v = [0, 1, 2].map(() => new T.Vector4()); let s = 0;
  for (const l of data.leaves) { leafMatrix(l, m, true).premultiply(mvp); const k = l.young ? 6 + (l.rnd * 2 | 0) : l.rnd * 6 | 0; for (let i = 0; i < NP; i++) { [0, 1 + NP + i, 1 + NP + (i + 1) % NP].forEach((q, j) => { const o = (k * VN + q) * 4; v[j].set(pos[o], pos[o + 1], pos[o + 2], 1).applyMatrix4(m); }); s += tri(v, w, h); } } return s;
}
export function meshArea(grp, mvp, w, h) { let s = 0; const v = [0, 1, 2].map(() => new T.Vector4()); for (const me of grp.children) { const p = me.geometry.attributes.position, ix = me.geometry.index; for (let i = 0; i < ix.count; i += 3) { for (let j = 0; j < 3; j++) { const q = ix.getX(i + j); v[j].set(p.getX(q), p.getY(q), p.getZ(q), 1).applyMatrix4(mvp); } s += tri(v, w, h); } } return s; }
function tri(v, w, h) { // 画面の外は切り落とす
  let p = v.map(a => [a.x, a.y, a.w]); for (const f of [a => a[2] - .05, a => a[2] - a[0], a => a[2] + a[0], a => a[2] - a[1], a => a[2] + a[1]]) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], x = f(a), y = f(b); if (x >= 0) o.push(a); if (x * y < 0) { const t = x / (x - y); o.push(a.map((q, j) => q + (b[j] - q) * t)); } } p = o; if (p.length < 3) return 0; }
  let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] / a[2] * b[1] / b[2] - b[0] / b[2] * a[1] / a[2]; } return Math.abs(s) / 2 * w * h / 4;
}
