// One-time captures at start-up: reflection cards (orthographic) and the box probe (cube). Nothing here runs per frame.
import * as THREE from 'three';
const HF = THREE.HalfFloatType;
// def: { o:[bottom-left], u:[axis], v:[axis], w, h, front, back (metres before/behind the plane), px, show(mesh)->bool }
export function captureCards(renderer, scene, meshes, defs, scale = 1) {
  const cam = new THREE.OrthographicCamera(), out = [], vis = meshes.map(m => m.visible), bg = scene.background; scene.background = null; const old = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(); renderer.setClearColor(0, 0);
  for (const d of defs) { const u = new THREE.Vector3(...d.u), v = new THREE.Vector3(...d.v), n = u.clone().cross(v), W = Math.max(16, Math.round(d.w * d.px * scale)), H = Math.max(16, Math.round(d.h * d.px * scale));
    const rt = new THREE.WebGLRenderTarget(W, H, { type:HF, minFilter:THREE.LinearMipmapLinearFilter, generateMipmaps:true, samples:4 }); const c = new THREE.Vector3(...d.o).addScaledVector(u, d.w/2).addScaledVector(v, d.h/2);
    cam.left=-d.w/2; cam.right=d.w/2; cam.bottom=-d.h/2; cam.top=d.h/2; cam.near=0; cam.far=d.front+d.back; cam.position.copy(c).addScaledVector(n, d.front); cam.up.copy(v); cam.lookAt(c); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    meshes.forEach(m => m.visible = d.show(m)); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); out.push({ rt, o:new THREE.Vector3(...d.o), u, v, s:new THREE.Vector4(1/d.w, 1/d.h, W/d.w, d.portal?1:0), bytes:W*H*8*4/3 }); }
  meshes.forEach((m,i) => m.visible = vis[i]); scene.background = bg; renderer.setRenderTarget(null); renderer.setClearColor(old, oa); return out; }
export function captureProbe(renderer, scene, pos, size) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type:HF, minFilter:THREE.LinearMipmapLinearFilter, generateMipmaps:true }); const c = new THREE.CubeCamera(.05, 120, rt); c.position.copy(pos); scene.add(c); c.update(renderer, scene); scene.remove(c); rt.bytes = size*size*6*8*4/3; return rt; }
