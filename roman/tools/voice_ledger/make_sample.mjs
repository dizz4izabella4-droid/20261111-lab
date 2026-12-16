import crypto from 'node:crypto';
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

function markOf(s, ja, en) {
  const raw = `${s ?? ''}\n${ja ?? ''}\n${en ?? ''}`.normalize('NFC');
  return crypto.createHash('sha1').update(raw, 'utf8').digest('hex').slice(0, 8);
}

const oldRecord = {
  boot_a_0: {
    mark: markOf('AI', 'システム起動。おはようございます、ランサー1！', 'Systems online. Good morning, Lancer One!'),
    file: 'ai_voice/conv/boot_a_0.mp3',
  },
  m1_1: {
    mark: markOf('タカモリ', '軌道照射砲が、居住コロニーに照準を向けた。', 'The orbital cannon is aimed at the colony.'),
    file: 'conversation/audio/m1/m1_01.mp3',
  },
  radio_01_1: {
    mark: markOf('L2', 'ここ、宇宙より寒くない？', "Isn't it colder in here than in space?"),
    file: 'conversation/audio/L2/radio_01_1.mp3',
  },
  w_wing_1_1: {
    mark: '00000000',
    file: 'conversation/audio/L2/w_wing_1_1.mp3',
  },
};

const files = [
  {
    rel: 'roman/tools/voice_ledger/ledger_config.json',
    content: `{
  "root": "../..",
  "codeDirs": ["js"],
  "audioDirs": ["conversation/audio", "ai_voice/conv", "ai_voice/clips"],
  "audioIgnore": ["ai_voice/clips"],
  "sources": [
    { "path": "conversation/lines.json", "kind": "groups", "voice": "conversation/audio/{s}/{id}.mp3" },
    { "path": "conversation/wing_lines.json", "kind": "groups", "idTemplate": "w_{key}_{v}_{l}", "voicedBy": "conversation/wing_voice.json", "voice": "conversation/audio/{s}/{id}.mp3", "byPosition": true },
    { "path": "conversation/m1_lines.json", "kind": "list", "idTemplate": "m1_{n}", "fields": { "s": "speaker", "dur": "sec" }, "event": "phase" },
    { "path": "conversation/random_event_lines.json", "kind": "list", "listKey": "lines", "event": "{event}/{trigger}", "eventSearch": "trigger", "voicedField": "voiced", "voice": "conversation/audio/{s}/{id}.mp3" },
    { "glob": "conversation/stage_*_lines.json", "kind": "list", "listKey": "lines", "event": "trigger", "voicedField": "voiced", "voice": "conversation/audio/{s}/{id}.mp3" },
    { "path": "conversation/radio_extra.json", "kind": "episodes", "listKey": "episodes", "voicedField": "v", "event": "scene", "voice": "conversation/audio/{s}/{ep}_{i}.mp3", "byPosition": true },
    { "path": "js/game.js", "kind": "code" }
  ]
}
`,
  },
  {
    rel: 'roman/conversation/lines.json',
    content: `{
  "ASSUMPTIONS": "このキーは配列ではないので飛ばす",
  "boot": [
    [
      {
        "id": "boot_a_0",
        "s": "AI",
        "en": "Systems online. Good morning, Lancer One!",
        "ja": "システム起動。おはようございます、ランサー1！",
        "file": "ai_voice/conv/boot_a_0.mp3",
        "dur": 2.87,
        "voiced": true
      },
      {
        "id": "boot_a_1",
        "s": "L3",
        "en": "All green on my end.",
        "ja": "こちら異常なし。",
        "delay": 0.5,
        "dur": 1.4,
        "voiced": true
      }
    ]
  ],
  "launch": [
    [
      {
        "id": "launch_1",
        "s": "AI",
        "ja": "発艦シークエンスを開始します。",
        "voiced": false
      }
    ]
  ],
  "broken": [
    [
      {
        "id": "broken_1",
        "ja": "話者が抜けている行",
        "voiced": false
      },
      {
        "id": "broken_2",
        "s": "L2",
        "en": "Missing Japanese text.",
        "voiced": false
      }
    ]
  ]
}
`,
  },
  {
    rel: 'roman/conversation/wing_lines.json',
    content: `{
  "wing": [
    [
      {
        "s": "L2",
        "en": "Formation locked. Ready when you are!",
        "ja": "編隊OK。いつでも行けるよ！"
      },
      {
        "s": "L3",
        "en": "Keep your spacing tight.",
        "ja": "間隔を詰めすぎないで。"
      }
    ]
  ]
}
`,
  },
  {
    rel: 'roman/conversation/wing_voice.json',
    content: `{
  "w_wing_1_1": 2.15
}
`,
  },
  {
    rel: 'roman/conversation/m1_lines.json',
    content: `[
  {
    "n": 1,
    "phase": "B",
    "speaker": "タカモリ",
    "file": "conversation/audio/m1/m1_01.mp3",
    "en": "The orbital cannon is aimed at the colony.",
    "ja": "軌道照射砲が、居住コロニーに照準を向けた。",
    "sec": 3.19
  }
]
`,
  },
  {
    rel: 'roman/conversation/random_event_lines.json',
    content: `{
  "lines": [
    {
      "id": "RE_cargo_1",
      "event": "cargo",
      "s": "CARGO",
      "ja": "誰か、積み荷が持っていかれる！",
      "trigger": "multi_ev",
      "voiced": false
    },
    {
      "id": "boot_a_0",
      "event": "dup",
      "s": "AI",
      "en": "Duplicate ID sample.",
      "ja": "番号が重複する見本。",
      "trigger": "start",
      "voiced": false
    }
  ]
}
`,
  },
  {
    rel: 'roman/conversation/stage_1_lines.json',
    content: `{
  "lines": []
}
`,
  },
  {
    rel: 'roman/conversation/radio_extra.json',
    content: `{
  "episodes": [
    {
      "id": "radio_01",
      "title": "格納庫の冷え込み",
      "cond": "待機中",
      "scene": "prep",
      "lines": [
        {
          "s": "L2",
          "ja": "ここ、宇宙より寒くない？",
          "en": "Isn't it colder in here than in space?",
          "v": 1,
          "dur": 4.08
        },
        {
          "s": "L3",
          "ja": "空調の設定ミスでしょう。",
          "en": "Must be a thermostat glitch.",
          "v": 0
        }
      ]
    }
  ]
}
`,
  },
  {
    rel: 'roman/js/game.js',
    content: `const L = (s, en, ja) => ({ s, en, ja });

function emit(ev) {
  return ev;
}

emit('boot');
emit('launch');
emit("prep");
emit('start');
emit('multi_ev');
emit('multi_ev');
emit('multi_ev');
emit('multi_ev');
emit('multi_ev');

const RADIO = {
  chain: [
    [L('L2', 'Don\\'t worry, Lead!', '心配しないで、隊長！')],
  ],
  tut_you: [[{ s: 'AI', en: 'Target locked.', ja: '目標を捕捉しました。' }]],
};

function dynamicMsg(m) {
  return { s: 'AI', ja: m.text };
}
`,
  },
  { rel: 'roman/ai_voice/conv/boot_a_0.mp3', content: '' },
  { rel: 'roman/conversation/audio/L2/w_wing_1_1.mp3', content: '' },
  { rel: 'roman/conversation/audio/m1/m1_01.mp3', content: '' },
  { rel: 'roman/conversation/audio/L2/radio_01_1.mp3', content: '' },
  { rel: 'roman/conversation/audio/L3/unused_old.mp3', content: '' },
  { rel: 'roman/ai_voice/clips/ignored_clip.mp3', content: '' },
  {
    rel: 'old_record.json',
    content: `${JSON.stringify(oldRecord, null, 2)}\n`,
  },
];

for (const file of files) {
  const fullPath = path.join(sampleDir, file.rel);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, file.content, 'utf8');
}
