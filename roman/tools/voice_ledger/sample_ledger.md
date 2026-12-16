# 台詞台帳（14 行：声あり 4、字幕のみ 9、声が見つからない 1）

## 置き場所ごとの数

| 置き場所 | 行数 | 声あり | 字幕のみ | 声が見つからない | 並び順で番号が決まる |
|---|---|---|---|---|---|
| conversation/lines.json | 5 | 1 | 3 | 1 | いいえ |
| conversation/wing_lines.json | 2 | 1 | 1 | 0 | はい |
| conversation/m1_lines.json | 1 | 1 | 0 | 0 | いいえ |
| conversation/random_event_lines.json | 2 | 0 | 2 | 0 | いいえ |
| conversation/stage_1_lines.json | 0 | 0 | 0 | 0 | いいえ |
| conversation/radio_extra.json | 2 | 1 | 1 | 0 | はい |
| js/game.js | 2 | 0 | 2 | 0 | はい |

## 全台詞

### conversation/lines.json

| 番号 | 話者 | 日本語 | 英語 | 音声 | 出来事 | 出来事の場所 | 遅延 | 長さ |
|---|---|---|---|---|---|---|---|---|
| boot_a_0 | AI | システム起動。おはようございます、ランサー1！ | Systems online. Good morning, Lancer One! | あり（ai_voice/conv/boot_a_0.mp3） | boot | js/game.js:7 | — | 2.87 |
| boot_a_1 | L3 | こちら異常なし。 | All green on my end. | 見つからない（conversation/audio/L3/boot_a_1.mp3） | boot | js/game.js:7 | 0.5 | 1.4 |
| launch_1 | AI | 発艦シークエンスを開始します。 | — | 字幕のみ | launch | js/game.js:8 | — | — |
| broken_1 | — | 話者が抜けている行 | — | 字幕のみ | broken | 見つからない | — | — |
| broken_2 | L2 | — | Missing Japanese text. | 字幕のみ | broken | 見つからない | — | — |

### conversation/wing_lines.json

| 番号 | 話者 | 日本語 | 英語 | 音声 | 出来事 | 出来事の場所 | 遅延 | 長さ |
|---|---|---|---|---|---|---|---|---|
| w_wing_1_1 | L2 | 編隊OK。いつでも行けるよ！ | Formation locked. Ready when you are! | あり（conversation/audio/L2/w_wing_1_1.mp3） | wing | 見つからない | — | 2.15 |
| w_wing_1_2 | L3 | 間隔を詰めすぎないで。 | Keep your spacing tight. | 字幕のみ | wing | 見つからない | — | — |

### conversation/m1_lines.json

| 番号 | 話者 | 日本語 | 英語 | 音声 | 出来事 | 出来事の場所 | 遅延 | 長さ |
|---|---|---|---|---|---|---|---|---|
| m1_1 | タカモリ | 軌道照射砲が、居住コロニーに照準を向けた。 | The orbital cannon is aimed at the colony. | あり（conversation/audio/m1/m1_01.mp3） | B | 見つからない | — | 3.19 |

### conversation/random_event_lines.json

| 番号 | 話者 | 日本語 | 英語 | 音声 | 出来事 | 出来事の場所 | 遅延 | 長さ |
|---|---|---|---|---|---|---|---|---|
| RE_cargo_1 | CARGO | 誰か、積み荷が持っていかれる！ | — | 字幕のみ | cargo/multi_ev | js/game.js:11, js/game.js:12, js/game.js:13 ほか2 | — | — |
| boot_a_0 | AI | 番号が重複する見本。 | Duplicate ID sample. | 字幕のみ | dup/start | js/game.js:10 | — | — |

### conversation/stage_1_lines.json

なし

### conversation/radio_extra.json

| 番号 | 話者 | 日本語 | 英語 | 音声 | 出来事 | 出来事の場所 | 遅延 | 長さ |
|---|---|---|---|---|---|---|---|---|
| radio_01_1 | L2 | ここ、宇宙より寒くない？ | Isn't it colder in here than in space? | あり（conversation/audio/L2/radio_01_1.mp3） | prep | js/game.js:9 | — | 4.08 |
| radio_01_2 | L3 | 空調の設定ミスでしょう。 | Must be a thermostat glitch. | 字幕のみ | prep | js/game.js:9 | — | — |

### js/game.js

| 番号 | 話者 | 日本語 | 英語 | 音声 | 出来事 | 出来事の場所 | 遅延 | 長さ |
|---|---|---|---|---|---|---|---|---|
| code:game.js:chain:1 | L2 | 心配しないで、隊長！ | Don't worry, Lead! | コード内 | chain | 見つからない | — | — |
| code:game.js:tut_you:1 | AI | 目標を捕捉しました。 | Target locked. | コード内 | tut_you | 見つからない | — | — |

## 点検

### 声が見つからない

- boot_a_1（conversation/lines.json / boot[0][1]）：`conversation/audio/L3/boot_a_1.mp3`

### 台詞が変わったのに声が古い

- w_wing_1_1（conversation/wing_lines.json）：`conversation/audio/L2/w_wing_1_1.mp3`（記録 00000000 → 現在 a315a733）

### 並び順で番号が決まる置き場所

- conversation/wing_lines.json（2 行）
  - 並べ替え・挿入で声がずれた疑い：w_wing_1_1（wing[0][0]、`conversation/audio/L2/w_wing_1_1.mp3`）
- conversation/radio_extra.json（2 行）
- js/game.js（2 行）

### 使われていない音声

- `conversation/audio/L3/unused_old.mp3`

### 項目が足りない行

- conversation/lines.json の broken[0][0]：話者 がありません
- conversation/lines.json の broken[0][1]：日本語 がありません

### 番号の重複

- boot_a_0：conversation/lines.json（boot[0][0]）、conversation/random_event_lines.json（lines[1]）
