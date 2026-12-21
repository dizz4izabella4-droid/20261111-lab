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
// [2026-12-20] 本人「この絵で作って」（Gemini G56c）「男ってのは、計器はあればあるだけ嬉しい」「３６０度ディスプレイが死んでも見えないといけない情報」：
//   下の台に予備計器（警告ランプ8個・丸い計器3つ）、レーダーは丸く少し大きく、右の画面の固定4行を武器の状態に。実機の写真で確かめるまでは ?panel=new のときだけ
export const PANEL_OLD = CENTER_RADAR_OLD || !(typeof location !== 'undefined' && /[?&]panel=new(&|$)/.test(location.search || ''));   // 試すときは ?panel=new（既定は今のまま）
const SIDE_K = typeof location !== 'undefined' && /[?&]sidemfd=old(&|$)/.test(location.search || '') ? 1 : 0.9;   // ?sidemfd=old で前の位置（比べる用）   // [2026-12-21] 左右の計器画面を目の方向へ寄せる割合（見える位置と大きさは変わらない）
const SIDE_BEZEL_OLD = typeof location !== 'undefined' && /[?&]sidebezel=old(&|$)/.test(location.search || '');
const SIDE_CONSOLE_SHAPED = !SIDE_BEZEL_OLD && !CENTER_RADAR_OLD && SIDE_K < 1 && !(typeof location !== 'undefined' && /[?&]sideconsole=old(&|$)/.test(location.search || ''));
const WIDE_GAUGE = !(typeof location !== 'undefined' && /[?&]widegauge=old(&|$)/.test(location.search || ''));
const LOWER_CENTER_LCD = !(typeof location !== 'undefined' && /[?&]centerlcd=old(&|$)/.test(location.search || ''));
const PANEL_BOTTOM_DEG = 38.5;   // [2026-12-20] 左右の計器画面の下の縁（枠と下のボタン込み）の視線からの角度。写真でまだ下端に接していたので 36.5→38.5、余白も 1.5→2.5
const LAMPS = [['CAUTION', '#ffb347'], ['HULL', '#ff5050'], ['SHIELD', '#7fd3ff'], ['BOOST', '#ffb347'], ['HEAT', '#ff7a3a'], ['LOCK', '#7dffc8'], ['FA OFF', '#ffb347'], ['PROX', '#ff5050']];
function panelTex(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return { c, ctx: c.getContext('2d'), tex, w, h }; }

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
    // [2026-12-20] 起動の段階（launch_lift.js）：補助照明（琥珀色）。ふだんは消えている
    this.auxL = new THREE.PointLight(0xffa040, 0.0, 2.2, 2); this.auxL.position.set(0, -0.25, -0.5); S.add(this.auxL);
    this.auxF = new THREE.PointLight(0xff9a40, 0.0, 1.6, 2); this.auxF.position.set(0, -0.75, -0.35); S.add(this.auxF);   // 足元の暖かい光
    this._pow = { env: this.scene.environmentIntensity, fill: this.fill.intensity, glow: this.glowL.intensity }; this.seq = null;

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
    // Preserve the original center, not the side portions that clash with the display planes.
    const consoleWidth = SIDE_CONSOLE_SHAPED ? 0.226 : 0.86;
    const cg = new THREE.ExtrudeGeometry(prof, { depth: consoleWidth, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
    cg.rotateY(-Math.PI / 2); cg.translate(consoleWidth / 2, 0, 0);
    add(cg, consoleM, rig);
    const stem = add(new THREE.CylinderGeometry(0.05, 0.07, 1.0, 12), frameM, rig); stem.position.set(0, -1.1, -0.9);
    const lip = add(new THREE.BoxGeometry(0.8, 0.004, 0.004), ledM, rig); lip.position.set(0, SIDE_CONSOLE_SHAPED ? -0.426 : -0.388, -0.915);
    { const am = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.8, 0.22) }); this.auxLamps = new THREE.Group();   // [2026-12-20] 補助照明（G57 の1枚目）：台の上の縁と下の縁に沿った細い琥珀色の線（起動の間だけ）
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.0025, 0.003), am); up.position.set(0, -0.3855, -0.917); this.auxLamps.add(up);
      const lo = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.0025, 0.003), am); lo.position.set(0, -0.628, -0.797); this.auxLamps.add(lo);
      this.auxLamps.visible = false; rig.add(this.auxLamps); }
    this.mfds = {};
    const scrM = (tex) => new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.2, 1.2, 1.2) });
    const sideFaceM = new THREE.MeshBasicMaterial({ color: 0x242c32 });
    const sideEdgeM = new THREE.MeshBasicMaterial({ color: 0x4a5961 });
    const mk = (name, x, y, z, w) => {
      const d = mfd(512);
      const g = new THREE.Group();
      // Visual surface only: leave clearance inside the existing button row.
      const faceW = WIDE_GAUGE && SIDE_CONSOLE_SHAPED && name !== 'center' ? w + 0.012 : w;
      g.add(new THREE.Mesh(new THREE.PlaneGeometry(faceW, faceW), scrM(d.tex)));
      const shapedSide = SIDE_CONSOLE_SHAPED && name !== 'center';
      const sideMount = name !== 'center' && !CENTER_RADAR_OLD && !SIDE_BEZEL_OLD && SIDE_K < 1;
      if (shapedSide) {
        // New physical cheeks of the instrument deck. The surface lies on the existing
        // display plane, and the central extrusion overlaps the tapered inner shoulder.
        const sign = x < 0 ? -1 : 1;
        const outline = [[-0.132,-0.114],[0.128,-0.103],[0.156,-0.071],[0.145,0.076],[0.109,0.115],[-0.141,0.113],[-0.153,0.068],[-0.151,-0.078]]
          .map(([u,v])=>[u*sign,v]);
        if (sign < 0) outline.reverse();
        const shape = new THREE.Shape();
        outline.forEach(([u,v],i)=>i?shape.lineTo(u,v):shape.moveTo(u,v)); shape.closePath();
        const h = w / 2 + 0.015;
        const opening = new THREE.Path();
        opening.moveTo(-h,-h); opening.lineTo(-h,h); opening.lineTo(h,h); opening.lineTo(h,-h); opening.closePath();
        shape.holes.push(opening);
        const housing = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
          depth: 0.16, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.003, bevelSegments: 2, steps: 1
        }), consoleM);
        housing.position.z = -0.162; g.add(housing);
        // Screen is flush with the same dark panel and the square buttons remain in
        // their original integral row, without a duplicate ring or highlights.
        const backing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.033,w + 0.033,0.047), darkM);
        backing.position.z = -0.026; g.add(backing);
      } else {
        const depth = sideMount ? 0.12 : 0.02;
        const bz = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, w + 0.04, depth), darkM);
        bz.position.z = -0.002 - depth / 2; g.add(bz);
        if (sideMount) {
          const ring = (outer, inner, mat, z) => {
            const a = outer / 2, b = inner / 2;
            const sh = new THREE.Shape(); sh.moveTo(-a, -a); sh.lineTo(a, -a); sh.lineTo(a, a); sh.lineTo(-a, a); sh.closePath();
            const hole = new THREE.Path(); hole.moveTo(-b, -b); hole.lineTo(-b, b); hole.lineTo(b, b); hole.lineTo(b, -b); hole.closePath();
            sh.holes.push(hole);
            const panel = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat);
            panel.position.z = z; g.add(panel);
          };
          ring(w + 0.04, w - 0.002, sideFaceM, -0.001);
          ring(w + 0.04, w + 0.036, sideEdgeM, -0.0005);
        }
      }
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
      // [2026-12-21] 本人「計器直す」（案1）：前の位置のままだと左右の画面が 12/19 の台の前の面に数cm埋まり、台の黒い面が画面の大部分を隠していた。
      //   目から見た位置と大きさは同じまま（目の方向へ SIDE_K 倍）、台より手前に出す
      const K = SIDE_K; mk('left', -0.25 * K, -0.49 * K, -0.83 * K, 0.16 * K); mk('right', 0.25 * K, -0.49 * K, -0.83 * K, 0.16 * K);
      const d = mfd(IS_PHONE ? 256 : 512);
      const g = new THREE.Group();
      const rsm = scrM(d.tex); if (!PANEL_OLD) { rsm.transparent = true; rsm.alphaTest = 0.02; }   // [2026-12-20] 丸いレーダー：四隅は透明
      // Fit inside the existing square well without moving its bezel.
      const radarFaceW = WIDE_GAUGE && PANEL_OLD ? RADAR_W + 0.024 : RADAR_W;
      g.add(new THREE.Mesh(new THREE.PlaneGeometry(radarFaceW, radarFaceW), rsm));
      if (PANEL_OLD) { const bz = new THREE.Mesh(new THREE.BoxGeometry(RADAR_W + 0.03, RADAR_W + 0.03, 0.02), darkM); bz.position.z = -0.012; g.add(bz); }
      else { const rg = new THREE.Mesh(new THREE.TorusGeometry(RADAR_W * 0.5, 0.0022, 6, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.85, 0.6) })); rg.position.z = -0.002; g.add(rg); g.scale.setScalar(1.12); }   // 光る細い丸い縁・少し大きく
      const lowerPanel = LOWER_CENTER_LCD && PANEL_OLD;
      if (PANEL_OLD && !lowerPanel) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.02), frameM);
        st.position.set(0, -RADAR_W / 2 - 0.05, -0.03); g.add(st);
      }
      // Only the displayed LCD assembly is moved; its texture and size remain as-is.
      const facePitch = RADAR_PITCH + (lowerPanel ? 2.75 * Math.PI / 180 : 0);
      g.position.set(0, -RADAR_D * Math.sin(facePitch), -RADAR_D * Math.cos(facePitch)); g.lookAt(0, 0, 0);
      rig.add(g); this.mfds.center = d; this.radarG = g;
      if (!PANEL_OLD) this._buildPanel(rig, scrM);   // [2026-12-19] 発艦演出の真っ暗の間はレーダーも消す（main.js の S.lift）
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
  /** [2026-12-20] 予備計器の起動（0〜1）。発艦演出で順に点く：ランプの点検 → 針 → 画面。ふだんは 1 */
  setPanelBoot(k) { this.panelK = k; }
  /** [2026-12-20] 起動の段階（launch_lift.js の seq()）。null でふだんどおり。{ power 0〜1, aux, os(0〜1|null), lamps 'off'|'test'|'live', left, right, dials 'off'|0〜1|'live', radar } */
  setSeq(q) {
    this.seq = q || null; const p = q ? q.power : 1, P = this._pow;
    this.scene.environmentIntensity = P.env * (0.06 + 0.94 * p); this.fill.intensity = P.fill * p; this.glowL.intensity = P.glow * p;
    this.auxL.intensity = q && q.aux ? 0.22 * (1 - 0.6 * p) : 0; this.auxF.intensity = q && q.aux ? 0.18 * (1 - 0.6 * p) : 0; this.auxLamps.visible = !!(q && q.aux);
    this.hud360.setShown(!q || q.hud);
    if (!q) this.mfdTimer = 0;
  }
  /** [2026-12-20] 予備計器：警告ランプ（左右に4個ずつ）と丸い計器（左に予備の姿勢、右に速度と高度）。台の黒い面に、目に向けて置く */
  _buildPanel(rig, scrM) {
    this.panelK = 1; const P = this.panel = {};
    const put = (tex, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), scrM(tex)); m.position.set(x, y, z); m.lookAt(0, 0, 0); rig.add(m); return m; };
    const lw = IS_PHONE ? 256 : 512;
    P.lampL = panelTex(lw, lw / 8); P.lampR = panelTex(lw, lw / 8);
    put(P.lampL.tex, 0.27, 0.0338, -0.28, -0.392, -0.88); put(P.lampR.tex, 0.27, 0.0338, 0.28, -0.392, -0.88);   // [2026-12-20 写真] 内側のランプがレーダーの後ろに隠れた → 外へ
    const gs = IS_PHONE ? 64 : 128;
    P.att = panelTex(gs, gs); P.spd = panelTex(gs, gs); P.alt = panelTex(gs, gs);
    for (const [t, sz, x] of [[P.att, 0.06, -0.125], [P.spd, 0.034, 0.113], [P.alt, 0.034, 0.149]]) { const m = put(t.tex, sz, sz, x, -0.475, -0.82); m.material.transparent = true; m.material.alphaTest = 0.02; }
  }
  _drawPanel(data) {
    const P = this.panel; if (!P) return;
    const q = this.seq, k = this.panelK == null ? 1 : this.panelK;
    const test = q ? q.lamps === 'test' : k > 0.12 && k < 0.4, lampOff = q ? q.lamps === 'off' : k < 0.12;
    const dialOff = q ? q.dials === 'off' : k < 0.4, sweep = q ? (typeof q.dials === 'number' ? Math.sin(q.dials * Math.PI) : null) : k < 0.4 ? 0 : k < 0.7 ? Math.sin((k - 0.4) / 0.3 * Math.PI) : null;
    const on = [!!data.warn || data.hull < 30 || data.shield < 30, data.hull < 30, data.shield < 30, !!data.boostLock, !!(data.wpn && data.wpn.over), !!(data.wpn && data.wpn.msl > 0), !!data.drift, data.prox != null && data.prox < 25 && !data.onDeck];
    const lamp = (T, from) => { const { ctx, w, h } = T; ctx.setTransform(w / 512, 0, 0, h / 64, 0, 0); ctx.fillStyle = '#08100d'; ctx.fillRect(0, 0, 512, 64);
      for (let i = 0; i < 4; i++) { const [lab, col] = LAMPS[from + i], lit = !lampOff && (test || on[from + i]), x = 8 + i * 126;
        ctx.fillStyle = lit ? col : '#1c2420'; ctx.fillRect(x, 10, 116, 44); ctx.strokeStyle = '#3a4640'; ctx.lineWidth = 3; ctx.strokeRect(x, 10, 116, 44);
        ctx.fillStyle = lit ? '#10140f' : '#56625b'; ctx.font = 'bold 22px "Share Tech Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(lab, x + 58, 40); }
      ctx.textAlign = 'left'; ctx.setTransform(1, 0, 0, 1, 0, 0); T.tex.needsUpdate = true; };
    const key = (test ? 'T' : lampOff ? 'O' : on.map(Number).join(''));   // ランプは変わったときだけ描き直す
    if (key !== P.lampKey) { P.lampKey = key; lamp(P.lampL, 0); lamp(P.lampR, 4); }
    const dial = (T, label, val, max, ticks) => { const { ctx, w } = T; ctx.setTransform(w / 128, 0, 0, w / 128, 0, 0); ctx.clearRect(0, 0, 128, 128);
      ctx.fillStyle = '#0a0e0c'; ctx.beginPath(); ctx.arc(64, 64, 62, 0, 7); ctx.fill(); ctx.strokeStyle = '#5a6660'; ctx.lineWidth = 4; ctx.stroke();
      if (!dialOff) { ctx.strokeStyle = '#e9e2c8'; ctx.lineWidth = 2; for (let i = 0; i <= ticks; i++) { const a = Math.PI * 0.75 + i / ticks * Math.PI * 1.5; ctx.beginPath(); ctx.moveTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52); ctx.lineTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44); ctx.stroke(); }
        ctx.fillStyle = '#e9e2c8'; ctx.font = '16px "Share Tech Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(label, 64, 100);
        const f = sweep != null ? sweep : clamp(val / max, 0, 1), a = Math.PI * 0.75 + f * Math.PI * 1.5;
        ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(64, 64); ctx.lineTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); ctx.stroke(); ctx.textAlign = 'left'; }
      ctx.setTransform(1, 0, 0, 1, 0, 0); T.tex.needsUpdate = true; };
    dial(P.spd, 'SPD', data.speed || 0, 600, 12);
    dial(P.alt, 'ALT', data.alt == null ? 0 : data.alt, 2000, 10);
    { const { ctx, w } = P.att; ctx.setTransform(w / 128, 0, 0, w / 128, 0, 0); ctx.clearRect(0, 0, 128, 128);
      ctx.save(); ctx.beginPath(); ctx.arc(64, 64, 60, 0, 7); ctx.clip(); ctx.fillStyle = '#0a0e0c'; ctx.fillRect(0, 0, 128, 128);
      if (!dialOff) { ctx.translate(64, 64); ctx.rotate(-(data.bank || 0)); const off = clamp((sweep != null ? sweep * 0.5 : (data.pitch || 0)) / (Math.PI / 2), -1, 1) * 56;
        ctx.fillStyle = '#3d7fb0'; ctx.fillRect(-120, -120 + off, 240, 120); ctx.fillStyle = '#7a5a33'; ctx.fillRect(-120, off, 240, 120);
        ctx.strokeStyle = '#f2f2f2'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-120, off); ctx.lineTo(120, off); ctx.stroke(); ctx.setTransform(w / 128, 0, 0, w / 128, 0, 0);
        ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(30, 64); ctx.lineTo(54, 64); ctx.lineTo(64, 72); ctx.lineTo(74, 64); ctx.lineTo(98, 64); ctx.stroke();
        ctx.fillStyle = '#e9e2c8'; ctx.font = '14px "Share Tech Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('STBY ATT', 64, 112); ctx.textAlign = 'left'; }
      ctx.restore(); ctx.strokeStyle = '#5a6660'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(64, 64, 61, 0, 7); ctx.stroke();
      ctx.setTransform(1, 0, 0, 1, 0, 0); P.att.tex.needsUpdate = true; }
  }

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
    // [2026-12-20] 本人「表示が切れてる問題　最優先で直して」：低い横長の画面やアサルトフォーム（縦の視野が狭い）で、下の計器盤（左右の画面の下の端）が画面の下で切れていた。
    //   計器盤の下の端は視線から約36.5°下。縦の視野の半分がそれより狭いときは、操縦席の台ごと（rig）その差だけ上へ傾けて収める（ふだんの 72° の視野・横長でない画面では 0）
    // [2026-12-21] 本人（Chi 経由）：飛行中にまだ下が切れる。飛行中は G で頭が最大 0.15m 動く（上・前へ動くと計器盤は画面の下へ逃げる）ので、その分も足して傾ける
    const hy = this.headPos.y + vy, hz = this.headPos.z, b0 = Math.atan2(0.558, 0.787), bE = Math.atan2(0.558 + Math.max(0, hy), 0.787 + Math.min(0, hz));
    const need = PANEL_BOTTOM_DEG + 2.5 + Math.max(0, bE - b0) * 1.7 * 180 / Math.PI, half = this.camera.fov / 2;
    this.panelLift = damp(this.panelLift || 0, Math.max(0, need - half) * Math.PI / 180, 10, dt); this.rig.rotation.x = this.panelLift;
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
    const q = this.seq;   // [2026-12-20] 起動の段階：消えている画面は黒、中央は OS の起動画面（仮）
    if (q && q.os != null) drawOS(this.mfds.center, q.os, this.time); else if (q && !q.radar) blank(this.mfds.center, !PANEL_OLD); else drawRadar(this.mfds.center, data, this.time);
    if (this.panel) this._drawPanel(data);
    if (this.mfds.left) { if (q && !q.left) blank(this.mfds.left); else drawADI(this.mfds.left, data, this.time); }
    if (this.mfds.right) { if (q && !q.right) blank(this.mfds.right); else drawStatus(this.mfds.right, data, this.time); }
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

