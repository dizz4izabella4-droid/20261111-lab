// [2026-12-20] 実地：予備計器（?panel=new）。ランプ・丸い計器・丸いレーダーができる／発艦で順に点く／右の画面に武器の状態／エラーなし。既定（panel なし）は前のまま
// Run: node tests/cockpit/t_backup_panel.mjs <roman>
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(process.argv[2] || path.join(here, '..', '..'));
if (!process.env.CHILD) {
  if (!fs.existsSync(path.join(root, 'node_modules/three/build/three.module.js'))) { console.log('SKIP'); process.exit(0); }
  let out = '', all = true;
  for (const [tag, search] of [['new', '?q=low&panel=new'], ['default', '?q=low']]) {
    const r = spawnSync(process.execPath, ['--import', path.join(root, 'tests/boot/boot_register.mjs'), fileURLToPath(import.meta.url), root], { cwd: root, env: { ...process.env, CHILD: tag, ROMAN: root, SEARCH: search, IMGLOAD: '1' }, encoding: 'utf8', timeout: 280000 });
    out += r.stdout || ''; if (!/SUB_OK=true/.test(r.stdout || '')) { all = false; out += (r.stderr || '').slice(-1500); }
  }
  process.stdout.write(out); console.log(`ALL_PASSED=${all}`);
  process.exit(0);
}
const tag = process.env.CHILD;
await import('../boot/fake_browser.mjs');
await import(root + '/js/main.js');
const stepT = () => new Promise((r) => setTimeout(r, 4));
const raf = async (k) => { for (let i = 0; i < k; i++) { await stepT(); const q = [...globalThis.__raf.entries()]; globalThis.__raf.clear(); for (const [, f] of q) f(performance.now()); } };
for (let i = 0; i < 600; i++) { await raf(1); if (/READY/.test(globalThis.document.getElementById('loadmsg').textContent)) break; }
const errs = []; const ce = console.error; console.error = (...a) => { errs.push(a.join(' ')); ce(...a); };
globalThis.__fireWin('pointerdown', {}); window.__game.startNoOrders();
const G = window.__game, S = G.S, C = G.cockpit;
let all = true; const rep = (n, ok, d) => { if (!ok) all = false; console.log(`${ok ? 'PASS' : 'FAIL'} | ${tag}:${n} — ${d}`); };
const until = async (fn, n = 3000) => { for (let i = 0; i < n && !fn(); i++) await raf(1); return fn(); };
if (tag === 'default') {
  await raf(60);
  rep('no_panel', !C.panel && C.radarG && C.radarG.scale.x === 1, `panel=${!!C.panel} scale=${C.radarG && C.radarG.scale.x}`);
} else {
  rep('built', !!(C.panel && C.panel.lampL && C.panel.att && C.panel.spd && C.panel.alt) && Math.abs(C.radarG.scale.x - 1.12) < 1e-6, `panel=${!!C.panel} scale=${C.radarG.scale.x}`);
  await until(() => S.mode === 'prep' && S.lift && S.lift !== 'pending', 2000);
  const seen = new Set(); for (let i = 0; i < 1500 && !(S.lift && S.lift.done); i++) { G.step(1, 1 / 30); const q = C.seq; seen.add(!q ? 'full' : q.lamps === 'off' ? 'off' : q.lamps === 'test' ? 'test' : typeof q.dials === 'number' ? 'sweep' : 'on'); } G.step(2, 1 / 30); if (!C.seq) seen.add('full');
  rep('boot_order', ['off', 'test', 'sweep', 'on', 'full'].every((x) => seen.has(x)), [...seen].join(','));
  const d = []; const um = C.updateMFD.bind(C); C.updateMFD = (dt, x) => { d.push(x); return um(dt, x); }; await raf(10);
  const x = d[d.length - 1] || {};
  rep('weapon_data', !!(x.wpn && typeof x.wpn.msl === 'number' && /READY|CHG|COOL|FIRE/.test(x.wpn.lz) && Array.isArray(x.wingSt)), JSON.stringify(x.wpn) + ' wing=' + JSON.stringify(x.wingSt));
}
// [2026-12-20] 低い横長（1249×560）・アサルトフォームの視野（66°）でも、左右の計器画面の下の縁が画面に入る
{ const THREE = await import('three'); const cam = C.camera, fakeP = { accelLocal: new THREE.Vector3(), angVel: new THREE.Vector3(), vibration: 0 }, sh = { x: 0, y: 0, z: 0 };
  let worst = 9;
  for (const fov of [72, 66]) {
    cam.fov = fov; cam.aspect = 1249 / 560; cam.updateProjectionMatrix();
    for (let i = 0; i < 120; i++) C.updateHead(1 / 30, fakeP, sh);
    C.scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
    for (const name of ['left', 'right']) {
      const tex = C.mfds[name].tex; let mesh = null; C.rig.traverse((o) => { if (o.isMesh && o.material && o.material.map === tex) mesh = o; });
      const pos = mesh.geometry.attributes.position, v = new THREE.Vector3();
      for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).multiplyScalar(1.3); mesh.localToWorld(v); v.project(cam); worst = Math.min(worst, v.y); }   // 1.25倍＝枠の分
    }
  }
  // 飛行中の G：頭が上へ 0.15m・前へ 0.1m 動いても（いちばん計器盤が下へ逃げる向き）
  { cam.fov = 66; cam.updateProjectionMatrix(); for (let i = 0; i < 60; i++) { C.headVel.set(0, 0, 0); C.headPos.set(0, 0.15, -0.1); C.panelLift = C.panelLift || 0;
      const hp = C.headPos.clone(); C.updateHead(1 / 30, fakeP, sh); C.headPos.copy(hp); C.camera.position.copy(hp); }
    C.scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
    for (const name of ['left', 'right']) { const tex = C.mfds[name].tex; let mesh = null; C.rig.traverse((o) => { if (o.isMesh && o.material && o.material.map === tex) mesh = o; });
      const pos = mesh.geometry.attributes.position, v = new THREE.Vector3(); for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).multiplyScalar(1.3); mesh.localToWorld(v); v.project(cam); worst = Math.min(worst, v.y); } } }
  rep('panel_fits_low_wide', worst > -0.93, `lowest NDC y=${worst.toFixed(3)} （−1 が画面の下の端。下に余白 −0.93 より上）`);
}
// [2026-12-21] 本人の白線の指摘：左右の計器画面が台に隠れていた。目の位置から画面の上の点（9×9）を見て、最初に当たるのがその画面自身であること
{ const THREE = await import('three'); const cam = C.camera; cam.fov = 72; cam.aspect = 1249 / 560; cam.updateProjectionMatrix();
  C.headPos.set(0, 0, 0); C.headVel.set(0, 0, 0); C.headRot.set(0, 0, 0); cam.position.set(0, 0, 0); cam.quaternion.identity();
  C.scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
  const rc = new THREE.Raycaster(); let seen = 0, all = 0; const blockers = new Set();
  for (const name of ['left', 'right']) {
    const tex = C.mfds[name].tex; let mesh = null; C.rig.traverse((o) => { if (o.isMesh && o.material && o.material.map === tex) mesh = o; });
    const w = mesh.geometry.parameters.width, v = new THREE.Vector3();
    for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
      v.set((i / 8 - 0.5) * w * 0.96, (j / 8 - 0.5) * w * 0.96, 0); mesh.localToWorld(v);
      rc.set(cam.position, v.clone().sub(cam.position).normalize());
      const hit = rc.intersectObjects(C.rig.children, true).find((h) => h.object.visible && h.object.material && h.object.material.visible !== false && !(h.object.material.transparent && h.object.material.opacity < 0.05));
      all++; if (hit && hit.object === mesh) seen++; else if (hit) blockers.add(hit.object.geometry.type);
    }
  }
  rep('side_screens_unblocked', seen === all, `見えている点 ${seen}/${all}　手前にある物：${[...blockers].join(',') || 'なし'}`);
}
rep('no_errors', errs.length === 0, `errors=${errs.length} ${errs.slice(0, 2).join(' | ')}`);
console.log(`SUB_OK=${all}`);
process.exit(0);
