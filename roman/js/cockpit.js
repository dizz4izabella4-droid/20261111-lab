import * as THREE from 'three';
import { clamp, damp } from './util.js';
import { MonitorHud } from './monitor.js';
import { IS_PHONE } from './quality.js';

// The cockpit lives in its own scene, in ship-local coordinates (eye at origin, looking -Z).
// It is rendered last with a cleared depth buffer so it never clips the world.

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
const _lq = new THREE.Quaternion(), _le = new THREE.Euler(0, 0, 0, 'YXZ');
// [2026-12-19] 中央のレーダー：視線から RADAR_PITCH（25.25°）下、目から RADAR_D の所に正面向きで置く。見える角度は上下 約 20〜30.5°
export const RADAR_PITCH = 25.25 * Math.PI / 180, RADAR_D = 0.78, RADAR_W = 2 * RADAR_D * Math.tan(5.25 * Math.PI / 180);
// ?cockpit=old で前の 3 枚（見比べ用）
export const CENTER_RADAR_OLD = typeof location !== 'undefined' && /[?&]cockpit=old(&|$)/.test(location.search || '');

function mfd(size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { c, ctx: c.getContext('2d'), tex, size };
}

export class Cockpit {
  constructor(t) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.02, 30);
    this.headPos = new THREE.Vector3(); this.headVel = new THREE.Vector3();
    this.headRot = new THREE.Vector3(); this.headQuat = new THREE.Quaternion();
    this.lookYaw = 0; this.lookPitch = 0;   // [2026-12-13] 首の動き（headlook.js）。G で揺れる頭の上に重ねる
    this.mfdTimer = 0; this.time = 0;
    const S = this.scene;

    // ---------- lights: a closed cockpit is lit by the panoramic monitor itself (env) + small interior lamps
    this.scene.environmentIntensity = 0.75;
    this.fill = new THREE.PointLight(0xffe2b8, 0.25, 2.5, 2); this.fill.position.set(0, 0.6, 0.2); S.add(this.fill);
    this.glowL = new THREE.PointLight(0x7fe9ff, 0.12, 1.2, 2); this.glowL.position.set(0, -0.3, -0.45); S.add(this.glowL);
    this.warnL = new THREE.PointLight(0xff3020, 0.0, 3, 2); this.warnL.position.set(0, 0.2, 0.1); S.add(this.warnL);

    // ---------- materials
    const frameM = new THREE.MeshStandardMaterial({ color: 0x2b2f36, metalness: 0.7, roughness: 0.42, map: t.cockpit.map, bumpMap: t.cockpit.bump, bumpScale: 0.5 });
    const consoleM = new THREE.MeshStandardMaterial({ color: 0x454b54, metalness: 0.4, roughness: 0.66 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x15171b, metalness: 0.4, roughness: 0.75 });
    const gripM = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, metalness: 0.1, roughness: 0.85 });
    const trimM = new THREE.MeshStandardMaterial({ color: 0xd28a2a, metalness: 0.3, roughness: 0.5 });
    const ledM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.65, 0.55) });
    this.ledM = ledM;
    // [2026-12-09] 実写系の内装テクスチャ（Gemini 指示書14）。読めるまでは上の単色のまま。画像は暗めなので、色を白にして画像の明るさをそのまま使う。
    // repeat：枠・計器台＝1枚が約50cm、にぎり＝約10cm になるように（ExtrudeGeometry の UV はメートル、円柱・トーラスは0〜1）
    const ld = new THREE.TextureLoader();
    const skin = (file, mat, repeat, extra) => ld.load(`textures/${file}.webp`, (tx) => {
      tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; tx.repeat.set(...repeat);
      mat.map = tx; mat.color.set(0xffffff); if (extra) extra(mat); mat.needsUpdate = true;
    });
    skin('tex_cockpit_frame', frameM, [10, 1], (m) => { m.bumpMap = null; m.metalness = 0.55; m.roughness = 0.5; });
    skin('tex_cockpit_console', consoleM, [2, 2], (m) => { m.metalness = 0.25; m.roughness = 0.7; });
    skin('tex_cockpit_grip', gripM, [2, 2], (m) => { m.metalness = 0.05; m.roughness = 0.75; });
    const add = (g, m, parent = S) => { const me = new THREE.Mesh(g, m); parent.add(me); return me; };

    // ---------- panoramic monitor (sphere of screen tiles around the seat)
    this.monitor = new THREE.ShaderMaterial({
      uniforms: { boot: { value: 1 }, time: { value: 0 }, glitch: { value: 0 }, tint: { value: new THREE.Color(0.35, 0.42, 0.45) },
        // [2026-12-13] 全周スクリーンの映像の乱れ：hitK 被弾の瞬間（0〜1）、hitDir 当たった向き（機体基準）、scrDmg 積もった損傷（0〜1、時間で戻る）
        hitK: { value: 0 }, hitDir: { value: new THREE.Vector3(0, 0, -1) }, scrDmg: { value: 0 } },
      vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: /* glsl */`
        uniform float boot, time, glitch, hitK, scrDmg; uniform vec3 tint, hitDir; varying vec3 vD;
        float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        void main(){
          vec3 d=normalize(vD);
          float lat=asin(clamp(d.y,-1.0,1.0))/3.14159265*7.0;
          float ri=floor(lat);
          float lon=atan(d.x,-d.z)/6.2831853*16.0+mod(ri,2.0)*0.5;
          float ci=floor(lon);
          vec2 f=vec2(fract(lon),fract(lat));
          vec2 w=fwidth(vec2(lon,lat));
          vec2 e=min(f,1.0-f)/max(w,vec2(1e-4));
          float edge=min(e.x,e.y);
          float core=1.0-smoothstep(0.25,1.0,edge);
          float rim=(1.0-smoothstep(1.0,2.0,edge))*(1.0-core);
          vec3 col=vec3(0.015,0.018,0.02); float a=core*0.5;
          col=mix(col, tint, rim/(rim+a+1e-4)); a=max(a, rim*0.08);
          // boot sequence: tiles light up one by one
          float hid=h1(vec2(ci,ri));
          if(hid>boot){ col=vec3(0.0); a=1.0; }
          else if(hid>boot-0.06){ col=vec3(0.5,0.9,0.8)*(0.5+0.5*h1(vec2(ci,ri+time))); a=0.55; }
          // interference after hits
          float band=step(0.75,h1(vec2(floor(d.y*60.0+time*30.0),floor(time*20.0))));
          a=max(a, glitch*band*0.35*h1(gl_FragCoord.xy+time)); col=mix(col, vec3(0.6,0.9,0.85), glitch*band*0.5);
          // [2026-12-13] 被弾：当たった向きほど、タイルが一瞬ノイズに化け、タイルのつなぎ目が光って見える
          float hk=hitK*(0.3+0.7*smoothstep(0.1,0.85,dot(d,hitDir)));
          if(hk>0.01){ float tf=floor(time*14.0);
            float br=step(1.0-hk*0.6, h1(vec2(ci+tf*3.1, ri+tf*1.7)));
            vec3 nz=vec3(0.55,0.95,0.85)*(0.4+0.6*h1(floor(gl_FragCoord.xy*0.25)+tf));
            col=mix(col, nz, br); a=max(a, br*hk*(0.3+0.35*h1(vec2(ri, tf+5.0))));
            col=mix(col, vec3(0.75,1.0,0.92), rim*hk); a=max(a, rim*0.9*hk); }
          // [2026-12-13] 損傷が積もると、一部のタイルが映らなくなる（たまに一瞬戻る）。照準の周り（正面）は残す
          if(scrDmg>0.01){
            float dead=step(h1(vec2(ci+31.0, ri+7.0)), scrDmg*0.3)*(1.0-smoothstep(0.72,0.88,-d.z));
            dead*=1.0-step(0.93, h1(vec2(ci+ri*5.0, floor(time*8.0))));
            col=mix(col, vec3(0.0), dead); a=max(a, dead*0.9);
            col=mix(col, vec3(0.5,0.12,0.08), rim*dead); }
          gl_FragColor=vec4(col,a);
        }`,
      transparent: true, depthWrite: false, side: THREE.BackSide,
    });
    const mon = new THREE.Mesh(new THREE.SphereGeometry(2.1, 96, 64), this.monitor);
    mon.renderOrder = -1; S.add(mon);
    this.hud360 = new MonitorHud(S);
    // structural ring where the monitor meets the floor + hatch seam
    const ring = add(new THREE.TorusGeometry(1.55, 0.05, 8, 96), frameM); ring.rotation.x = Math.PI / 2; ring.position.y = -1.45;

    // ---------- seat rig (moves with the ship; the head moves relative to it under G)
    const rig = this.rig = new THREE.Group(); S.add(rig);
    // front console arm with the three MFDs
    const prof = new THREE.Shape();
    [[-1.10, -0.44], [-0.92, -0.39], [-0.86, -0.44], [-0.80, -0.63], [-0.88, -0.69], [-1.14, -0.57]].forEach(([x, y], i) => i ? prof.lineTo(x, y) : prof.moveTo(x, y));
    const cg = new THREE.ExtrudeGeometry(prof, { depth: 0.86, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
    cg.rotateY(-Math.PI / 2); cg.translate(0.43, 0, 0);
    add(cg, consoleM, rig);
    const stem = add(new THREE.CylinderGeometry(0.05, 0.07, 1.0, 12), frameM, rig); stem.position.set(0, -1.1, -0.9);
    const lip = add(new THREE.BoxGeometry(0.8, 0.004, 0.004), ledM, rig); lip.position.set(0, -0.388, -0.915);
    this.mfds = {};
    const scrM = (tex) => new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.2, 1.2, 1.2) });
    const mk = (name, x, y, z, w) => {
      const d = mfd(512);
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, w), scrM(d.tex)));
      const bz = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, w + 0.04, 0.02), darkM); bz.position.z = -0.012; g.add(bz);
      const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.009, 0.007), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.5, metalness: 0.3, emissive: 0x112218 }), 20);
      let i = 0; const m4 = new THREE.Matrix4();
      for (let k = 0; k < 5; k++) { const o = -w / 2 + w * (k + 0.5) / 5;
        for (const [px, py] of [[o, w / 2 + 0.012], [o, -w / 2 - 0.012], [-w / 2 - 0.012, o], [w / 2 + 0.012, o]]) { m4.makeTranslation(px, py, 0); bm.setMatrixAt(i++, m4); } }
      g.add(bm);
      g.position.set(x, y, z); g.lookAt(0, 0.1, 0.1);
      rig.add(g); this.mfds[name] = d;
    };
    // [2026-12-19] 本人「レーダーだけ真ん中において両脇のはカットでいい」：左右の計器画面は外し、中央のレーダー1枚だけ。
    //   前は視線から 26〜37° 下にあり、画面の下の端で欠けていた（縦の視野はオービットフォーム ±36°、アサルトフォーム ±33°）。
    //   視線から 20〜30.5° 下に上げて、正面を向けた（両フォームで全部が画面に入る。上の端は画面の表示 #modes の少し下）。
    //   コンソールの上に細い支えで立てる。スマホは画像を 256 にして軽く。
    if (CENTER_RADAR_OLD) { mk('left', -0.25, -0.49, -0.83, 0.16); mk('center', 0, -0.5, -0.815, 0.18); mk('right', 0.25, -0.49, -0.83, 0.16); }
    else {
      // [2026-12-19] 本人「台の形状そのままでいいから・・・　レーダーだけ直して左右は前のでいいから」「前より悪くするのだけやめてください」：左右の計器画面は前のまま戻す（位置・中身とも）。直したのは中央のレーダーだけ
      mk('left', -0.25, -0.49, -0.83, 0.16); mk('right', 0.25, -0.49, -0.83, 0.16);
      const d = mfd(IS_PHONE ? 256 : 512);
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.PlaneGeometry(RADAR_W, RADAR_W), scrM(d.tex)));
      const bz = new THREE.Mesh(new THREE.BoxGeometry(RADAR_W + 0.03, RADAR_W + 0.03, 0.02), darkM); bz.position.z = -0.012; g.add(bz);
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.02), frameM); st.position.set(0, -RADAR_W / 2 - 0.05, -0.03); g.add(st);
      g.position.set(0, -RADAR_D * Math.sin(RADAR_PITCH), -RADAR_D * Math.cos(RADAR_PITCH)); g.lookAt(0, 0, 0);
      rig.add(g); this.mfds.center = d; this.radarG = g;   // [2026-12-19] 発艦演出の真っ暗の間はレーダーも消す（main.js の S.lift）
    }

    // armrest consoles + control grips (they move with the inputs)
    this.grips = [];
    for (const sx of [-1, 1]) {
      const arm = add(new THREE.BoxGeometry(0.24, 0.12, 0.95), consoleM, rig); arm.position.set(sx * 0.5, -0.64, -0.3);
      const top = add(new THREE.BoxGeometry(0.2, 0.012, 0.5), darkM, rig); top.position.set(sx * 0.5, -0.578, -0.36);
      const pad = add(new THREE.BoxGeometry(0.16, 0.02, 0.36), trimM, rig); pad.position.set(sx * 0.5, -0.58, 0.0);
      const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.006, 0.01), new THREE.MeshBasicMaterial({ color: 0xffffff }), 12);
      const m4 = new THREE.Matrix4();
      for (let i = 0; i < 12; i++) { m4.makeTranslation(sx * (0.44 + (i % 4) * 0.035), -0.57, -0.5 + Math.floor(i / 4) * 0.05); lamps.setMatrixAt(i, m4);
        const r = Math.random(); lamps.setColorAt(i, r < 0.6 ? new THREE.Color(0.2, 2.2, 0.7) : r < 0.85 ? new THREE.Color(2.4, 1.3, 0.1) : new THREE.Color(0.05, 0.05, 0.05)); }
      rig.add(lamps);
      const pivot = new THREE.Group(); pivot.position.set(sx * 0.5, -0.56, -0.64); rig.add(pivot);
      const base = add(new THREE.CylinderGeometry(0.045, 0.06, 0.04, 16), frameM, pivot);
      const boot = add(new THREE.CylinderGeometry(0.03, 0.045, 0.08, 12), darkM, pivot); boot.position.y = 0.05;
      const grip = add(new THREE.CylinderGeometry(0.03, 0.026, 0.17, 14), gripM, pivot); grip.position.y = 0.16; grip.rotation.x = -0.25;
      const cap = add(new THREE.SphereGeometry(0.036, 14, 10), gripM, pivot); cap.position.set(0, 0.25, -0.02);
      const btn = add(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(sx < 0 ? 2.5 : 0.3, sx < 0 ? 0.6 : 2.4, 0.2) }), pivot);
      btn.position.set(0, 0.28, -0.02);
      const trig = add(new THREE.BoxGeometry(0.012, 0.04, 0.02), trimM, pivot); trig.position.set(0, 0.2, -0.05);
      this.grips.push(pivot);
    }
    // knee panels
    for (const sx of [-1, 1]) {
      const kp = add(new THREE.BoxGeometry(0.2, 0.14, 0.03), darkM, rig); kp.position.set(sx * 0.2, -0.75, -0.62); kp.rotation.x = -0.9;
    }
  }

  setEnvironment(env) { this.scene.environment = env; }
  setBoot(v) { this.monitor.uniforms.boot.value = v; }

  /** grips follow the pilot's inputs */
  updateControls(inp, throttle) {
    const [L, R] = this.grips;
    if (!L) return;
    L.rotation.x = damp(L.rotation.x, -(throttle - 0.5) * 0.5, 10, 1 / 60); L.rotation.z = damp(L.rotation.z, inp.roll * 0.35, 10, 1 / 60);
    R.rotation.x = damp(R.rotation.x, -inp.pitch * 0.4, 12, 1 / 60); R.rotation.z = damp(R.rotation.z, inp.yaw * 0.4, 12, 1 / 60);
  }

  /** head motion driven by acceleration (G) */
  updateHead(dt, pl, shake) {
    this.time += dt;
    this.monitor.uniforms.time.value = this.time;
    const k = 95, c = 15;
    _v.copy(pl.accelLocal).multiplyScalar(-0.0011);
    if (_v.length() > 0.15) _v.setLength(0.15);
    this.headVel.addScaledVector(_v.sub(this.headPos), k * dt).multiplyScalar(Math.exp(-c * dt));
    this.headPos.addScaledVector(this.headVel, dt);
    const vib = pl.vibration || 0;
    const vx = (Math.random() - 0.5) * vib * 0.006, vy = (Math.random() - 0.5) * vib * 0.006;
    this.headRot.x = damp(this.headRot.x, -pl.angVel.x * 0.018 + this.headPos.y * 0.3, 8, dt);
    this.headRot.y = damp(this.headRot.y, -pl.angVel.y * 0.022, 8, dt);
    this.headRot.z = damp(this.headRot.z, -pl.angVel.z * 0.05 + this.headPos.x * 0.8, 6, dt);
    _e.set(this.headRot.x + shake.x, this.headRot.y + shake.y, this.headRot.z + shake.z);
    this.headQuat.setFromEuler(_e);
    if (this.lookYaw || this.lookPitch) this.headQuat.premultiply(_lq.setFromEuler(_le.set(this.lookPitch, this.lookYaw, 0, 'YXZ')));
    this.camera.position.set(this.headPos.x + vx, this.headPos.y + vy, this.headPos.z);
    this.camera.quaternion.copy(this.headQuat);
  }

  /** world-frame environment into the ship-local frame */
  updateLighting(shipQuat, sunDirWorld, warn, glitch) {
    _q.copy(shipQuat).invert();
    this.scene.environmentRotation.setFromQuaternion(_q);
    this.warnL.intensity = warn ? (Math.sin(this.time * 12) > 0 ? 0.9 : 0.05) : 0;
    this.monitor.uniforms.glitch.value = glitch || 0;
  }

  /** [2026-12-13] 全周スクリーンの映像の乱れ（main.js が毎フレーム渡す）。dir は機体基準の単位ベクトル */
  screenFx(hitK, dir, dmg) {
    const u = this.monitor.uniforms; u.hitK.value = hitK || 0; u.scrDmg.value = dmg || 0; if (dir) u.hitDir.value.copy(dir);
  }

  updateMFD(dt, data) {
    this.hud360.update(dt, data);
    this.mfdTimer -= dt;
    if (this.mfdTimer > 0) return;
    this.mfdTimer = 1 / 12;
    drawRadar(this.mfds.center, data, this.time);
    if (this.mfds.left) drawADI(this.mfds.left, data, this.time);
    if (this.mfds.right) drawStatus(this.mfds.right, data, this.time);
    this.monitor.uniforms.tint.value.set(data.form === 'ms' ? 0.62 : 0.35, data.form === 'ms' ? 0.45 : 0.42, data.form === 'ms' ? 0.2 : 0.45);
    for (const k in this.mfds) this.mfds[k].tex.needsUpdate = true;
  }
}

