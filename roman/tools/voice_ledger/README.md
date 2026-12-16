# voice_ledger（台詞台帳と点検）

Node.js 18 以上で動くローカル専用の台詞台帳・点検・声の依頼書作成ツールです（外部パッケージなし・通信なし）。

## 使い方

```sh
node voice_ledger.mjs <設定.json> [--out <台帳.md>] [--json <台帳.json>] [--record <記録.json>] [--request <依頼書.md>] [--write-record <記録.json>]
```

- `--out`: 台帳と点検（Markdown）の保存先。省略すると標準出力に出します。
- `--json`: 台帳を JSON で書き出します。
- `--record`: 以前の記録 JSON を読み込み、「台詞が変わったのに声が古い」行を点検します。
- `--request`: 未収録と台詞変更分の声の依頼書（Markdown）を書き出します。
- `--write-record`: 現在の声あり行の状態を記録 JSON に書き出します。

## 本物（ORBITAL）での実行例

```sh
node voice_ledger.mjs ledger_config.orbital.json --out /tmp/ledger.md --request /tmp/request.md
```

## 本物での記録ファイル

`voice_record.json` は「声を録った時点の台詞」の記録です。声を足したり録り直したりしたあとに `--write-record voice_record.json` で更新します。

## 出どころの場所探しを絞る設定（2026-12-16 追加）

置き場所（sources の 1 件）ごとに、どこを探すか（「出どころ」の列）を選べます。どれも省略できます。

- `eventFiles`: 探すファイルやフォルダー（roman からの相対）。省略すると `codeDirs` 全部。
- `eventIgnore`: 除くファイルやフォルダー。
- `eventPattern`: 探す形（正規表現）。`{event}` が出来事の名前に置き換わります。省略すると `'名前'` か `"名前"` を探します。

また、並び順で番号が決まる置き場所で行を入れ替えて声のファイル名が変わったときも、「並べ替え・挿入で声がずれた疑い」に出るようにしました。

## 確かめ方

```sh
node make_sample.mjs
node voice_ledger.mjs sample/roman/tools/voice_ledger/ledger_config.json --record sample/old_record.json | diff - sample_ledger.md
node voice_ledger.mjs sample/roman/tools/voice_ledger/ledger_config.json --record sample/old_record.json --request /tmp/req.md
diff /tmp/req.md sample_request.md
node voice_ledger.mjs sample/roman/tools/voice_ledger/ledger_config.json --write-record /tmp/rec.json --out /tmp/l1.md
node voice_ledger.mjs sample/roman/tools/voice_ledger/ledger_config.json --record /tmp/rec.json --out /tmp/l2.md
grep -A2 "台詞が変わったのに声が古い" /tmp/l2.md
```

`diff` で何も表示されず、最後の `grep` で見出しの次に `なし` が出れば合格です。

- 2026-12-16（Claude）：行に `id` があれば、その行は並び順で番号が決まらない扱い（`episodes` の種類も同じ）。「並び順で番号が決まる置き場所」には、名前の無い行がある置き場所だけを出す。本物の設定の radio_extra は声のファイル名を `{id}` で作る。
