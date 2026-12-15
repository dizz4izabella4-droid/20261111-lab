import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const sampleDir = path.join(scriptDir, 'sample');

if (fs.existsSync(sampleDir)) {
  process.stderr.write('sample が既にあります\n');
  process.exit(1);
}

const files = [
  {
    rel: 'voice_check.json',
    content: `{
  "sources": [
    { "json": "data/lines.json", "audio": "audio/{s}/{id}.mp3", "when": "voiced", "fileField": "file" },
    { "json": "data/extra.json", "audio": "audio/{s}/{ep}_{n}.mp3", "when": "v" }
  ],
  "audioDirs": ["audio"]
}
`,
  },
  {
    rel: 'data/lines.json',
    content: `{
  "launch": [
    [{ "s": "L2", "id": "launch_1", "voiced": true, "ja": "行くぞ" }],
    [{ "s": "L3", "id": "launch_2", "voiced": true, "ja": "了解" }]
  ],
  "tut": [{ "s": "AI", "id": "tut_1", "voiced": true, "file": "audio/tut/tut_1.mp3" }],
  "quiet": [{ "s": "L2", "id": "quiet_1", "voiced": false }],
  "broken": [{ "id": "no_speaker", "voiced": true }]
}
`,
  },
  {
    rel: 'data/extra.json',
    content: `[
  { "ep": "ep1", "n": 1, "s": "L2", "v": 1 },
  { "ep": "ep1", "n": 2, "s": "L3", "v": 0 },
  { "ep": "ep2", "n": 1, "s": "L3", "v": 1 }
]
`,
  },
  { rel: 'audio/L2/launch_1.mp3', content: '' },
  { rel: 'audio/tut/tut_1.mp3', content: '' },
  { rel: 'audio/L2/ep1_1.mp3', content: '' },
  { rel: 'audio/L3/old_line.mp3', content: '' },
  { rel: 'audio/L3/notes.txt', content: '' },
];

for (const file of files) {
  const fullPath = path.join(sampleDir, file.rel);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, file.content, 'utf8');
}
