import fs from 'node:fs';
import path from 'node:path';

const SAMPLE_DIR = path.resolve(process.cwd(), 'sample');

if (fs.existsSync(SAMPLE_DIR)) {
  process.stderr.write('sample が既にあります\n');
  process.exit(1);
}

const FILES = {
  'roman/js/main.js': `// 仮の役割コメント（notes.json で上書きされる）
import * as THREE from 'three';
import { clamp } from './util.js';
import { LASER } from './weapons.js';

export const FLIGHT_DEFAULT = Object.freeze({
  maxSpeed: 120,
  boost: 1.8,
});

export function boot(roman) {
  const mode = new URLSearchParams(location.search).get('mode');
  const configPath = "data/default_stage.json";
  if (roman.devMode) { console.log('dev', mode, configPath); }
  import('./stage/stage_host.js'); // [CINE G21]
  return clamp(LASER.power, 0, FLIGHT_DEFAULT.maxSpeed);
}
`,

  'roman/js/util.js': `// 数値の丸め | 共通ヘルパー関数
export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function radToDeg(r) {
  return (r * 180) / Math.PI;
}

export function degToRad(d) {
  return (d * Math.PI) / 180;
}

export function readUrlParam(name) {
  const sp = new URLSearchParams(location.search);
  return sp.get(name);
}

export const EPSILON = 1e-6;
`,

  'roman/js/weapons.js': `// [2026-12-13] 武装の調整値と発射処理
import { clamp } from './util.js';

export const LASER = {
  power: 25,
  cooldown: 0.2,
};

const MISSILE = {
  power: 80,
  lockTime: 1.2,
};

const tune = {
  scale: 1,
};

export function fireWeapon(type) {
  const INNER = {
    temp: 1,
  };
  return clamp(type === 'laser' ? LASER.power : MISSILE.power, 0, tune.scale * 100 + INNER.temp);
}
`,

  'roman/js/debug.js': `import { clamp, readUrlParam } from './util.js';

// devMode は開発時だけ有効にする
export function isDevMode(state) {
  return Boolean(state && state.devMode);
}

export function checkSwitches() {
  const god = new URLSearchParams(location.search).has('god');
  const touch = /[?&]touch\\b/.test(location.search);
  const phase = readUrlParam('stagephase');
  return { god, touch, phase, level: clamp(1, 0, 2) };
}
`,

  'roman/js/stage/stage_host.js': `/**
 * [2026-12-13] 各話ステージの進行と読み込みを受け持つ
 */
import { clamp, readUrlParam } from '../util.js';
import { loadStageLines } from './stage_data.js';

export class StageHost {
  constructor(info) {
    this.info = info; // [STAGE G14]
  }

  start() {
    const phase = readUrlParam('stagephase'); // TASK G41
    const lines = loadStageLines(this.info); // [STAGE G14]
    return { phase: clamp(Number(phase) || 0, 0, 9), lines };
  }
}
`,

  'roman/js/stage/stage_data.js': `// ステージの会話データと既定設定を読む
import { clamp } from '../util.js';

export function loadStageLines(info) {
  const url = \`conversation/stage_\${info.id}_lines.json\`;
  const fallback = 'data/default_stage.json';
  return { url, fallback, maxLines: clamp(50, 1, 100) };
}
`,

  'roman/tests/t.js': `// テスト用（code_map は読まない）
export const SHOULD_NOT_APPEAR = {
  flag: true,
};
// [TEST G99]
`,

  'notes.json': `{
  "roles": {
    "js/main.js": "全体の起動と毎フレームの進行。各話の入口もここ"
  },
  "switchHelpers": ["readUrlParam"]
}
`,
};

for (const [relPath, content] of Object.entries(FILES)) {
  const fullPath = path.join(SAMPLE_DIR, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}
