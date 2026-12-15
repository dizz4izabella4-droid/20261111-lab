import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const sampleDir = path.join(scriptDir, 'sample');

let exists = false;
try {
  fs.lstatSync(sampleDir);
  exists = true;
} catch {
  exists = false;
}

if (exists) {
  process.stderr.write('sample が既にあります\n');
  process.exit(1);
}

const binaryFiles = [
  ['textures/rock.webp', 3000],
  ['textures/old_rock.webp', 5000],
  ['audio/L2/hello_1.mp3', 1500],
  ['audio/L2/bye_1.mp3', 800],
  ['audio/bgm.mp3', 9000],
  ['models/ship.glb', 12000],
  ['vendor/big.bin', 20000],
  ['.cache/tmp.png', 100],
];

const textFiles = [
  ['index.html', '<script type="module" src="js/main.js"></script>\n'],
  [
    'js/main.js',
    "const tex = 'textures/rock.webp'; const music = new Audio('audio/bgm.mp3');\n",
  ],
  ['data/lines.json', '{"id":"hello_1","s":"L2"}\n'],
  ['docs/CREDITS.md', 'old_rock.webp と ship.glb は CC0。\n'],
];

for (const [relPath, size] of binaryFiles) {
  const fullPath = path.join(sampleDir, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, Buffer.alloc(size));
}

for (const [relPath, content] of textFiles) {
  const fullPath = path.join(sampleDir, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}
