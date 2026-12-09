# Gemini 用キット（構造物）

- `check_common.mjs`：巨大構造物の共通チェック（Claude作成。Geminiは改変禁止。実行結果をそのまま報告させる）。利用者の手元の原本をそのまま置いた（2026-12-09）。
  - 使い方：`node check_common.mjs ./structures_x.js`（`buildStructure` / `STRUCTURE_NAMES` を export するモジュール。three が必要）
  - 合格：はみ出し 0%、すり抜け 5%以下、三角形 60,000 以下、箱 1,500 個以下、出撃点が箱の外、箱の向き正、乱数固定。最後に `COMMON_CHECK_PASSED=true`。
- 指示書（06〜09）はまだ置いていない。次の指示書（10〜）からここに置く。
