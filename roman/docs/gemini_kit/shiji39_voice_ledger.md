# 指示書39：台詞台帳と点検（voice_ledger）を作る道具

## 0. 先に読むこと
- 宇宙フライトゲーム「ORBITAL（オービタル）」（リポジトリ `20261111-lab` の `roman/`）の台詞は、JSON 14ほどとコードの中に分かれ、書き方が何通りもある。音声は約1,100個が10ほどのフォルダーにある。改修するAIが毎回あちこち探していて、台詞を足したり並べ替えたりすると声がずれることもある。
- そこで、**全台詞を1つの表（台帳）にまとめ、ずれや抜けを点検し、声の依頼書を書き出す道具**を作る。
- 土台は、今ある道具 `voice_check`（添付の `orbital_voice_check.zip`。中は `roman/tools/voice_check/`）。**voice_check の中のファイルは書き換えない。** 使いたい部分は新しいファイルに写すか `import` する。
- 作るのは、手元で動く Node.js の道具だけ。**ゲーム本体（`roman/js/`・`roman/conversation/` など）は1文字も変えない。** 通信しない。書いてよいのは、出力（`--out`・`--json`・`--request`・`--write-record` に指定したファイル）と、`make_sample.mjs` が作る `sample/` だけ。
- Node.js 18以上で動くこと。npm の部品は使わない（`node:fs`・`node:path`・`node:crypto` などの組み込みだけ）。
- 本物の `roman/` が手元に無くてもよい。下の見本（5.）で合格すればよい。本物での確認は Claude がする。本物の台詞の形は 3. に抜き出してある。

## 1. 納品ファイル
| パス | 内容 |
|---|---|
| `roman/tools/voice_ledger/voice_ledger.mjs` | 本体 |
| `roman/tools/voice_ledger/ledger_config.orbital.json` | 本物の設定（3.3 の内容を**そのまま**） |
| `roman/tools/voice_ledger/make_sample.mjs` | 見本の小さなプロジェクトを sample フォルダーに作る |
| `roman/tools/voice_ledger/sample_ledger.md` | 見本の台帳と点検の正しい出力 |
| `roman/tools/voice_ledger/sample_request.md` | 見本の声の依頼書の正しい出力 |
| `roman/tools/voice_ledger/README.md` | 使い方・確かめ方（日本語、短く） |

- ZIP 1つで渡す。形はリポジトリの AGENTS.md「3. push できない環境での納品のしかた」のとおり：名前は roman_日付_台詞台帳.zip（例：roman_20261217_台詞台帳.zip）、一番上に 改修報告.md（ひな形どおり。基準コミットは pull した時点の main のハッシュ。pull していなければ「pull していない（指示書の添付だけで作業）」と書く）、上の6つのファイルは files/ の下にリポジトリ直下からのパスのまま（files/roman/tools/voice_ledger/…）。changes.patch は作れる環境なら入れる。
- 上の6つと 改修報告.md・changes.patch 以外のファイルを入れない。見本のフォルダー（sample）も入れない。

## 2. 使い方
```sh
node voice_ledger.mjs <設定.json> [--out <台帳.md>] [--json <台帳.json>] [--record <記録.json>] [--request <依頼書.md>] [--write-record <記録.json>]
```
- `--out` が無ければ、台帳と点検（4.1・4.2）を標準出力に出す。
- `--json`：台帳を JSON でも書く（4.4）。あとでゲームの開発者モードが台詞番号を出すのに使う。
- `--record`：前に声を作ったときの記録（4.5）を読み、「台詞が変わったのに声が古い」を点検する。
- `--request`：声の依頼書（4.3）を書く。
- `--write-record`：今の状態の記録を書く（声を受け取ってつないだあとに使う）。
- 引数がおかしいときは、使い方を1行出して終了コード 1。
- **同じ入力なら毎回まったく同じ出力**にする。日付・時刻・乱数・絶対パスを出力に入れない。並びは特に書いていない所は設定の順・ファイルの中の順。

## 3. 設定と台詞の形

### 3.1 設定の決まり
- `root`：`roman` フォルダーの場所（設定ファイルのフォルダーからの相対）。ほかの道筋は全部 `root` からの相対で、区切りは `/`。
- `codeDirs`：「出来事の場所」を探す JS のフォルダー（4.1）。
- `audioDirs`：「使われていない音声」を探すフォルダー。`audioIgnore` のフォルダーは数えない。
- `sources`：台詞の置き場所の配列。`kind` ごとの読み方は 3.2。共通の項目：
  - `path`：ファイル。`glob` にすると `*` を1つ含む名前で複数ファイル（例：`conversation/stage_*_lines.json`）。
  - `voice`：声のファイル名の型。`{s}`＝話者、`{id}`＝番号、`{ep}`＝話の番号、`{i}`＝話の中で何行目か（1から）。行に `file` があればそちらが優先。
  - `byPosition`：`true` なら、**番号が並び順で決まる**置き場所（並べ替え・挿入で番号と声がずれる）。

