# precheck（公開前の点検）

公開（push）の前に 1 回走らせて、食い違いをまとめて見るツールです（Node.js 18 以上・外部パッケージなし・通信なし）。中で次の道具を順に動かします。

1. **操作表**：`tools/controls_check`（操作表 `js/controls_table.js` と `js/input.js`）
2. **台詞台帳**：`tools/voice_ledger`（声が見つからない・台詞が変わったのに声が古い・並べ替えでずれた疑い・項目が足りない・番号の重複）
3. **各話一覧**：`js/episodes.js`（id・コード名の重複、start が main.js の各話の入口か行き先にあるか、その話の台詞ファイル）
4. **隠しURL**：`tools/code_map` が見つけた隠しスイッチが、開発者メニューの「場面へ飛ぶ」（`js/devtools/dev_menu.js`）に載っているか

## 使い方

```sh
node tools/precheck/precheck.mjs
```

`roman/` で実行します。直す所が 1 つでもあれば一覧に出て、終了コードが 1 になります。「お知らせ」は知っておくだけでよいもの（使われていない音声の本数など）で、止めません。
