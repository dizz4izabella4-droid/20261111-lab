# Gemini 用キット（構造物）

指示書・検査機はここを正とする（利用者の手元に置かない）。Gemini に渡すときは、指示書・`check_common.mjs`・見本（指示書に書いてある `js/structures_*.js`）の3つを渡す。

- `check_common.mjs`：巨大構造物の共通チェック（Claude作成。Geminiは改変禁止。実行結果をそのまま報告させる）。
  - 使い方：`node check_common.mjs ./structures_x.js`（`buildStructure` / `STRUCTURE_NAMES` を export するモジュール。three が必要）
  - 合格：はみ出し 0%、すり抜け 5%以下、三角形 60,000 以下、箱 1,500 個以下、出撃点が箱の外、箱の向き正、乱数固定。最後に `COMMON_CHECK_PASSED=true`。
- 指示書
  - `shiji09_floating_groups.md`：指示書09 浮遊物の群れ3種 → `js/structures_e.js`（公開済み）
  - `shiji10_landmarks6.md`：指示書10 箱庭の名所6種（まとめて作らせる）→ `js/structures_f.js`（見本は `js/structures_e.js`）
  - 06〜08 は原本がリポジトリに無い（08 の成果物は `js/structures_d.js`）。