// ======================================================================
// MFD painters
// ======================================================================
const G = '#7dffc8', GD = 'rgba(125,255,200,0.35)', AMB = '#ffb347', RED = '#ff5050', CY = '#7fd3ff';
function frame(ctx, s, title) {
  ctx.fillStyle = '#020806'; ctx.fillRect(0, 0, s, s);
  const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.1, s / 2, s / 2, s * 0.75);
  g.addColorStop(0, 'rgba(20,60,45,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
  ctx.font = '22px "Share Tech Mono", monospace'; ctx.fillStyle = GD; ctx.fillText(title, 18, 32);
}
function scan(ctx, s) { ctx.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < s; y += 3) ctx.fillRect(0, y, s, 1); }

function drawRadar(d, data, t) {
  // [2026-12-19] 中央1枚になったので、目印と線を太く・大きく（画面上は約 100 ピクセル四方でも読めるように）。
  //   画像が 256（スマホ）でも 512 と同じ絵になるよう、512 の座標で描いて縮める。?cockpit=old は前の細さ
  const { ctx } = d; const s = 512, K = CENTER_RADAR_OLD ? 1 : 1.9;
  ctx.setTransform(d.size / s, 0, 0, d.size / s, 0, 0);
  frame(ctx, s, CENTER_RADAR_OLD ? 'TAC  2.5KM' : '');
  const cx = s / 2, cy = CENTER_RADAR_OLD ? s / 2 + 20 : s / 2, R = s * (CENTER_RADAR_OLD ? 0.42 : 0.46), range = 2500;
  ctx.strokeStyle = GD; ctx.lineWidth = 2 * K;
  for (const f of [1 / 3, 2 / 3, 1]) { ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, 7); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
  const a = (t * 2.2) % (Math.PI * 2);
  const sw = ctx.createConicGradient ? ctx.createConicGradient(a - Math.PI / 2 - 0.6, cx, cy) : null;
  if (sw) { sw.addColorStop(0, 'rgba(125,255,200,0)'); sw.addColorStop(0.095, 'rgba(125,255,200,0.22)'); sw.addColorStop(0.1, 'rgba(125,255,200,0)'); ctx.fillStyle = sw; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); }
  if (CENTER_RADAR_OLD) for (const it of data.radar) {
    const x = cx + it.x / range * R, y = cy + it.z / range * R;
    if ((x - cx) ** 2 + (y - cy) ** 2 > R * R) continue;
    const sz = Math.max(2.5 * K * 1.6, Math.min(12 * K, it.r / range * R * 2));
    ctx.fillStyle = it.kind === 'hulk' ? AMB : it.y > 60 ? 'rgba(170,255,220,0.9)' : it.y < -60 ? 'rgba(90,170,140,0.7)' : 'rgba(125,255,200,0.8)';
    ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
  } else drawContacts(ctx, data.radar, cx, cy, R, range, K, t);
  for (const w of data.wing) { const x = cx + w.x / range * R, y = cy + w.z / range * R; ctx.fillStyle = CY; ctx.beginPath(); ctx.moveTo(x, y - 8 * K); ctx.lineTo(x + 6 * K, y + 6 * K); ctx.lineTo(x - 6 * K, y + 6 * K); ctx.fill(); }
  if (data.home) { let x = data.home.x / range * R, y = data.home.z / range * R; const l = Math.hypot(x, y); if (l > R) { x *= R / l; y *= R / l; }
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 3 * K; ctx.strokeRect(cx + x - 9 * K, cy + y - 14 * K, 18 * K, 28 * K);
    if (CENTER_RADAR_OLD) { ctx.fillStyle = '#ffd27a'; ctx.font = '18px "Share Tech Mono", monospace'; ctx.fillText('CV', cx + x + 12, cy + y + 6); } }
  ctx.fillStyle = G; ctx.beginPath(); ctx.moveTo(cx, cy - 12 * K); ctx.lineTo(cx + 9 * K, cy + 10 * K); ctx.lineTo(cx, cy + 5 * K); ctx.lineTo(cx - 9 * K, cy + 10 * K); ctx.fill();
  if (CENTER_RADAR_OLD) { ctx.font = '20px "Share Tech Mono", monospace'; ctx.fillStyle = G; ctx.fillText(`OBJ ${String(data.radar.length).padStart(3, '0')}`, s - 120, 32); }
  scan(ctx, s);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// [2026-12-19] レーダーの中身（main.js の radarContacts）：大きな残骸＝薄い四角、敵＝赤いひし形、練習の的＝黄緑の輪、ロック中＝黄色の角枠（重ねた数だけ）、案内の行き先＝橙の点滅する輪（範囲外は縁）。
