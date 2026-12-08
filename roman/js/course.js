// 巨大構造物コース: structures.js(Gemini製+当たり判定修正)を、飛行テスト場(Range)と同じ口で使えるようにする
import * as THREE from 'three';
import { buildStructure } from './structures.js';

export const COURSES = {
  trench:  { label: 'トレンチ' },
  colony:  { label: 'コロニー内部' },
  reactor: { label: '反応炉通路' },
  solar:   { label: '太陽光パネル畑' },
  rings:   { label: 'リング群' },
};

export class StructureCourse {
  constructor(scene, name) {
    const r = buildStructure(name);
    this.name = name; this.label = COURSES[name].label;
    this.group = r.group; scene.add(this.group);
    // 細い物（柱・板・枠）はニアミス判定の対象にする
    this.boxes = r.boxes.map(({ b }) => ({ b, graze: Math.min(b[3] - b[0], b[4] - b[1], b[5] - b[2]) <= 30 }));
    this.gates = []; this.passed = 0;
    this.spawn = new THREE.Vector3(...r.spawn); this.bounds = r.bounds;
    // 機体は -Z が前。出発点が -Z 側にある構造物は +Z へ向ける
    this.yaw = (this.spawn.z < -1 && name !== 'colony') ? Math.PI : 0;
    // 照明に頼らず見えるよう、格子を弱く自己発光させる（内部は太陽光が届かないため）
    const seen = new Set();
    this.group.traverse(o => { const m = o.material; if (m && !seen.has(m)) { seen.add(m);
      m.emissive = new THREE.Color(0x9aa8b8); m.emissiveMap = m.map; m.emissiveIntensity = 0.4; m.needsUpdate = true; } });
  }
  resetGates() {}
  checkGates() { return false; }
}
