// [2026-12-16] 地上の舞台の地平の帯（stage_kit の bands・js/stage/stage_bands.js・tools/bands/make_bands.py）の試験。
// 使い方：node tests/stage/kit/t_stage_bands.mjs <roman のフォルダ>
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { pathToFileURL } from 'node:url'; import { execFileSync } from 'node:child_process';
const root = path.resolve(process.argv[2] || '.');
const imp = (p) => import(pathToFileURL(path.join(root, p)).href);
const THREE = await imp('node_modules/three/build/three.module.js');
const K = await imp('js/stage/stage_kit.js');
const B = await imp('js/stage/stage_bands.js');
const H = await imp('js/ember/horizon_band.js');
let ok = true; const pass = (n, c, d = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? '  ' + d : '')); ok = ok && !!c; };

// 1. 表の決まり
for (const [name, b] of Object.entries(B.STAGE_BANDS)) {
  pass(`${name}：画像の場所は textures/stage/bands/`, b.base === 'textures/stage/bands/');
  for (const L of b.layers) {
    pass(`${name}/${L.key}：空の地平の輪（0.8）の外・丸天井（0.9）の内`, L.rf > 0.8 && L.rf < 0.9);
    const [top, bot] = H.bandElevRange(L);
    pass(`${name}/${L.key}：地平線をはさむ`, top > 0 && bot < 0 && top < 20 * Math.PI / 180);
    pass(`${name}/${L.key}：舞台の輪（-9）より先に描く`, L.order < -9);
  }
  pass(`${name}：on でないあいだは渡さない`, b.on ? B.stageBandsFor(name) === b : B.stageBandsFor(name) === undefined);
  if (b.on) for (const L of b.layers) for (const tier of ['pc', 'sp']) {
    if (L.pcOnly && tier === 'sp') continue;
    pass(`${name}：画像 ${tier}/band_${L.key}.webp がある`, fs.existsSync(path.join(root, b.base, tier, 'band_' + L.key + '.webp')));
  }
}

// 2. stage_kit に渡すと、空の地平の輪の中に入り、半径は far に合わせる
for (const pc of [true, false]) {
  const far = pc ? 14000 : 6000;
  const cfg = { ...B.STAGE_BANDS.desert, on: true };
  const st = K.createStageRenderer(THREE, null, { pc, far, bands: cfg, sky: { horizon: 0xd8c4a0 }, fog: { color: 0xd8c4a0 } });
  const want = cfg.layers.filter(L => pc || !L.pcOnly);
  pass(`${pc ? 'PC' : 'スマホ'}：帯 ${want.length} 本を空の地平の輪へ`, st.bands && st.bands.objects.length === want.length && st.bands.objects.every(m => m.parent === st.sky.horizonGroup));
  const L0 = st.bands.layers[0];
  pass(`${pc ? 'PC' : 'スマホ'}：半径＝rf×far`, Math.abs(L0.L.R - L0.L.rf * far) < 1e-6);
  let err = null;
  try { for (let i = 0; i < 30; i++) st.update(1 / 60, null); } catch (e) { err = e; }
  pass(`${pc ? 'PC' : 'スマホ'}：画像が無いあいだは描かず、止まらない`, !err && st.bands.objects.every(m => !m.visible), err ? String(err) : '');
  st.bands.layers[0].U.uMap.value = new THREE.Texture();
  st.update(1 / 60, null);
  pass(`${pc ? 'PC' : 'スマホ'}：画像が来たら描く・濃さは a×amt`, st.bands.objects[0].visible && Math.abs(st.bands.layers[0].U.uAmt.value - cfg.amt * L0.L.a) < 1e-6);
  pass(`${pc ? 'PC' : 'スマホ'}：もやの色を使う`, st.bands.layers[0].U.uHaze.value.getHex() === new THREE.Color(0xd8c4a0).getHex());
  st.setFar(far * 1.5);
  pass(`${pc ? 'PC' : 'スマホ'}：far が変わると空と一緒に大きさが変わる`, Math.abs(st.sky.mesh.scale.x - 1.5) < 1e-6);
  st.dispose();
}
const st0 = K.createStageRenderer(THREE, null, { pc: true });
pass('bands を渡さなければ今までどおり（帯なし）', st0.bands === null);

// 3. EMBER LINE の帯は今までどおり（名前・半径）
const eb = H.makeHorizonBands(THREE, { pc: true });
pass('EMBER LINE の帯は変わらない', eb.objects.length === H.BAND_LAYERS.length && eb.objects[0].name.startsWith('emberBand_') && eb.layers[0].L.R === H.BAND_LAYERS[0].R);

