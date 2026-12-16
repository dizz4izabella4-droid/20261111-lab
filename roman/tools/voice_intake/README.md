# 声の取り込み（voice_intake）

届いた音声ファイルを台詞台帳（tools/voice_ledger）と照らし合わせ、正しい名前と置き場所へ写します。足りない声・台帳に無いファイル・同じ台詞に2つ届いたものも一覧にします。**元のファイルは消しません**（写すだけ）。

## Mac での準備
- Node.js 18 以上（https://nodejs.org/ の LTS）
- 届いた声が WAV などで、置き場所が MP3 のときだけ：Homebrew（https://brew.sh/）で `brew install ffmpeg`

## 使い方（roman/ で）
1. 表だけ見る：`node tools/voice_intake/voice_intake.mjs ~/Downloads/届いた声`
2. よければ写す：同じ命令に `--apply`（もう声があるものは飛ばす。上書きは `--overwrite`）
3. 声を確かめたら、台帳の記録を更新：`node tools/voice_ledger/voice_ledger.mjs tools/voice_ledger/ledger_config.orbital.json --write-record tools/voice_ledger/voice_record.json`

- ファイル名の決まり：台詞の id（例 `w_laser_clear_1_1.mp3`、`EL_012.wav`）。名前のどこかに id が入っていれば拾います。
- 表：`tools/voice_intake/out/report.md`
