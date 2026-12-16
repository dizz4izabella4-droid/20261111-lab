# code_map

`roman/js/` 以下の `.js` / `.mjs` を読み取り、ファイル一覧・つながり・調整値・隠しスイッチ・開発者モード・読み込むデータ・差し込み印を 1 枚の Markdown にまとめるツール（Node.js 18+・外部パッケージ不要）。

## 使い方

```sh
node code_map.mjs <roman フォルダー> [--notes <メモ.json>] [--out <出力.md>]
```

- `--notes`：役割の上書き（`roles`）や URL スイッチ読み取り関数名（`switchHelpers`）を書いた JSON。省略可。
- `--out`：出力先の Markdown パス。省略すると標準出力に出す。

## 確かめ方（何も表示されなければ合格）

```sh
node make_sample.mjs
node code_map.mjs sample/roman --notes sample/notes.json | diff - sample_codemap.md
node code_map.mjs sample/roman --notes sample/notes.json --out /tmp/a.md
node code_map.mjs sample/roman --notes sample/notes.json --out /tmp/b.md
diff /tmp/a.md /tmp/b.md
```
