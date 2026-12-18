// [2026-12-18] IRON TIDE の見た目（js/stage/landship/landship_theme.js）の試験。本人「陸上艦は雪原に移転」
//  1. 既定は雪原、?landship=desert のときだけ砂漠
//  2. 雪原の見た目：雪の画像・氷の遠景・ブリザード・陽炎なし・砂の波紋なし、色が白っぽい（青み）
//  3. 砂漠の見た目は今までの CONFIG と同じ色・砂嵐
//  4. 雪原の世界（PC・スマホ）：大岩・ワーム・サソリなし、陽炎なし、霧は雪の色、作って捨てられる
//  5. 砂漠の世界：大岩・虫型メカあり（当たり判定の箱も入る）
//  6. 組み込み：buildWorld が theme を使い、主画面の霧も theme の色、各話の説明が雪原
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
const THREE = await import(path.join(R, 'node_modules/three/build/three.module.js'));
const { landshipTheme, landshipThemeName, LANDSHIP_THEMES } = await import(path.join(R, 'js/stage/landship/landship_theme.js'));
const { BLIZ, SANDSTORM } = await import(path.join(R, 'js/stage/canyon/canyon_blizzard.js'));
const { CONFIG } = await import(path.join(R, 'js/stage/landship/landship_config.js'));
const { buildWorld } = await import(path.join(R, 'js/stage/landship/landship_world.js'));
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };

report('1 既定は雪原', landshipThemeName('') === 'snow' && landshipThemeName('?landship=desert') === 'desert'
  && landshipThemeName('?dev=1&landship=desert') === 'desert' && landshipThemeName('?landship=deserts') === 'snow'
  && landshipTheme().name === 'snow' && landshipTheme('desert').name === 'desert');

const S = LANDSHIP_THEMES.snow, D = LANDSHIP_THEMES.desert, W = CONFIG.world;
const fog = new THREE.Color(S.fog);
report('2 雪原の見た目', S.pbr.stage === 'canyon' && S.pbr.map.sand === 'snow' && S.horizon.files.length === 3
  && S.weather === BLIZ && !S.heatHaze && !S.desertSet && S.look.sandRipples === false && S.look.snowSparkle === true
  && fog.b >= fog.r && fog.r > 0.65 && S.bands === 'snow'
  && S.horizon.files.every((f) => fs.existsSync(path.join(R, 'textures/stage/canyon/pc', f)) && fs.existsSync(path.join(R, 'textures/stage/canyon/sp', f)))
  && ['snow', 'rock'].every((n) => fs.existsSync(path.join(R, `textures/stage/canyon/pc/${n}_col.webp`))), `fog ${fog.getHexString()}`);

report('3 砂漠は今まで通り', D.sun === W.sun.color && D.zenith === W.sky.zenith && D.horizon_ === W.sky.horizon && D.fog === W.fog.color
  && D.hemiSky === W.hemi.sky && D.hemiGround === W.hemi.ground && D.weather === SANDSTORM && D.heatHaze && D.desertSet && D.pbr === null && D.look === null);

let ok4 = true, d4 = '';
for (const pc of [true, false]) {
  const w = await buildWorld(THREE, { pc, phone: !pc, renderer: null, theme: 'snow' });
  const fc = w.stage.fogU.fogColor.value;
  const good = w.theme.name === 'snow' && w.monoliths.mesh === null && w.mechs.group === null && w.heatHaze === null
    && Math.abs(fc.b - fog.b) < 0.05 && w.sandstorm && typeof w.sandstorm.update === 'function';
  w.sandstorm.update(1 / 60); w.dispose();
  if (!good) { ok4 = false; d4 += ` ${pc ? 'pc' : 'sp'}NG`; }
}
report('4 雪原の世界', ok4, d4);

const wd = await buildWorld(THREE, { pc: true, phone: false, renderer: null, theme: 'desert' });
const ws = await buildWorld(THREE, { pc: true, phone: false, renderer: null, theme: 'snow' });
report('5 砂漠の世界', wd.theme.name === 'desert' && wd.monoliths.mesh && wd.mechs.group && wd.boxes.length > ws.boxes.length, `boxes ${wd.boxes.length}/${ws.boxes.length}`);
wd.dispose(); ws.dispose();

const lw = fs.readFileSync(path.join(R, 'js/stage/landship/landship_world.js'), 'utf8');
const ld = fs.readFileSync(path.join(R, 'js/stage/landship/landship_dest.js'), 'utf8');
const ep = fs.readFileSync(path.join(R, 'js/episodes.js'), 'utf8');
report('6 組み込み', /landshipTheme\(/.test(lw) && /makeMaterials\(THREE, texSet, pc, stage\.fogU, TH\.look\)/.test(lw) && /stageBandsFor\(TH\.bands\)/.test(lw)
  && /world\.theme \? world\.theme\.fog/.test(ld) && /iron-tide[^\n]*雪原の巨大陸上艦/.test(ep));

console.log(`ALL_PASSED=${all}`);
if (!all) process.exitCode = 1;
