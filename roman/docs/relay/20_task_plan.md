# EMBER LINE｜作業一覧と分担（司令塔：Claude）

- 作成：2026-12-13 23:10 JST（Claude）／更新：23:40 JST（台本は初稿のまま採用、リングは撃てる、Gemini に G5・G6 を追加）
- 正本：`roman/docs/ember-line.md`（話と演出）、`roman/docs/story-handoff.md`
- 公開（main への取り込み）は、ユーザーの「公開」の一言のあとだけ。PC・スマホ両対応。単体の `icarus/index.html` は書き換えない。

## 分担

| 担当 | やること |
|---|---|
| Dots | 伝達と受け渡しだけ。下の「受け渡し」どおりにファイルを運ぶ。中身は変えない |
| ChatGPT | セリフ（`10_dialogue_order.md` → `11_dialogue_draft.md`） |
| Gemini | 実装（G1〜G6。指示書は `30_gemini_order_G*.md`） |
| Claude | 作業の分解、指示書、Gemini の成果の確認と組み込み、セリフの組み込み、確認テスト、公開 |
| Mac のノラ | 声の録音（字幕で遊んでから決める。今は不要） |

## コードの土台

- 土台のブランチ：`ember/base`（未公開の `orbital-ep-codes`＝各話のコード名と EMBER LINE の降下 ＋ main の文書）。
- Gemini は GitHub を読めない前提。Dots が指示書の「INPUT FILES」を `ember/base` から集めて zip で渡す（10MB以下）。
- Gemini の成果は Dots が Drive の `My Drive/orbital-relay/gemini_G<n>/` に置く。Claude が確認して `ember/g<n>` ブランチに入れ、`ember/integration` にまとめる。main には書かない。

## 作業一覧（順番どおり）

| # | 作業 | 担当 | 前提 | 受け渡し |
|---|---|---|---|---|
| C1 | セリフ（ChatGPT 初稿をそのまま採用。済） | ChatGPT | なし | `11_dialogue_draft.md`（7a82ce8） |
| K0 | 台本を字幕データに（済） | Claude | C1 | `ember/base` の `roman/conversation/ember_lines.json` |
| G1 | 修復ドローン（緑の光・反撃しない・仕事の動き・決まった道を飛ぶ・待つ・役目を終えて落ちる・残骸の殻） | Gemini | なし | `30_gemini_order_G1.md` → Drive `gemini_G1/` |
| G2 | 雲の壁（リングを囲む厚い雲、穴が開いて閉じる、入ると白くなる） | Gemini | なし | `30_gemini_order_G2.md` → Drive `gemini_G2/` |
| G3 | 出力を絞った極太レーザー、修復ドローンにも当たる仕組み、音（悲しい信号音・詰まっていく警告音・降下中の音の切り替え） | Gemini | なし | `30_gemini_order_G3.md` → Drive `gemini_G3/` |
| G5 | 自動で飛ぶ仕組み（帰還）と終了画面 | Gemini | なし | `30_gemini_order_G5.md` → Drive `gemini_G5/` |
| G6 | 街に敵を置く設定（自爆ドローン・番機・燃料タンク）と、長い突入の炎 | Gemini | なし | `30_gemini_order_G6.md` → Drive `gemini_G6/` |
| K1 | G1〜G3・G5・G6 の確認と組み込み | Claude | 各成果 | ブランチ `ember/integration` |
| G4 | 場面の進行役（7場面の流れ、台詞の発火、撃った回数で街が敵に回る、追跡、雲の壁、発見、リングを壊したときの終わり方、見送り、帰還、終了）と main.js への組み込み | Gemini | K1 | `30_gemini_order_G4.md` → Drive `gemini_G4/` |
| K2 | G4 の確認、PC・スマホの確認、引き継ぎ書の更新 | Claude | G4 | `ember/integration` |
| P | 公開（main へ） | Claude | ユーザーの「公開」 | main |
| V | 声の録音（任意） | Mac のノラ | 字幕で遊んだあと | 後で決める |

G1・G2・G3・G5・G6 は同時に進められる（触るファイルが重ならない）。G4 は K1 のあと。

## 決まったこと

- **台本**：ChatGPT の初稿（140行）をそのまま使う。台本の修正は、必ず先にユーザーが判断する。
- **リング**（ユーザーの言葉）：「リングは撃てるし壊せるがそれで終わり。何もわからないまま帰還。」→ `EMBER.ringAttack = true`。壊したら発見の場面はそこで終わり、見送りなしで帰還（信号は止まる）。

## 仮の値（あとで変えられる）

- **炎の区間の長さ**：炎の中の台詞（10行）が読み終わる長さに合わせる（20秒以上）。
- **修復ドローンは武器で壊れない**（火花が散って揺れるだけ。撃った回数だけ数える）。追跡が途切れないようにするため。
- **街が敵に回ったあと**：番機と自爆ドローンが襲ってくるが、この作品は接触で損傷しないので失敗にはならない。修復ドローンの後を追えば話は進む。
- **雲の穴**：直進で約5秒の所を、閉じきるまで22秒。残り時間は出さない。閉じても撃ち直せる。
- **リングを壊したときの細部**（信号が止まる、残りの修復ドローンも落ちる、見送りなし）は仮。遊んでから決め直せる。

## 確認のしかた（Claude）

- `node --check`、Node での模擬テスト（Gemini が付ける）、ヘッドレスでの読み込み確認。
- 作業環境のブラウザは WebGL が無いので、見た目はユーザーの Mac・スマホで確かめてもらう。
- 毎回、今週の Claude Duet クレジットの使用額を報告。週450米ドルに近づいたら止めて確認。