/** [2026-12-20] 消えている画面（真っ黒）。round：丸いレーダーなら円の外は透明 */
function blank(d, round = false) {
  const { ctx, size: S } = d; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#010202'; if (round) { ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2, 0, 7); ctx.fill(); } else ctx.fillRect(0, 0, S, S);
  d.tex.needsUpdate = true;
}
/** [2026-12-20] 中央の丸い画面の OS の起動画面。本人「OS画面も作って」→ G57 の2枚目に合わせた：括弧の中の槍の穂先の紋章、大きな「LANCER OS」、起動の文字5行、
 *  縁は明るい太い弧と細い溝の二重＋目盛り・薄い十字線。p：0〜1（紋章と名前 → 文字が1行ずつ → 縁の弧が一周） */
const OS_LOG = ['INITIALIZING KERNEL...', 'CORE AVIONICS: LOADED', 'POWER BUS: NOMINAL', 'SYS CHECK: COMPLETE', 'READY FOR SYSTEM BOOT'];
function drawOS(d, p, t) {
  const { ctx, size: S } = d, s = 512, c = 256; ctx.setTransform(S / s, 0, 0, S / s, 0, 0); ctx.clearRect(0, 0, s, s);
  const round = !PANEL_OLD; ctx.save(); ctx.beginPath(); if (round) ctx.arc(c, c, c, 0, 7); else ctx.rect(0, 0, s, s); ctx.clip();
  const bg = ctx.createRadialGradient(c, c * 0.9, 20, c, c, c); bg.addColorStop(0, '#0b3a26'); bg.addColorStop(1, '#03140c'); ctx.fillStyle = bg; ctx.fillRect(0, 0, s, s);
  const R = round ? 236 : 226, G = '#6dffb0', GD = 'rgba(109,255,176,0.22)';
  ctx.strokeStyle = GD; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(c - R + 30, c); ctx.lineTo(c - 150, c); ctx.moveTo(c + 150, c); ctx.lineTo(c + R - 30, c); ctx.moveTo(c, c + 160); ctx.lineTo(c, c + R - 30); ctx.stroke();   // 薄い十字線
  ctx.lineWidth = 2; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, r0 = R - (i % 6 ? 10 : 20); ctx.beginPath(); ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); ctx.lineTo(c + Math.cos(a) * (R - 4), c + Math.sin(a) * (R - 4)); ctx.stroke(); }   // 目盛り
  ctx.strokeStyle = GD; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(c, c, R + 8, 0, 7); ctx.stroke();   // 細い溝
  ctx.shadowColor = G; ctx.shadowBlur = 18; ctx.strokeStyle = G; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(c, c, R + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); ctx.stroke();   // 明るい太い弧
  const a = Math.min(1, p * 5); ctx.globalAlpha = a; ctx.shadowBlur = 14;
  ctx.lineWidth = 9; ctx.lineJoin = 'miter'; ctx.beginPath(); ctx.moveTo(c - 52, 72); ctx.lineTo(c - 92, 118); ctx.lineTo(c - 52, 164); ctx.moveTo(c + 52, 72); ctx.lineTo(c + 92, 118); ctx.lineTo(c + 52, 164); ctx.stroke();   // 括弧 ‹ ›
  ctx.fillStyle = G; ctx.beginPath(); ctx.moveTo(c, 58); ctx.lineTo(c + 26, 120); ctx.lineTo(c + 9, 112); ctx.lineTo(c, 178); ctx.lineTo(c - 9, 112); ctx.lineTo(c - 26, 120); ctx.closePath(); ctx.fill();   // 槍の穂先
  ctx.font = 'bold 58px "Share Tech Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('LANCER OS', c, 250);
  ctx.globalAlpha = 1; ctx.shadowBlur = 6; ctx.font = '20px "Share Tech Mono", monospace'; ctx.textAlign = 'left';
  const n = Math.max(0, Math.min(OS_LOG.length, Math.floor((p - 0.15) / 0.7 * OS_LOG.length + 1)));
  for (let i = 0; i < n; i++) ctx.fillText(OS_LOG[i], 136, 292 + i * 27);
  if (n < OS_LOG.length && p > 0.15 && Math.sin(t * 10) > 0) ctx.fillRect(136, 278 + n * 27, 12, 18);   // カーソル
  ctx.restore(); ctx.shadowBlur = 0; ctx.textAlign = 'left'; ctx.setTransform(1, 0, 0, 1, 0, 0); d.tex.needsUpdate = true;
}
function drawRadar(d, data, t) {
  // [2026-12-19] 中央1枚になったので、目印と線を太く・大きく（画面上は約 100 ピクセル四方でも読めるように）。
  //   画像が 256（スマホ）でも 512 と同じ絵になるよう、512 の座標で描いて縮める。?cockpit=old は前の細さ
  const { ctx } = d; const s = 512, K = CENTER_RADAR_OLD ? 1 : 1.9;
  ctx.setTransform(d.size / s, 0, 0, d.size / s, 0, 0);
  const round = !PANEL_OLD;   // [2026-12-20] 丸いレーダー：円の外は透明
  if (round) { ctx.clearRect(0, 0, s, s); ctx.save(); ctx.beginPath(); ctx.arc(s / 2, s / 2, s * 0.5, 0, 7); ctx.clip(); }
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
  if (round) ctx.restore();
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
  const W = data.wpn, wingC = ['#3f8cff', '#ff4a4a'];
  const sys = (PANEL_OLD || !W) ? [['ENG', 'OK', G], ['RCS', 'OK', G], ['WPN', 'SAFE', GD], ['COM', 'LNK', G]]   // [2026-12-20] 新しいパネル：固定の4行を武器の本当の状態に
    : [['MSL', `L${String(W.msl).padStart(2, '0')}`, W.msl ? AMB : G], ['LZR', W.lz, W.lz === 'READY' ? G : AMB], ['SPR', W.over ? 'OVHT' : `${Math.round(W.heat * 100)}%`, W.over ? RED : W.heat >= 0.7 ? AMB : G], ['HOM', W.orb, W.orb === 'READY' ? G : AMB]];
  if (!PANEL_OLD && data.wingSt) data.wingSt.slice(0, 2).forEach((st, i) => { ctx.fillStyle = st === 'docked' ? '#333' : wingC[i]; ctx.beginPath(); ctx.arc(s - 150 + i * 30, 30, 9, 0, 7); ctx.fill(); });
  if (!PANEL_OLD && data.home) { const a = Math.atan2(data.home.x, -data.home.z); ctx.save(); ctx.translate(s - 50, 30); ctx.rotate(a); ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(9, 10); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill(); ctx.restore(); }
  sys.forEach(([a, b, c], i) => { ctx.fillStyle = GD; ctx.fillText(a, s - 150, s - 160 + i * 32); ctx.fillStyle = c; ctx.fillText(b, s - 90, s - 160 + i * 32); });
  if (data.warn && blink) { ctx.fillStyle = RED; ctx.font = '28px "Share Tech Mono", monospace'; ctx.fillText(data.warn, 22, 72); }
  scan(ctx, s);
}