### 3.2 kind ごとの読み方（本物の形の抜き出し）
**groups**（出来事の名前 → 言い方の候補の配列 → 1回に流す行の配列）
```json
{ "boot": [ [ { "id": "boot_a_0", "s": "AI", "en": "Systems online. Good morning, Lancer One!", "ja": "システム起動。おはようございます、ランサー1！", "file": "ai_voice/conv/boot_a_0.mp3", "dur": 2.87, "voiced": true } ] ] }
```
- 出来事＝外側のキー（`boot`）。番号＝`id`。`id` が無い置き場所は `idTemplate` で作る（例：`w_{key}_{v}_{l}`。`{v}` は候補の何番目、`{l}` は候補の中の何行目、どちらも1から）。
- 声あり＝`voiced` が true。`voicedBy` があれば、そのファイル（`{ "番号": 秒数 }`）に番号がある行だけ声ありで、秒数を長さにする。
- `ASSUMPTIONS` のように、中身が配列でないキーは飛ばす。

**list**（行の配列。`listKey` があればその中、無ければ全体が配列）
```json
{ "id": "EL_001", "scene": 1, "s": "AI", "ja": "調査対象、イカロス。降下を開始します。", "trigger": "launch", "when": "発艦後、調査対象の表示時", "voiced": false }
{ "n": 1, "phase": "B", "speaker": "タカモリ", "file": "conversation/audio/m1/m1_01_b_takamori.mp3", "en": "The orbital cannon is aimed at the colony.", "ja": "軌道照射砲が、居住コロニーに照準を向けた。", "sec": 3.19 }
{ "id": "RE_cargo_1", "event": "cargo", "s": "CARGO", "speaker_ja": "船長", "ja": "誰か、積み荷が持っていかれる！", "trigger": "start", "voiced": false }
```
- 項目名は設定の `fields` で決める（例：話者が `speaker`、番号が `n`、長さが `sec`）。番号を作るときは `idTemplate`（例：`m1_{n}`。`{項目名}` には、その行のその項目の値を入れる）。
- 出来事は `event` に書いた項目（`"trigger"`、または `"{event}/{trigger}"` のような型）。
- 声あり：`voicedField` があればその値。無ければ `file` があるかどうか。
- 遅らせる秒数：行に `delay` があれば読む（今の台詞にはまだ無い。無ければ `—`）。

**episodes**（話の配列。話ごとに番号と行の配列）
```json
{ "episodes": [ { "id": "radio_01", "title": "格納庫の冷え込み", "cond": "待機中", "scene": "prep", "lines": [ { "s": "L2", "ja": "ここ、宇宙より寒くない？…", "en": "Isn't it colder in here than in space? …", "v": 1, "dur": 4.08 } ] } ] }
```
- 番号＝`{ep}_{i}`（例：`radio_01_1`）。声あり＝`voicedField` の項目（本物は `v`）が 1。声のファイル＝`voice` の型。**ゲームは行の並び順で声を選んでいる**ので、必ず `byPosition`。出来事＝話の `scene`。

**code**（JS の中に直接書かれた台詞）
```js
const L = (s, en, ja) => ({ s, en, ja });
  chain: [
    [L('L3', 'Three in a row. I am not following you through there.', '3連続…私はそこ、ついていきませんからね。')],
  ],
              tut_you: [[{ s: 'L2', en: 'Now you try, Lead!', ja: 'じゃあ隊長もやってみて！' }]],
```
- 拾う形は2つ：`L('話者', '英語', '日本語')`、および1行の中の `{ s: '話者', … ja: '日本語' … }`（`en` があれば英語も）。**`ja` が文字列そのもの**の行だけ（`ja: m.text` のような変数は拾わない）。文字列の中の `\'` に気をつける。
- 出来事＝その行より上で最も近い `名前: [` の名前（無ければ `—`）。番号＝`code:{ファイル名}:{出来事}:{何個目}`（その出来事の中で1から）。場所＝`js/radio.js:44` の形。
- 声は「コード内（字幕のみ）」として扱う。`byPosition` は true。

