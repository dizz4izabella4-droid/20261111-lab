# 地下書庫 試作｜窓際の三脚（試遊版）

相棒ものサスペンス「地下書庫」（コードネーム）を、サウンドノベル形式で読み味を確かめるための**非公開の試作**。
小説が原本で、これはゲーム形式の候補の一つ。本文・絵・資料はすべて仮（受け取り次第差し替える）。

- 作業ブランチ `chika-shoko/proto` だけに置く。main には入れない。おもちゃ箱の一覧にも載せない。
- 1枚の `index.html` で動く（画像も中に埋め込む）。

## 画面

| 位置 | 中身 |
|---|---|
| 横長の左 3/4・縦長の上 2/3 | 背景の絵に、地の文と会話を重ねる。本文欄の下に「◀ 戻る」「次へ ▶」。本文のクリック・タップ、Enter・Space・→ でも次へ、← で戻る。ページを順に送るだけで最後まで読める |
| 横長の右 1/4 上・縦長の下 1/3 | その場面にいる人物の顔・名前・役割・その場面までに判明した特徴（場面ごとに入れ替え） |
| 横長の右 1/4 下・縦長の下 1/3 | 物語に出た資料（証拠品・写真・資料・証言メモ）。出た時点で自動で加わり、いつでも開ける。開いても閉じても本文の位置は変わらない。開かなくても進める |
| スマホ縦（幅600px未満の縦長） | 下 1/3 を「人物」「資料」のタブで切り替える。新しい資料は資料タブに数字で知らせる |

ログ・設定のボタンは置いていない（「戻る」で読み返せるため）。右上の ⛶ は全画面と画面の向き（おもちゃ箱共通の部品）。

選択肢・分岐・クリック探索・推理入力・進行条件は**入れていない**。シナリオに書くとビルドが止まる。

## 流用元（元作品は変更していない）

`dizz4izabella4-droid/20261111-lab` の main（35268c1）にある **PC98 NOVEL**（`pc98-novel/`、画面上の機種名は iz-98）。
`pc98-novel/_engine/` の最終変更は d5bd24e（2026-12-05、旧リポジトリからの移設）。

| この試作 | 流用元 | 流用のしかた |
|---|---|---|
| `_engine/js/00-core.js` | `pc98-novel/_engine/js/00-core.js` | そのまま |
| `_engine/js/40-text-display.js` | `pc98-novel/_engine/js/40-text-display.js` | そのまま（一文字ずつの表示、表示途中のクリックで全文） |
| `_engine/tools/scn-parse.js` | `pc98-novel/_engine/tools/scn-parse.js` | 写して `@page` `@cast` `@learn` `@item` を足した |
| `_engine/build.js` | `pc98-novel/_engine/build.js` | 流れ（scenario.txt→JSON、素材の自動検出、1枚にまとめる）を書き直した |
| `_engine/template.html` の head | `pc98-novel/_engine/template.html` | iz-guard と IZ-GAME-BASE（全画面・向き）をそのまま |
| `_engine/js/80-player.js` `90-input.js` | `80-engine.js` `90-input.js` | 考え方（文章で止まる、キー割り当て）だけ流用し、一本道用に書き直した |
| `_engine/js/50-view.js` `css/novel.css` | なし | 現代風の3分割画面・人物欄・資料欄は新規 |

## 作り直し方

```
node chika-shoko/_engine/build.js                       # 仮置きの見本 → chika-shoko/index.html
node chika-shoko/_engine/build.js <作品フォルダ>          # <作品フォルダ>/data と assets → <作品フォルダ>/index.html
node chika-shoko/_engine/build.js --check               # 検証だけ
```

**本文原案と採用絵はこのリポジトリ（公開）に置かない。** 非公開の作品フォルダ（プロジェクトの共有フォルダ `chika-shoko/madogiwa/`）に
`data/`・`assets/` を置いてビルドし、できた1枚を非公開の試遊ページにする。
`layout-test.html` は、本文を同じ文字数のダミー文に置き換え、顔・背景を仮にした配置確認用。

## 本文の差し替え（data/scenario.txt）

```
*s1                                   ← 場面の始まり（書いた順に一本でつながる。場面が変わると本文欄は空になる）
@status 朝 | 港の朝食カフェ | 場面1    ← 上の帯（時間 | 場所 | 場面名）
@bg cafe_morning                      ← 背景（backgrounds.json の ID）
@cast nina                            ← この場面にいる人物（入れ替え。複数は空白区切り）
@learn nina 特徴の文                   ← ここで判明した特徴（以後ずっと出る。先の情報は書かない）
@item memo_a                          ← 資料に加える（items.json の ID）
地の文はそのまま1行に書く（1行＝クリック1回）
ニーナ「せりふ」                        ← 名前つきの会話
@page                                 ← ページ送り
@end                                  ← 終わり
```

## 素材の差し替え

決まった名前で置いてビルドし直すだけ（データは直さなくてよい）。
- 背景: `assets/background/<背景ID>.jpg`（png・webp も可）
- 顔: `assets/face/<人物ID>.jpg`（採用番号の絵から胸より上を切り取ったもの。元絵は変更しない）
- 資料の画像: `assets/item/<資料ID>.jpg`

置いた絵が採用済みなら `backgrounds.json` などの `tentative` を外す。人物の役割の（仮）は `roleTentative` を false にすると消える。

## 未確認・仮のもの（2026-12-19 時点）

- 「PC98 iz26」という名前の作品は、リポジトリ・Drive に見当たらなかった。PC-98風の作品は PC98 NOVEL（機種名 iz-98）だけなので、これを流用元とした。
- 『窓際の三脚』の本文は未受領。場面と文章はすべて仮置き。
- このフォルダの見本（`data/`）は本文を受け取る前の仮置きのまま。本文原案は非公開の作品フォルダ側にある。
