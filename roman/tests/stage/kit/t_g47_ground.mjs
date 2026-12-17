// 地面の試験  [2026-12-17]（G47 の地面は試遊のあと本人の判断で戻した）
// 1. 陸上艦：本人「そうしよう　どうせ下は砂でしかないし」→ 足元は最初の砂（履帯の跡の画像なし、走った跡の帯は押し固めた砂の模様）
// 2. 白い峡谷：本人「いいよ」（氷の地面と壁を色だけに）→ 雪・氷・岩は一色の「無地」、縞と気泡の模様も読まない
// 使い方：node tests/stage/kit/t_g47_ground.mjs <roman フォルダー>
import fs from 'node:fs'; import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
for (const q of ['pc', 'sp']) check(`陸上艦 ${q}：履帯の跡の画像は置いていない`, !fs.existsSync(path.join(R, `textures/stage/landship/${q}/g47_track_c.webp`)) && !fs.existsSync(path.join(R, `textures/stage/landship/${q}/g47_track_n.webp`)));
const ws = fs.readFileSync(path.join(R, 'js/stage/landship/landship_world.js'), 'utf8');
check('陸上艦：履帯の跡を読み込まない', !ws.includes('g47_track'));
const { makeMaterials } = await import(path.join(R, 'js/stage/landship/landship_world_materials.js'));
const fake = () => { const t = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1); t.needsUpdate = true; return t; };
for (const pc of [true, false]) {
  const pc_ = { col: fake(), nrm: fake(), orm: fake() };
  const m = makeMaterials(THREE, { sand_packed: pc_, trackC: fake(), trackN: fake() }, pc, null);
  check(`${pc ? 'PC' : 'スマホ'}：走った跡の帯は押し固めた砂のまま`, m.furrow.map === pc_.col && (pc ? m.furrow.normalMap === pc_.nrm : !m.furrow.normalMap) && m.furrow.color.getHex() === 0x8F633B);
}
const { plainSet } = await import(path.join(R, 'js/stage/stage_tex.js'));
const ps = plainSet(THREE, { snow: { col: 0xE9EFF6, rough: 0.9 } });
const d = ps.tex.snow.col.image.data, n = ps.tex.snow.nrm.image.data, o = ps.tex.snow.orm.image.data;
check('無地の組：一色・平らな法線・一定の粗さ', d[0] === 0xE9 && d[1] === 0xEF && d[2] === 0xF6 && d[60] === 0xE9 && n[0] === 128 && n[2] === 255 && o[1] === 230 && ps.tex.snow.col.colorSpace === THREE.SRGBColorSpace);
const cd = fs.readFileSync(path.join(R, 'js/stage/canyon/canyon_dest.js'), 'utf8');
check('白い峡谷：雪・氷・岩は無地、縞と気泡は読まない', cd.includes('plainSet(THREE, {') && !cd.includes("loadSet(THREE, 'canyon'") && !cd.includes('a05_strata') && !cd.includes('a06_bubbles'));
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