### 3.3 本物の設定（`ledger_config.orbital.json` に、このまま入れる）
```json
{
  "root": "../..",
  "codeDirs": ["js"],
  "audioDirs": ["conversation/audio", "ai_voice/conv", "ai_voice/seq", "ai_voice/tut"],
  "audioIgnore": ["ai_voice/clips"],
  "sources": [
    { "path": "conversation/lines.json", "kind": "groups", "voice": "conversation/audio/{s}/{id}.mp3" },
    { "path": "conversation/tutorial_lines.json", "kind": "groups", "voice": "conversation/audio/{s}/{id}.mp3" },
    { "path": "conversation/wing_lines.json", "kind": "groups", "idTemplate": "w_{key}_{v}_{l}", "voicedBy": "conversation/wing_voice.json", "voice": "conversation/audio/{s}/{id}.mp3", "byPosition": true },
    { "path": "conversation/m1_lines.json", "kind": "list", "idTemplate": "m1_{n}", "fields": { "s": "speaker", "dur": "sec" }, "event": "phase" },
    { "path": "conversation/ember_lines.json", "kind": "list", "listKey": "lines", "event": "trigger", "voicedField": "voiced", "voice": "conversation/audio/{s}/{id}.mp3" },
    { "path": "conversation/random_event_lines.json", "kind": "list", "listKey": "lines", "event": "{event}/{trigger}", "eventSearch": "trigger", "voicedField": "voiced", "voice": "conversation/audio/{s}/{id}.mp3" },
    { "glob": "conversation/stage_*_lines.json", "kind": "list", "listKey": "lines", "event": "trigger", "voicedField": "voiced", "voice": "conversation/audio/{s}/{id}.mp3" },
    { "path": "conversation/radio_extra.json", "kind": "episodes", "listKey": "episodes", "voicedField": "v", "event": "scene", "voice": "conversation/audio/{s}/{ep}_{i}.mp3", "byPosition": true },
    { "path": "ai_voice/laser_lines.json", "kind": "list", "idFromFile": true, "event": "group" },
    { "path": "js/radio.js", "kind": "code" },
    { "path": "js/main.js", "kind": "code" },
    { "path": "js/tutorial.js", "kind": "code" }
  ]
}
```
- `idFromFile`：番号を `file` のファイル名（拡張子なし）にする。
- `eventSearch`：「出来事の場所」を探すときに使う項目（無ければ出来事の文字そのもの）。
- `stage_*_lines.json` の `lines` は今は空（これから台詞が入る）。空でもエラーにしない。

## 4. 出力

### 4.1 台帳（`--out`、Markdown）
見出しの文字はこのとおり。中身が無い節も見出しを出し、`なし` と1行書く。表の中の `|` は `｜` に、改行は空白に置き換える。

`# 台詞台帳（N 行：声あり A、字幕のみ B、声が見つからない C）`

`## 置き場所ごとの数`
| 置き場所 | 行数 | 声あり | 字幕のみ | 声が見つからない | 並び順で番号が決まる |
|---|---|---|---|---|---|

`## 全台詞`（置き場所ごとに `### conversation/ember_lines.json` の小見出し）
| 番号 | 話者 | 日本語 | 英語 | 音声 | 出来事 | 出来事の場所 | 遅延 | 長さ |
|---|---|---|---|---|---|---|---|---|
- 音声：`あり（conversation/audio/L2/x.mp3）`・`字幕のみ`・`見つからない（予定のファイル名）`・`コード内`。
- 出来事の場所：出来事（または `eventSearch` の値）を `'…'` か `"…"` で囲んだ文字として `codeDirs` の JS から探し、見つかった所を `js/ember/ember_line.js:120` の形でパス順に最大3つ。4つ以上なら `ほかN`。無ければ `見つからない`。出来事が `—` なら `—`。
- 遅延・長さ：秒の数。無ければ `—`。

### 4.2 点検（台帳の続き）
`## 点検`
- `### 声が見つからない`：声ありなのにファイルが無い行（番号・置き場所・ファイル名）。
- `### 台詞が変わったのに声が古い`：`--record` の記録と比べ、声のある行で文字の印（4.5）が変わったもの。`--record` が無ければ `記録ファイルの指定がないので、点検していません` と書く。
- `### 並び順で番号が決まる置き場所`：`byPosition` の置き場所と行数。記録があれば、その置き場所で文字の印が変わった行も「並べ替え・挿入で声がずれた疑い」として並べる。
- `### 使われていない音声`：`audioDirs` の mp3 のうち、どの台詞の声にもなっていないもの。
- `### 項目が足りない行`：話者か日本語が無い行（置き場所と、JSON の中の位置 `lines[3]` など）。
- `### 番号の重複`：同じ番号の行が2つ以上（番号と置き場所）。

