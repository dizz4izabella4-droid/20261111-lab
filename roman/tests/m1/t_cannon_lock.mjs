// 使い方: node tests/m1/t_cannon_lock.mjs <three を解決できる roman のコピー>  [2026-12-16] 砲の印は遭遇するまで出さない
const R = process.argv[2];
const mk = () => ({ style: {}, classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, has(c) { return this.s.has(c); } }, offsetWidth: 0, querySelector() { return this._sp || (this._sp = { textContent: '' }); } });
globalThis.document = { getElementById: () => null, createElement: () => mk(), body: { appendChild() {} }, head: { appendChild() {} } };
const THREE = await import(R + '/node_modules/three/build/three.module.js');
const { MissionM1 } = await import(R + '/js/mission_m1.js');
const { NAV } = await import(R + '/js/m1_nav.js');
const shown = []; let tones = 0;
const o = Object.create(MissionM1.prototype);
Object.assign(o, { active: true, phase: 'P1', cannonDown: false, tgtLock: false, cannonC: new THREE.Vector3(0, 1500, -110000), tgt: mk(),
  nav: { done: false, update() {}, hide() {} },
  d: { player: { pos: new THREE.Vector3() }, hud: { marker: (el, p) => shown.push(p) }, audio: { lockTone: () => tones++ }, mlog() {} } });
const cam = new THREE.PerspectiveCamera(72, 1.8, 0.5, 40000);
const place = (z, lookFwd = true) => { o.d.player.pos.set(0, 1500, z); cam.position.copy(o.d.player.pos); cam.lookAt(0, 1500, lookFwd ? z - 100 : z + 100); cam.updateMatrixWorld(); };
let ok = true; const ck = (c, m) => { console.log(c ? 'ok' : 'FAIL', m); if (!c) ok = false; };
place(-20000); o.hudMarker(cam); ck(!shown.length && o.tgt.style.display === 'none' && o.guidePos() === null, '遠いうちは印も矢印も出ない');
place(-110000 + NAV.showTarget - 500, false); o.hudMarker(cam); ck(!shown.length, '近くても砲が見えていなければ出ない');
place(-110000 + NAV.showTarget - 500, true); o.hudMarker(cam); ck(shown.length === 1 && o.tgtLock && tones === 1 && o.tgt.classList.has('lockon') && o.tgt._sp.textContent === 'LOCK ON', '見えたらロックオン（音・LOCK ON）');
place(-20000, false); o.hudMarker(cam); ck(shown.length === 2 && tones === 1, 'ロックしたら出し続ける（音は1回）');
o.tgtLock = false; o.nav.done = true; place(-20000, false); o.hudMarker(cam); ck(o.tgtLock, '航路を終えたらロックオン');
o.tgtLock = false; o.nav.done = false; o.phase = 'P2'; o.hudMarker(cam); ck(o.tgtLock, '砲に着いたらロックオン');
console.log('ALL_PASSED=' + ok);
