// 起動の通し（t_boot.mjs）用の読み込みの付け替え  [2026-12-17]
// 'three' → three_stub.mjs（three そのまま＋画面を描かない WebGLRenderer）、'three/addons/' → node_modules/three/examples/jsm/
// 環境変数 ROMAN = roman フォルダー（node_modules/three があること）
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const R = process.env.ROMAN;
const THREE_REAL = pathToFileURL(R + '/node_modules/three/build/three.module.js').href;
const WRAP = pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), 'three_stub.mjs')).href;
export async function resolve(spec, ctx, next) {
  if (spec === 'three' && !(ctx.parentURL || '').endsWith('three_stub.mjs')) return { url: WRAP, shortCircuit: true };
  if (spec === 'three') return { url: THREE_REAL, shortCircuit: true };
  if (spec.startsWith('three/addons/')) return { url: pathToFileURL(R + '/node_modules/three/examples/jsm/' + spec.slice(13)).href, shortCircuit: true };
  return next(spec, ctx);
}