//   上下に 60m 以上離れた敵は小さく（下）・明るく（上）して高さの差を知らせる
function drawContacts(ctx, list, cx, cy, R, range, K, t) {
  for (const it of list) if (it.kind === 'hulk') {
    const x = cx + it.x / range * R, y = cy + it.z / range * R; if ((x - cx) ** 2 + (y - cy) ** 2 > R * R) continue;
    const sz = Math.max(5 * K, Math.min(14 * K, it.r / range * R * 2));
    ctx.fillStyle = 'rgba(125,255,200,0.22)'; ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
  }
  for (const it of list) if (it.kind === 'tgt') {
    const x = cx + it.x / range * R, y = cy + it.z / range * R; if ((x - cx) ** 2 + (y - cy) ** 2 > R * R) continue;
    ctx.strokeStyle = '#d6ff5a'; ctx.lineWidth = 2.2 * K; ctx.beginPath(); ctx.arc(x, y, 4.5 * K, 0, 7); ctx.stroke();
  }
  for (const it of list) if (it.kind === 'foe') {
    const x = cx + it.x / range * R, y = cy + it.z / range * R; if ((x - cx) ** 2 + (y - cy) ** 2 > R * R) continue;
    const s = (it.y < -60 ? 3.6 : 5) * K;
    ctx.fillStyle = it.y > 60 ? '#ff8a7a' : RED;
    ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill();
  }
  // [2026-12-19] ロックした敵・的：黄色の角括弧。重ねたロックは外側に1重ずつ（最大4）
  for (const it of list) if (it.lock) {
    const x = cx + it.x / range * R, y = cy + it.z / range * R; if ((x - cx) ** 2 + (y - cy) ** 2 > R * R) continue;
    ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 1.8 * K;
    for (let k = 0; k < Math.min(4, it.lock); k++) { const h = (8 + k * 3.2) * K; ctx.strokeRect(x - h, y - h, h * 2, h * 2); }
  }
  // [2026-12-19] 極太の溜めの間、当たる敵：桃色の輪
  for (const it of list) if (it.beam) {
    const x = cx + it.x / range * R, y = cy + it.z / range * R; if ((x - cx) ** 2 + (y - cy) ** 2 > R * R) continue;
    ctx.strokeStyle = '#ff5adc'; ctx.lineWidth = 1.8 * K; ctx.beginPath(); ctx.arc(x, y, 9 * K, 0, Math.PI * 2); ctx.stroke();
  }
  for (const it of list) if (it.kind === 'obj') {
    let px = it.x / range * R, py = it.z / range * R; const l = Math.hypot(px, py); if (l > R) { px *= R / l; py *= R / l; }
    const a = 0.55 + 0.45 * Math.sin(t * 6);
    ctx.strokeStyle = `rgba(255,170,60,${a.toFixed(2)})`; ctx.lineWidth = 3 * K; ctx.beginPath(); ctx.arc(cx + px, cy + py, 7 * K, 0, 7); ctx.stroke();
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(cx + px, cy + py, 2.2 * K, 0, 7); ctx.fill();
  }
}

