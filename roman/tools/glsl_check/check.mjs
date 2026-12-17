// 最終シェーダー文（頂点・画素の組）を glslangValidator で調べる。[2026-12-17]
// hasValidator()：glslangValidator が使えるか。checkPair(vs, fs, tmpDir)：問題が無ければ ''、あれば短い説明。
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
export function hasValidator() { try { execFileSync('glslangValidator', ['--version'], { stdio: 'ignore' }); return true; } catch { return false; } }
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const varyings = (s) => new Set([...strip(s).matchAll(/(?:^|;)\s*(?:flat\s+)?varying\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+(\w+)/gm)].map((x) => x[1]));
// glslang は average を組み込み関数として扱うが、WebGL では普通の名前（three.js が使っている）なので名前を変えて調べる
const fix = (s) => s.replace(/\baverage\b/g, 'avg3_');
const run = (file) => { try { execFileSync('glslangValidator', [file], { stdio: 'pipe' }); return ''; } catch (e) { return String(e.stdout || e.message).split('\n').filter((l) => /ERROR/.test(l)).slice(0, 3).join(' / '); } };
let k = 0;
export function checkPair(vs, fsrc, dir) {
  const vf = path.join(dir, `c${++k}.vert`), ff = path.join(dir, `c${k}.frag`);
  fs.writeFileSync(vf, fix(vs)); fs.writeFileSync(ff, fix(fsrc));
  const ev = run(vf), ef = run(ff); fs.rmSync(vf, { force: true }); fs.rmSync(ff, { force: true });
  const vv = varyings(vs); const body = strip(fsrc).replace(/(?:^|;)\s*varying[^;]*;/gm, ';');
  const miss = [...varyings(fsrc)].filter((x) => !vv.has(x) && new RegExp(`\\b${x}\\b`).test(body));
  if (!ev && !ef && !miss.length) return '';
  const name = ((fsrc.match(/#define SHADER_NAME (.*)/) || [])[1] || '').trim() || '?';
  return `[${name}] ${ev ? '頂点:' + ev : ''}${ef ? ' 画素:' + ef : ''}${miss.length ? ' 頂点側に無い varying:' + miss.join(',') : ''}`;
}
