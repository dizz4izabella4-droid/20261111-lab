#!/usr/bin/env node
// [2026-12-17] 試し撮りの受け取り役（Mac で動かす。Node だけで動き、ほかに入れる物はない）
//   ・リポジトリ（20261111-lab）を http://127.0.0.1:8787/roman/ で配る（自分のパソコンの中だけ。外からはつながらない）
//   ・ゲームの試し撮り（開発者モード）から届いた写真を ~/Desktop/orbital_shots/<始めた日時>/ に保存する
//       0001_20261217_221530_ocean_auto.jpg ＋ 同じ名前の .json（位置・向き・時刻など＋ビルドのコミット）、index.jsonl（全部の控え）
// 使い方：node roman/tools/devshot/server.mjs [--port 8787] [--out ~/Desktop/orbital_shots] [--open]
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(HERE, '..', '..', '..');   // roman/tools/devshot → リポジトリの一番上
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.opus': 'audio/ogg', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.ktx2': 'image/ktx2', '.hdr': 'application/octet-stream' };
const MAX_SHOT = 30 * 1024 * 1024;

function arg(name, def) { const i = process.argv.indexOf(name); return i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : def; }
function stamp(d = new Date()) { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; }
function git(args) { try { return execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return null; } }
export function buildInfo() { const commit = git(['rev-parse', '--short', 'HEAD']); const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']); const dirty = git(['status', '--porcelain', '--untracked-files=no']); return { commit, branch, dirty: dirty == null ? null : dirty.length > 0 }; }
const clean = (s, n = 24) => String(s == null ? '' : s).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, n);

/** サーバーを作る（試験からも呼ぶ）。返り値 { server, dir, build } */
export function createServer(opts = {}) {
  const root = path.resolve(opts.root || REPO);
  const base = opts.out || path.join(os.homedir(), 'Desktop', 'orbital_shots');
  const dir = path.join(base, stamp());
  const build = opts.build || buildInfo();
  let n = 0, made = false;
  const ensure = () => { if (!made) { fs.mkdirSync(dir, { recursive: true }); made = true; } };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/__devshot/ping') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, dir, build })); return; }
    if (url.pathname === '/__devshot/shot' && req.method === 'POST') {
      const chunks = []; let size = 0, over = false;
      req.on('data', (c) => { size += c.length; if (size > MAX_SHOT) { over = true; req.destroy(); } else chunks.push(c); });
      req.on('end', () => {
        if (over) return;
        const body = Buffer.concat(chunks);
        if (body.length < 4 || body[0] !== 0xff || body[1] !== 0xd8) { res.writeHead(400); res.end('not a jpeg'); return; }
        let meta = {};
        try { meta = JSON.parse(decodeURIComponent(String(req.headers['x-devshot-meta'] || '%7B%7D'))); } catch (e) { meta = {}; }
        if (!meta || typeof meta !== 'object' || Array.isArray(meta)) meta = {};
        n++;
        const name = `${String(n).padStart(4, '0')}_${stamp().slice(0, 17).replace(/-/g, '')}_${clean(meta.stage || meta.episode || meta.mode || 'title')}_${clean(meta.reason || 'shot', 8)}`;
        const rec = { ...meta, file: name + '.jpg', savedAt: new Date().toISOString(), build };
        try {
          ensure();
          fs.writeFileSync(path.join(dir, name + '.jpg'), body);
          fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(rec, null, 1));
          fs.appendFileSync(path.join(dir, 'index.jsonl'), JSON.stringify(rec) + '\n');
        } catch (e) { res.writeHead(500); res.end('write failed'); return; }
        if (!opts.quiet) console.log(`保存 ${name}.jpg  (${(body.length / 1024).toFixed(0)}KB)`);
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true, file: name + '.jpg' }));
      });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); res.end(); return; }
    let rel; try { rel = decodeURIComponent(url.pathname); } catch (e) { res.writeHead(400); res.end(); return; }
    let file = path.resolve(root, '.' + rel);
    if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
    if (rel.split('/').some((s) => s.startsWith('.') && s !== '.' && s !== '')) { res.writeHead(403); res.end(); return; }   // .git などは出さない
    fs.stat(file, (err, st) => {
      if (!err && st.isDirectory()) {
        if (!rel.endsWith('/')) { res.writeHead(301, { Location: rel + '/' + url.search }); res.end(); return; }
        file = path.join(file, 'index.html');
      }
      fs.readFile(file, (e2, data) => {
        if (e2) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : data);
      });
    });
  });
  return { server, dir, build, root };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(arg('--port', 8787));
  let out = arg('--out', null); if (out && out.startsWith('~')) out = path.join(os.homedir(), out.slice(1));
  const s = createServer({ out });
  s.server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}/roman/`;
    console.log(`ORBITAL 試し撮りの受け取り役：${url}`);
    console.log(`保存先：${s.dir}（1 枚目が届いたときに作る）`);
    console.log(`ビルド：${s.build.branch || '?'} ${s.build.commit || '?'}${s.build.dirty ? '（手元の変更あり）' : ''}`);
    console.log('ゲームのタイトル右下の ⚙ で開発者モードをオンにすると撮り始めます。止めるときはこの画面で Ctrl+C。');
    if (process.argv.includes('--open') && process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
  });
}
