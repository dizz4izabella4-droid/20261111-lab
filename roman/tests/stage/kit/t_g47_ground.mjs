// G47 の地面（陸上艦の砂の波紋・履帯の跡、白い峡谷の雪と氷）の試験  [2026-12-17]
// 1. 焼いた画像がそろっている（PC・スマホ、大きさ）　2. 履帯の跡の画像が走った跡の帯に貼られる（PC は法線も、スマホは色だけ）・長さ 200m で 1 周
// 使い方：node tests/stage/kit/t_g47_ground.mjs <roman フォルダー>
import fs from 'node:fs'; import path from 'node:path';
import * as THREE from 'three';
const R = path.resolve(process.argv[2] || '.');
let ok = true; const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'} | ${name}${extra ? ' — ' + extra : ''}`); if (!cond) ok = false; };
const webpSize = (f) => { const b = fs.readFileSync(f); const i = b.indexOf('VP8'); if (b[i + 3] === 0x4c) { const v = b.readUInt32LE(i + 9); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; } if (b[i + 3] === 0x20) return [b.readUInt16LE(i + 14) & 0x3fff, b.readUInt16LE(i + 16) & 0x3fff]; return [b.readUIntLE(i + 12, 3) + 1, b.readUIntLE(i + 15, 3) + 1]; };
for (const [st, f, pcS, spS] of [['landship', 'sand_nrm', [1024, 1024], [512, 512]], ['landship', 'g47_track_c', [256, 1024], [128, 512]], ['landship', 'g47_track_n', [256, 1024], [128, 512]], ['canyon', 'snow_nrm', null, null], ['canyon', 'ice_nrm', null, null]]) {
  for (const [q, want] of [['pc', pcS], ['sp', spS]]) {
    const p = path.join(R, `textures/stage/${st}/${q}/${f}.webp`); const ex = fs.existsSync(p);
    const sz = ex ? webpSize(p) : null;
    check(`${st} ${q} ${f}`, ex && (!want || (sz[0] === want[0] && sz[1] === want[1])), sz ? sz.join('x') : 'なし');
  }
}
const { makeMaterials } = await import(path.join(R, 'js/stage/landship/landship_world_materials.js'));
const fake = () => { const t = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1); t.needsUpdate = true; return t; };
for (const pc of [true, false]) {
  const c = fake(), n = fake();
  const m = makeMaterials(THREE, { trackC: c, trackN: pc ? n : null }, pc, null);
  const f = m.furrow;
  check(`${pc ? 'PC' : 'スマホ'}：走った跡の帯に履帯の跡`, f.map === c && (pc ? f.normalMap === n : !f.normalMap) && Math.abs(c.repeat.y - 0.1) < 1e-9 && c.wrapS === THREE.ClampToEdgeWrapping && c.wrapT === THREE.RepeatWrapping);
  const m0 = makeMaterials(THREE, {}, pc, null);
  check(`${pc ? 'PC' : 'スマホ'}：画像が無ければ今まで通り`, m0.furrow.map === null && m0.furrow.color.getHex() === 0x8F633B);
}
console.log('ALL_PASSED=' + ok);
process.exit(ok ? 0 : 1);
