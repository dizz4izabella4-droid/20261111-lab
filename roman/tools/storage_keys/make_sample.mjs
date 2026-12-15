#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sampleDir = path.join(__dirname, 'sample');

if (fs.existsSync(sampleDir)) {
  process.stderr.write('sample が既にあります\n');
  process.exit(1);
}

const files = [
  {
    rel: 'a.js',
    lines: [
      "const KEY = 'game.sound';",
      "export function load() { return localStorage.getItem(KEY) === '1'; }",
      "export function save(on) { localStorage.setItem(KEY, on ? '1' : '0'); }",
      'localStorage.setItem("game.level", \'3\'); localStorage.setItem("game.level", \'4\');',
    ],
  },
  {
    rel: 'b.js',
    lines: [
      "export const reset = () => { window.localStorage.removeItem('game.sound'); };",
      "localStorage.getItem('tmpFlag');",
      'const id = 2; localStorage.setItem(`game.slot${id}`, \'x\');',
      'localStorage.getItem(SLOT_KEY);',
    ],
  },
  {
    rel: path.join('sub', 'c.mjs'),
    lines: [
      "// 古い呼び方：localStorage.getItem('game.old')",
      'const NAME = "game.level";',
      "localStorage.setItem( NAME , '9');",
    ],
  },
  {
    rel: path.join('.cache', 'd.js'),
    lines: ["localStorage.setItem('game.cache', '1');"],
  },
];

for (const file of files) {
  const dest = path.join(sampleDir, file.rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, `${file.lines.join('\n')}\n`, 'utf8');
}