function drawADI(d, data, t) {
  const { ctx, size: s } = d; frame(ctx, s, 'ATT / FLT');
  const cx = s / 2, cy = s / 2 - 10, R = s * 0.34;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-data.bank);
  const off = data.pitch / (Math.PI / 2) * R;
  ctx.fillStyle = '#0c2a3d'; ctx.fillRect(-R * 2, -R * 2 + off, R * 4, R * 2);
  ctx.fillStyle = '#16301c'; ctx.fillRect(-R * 2, off, R * 4, R * 2);
  ctx.strokeStyle = G; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-R * 2, off); ctx.lineTo(R * 2, off); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.font = '16px "Share Tech Mono", monospace'; ctx.fillStyle = GD;
  for (let k = -6; k <= 6; k++) { if (!k) continue; const y = off - k * R / 6; const w = k % 2 ? 22 : 44; ctx.beginPath(); ctx.moveTo(-w, y); ctx.lineTo(w, y); ctx.stroke(); if (!(k % 2)) ctx.fillText(`${k * 15}`, w + 6, y + 5); }
  ctx.restore();
  ctx.strokeStyle = AMB; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx - 60, cy); ctx.lineTo(cx - 20, cy); ctx.lineTo(cx - 10, cy + 10); ctx.moveTo(cx + 60, cy); ctx.lineTo(cx + 20, cy); ctx.lineTo(cx + 10, cy + 10); ctx.stroke();
  ctx.strokeStyle = GD; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
  ctx.font = '24px "Share Tech Mono", monospace'; ctx.fillStyle = G;
  ctx.fillText(`SPD ${String(Math.round(data.speed)).padStart(4, ' ')}`, 26, s - 64);
  ctx.fillText(`G   ${data.g.toFixed(1)}`, 26, s - 32);
  ctx.fillStyle = data.drift ? AMB : G; ctx.fillText(data.drift ? 'FA OFF' : 'FA ON', s - 130, s - 64);
  ctx.fillStyle = G; ctx.fillText(`THR ${Math.round(data.throttle * 100)}`, s - 130, s - 32);
  scan(ctx, s);
}