### 4.3 声の依頼書（`--request`、Markdown）
「字幕のみ」と「台詞が変わったのに声が古い」の行だけを、声を作る人に渡す形で書く（今の `roman/docs/voice-request.md` と同じ考え方）。
- `# 声の依頼書（N 行）`
- `## 置き場所ごとの行数`（表：置き場所｜行数）
- `## 話者ごとの行数`（表：話者｜行数）
- 置き場所ごとの小見出しの下に表：`| 番号 | 話者 | 日本語 | 英語 | ファイル名 | 理由 |`
  - ファイル名は `voice` の型から作った予定の名前。型が無い置き場所（`code` など）は `（置き場所を決める）`。
  - 英語が無ければ `（英訳が必要）`。理由は `未収録` か `台詞が変わった`。
- コード内の台詞は依頼書に入れない（先に JSON へ移すかどうかを人が決めるため）。最後に `## コード内の台詞（N 行、依頼書には入れていない）` と行数だけ書く。

### 4.4 台帳の JSON（`--json`）
台詞1行につき1つ、台帳の順の配列：
`{ "id", "s", "ja", "en", "source", "where", "file", "status", "event", "eventAt": [], "delay", "dur", "byPosition", "mark" }`
- `status` は `voiced`・`text`・`missing`・`code` のどれか。`where` は JSON の中の位置（`lines[3]`）かコードの `js/radio.js:44`。無い値は `null`。

### 4.5 記録（`--write-record` で書き、`--record` で読む）
`{ "番号": { "mark": "文字の印", "file": "声のファイル" } }`。声のファイルがある行だけを書く。キーは番号の順。
- 文字の印：`話者 + "\n" + 日本語 + "\n" + 英語` を NFC にそろえ、SHA-1 の16進の先頭8文字。

## 5. 見本と確かめ方
`make_sample.mjs` は `sample/` を作る（すでにあれば「sample が既にあります」と出して終了コード 1）。中身：
- `sample/roman/tools/voice_ledger/ledger_config.json`（`root` は `../..`）
- 3.2 の4つの kind をすべて1つ以上。groups は `id` ありと `idTemplate`＋`voicedBy` の両方。list は `listKey` ありと無し、`event` が `{event}/{trigger}` の型のもの、`lines` が空のもの
- 声のファイル：中身は空（0バイト）でよい。声ありで見つかるもの、声ありで見つからないもの、どこからも使われていないもの、`audioIgnore` の中のもの（数えない）
- `sample/roman/js/game.js`：出来事の文字（`'launch'` など）が出てくる行、4つ以上出てくる出来事、`L('L2', '…', '…')` の行、`{ s: 'AI', ja: '…' }` の行、`ja: m.text` の行（拾わない）
- 話者か日本語が無い行、番号が重なる行
- `sample/old_record.json`：声のある行のうち1行だけ、印をわざと違う値にした記録

確かめ方（**何も表示されなければ合格**）：
```sh
node make_sample.mjs
node voice_ledger.mjs sample/roman/tools/voice_ledger/ledger_config.json --record sample/old_record.json | diff - sample_ledger.md
node voice_ledger.mjs sample/roman/tools/voice_ledger/ledger_config.json --record sample/old_record.json --request /tmp/req.md
diff /tmp/req.md sample_request.md
node voice_ledger.mjs sample/roman/tools/voice_ledger/ledger_config.json --write-record /tmp/rec.json --out /tmp/l1.md
node voice_ledger.mjs sample/roman/tools/voice_ledger/ledger_config.json --record /tmp/rec.json --out /tmp/l2.md
grep -A2 "台詞が変わったのに声が古い" /tmp/l2.md
```
- 最後の行は、見出しの次に `なし` が出れば合格（今の状態を記録した直後は、変わった行が無いため）。
- `sample_ledger.md`・`sample_request.md` は、道具の出力をそのまま写すのではなく、見本のファイルを見て **手で正しいか確かめてから** 置く。

## 6. 報告のしかた
- 5. の確かめ方を実際に実行し、**出力を全文そのまま** 貼る（何も出なければ「出力なし」と書く）。実行していなければ「未実行」と書く。要約や言い換えはしない。
- 本物の `roman/` で動かせたなら、`## 置き場所ごとの数` の表と `## 点検` の各見出しの件数を貼る。動かしていなければ「未実行」。
- 仕様どおりにできなかった所、迷って自分で決めた所は、隠さずに箇条書きで書く。

## 7. してはいけないこと
- `roman/tools/voice_check/` の中のファイル、`roman/js/`・`roman/conversation/`・`roman/ai_voice/` などゲームのファイルを変えること（台詞の JSON に番号や項目を書き足すことも含む）
- 3.3 の設定を勝手に変えること（直したほうがよいと思った所は、報告に書く）
- npm の部品を使うこと、通信すること
- 出力に日付・時刻・乱数・絶対パスを入れること
- 実行していない確かめを「合格」「PASS」と書くこと
- 1.の6つと 改修報告.md・changes.patch 以外のファイルを ZIP に入れること
