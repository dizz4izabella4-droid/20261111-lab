# controls_check（操作表の点検）

操作表 `js/controls_table.js` と、実際の操作の読み取り `js/input.js` がずれていないかを確かめるツールです（Node.js 18 以上・外部パッケージなし・通信なし）。

input.js を書き換えずにそのまま読み込み、仮の Xbox パッドで表のボタンを 1 つずつ押して、ゲームに届く値（ミサイル・推力など）が表の `chk` と合うかを見ます。表の `key` に書いたキーの行動名が `js/keys.js` にあるかも確かめます。

## 使い方

```sh
node tools/controls_check/controls_check.mjs
```

`roman/` で実行します。別の場所の roman を調べるときはフォルダーを渡します。合わない行があると、その行に「表と合わない」などが出て、終了コードが 1 になります。

## いつ使うか

- `js/input.js` のボタンの割り当てを変えたあと（表が古くなっていないか）
- `js/controls_table.js` を直したあと

## 表を直すと変わる表示

- 画面端のボタン案内（`js/padmap.js`）
- チュートリアルのパッド・スマホの言い方（`js/tutorial.js`）
- タイトル画面のパッドの説明（`index.html` の `#padNote`。表から作り直す）

キーボードの説明は `index.html` の `data-a` がキーコンフィグに合わせて出します。スマホの画面ボタンの名前は `js/touch.js` にあります。
