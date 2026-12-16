# ストーリーボードの手順書（2026-12-16）

話の流れ（次に何を、いつするか）を、コードではなく **ストーリーボード**（`storyboards/<名前>.json`）に書く。
台詞・カメラ・曲・演出・敵・待ち時間をここで並べ、開発者モードで遊びながら数字を調整する。
今ある話（EMBER LINE・SPEARPOINT など）はこの仕組みを使っていない。新しい話から使う。

## AI が改修で読む順番

1. この手順書（書き方の表と流れ）
2. `HANDOFF.md` の「話の流れを作る・直すとき」（置き場所と決まりごと）
3. 直すボード `storyboards/<名前>.json` と、その `lines` の台詞ファイル
4. 言葉を足すときだけ `js/story/board_vocab.js` と `js/story/story_runner.js`
5. 直したら `node tools/storyboard/check_board.mjs`、公開前に `node tools/precheck/precheck.mjs`

## 流れ

1. **テッサさんが短く書く**：「ゲートを抜けたら敵が3機。スローで見せて、AIが一言」くらいでよい。
2. **AIが原案を広げる**：`storyboards/_template.json` を写して場面を並べる。**案を2〜3つ**作るときは、ファイルを分けて `draft` に案の名前（例：案A・静かめ／案B・派手め）を書く。
3. **表で見比べる**：
   ```
   node tools/storyboard/board_table.mjs storyboards/gate_a.json storyboards/gate_b.json --out storyboards/table/gate.html
   ```
   案が横に並んだ表（スマホで読める）ができる。どの案にするか、どこを足す・削るかを決める。
4. **点検**：`node tools/storyboard/check_board.mjs`（公開前の点検でも走る）。知らない言葉・無い台詞・無い点・数の誤りを見つける。
5. **開発者モードで遊んで調整**：`?board=<名前>` で開いて START（開発者メニューの「場面へ飛ぶ」にもある）。
   - 右上のパネル：場面の一覧から飛ぶ／この場面を再生し直す／最初から／読み直し（ファイルを書き換えたら、ページはそのまま読み直せる）
   - つまみ：待ち時間の倍率・カメラの長さの倍率。今の場面の秒・画角・スローの速さも直接変えられる
   - 「値をコピー」：変えた数字（倍率も数字に入れたもの）を JSON でコピー。AIに渡せばファイルに入る
   - マウスで触るときは Esc で一時停止してから
6. **台詞と声**：仮の台詞を本番の言葉にし、声を頼むなら台詞台帳（tools/voice_ledger）へ。最後に公開前の点検（`node tools/precheck/precheck.mjs`）。

## 書き方

1話＝1ファイル。場面（`beats`）を上から順に進める。場面ごとに、**きっかけ**（`when`）がそろったら、**すること**（`do`）を上から順にする。

```json
{ "id": "gate", "note": "ゲートで敵", "setup": { "at": "start" },
  "when": { "near": "gate", "dist": 800 },
  "do": [ { "fx": "slow", "scale": 0.3, "sec": 1 }, { "spawn": "gate_guard", "count": 3, "at": "gate" },
          { "say": "gate_seen" }, { "wait": { "foesLeft": 0 } } ] }
```

| 書くところ | 言葉 | 意味 |
|---|---|---|
| ボード | `start` | 始める場所（行き先の id。millring・tether・canyon など） |
| ボード | `lines` | 台詞ファイル（`conversation/board_<名前>_lines.json`。中身は今の台詞ファイルと同じ形：`id・s・ja・trigger`） |
| ボード | `points` | 名前を付けた点 `[x, y, z]`（ステージの中心から） |
| きっかけ | `time` | 前の場面が終わってから何秒 |
| きっかけ | `near` + `dist` | 点に何 m まで近づいたか（dist を書かなければ 500） |
| きっかけ | `foesLeft` | ボードが出した敵が残り何機以下 |
| きっかけ | `lineDone` | 台詞が全部終わった |
| きっかけ | `press` | laser・msl・boost を押した |
| すること | `say` | 台詞（台詞ファイルの trigger の名前） |
| すること | `shot` | カメラ。今のカメラ部品（Cine）と同じ書き方：`anchor・from・look・fov・dur・cut`。anchor は player・wing0・wing1・world か点の名前 |
| すること | `bgm` | 曲の場面（title・launch・combat・canyon・flight） |
| すること | `fx` | slow（scale・sec）・letterbox（on）・duck（level・sec）・shake（amount） |
| すること | `spawn` | 敵の組（count 1〜3、at は点）。**今は母艦のある宇宙の場面だけ出せる**（ステージの中はまだ） |
| すること | `wait` | 秒・`"lineDone"`・`"shotDone"`・`{"foesLeft": n}` |
| 場面 | `setup.at` | 飛ぶ・再生し直すとき、自機をこの点へ動かす |

使える言葉の一覧は `js/story/board_vocab.js`。言葉を足すときは、そこと `js/story/story_runner.js` の両方に足す。

## 試し

`storyboards/board_test.json`：MILLSTONE の場所を借りた 3 場面の試し（開発者モードの `?board=board_test`）。MILLSTONE の話そのものは変えていない。
