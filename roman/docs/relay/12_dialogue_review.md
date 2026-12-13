# EMBER LINE｜台本初稿のレビュー（Claude）

- 対象：`11_dialogue_draft.md`（commit 7a82ce8、ChatGPT 原文 140行）
- 照合：`roman/docs/ember-line.md`、`roman/docs/story-handoff.md`、口調は `roman/docs/mission01/to_chatgpt.md`・`roman/conversation/radio_extra.json`
- 記録：2026-12-13 23:30 JST
- **Gemini への実装発注（G1〜G4）は、ユーザーの「作って」まで保留。** main への反映・公開は「公開」まで行わない。

## 総評

- 場面の順番・話の筋は正本どおり。他作品の名前・決め台詞は見当たらない。1行40字以内、一人称は全員「私」で守れている。ハル（くだけた口調）とリン（です・ます）の掛け合いも既存の会話と合っている。
- 直すのは大きく3つ：
  1. **炎の中が長すぎる**：EL_013〜022 の10行は、字幕を読む速さ（1秒に約6字）で約30秒。炎の区間は約20秒で、台詞は合計15秒ほどに収めたい → 6行に減らす。
  2. **発見の場面が多すぎる**：EL_113〜139 の27行。正本は「ほかの音が消え、信号音だけになる」静けさが見せ場 → 10行に減らし、雲を抜けてから5秒は無言。
  3. **主人公（無言）の行動を、ハルが自分のことのように話している行がある**（EL_062・064・067・081）。撃ったのも遅れたのも主人公なので、ハルは主人公に反応する側に直す。

## 直す行

| 行 | 今の台詞 | 直した台詞 | 理由 |
|---|---|---|---|
| EL_023 | 大気圏通過。音声通信を復旧。 | 大気圏、通過しました。 | 炎の中も会話は続いている（正本：会話と字幕だけで繋ぐ）。「通信を復旧」だと通信が切れていたことになる |
| EL_062 | ちょっとだけ、撃ってみたら…… | ちょっ、今撃った!? | 発火条件は「主人公が撃った直後」。撃つ前の提案の台詞になっていて順序が逆 |
| EL_064 | えっ、でも、反応を見るだけだよ。 | ……撃ち返してこない？ | ハルは撃っていない。主人公の行動への反応にする |
| EL_067 | ……ごめん。もう撃たない。 | ……撃つの、やめとこ。 | ハルが謝る理由がない。主人公に向けた一言にする。発火は「初回攻撃から5秒、追加の攻撃が無いとき」 |
| EL_073 | 修復対象の移動を確認。 | 修復機の移動を確認。 | ドローンは「直す側」。「修復対象」だと直される側の意味になる |
| EL_081 | あっ、ごめん！ すぐ戻る！ | ランサー1、遅れてる！ 急いで！ | 離れすぎたのは主人公。ハルが謝るのは不自然 |
| EL_084 | なんだか、急かせないね。 | 待っててくれるんだ……律儀だね。 | 意味が取りにくい。正本の「離れすぎたら待たせる」を素直に受ける |
| EL_087 | 前方に高密度の雲を確認。 | 修復機、雲へ向かっています。 | EL_028 と同じ文。ここでは「ドローンが雲へ入る」ことを伝える |
| EL_089 | 雲の入口に大型機がいます。 | 雲の入口に、見張りの機体がいます。 | 番機は「硬い見張り機」。大型の新しい敵がいるように聞こえないようにする |
| EL_094 | それでは雲まで壊してしまいます。 | それでは、雲の向こうまで全部壊してしまいます。 | 正本は「極太は壊しすぎる」。困るのは雲ではなく、その先にあるもの |
| EL_099 | 低出力レーザー、発射可能。 | 極太、出力制限で発射可能。 | 別の武器ではなく、極太を絞って撃つ |
| EL_106 | 直進してください。通過できます。 | まっすぐです。まだ間に合います。 | 正本「焦らせるが、実際は余裕がある」。安心させすぎず、急がせる言い方に |
| EL_108 | 通過経路、確保。 | （削除） | 通過した時にはもう不要。EL_109 と重なる |
| EL_126 | 一機の発光を確認。 | 一機、発光停止。 | 発火は「光が消えた時」。光ったことを伝える文になっている |
| EL_140 | 住民数、ゼロ。対応不要。 | 居住者数、ゼロ。対応不要。 | EL_002「記録上の居住者数、ゼロ。」と同じ言葉で始めと終わりをそろえる |

