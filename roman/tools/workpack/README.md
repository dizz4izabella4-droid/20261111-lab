# 作業パック作り（workpack）

直したい内容（言葉）や名指しのファイルから、必要なファイルだけを1つの ZIP にまとめます。Gemini や Claude に渡す量が減り、手で運ぶ手間も1回にまとまります。

## Mac での準備
- Node.js 18 以上だけ（https://nodejs.org/ の LTS）。zip は Mac に最初から入っています。

## 使い方（roman/ で）
```
node tools/workpack/workpack.mjs "降下 炎" --files js/descent.js --name 降下の炎
```
- 言葉が出てくるファイル（多い順）＋名指しのファイル＋それが読み込むファイル（1段）＋案内（HANDOFF.md・ストーリーボードの手順書）を入れます。
- `--max 30`：ファイル数の上限（既定 25）／`--no-imports`：読み込み先を足さない／`--list`：ZIP を作らず一覧だけ
- 出る先：`tools/workpack/out/<名前>_<日付>.zip`。中の `作業メモ.md` に、基準コミットと各ファイルを入れた理由があります（受け取った側は、このコミットからの違いだけを返す）。
- 音・画像・声（audio・ai_voice・textures・sfx）は入れません。
