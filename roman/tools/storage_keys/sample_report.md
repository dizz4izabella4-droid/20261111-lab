# 保存名の一覧（ファイル 3 件、保存名 4 件）

## 名前ごとの一覧

### game.level
- sample/a.js:4（書く）
- sample/sub/c.mjs:3（書く）

### game.old
- sample/sub/c.mjs:1（読む）

### game.sound
- sample/a.js:2（読む）
- sample/a.js:3（書く）
- sample/b.js:1（消す）

### tmpFlag
- sample/b.js:2（読む）

## 複数のファイルから書いている名前（2 件）

- game.level：sample/a.js、sample/sub/c.mjs
- game.sound：sample/a.js、sample/b.js

## 頭文字が違う名前（1 件）

- tmpFlag

## 読み取れない呼び出し（2 件）

- sample/b.js:3（書く）
- sample/b.js:4（読む）