## 減らす行

- **炎の中（EL_013〜022）**：残す＝EL_013・014・016・017・018・019（6行、約81字で15秒前後）。削除＝EL_015・020・021・022。
- **発見（EL_113〜139）**：残す＝EL_114・117・121・125・127・129・130・137・138・139（10行）。削除＝EL_113・115・116・118・119・120・122・123・124・126・128・131・132・133・134・135・136。
  - EL_126 を削除するなら上の修正は不要。EL_127（ハル「あっ、光が消えた！」）だけで伝わる。
  - EL_131「残った機体は作業を続けています。」は「最後の1機」を言外に言ってしまうので削除（正本：最後の1機とは明言しない）。
  - 発見の台詞は、雲を抜けてから5秒は出さない（信号音だけの間を作る）。

## 足す行

| 新しい行 | 場面 | 話者 | 台詞 | 発火 |
|---|---|---|---|---|
| EL_141 | 雲の壁 | リン | 閉じてしまいました。もう一度撃てます。 | 通過前に穴が閉じた時（失敗にしない、の合図） |

## リングを撃てるか（未決）に関わる行

- 今の台詞は、どれも撃てる・撃てないのどちらでも成り立つ（撃つ話をしていない）。直す必要はない。
- ユーザーが「撃てる」に決めた場合だけ、撃った時の反応（例：リン「撃たないでください。まだ動いています。」）を1行足すか相談する。今は足さない。

## 発火条件をそろえる（実装のため）

ChatGPT の trigger 欄は文章なので、各行に次のキーを1つ足してもらう（列名 `key`）。同じキーの行は表の順に流す。

| key | いつ |
|---|---|
| launch | 発艦の直後 |
| space | 宇宙を飛んでいる間（救難信号の検出・会話） |
| shake | 突入の直前、機体が揺れ始めた |
| fire | 炎の中（表の順に約15秒で流す） |
| fire_exit | 炎を抜けた |
| city_seen | 眼下に無人の街 |
| descent_end | 降下の終わり（遠くの雲の塊） |
| green_light | 緑の光が一瞬動いた |
| assault_start | 赤い光が一斉に灯った |
| assault_charge | 自爆ドローンが突っ込み始めた |
| lock_first | 初めてロックオンした |
| tank_hint | 襲撃が始まって10秒（燃料タンクとコンテナは手で狙う、の説明） |
| tank_blast | 燃料タンクが誘爆した（1回目だけ） |
| assault_half | 敵が半分になった |
| assault_clear | 敵が全滅した |
| calm_start | 静けさに入った |
| repair_seen | 修復ドローンを初めて近くで見た |
| repair_carry | 部材を運ぶドローンを見た |
| repair_mend | 修理しているドローンを見た |
| shot_repair_1 | 修復ドローンを初めて撃った |
| shot_repair_stop | 初めて撃ってから5秒、追加の攻撃が無い |
| shot_repair_2 | 続けて撃ち、番機が起きて街が敵に回った |
| chase_start | 修復ドローンが移動を始めた |
| chase_wait | 離れすぎて、ドローンが待った |
| chase_resume | 追いついて、ドローンが動き出した |
| wall_approach | ドローンが雲へ向かう |
| wall_guard | 入口の見張り機を見た |
| wall_thin_fail | 細い攻撃が雲に効かなかった |
| wall_consult | 極太を絞れるか相談する |
| wall_ready | 絞った極太が撃てるようになった |
| wall_open | 雲に穴が開いた |
| wall_hurry | 穴が縮み始めた |
| wall_closed | 通る前に穴が閉じた |
| wall_enter | 穴に入った・通り抜けた |
| wall_inside | 雲の中で視界が白い |
| discover | 雲を抜けて5秒後（リングを見た） |
| discover_source | 信号の出どころが分かった |
| retire_first | 1機目の光が消えて落ちた |
| wreck_seen | 残骸が同じ機体だと分かった |
| discover_end | 発見の場面の終わり（帰る直前） |
| return_report | 雲の上での最終報告 |