// 4. つなぎ：砂漠と雪原の舞台が stageBandsFor を使う
const ls = fs.readFileSync(path.join(root, 'js/stage/landship/landship_world.js'), 'utf8');
const cy = fs.readFileSync(path.join(root, 'js/stage/canyon/canyon_dest.js'), 'utf8');
// [2026-12-18] IRON TIDE は見た目の切り替え（雪原が既定・?landship=desert で砂漠）。帯は theme の名前から
const th = fs.readFileSync(path.join(root, 'js/stage/landship/landship_theme.js'), 'utf8');
pass('IRON TIDE が帯の表をつなぐ（雪原・砂漠）', /bands:\s*stageBandsFor\(TH\.bands\)/.test(ls) && /bands: 'desert'/.test(th) && /bands: 'snow'/.test(th));
pass('雪原（WHITE VEIN）が帯の表をつなぐ', /bands:\s*stageBandsFor\('snow'\)/.test(cy));
const oc = fs.readFileSync(path.join(root, 'js/stage/ocean/ocean_world.js'), 'utf8');
pass('洋上（AZURE SPAN）が帯の表をつなぐ', /bands:\s*stageBandsFor\('ocean'\)/.test(oc));

// 5. 画像づくりの道具（python3 と PIL があるときだけ）
const tool = path.join(root, 'tools/bands/make_bands.py');
pass('道具 tools/bands/make_bands.py がある', fs.existsSync(tool));
let py = false; try { execFileSync('python3', ['-c', 'import numpy, PIL'], { stdio: 'ignore' }); py = true; } catch (e) {}
if (py) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bands-'));
  // 合成の絵：空のグラデーション＋地平線から上へ山の形（左右の端はつながる）。マスクは山だけ白。わざと上 40% に白を入れた悪いマスクも作る
  execFileSync('python3', ['-I', '-c', `
import numpy as np, sys
from PIL import Image
d=sys.argv[1]; W,H=4096,1024; x=np.arange(W); y=np.arange(H)[:,None]
o=np.ones((H,W))
sky=np.dstack([(120+y*0.08)*o, (160+y*0.05)*o, (220-y*0.03)*o])
ridge=717-60-40*np.sin(x*2*np.pi/W*5)-20*np.sin(x*2*np.pi/W*13)
m=(y>=ridge[None,:]).astype(np.uint8)*255
img=np.where(m[...,None]>0, np.array([150,110,80]), sky)
Image.fromarray(img.clip(0,255).astype(np.uint8)).save(d+'/a.png'); Image.fromarray(m).save(d+'/a_mask.png')
bad=m.copy(); bad[50:60,100:200]=255; Image.fromarray(bad).save(d+'/b_mask.png')
`, tmp]);
  fs.writeFileSync(path.join(tmp, 'spec.json'), JSON.stringify({ src: tmp, out: path.join(tmp, 'out'), layers: [
    { name: 'ok1', img: 'a.png', mask: 'a_mask.png' }, { name: 'bad1', img: 'a.png', mask: 'b_mask.png' },
    { name: 'rc1', img: 'a.png', mask: 'a_mask.png', recolor: ['102030', 'f0e0d0'], lumalpha: [0.2, 1.0], alpha_q: 60 }] }));
  const outTxt = execFileSync('python3', ['-I', tool, path.join(tmp, 'spec.json')], { encoding: 'utf8' });
  const info = JSON.parse(fs.readFileSync(path.join(tmp, 'out/bands.json'), 'utf8'));
  pass('道具：よい絵から pc と sp の webp を作る', fs.existsSync(path.join(tmp, 'out/pc/band_ok1.webp')) && fs.existsSync(path.join(tmp, 'out/sp/band_ok1.webp')));
  pass('道具：切り出しは山の上の少し上〜地平線の少し下', info.ok1 && info.ok1.v0 > 0.55 && info.ok1.v0 < 0.6 && Math.abs(info.ok1.v1 - 0.7295) < 0.002, JSON.stringify(info.ok1));
  {
    // 合成の山は空より暗い一色 → 影の色（102030）に塗られ、濃さは lumalpha の下限（0.2）くらいに薄くなる
    let rc = false;
    try {
      execFileSync('python3', ['-I', '-c', `
import numpy as np, sys
from PIL import Image
a=np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float)
v=a[...,3]>20
m=a[v][:, :3].mean(0)
ok=v.any() and abs(m[0]-0x10)<25 and abs(m[1]-0x20)<25 and abs(m[2]-0x30)<25 and np.median(a[...,3][v])<0.3*255
sys.exit(0 if ok else 1)
`, path.join(tmp, 'out/pc/band_rc1.webp')]); rc = true;
    } catch (e) {}
    pass('道具：recolor は明るさだけ残して2色の間に塗り直し、lumalpha で暗い所を薄くする', rc);
  }
  pass('道具：上 40% に白があるマスクは作らない', !info.bad1 && /不合格 マスクの上 40%/.test(outTxt));
  fs.rmSync(tmp, { recursive: true, force: true });
} else console.log('SKIP python3/PIL なし');

console.log('ALL_PASSED=' + ok);