function drawStatus(d, data, t) {
  const { ctx, size: s } = d; frame(ctx, s, 'SYS');
  const cx = s / 2, cy = s * 0.42;
  // ship outline
  ctx.save(); ctx.translate(cx, cy); ctx.scale(9, 9);
  const shp = [[0, -10.4], [0.9, -6], [1.6, -2], [8.6, 4], [9.1, 6.7], [2, 6], [2.4, 7.5], [1.95, 9.2], [0, 7.4], [-1.95, 9.2], [-2.4, 7.5], [-2, 6], [-9.1, 6.7], [-8.6, 4], [-1.6, -2], [-0.9, -6]];
  ctx.beginPath(); shp.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
  const hc = data.hull > 60 ? G : data.hull > 30 ? AMB : RED;
  ctx.lineWidth = 0.25; ctx.strokeStyle = hc; ctx.stroke(); ctx.fillStyle = 'rgba(125,255,200,0.08)'; ctx.fill();
  ctx.restore();
  // shield arc
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(125,255,200,0.12)'; ctx.beginPath(); ctx.arc(cx, cy, 118, 0, 7); ctx.stroke();
  ctx.strokeStyle = data.shield > 30 ? CY : RED; ctx.beginPath(); ctx.arc(cx, cy, 118, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * data.shield / 100); ctx.stroke();
  ctx.font = '22px "Share Tech Mono", monospace';
  ctx.fillStyle = G; ctx.fillText(`SHD ${String(Math.round(data.shield)).padStart(3, ' ')}%`, 22, s - 96);
  ctx.fillStyle = hc; ctx.fillText(`HUL ${String(Math.round(data.hull)).padStart(3, ' ')}%`, 22, s - 64);
  ctx.fillStyle = data.boostLock ? RED : G; ctx.fillText(`BST`, 22, s - 32);
  ctx.strokeStyle = GD; ctx.lineWidth = 2; ctx.strokeRect(86, s - 50, 150, 18);
  ctx.fillStyle = data.boostLock ? RED : G; ctx.fillRect(88, s - 48, 146 * data.boost, 14);
  ctx.fillStyle = G;
  const blink = Math.sin(t * 10) > 0;
  const sys = [['ENG', 'OK', G], ['RCS', 'OK', G], ['WPN', 'SAFE', GD], ['COM', 'LNK', G]];
  sys.forEach(([a, b, c], i) => { ctx.fillStyle = GD; ctx.fillText(a, s - 150, s - 160 + i * 32); ctx.fillStyle = c; ctx.fillText(b, s - 90, s - 160 + i * 32); });
  if (data.warn && blink) { ctx.fillStyle = RED; ctx.font = '28px "Share Tech Mono", monospace'; ctx.fillText(data.warn, 22, 72); }
  scan(ctx, s);
}
