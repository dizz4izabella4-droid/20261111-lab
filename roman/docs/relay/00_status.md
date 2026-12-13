# EMBER LINE｜連携状況

- 記録：2026-12-13 22:53:54 JST
- 交換先：`roman/docs/relay/`（`relay/ember-line`）
- 次工程：Claudeレビュー → 採否はユーザー。

## 照合した資料

- `roman/docs/story-handoff.md`（現状・登場人物・方針）
- `roman/docs/ember-line.md`（確定済みの場面順・演出・未決事項）
- `roman/docs/mission01/to_chatgpt.md`（既存の人物別口調のみ、今回の物語設定には使わない）
- `roman/conversation/radio_extra.json`（既存のハルとリンの会話の例。確認範囲：冒頭）

## OPEN DECISION

- 発見の場面で、巨大リングを攻撃できるようにするか。ユーザー判断待ち。会話は攻撃可・不可のどちらでも成立させる。

## ASSUMPTIONS

- なし。ストーリー2ファイルは指定パスを確認済み。リング攻撃の可否は推定しない。炎の区間の実尺は記載がないため、字幕の発火秒は固定しない。

## 2026-12-13 23:15 JST 追記（Claude）

- 作業一覧：`20_task_plan.md`。Gemini 向け指示書：`30_gemini_order_G1.md`〜`G4.md`。
- コードの土台はブランチ `ember/base`（未公開の各話コード名＋降下を含む）。Gemini 用の zip は各指示書の INPUT FILES を `ember/base` から集める（G4 だけ `ember/integration` から）。
- Gemini の成果は Drive `My Drive/orbital-relay/gemini_G<n>/` へ。Claude が確認して `ember/g<n>` → `ember/integration` に入れる。main には書かない。
- 次の手順：C1（ChatGPT）と G1・G2・G3（Gemini）は同時に進めてよい。G4 は Claude の K1 のあと。
- 仮の値：リング攻撃は `EMBER.ringAttack=false`（撃てない）。炎の区間は約20秒（炎の中の台詞は合計15秒ほど）。

## 回収結果

- dialogue draft ready for Claude review
- 回収記録：2026-12-13 23:02:44 JST
- 台本140行を原文のまま保存：[11_dialogue_draft.md](https://github.com/dizz4izabella4-droid/20261111-lab/blob/7a82ce81f32c88de05c6180a1089dd9df76389f5/roman/docs/relay/11_dialogue_draft.md)

## 2026-12-13 23:20 JST 決定（ユーザー）

- 台本：ChatGPT の初稿 `11_dialogue_draft.md`（7a82ce8）を**そのまま採用**。台本の修正は、必ず先にユーザーに判断してもらう。
- リング（ユーザーの言葉）：「リングは撃てるし壊せるがそれで終わり。何もわからないまま帰還。」
- 実装：ユーザー「作っていってどんどん」→ Gemini への発注（G1〜G3）を解禁。G4 は Claude の K1 のあと。
- main への反映・公開は、ユーザーの「公開」のあとだけ。

## 2026-12-13 23:45 JST 追記（Claude）

- 台本を字幕データにした：ブランチ `ember/base` の `roman/conversation/ember_lines.json`（台詞は初稿のまま、発火のキーを付けただけ）。
- Gemini への発注：G1・G2・G3・G5・G6 を今すぐ同時に出せる（ユーザー「geminiはどんどん働かせて」）。G4 は Claude が G1〜G3・G5・G6 を `ember/integration` にまとめてから。
- 各 zip の中身は各指示書の INPUT FILES（`ember/base` から）。成果は Drive `My Drive/orbital-relay/gemini_G<n>/`。
