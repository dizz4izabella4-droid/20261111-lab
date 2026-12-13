# EMBER LINE｜作業一覧と分担（司令塔：Claude）

- 作成：2026-12-13 23:10 JST（Claude）
- 正本：`roman/docs/ember-line.md`（話と演出）、`roman/docs/story-handoff.md`
- 公開（main への取り込み）は、ユーザーの「公開」の一言のあとだけ。PC・スマホ両対応。単体の `icarus/index.html` は書き換えない。

## 分担

| 担当 | やること |
|---|---|
| Dots | 伝達と受け渡しだけ。下の「受け渡し」どおりにファイルを運ぶ。中身は変えない |
| ChatGPT | セリフ（`10_dialogue_order.md` → `11_dialogue_draft.md`） |
| Gemini | 実装（G1〜G4。指示書は `30_gemini_order_G*.md`） |
| Claude | 作業の分解、指示書、Gemini の成果の確認と組み込み、セリフの組み込み、確認テスト、公開 |
| Mac のノラ | 声の録音（字幕で遊んでから決める。今は不要） |

## コードの土台

- 土台のブランチ：`ember/base`（未公開の `orbital-ep-codes`＝各話のコード名と EMBER LINE の降下 ＋ main の文書）。
- Gemini は GitHub を読めない前提。Dots が指示書の「INPUT FILES」を `ember/base` から集めて zip で渡す（10MB以下）。
- Gemini の成果は Dots が Drive の `My Drive/orbital-relay/gemini_G<n>/` に置く。Claude が確認して `ember/g<n>` ブランチに入れ、`ember/integration` にまとめる。main には書かない。

## 作業一覧（順番どおり）

| # | 作業 | 担当 | 前提 | 受け渡し |
|---|---|---|---|---|
| C1 | セリフ初稿（全7場面） | ChatGPT | なし | `11_dialogue_draft.md` |
| G1 | 修復ドローン（緑の光・反撃しない・仕事の動き・決まった道を飛ぶ・待つ・役目を終えて落ちる・残骸の殻） | Gemini | なし | `30_gemini_order_G1.md` → Drive `gemini_G1/` |
| G2 | 雲の壁（リングを囲む厚い雲、穴が開いて閉じる、入ると白くなる） | Gemini | なし | `30_gemini_order_G2.md` → Drive `gemini_G2/` |
| G3 | 出力を絞った極太レーザー（この場面だけ）と音（悲しい信号音・詰まっていく警告音・降下中の音の切り替え） | Gemini | なし | `30_gemini_order_G3.md` → Drive `gemini_G3/` |
| K1 | G1〜G3 の確認と組み込み、C1 を字幕データ（`conversation/ember_lines.json`）に変換 | Claude | G1〜G3、C1 | ブランチ `ember/integration` |
| G4 | 場面の進行役（7場面の流れ、街の敵の配置、撃った回数で街が敵に回る、追跡、雲の壁、発見、見送り、自動で帰る、終了画面）と main.js への組み込み | Gemini | K1 | `30_gemini_order_G4.md` → Drive `gemini_G4/` |
| K2 | G4 の確認、PC・スマホの確認、引き継ぎ書の更新 | Claude | G4 | `ember/integration` |
| P | 公開（main へ） | Claude | ユーザーの「公開」 | main |
| V | 声の録音（任意） | Mac のノラ | 字幕で遊んだあと | 後で決める |

G1・G2・G3 と C1 は同時に進められる。G4 は K1 のあと。

## 決めた仮の値（あとで変えられる）

- **リングを撃てるか（未決）**：`EMBER.ringAttack`。既定は `false`（撃てない）。`true` にすると発見の場面でも今までどおり極太で壊せる。ユーザーが決めたら1行で切り替える。
- **炎の区間の長さ**：会話を入れるため、EMBER LINE だけ突入の炎を約20秒にする（`EMBER.fireSec`。今の降下は炎3.4秒＋引き2.8秒）。炎の中の台詞は合計で15秒ほどに収める。
- **修復ドローンは武器で壊れない**（火花が散って揺れるだけ。撃った回数だけ数える）。追跡が途切れないようにするため。
- **街が敵に回ったあと**：番機と自爆ドローンが襲ってくるが、この作品は接触で損傷しないので失敗にはならない。修復ドローンの後を追えば話は進む。
- **雲の穴**：直進で約5秒の所を、閉じきるまで22秒。残り時間は出さない。閉じても撃ち直せる。

## 確認のしかた（Claude）

- `node --check`、Node での模擬テスト（Gemini が付ける）、ヘッドレスでの読み込み確認。
- 作業環境のブラウザは WebGL が無いので、見た目はユーザーの Mac・スマホで確かめてもらう。
- 毎回、今週の Claude Duet クレジットの使用額を報告。週450米ドルに近づいたら止めて確認。
