# 素材の軽量化（slim_assets）

画像と音を一括で小さくし、スマホ用の低解像度版も作ります。**元のファイルとゲームは変えません**（別のフォルダーに書き出すだけ）。Mac で動くので AI のコストはかかりません。

## Mac での準備（最初の1回）
1. Node.js 18 以上（https://nodejs.org/ の LTS）
2. Homebrew（https://brew.sh/）を入れて、`brew install ffmpeg`

## 使い方（roman/ で）
```
node tools/slim_assets/slim_assets.mjs textures audio
```
- 既定のフォルダーは textures・audio・sfx。
- `--quality 80`（画像の質）・`--phone 0.5`（スマホ版の大きさの割合）・`--kbps 128`（音の質。スマホ版は半分・モノラル）・`--dry`（一覧だけ）
- 出る先：`tools/slim_assets/out/full/`（同じ大きさで軽く）・`out/phone/`（スマホ用に小さく）・`out/report.md`（前後の大きさの表）
- 差し替えるかは人が決めます。表で「元より大」になったものは差し替えない方がよいです。画像は WebP になるので、差し替えるときはゲーム側の読み込み名も直す必要があります（今回はゲーム側は変えていません）。