※ このキー一覧は、実装を頼む段になったら Gemini 向け指示書 G4 の一覧と置き換える。

## 次の工程

1. Dots → ChatGPT：上の修正・削除・追加とキー付けを頼む（貼り付け文はこのファイルの末尾）。
2. 改訂版は `roman/docs/relay/13_dialogue_v2.md`（初稿 11 は残す）。
3. Claude が改訂版を確認 → 採否はユーザー。
4. Gemini への実装発注は、ユーザーの「作って」のあと。

## Dots への貼り付け文

```
TASK: Get ChatGPT to revise the EMBER LINE dialogue draft, then store the result. Do not change anything yourself.

1. Read roman/docs/relay/12_dialogue_review.md on branch relay/ember-line (repo dizz4izabella4-droid/20261111-lab).
2. Open ChatGPT. Paste the text between the lines "=== TO CHATGPT ===" and "=== END ===" below directly into the input box. Also paste, below it, the full table from roman/docs/relay/11_dialogue_draft.md and the sections "直す行", "減らす行", "足す行" and "発火条件をそろえる" from 12_dialogue_review.md. Pasting is required; attaching files alone is not an order.
3. Save ChatGPT's reply table unchanged as roman/docs/relay/13_dialogue_v2.md on branch relay/ember-line. Commit message: "EMBER LINE dialogue v2 (ChatGPT, unchanged)". If you cannot write to GitHub, put the file in Google Drive My Drive/orbital-relay/13_dialogue_v2.md instead.
4. Append one line to roman/docs/relay/00_status.md: date-time (JST), "13_dialogue_v2.md stored, waiting for Claude review".
5. Report back to the user: the commit link (or the Drive path) and the row count of the new table.

PROHIBITIONS
- Do not send any Gemini order (30_gemini_order_G*.md). Gemini is on hold until the user says "作って".
- Do not edit 11_dialogue_draft.md, 12_dialogue_review.md, any code, or branch main.
- Do not edit ChatGPT's table. Do not merge or summarize it.
- Do not decide whether the ring can be shot.

PASS / FAIL (check before reporting)
- PASS only if 13_dialogue_v2.md exists on relay/ember-line (or Drive), has the columns id | scene | speaker | line | trigger | key, every key is one of the keys listed in 12_dialogue_review.md, and no line is longer than 40 characters.
- Otherwise report FAIL with the reason and the rows that fail. Do not fix them yourself.

=== TO CHATGPT ===
Revise the EMBER LINE dialogue table below. Keep everything that is not listed as a change.
1. Apply every row of "直す行" exactly (use the proposed text as written).
2. Delete every line listed in "減らす行". Keep the remaining lines in their original order and keep their original ids (do not renumber).
3. Add the line in "足す行" (EL_141) at the place where it would happen in the story.
4. Add a sixth column "key". For every line choose exactly one key from the list in "発火条件をそろえる". Lines with the same key will play in table order.
5. Rules: Japanese; each line 40 characters or fewer; Haru, Rin and Mio always use 「私」 as first person; the player never speaks; Haru speaks casually, Rin uses です・ます, Mio is short and flat; no names, characters or quotes from other works; do not say or imply "the last drone"; do not decide whether the ring can be shot.
6. Output only one Markdown table with the columns id | scene | speaker | line | trigger | key. No other text.
=== END ===
```
