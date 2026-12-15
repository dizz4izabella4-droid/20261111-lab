import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const baseDir = path.dirname(fileURLToPath(import.meta.url));
const sampleDir = path.join(baseDir, 'sample');

if (fs.existsSync(sampleDir)) {
  process.stderr.write('sample が既にあります\n');
  process.exit(1);
}

const files = [
  [
    'orders/G1_radar.md',
    [
      '# 発注書 G1：レーダー',
      '',
      '## 1. 納品ファイル',
      '| パス | 内容 |',
      '|---|---|',
      '| `roman/js/radar/radar.js` | 本体 |',
      '| `./roman/js/radar/README.md` | 説明 |',
      '',
      '## 2. 接続点',
      '- `roman/js/main.js` の中で呼ぶ。',
    ].join('\n') + '\n',
  ],
  [
    'orders/G2_sound.md',
    [
      '# 発注書 G2：音',
      '',
      '## 納品ファイル',
      '- `roman/js/radar/radar.js` を直す。',
      '- `roman/sfx/` の中に新しい音を置く。',
      '```',
      'node make.mjs `roman/js/fake/x.js`',
      '```',
    ].join('\n') + '\n',
  ],
  [
    'orders/G3_ui.md',
    [
      '# 発注書 G3：画面',
      '',
      '## 4. 書き換えてよいファイル',
      '| 指示書 | ファイル |',
      '|---|---|',
      '| G3 | `roman/sfx/beep.mp3`、`roman/css/style.css` |',
      '',
      '## 5. 読むだけ',
      '- `roman/js/radar/radar.js`',
    ].join('\n') + '\n',
  ],
  [
    'orders/G4_memo.md',
    [
      '# メモ',
      '',
      '`roman/js/memo.js` は後で考える。',
    ].join('\n') + '\n',
  ],
  ['repo/roman/css/style.css', 'body{}\n'],
  ['repo/roman/js/main.js', '// main\n'],
];

for (const [relPath, content] of files) {
  const fullPath = path.join(sampleDir, ...relPath.split('/'));
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}
