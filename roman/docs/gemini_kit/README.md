# Gemini 用キット（構造物）

指示書・検査機はここを正とする（利用者の手元に置かない）。Gemini に渡すときは、指示書・`check_common.mjs`・見本（指示書に書いてある `js/structures_*.js`）の3つを渡す。

- `check_common.mjs`：巨大構造物の共通チェック（Claude作成。Geminiは改変禁止。実行結果をそのまま報告させる）。
  - 使い方：`node check_common.mjs ./structures_x.js`（`buildStructure` / `STRUCTURE_NAMES` を export するモジュール。three が必要）
  - 合格：はみ出し 0%、すり抜け 5%以下、三角形 60,000 以下、箱 1,500 個以下、出撃点が箱の外、箱の向き正、乱数固定。最後に `COMMON_CHECK_PASSED=true`。
- `check_pads.mjs`：着陸面（`pads`）のチェック（Claude作成。改変禁止）。`node check_pads.mjs ./structures_g.js`。pads が4つ以上（上・下・横）、各80m角以上、面が平ら、外側60mに箱なし。最後に `PADS_CHECK_PASSED=true`。
- `gemini_notes.md`：**Gemini の扱い方・注意書き**。渡し方、作らせ方、受け取り時の確認、検査機が見ないこと。作業の前に読む。
- 指示書
  - `shiji08_small_props.md`：指示書08 箱庭の小物3種 → `js/structures_d.js`（公開済み）
  - `shiji09_floating_groups.md`：指示書09 浮遊物の群れ3種 → `js/structures_e.js`（公開済み）
  - `shiji10_landmarks6.md`：指示書10 箱庭の名所6種（まとめて作らせる）→ `js/structures_f.js`（受け取り・検査済み。ゲームへの組み込みは未）
  - `shiji11_giant_rocks.md`：指示書11 着陸できる巨大隕石3種 → `js/structures_g.js`（受け取り・検査・組み込み済み。2026-12-09）
  - `shiji12_rock_textures.md`：指示書12 巨大隕石の実写テクスチャ4枚（画像だけ）→ `textures/tex_rock_*.webp`・`tex_pad_ledge.webp`。Gemini に渡すのは指示書と、見本の `textures/tex_rock.webp`（今の岩の画像）と、今の見た目のスクリーンショット。受け取ったら `check_tex.py` で検査（Claude 用）。2026-12-09 受け取り・組み込み済み。
  - `shiji13_explosion_sheets.md`：指示書13 宇宙の爆発のスプライトシート2枚（火の玉・残り煙、4×4コマ、2048²、黒背景）→ `textures/fx_explosion_*.webp`。Gemini に渡すのは指示書と、今の爆発のスクリーンショット。受け取ったら `check_sheet.py` で検査（Claude 用）。2026-12-09 受け取り・組み込み・公開済み。
  - `shiji14_cockpit_textures.md`：指示書14 コックピット内装の実写テクスチャ3枚（枠・計器台・にぎり、1024²、画像だけ）→ `textures/tex_cockpit_*.webp`（予定）。Gemini に渡すのは指示書と、今のコックピットのスクリーンショット。受け取ったら `check_tex.py` で検査（Claude 用）。次の組（3回1セット）の1回目。2026-12-09 受け取り・組み込み済み（未公開）。
  - `shiji15_debris_textures.md`：指示書15 宇宙デブリ＋母艦・僚機の実写テクスチャ8枚（残骸の外板・金属片・太陽電池・コンテナ・小惑星の岩・母艦の外壁・甲板・僚機の装甲、1024²、画像だけ。ノラ指示で従来の倍に増量）→ `textures/tex_hull_*` など（予定）。Gemini に渡すのは指示書と、今の模様を並べた `ref_debris_now.jpg`。受け取ったら `check_tex.py` で検査（Claude 用）。次の組の2回目。2026-12-09 受け取りのうち4枚（デブリ）を組み込み済み（未公開）。
  - `shiji16_structure_textures.md`：指示書16 大型構造物の実写テクスチャ8枚（ステーション外壁・骨組み・反応炉・リング・コロニー・トレンチ・格子・母艦外壁、1024²）。ノラ指示で継ぎ目の検査・2×2確認画像は不要（指示書にも入れない）。Gemini に渡すのは指示書と `ref_structure_textures_now.jpg`。次の組の3回目。2026-12-10 受け取り・組み込み・公開済み（d63136f）。
  - `shiji17_props_textures.md`：指示書17 小惑星の岩・母艦の甲板・僚機の装甲・小物の実写テクスチャ8枚（1024²）。指示書15の後半（岩・甲板・装甲）を引き継ぎ。継ぎ目の確認画像は不要。Gemini に渡すのは指示書と `ref_debris_now.jpg`。次の3回の1回目。2026-12-10 受け取り・組み込み済み（未公開）。
  - `shiji18_space_backdrop.md`：指示書18 宇宙の背景の実写画像8枚（地球の昼・雲・夜景、天の川、星雲2枚、月、太陽の光。正距円筒図法 4096×2048 ほか）→ `js/space.js` に組み込み。Gemini に渡すのは指示書と `ref_space_now.png`。次の3回の2回目。2026-12-10 受け取り。採用は天の川・星雲2枚のみ。地球3層・月は 16:9 で球に伸びるため既存表示に戻した、太陽の光（楕円）は保留（元画像は gemini-18/held/）。Gemini は 2:1 を作れない。
  - `shiji19_fx_sheets.md`：指示書19 戦闘の演出のスプライトシート8枚（噴射・ミサイルの煙・火花・レーザー着弾・バリア波紋・粉塵・小爆発・青い爆発、すべて 2048² の 4×4）。Gemini に渡すのは指示書と `fx_explosion_fireball.png`（前回の見本）。次の3回の3回目。2026-12-10 受け取り・6枚を組み込み（小爆発・青い爆発・火花・レーザー着弾・波紋・粉塵）。ミサイルの煙・噴射の炎は保留（gemini-19/held/）。
  - `shiji20_craft_textures.md`：指示書20 自機・母艦・エンジン・窓・太陽の光の実写テクスチャ8枚（すべて 1024² の正方形。太陽の光は真円で作り直し）。次の（第4）セットの1回目。参照画像なし（文章のみ）。2026-12-10 受け取り・6枚組み込み（母艦・ノズル・窓・太陽の光）、自機の2枚は使われていないため保留。組み込み先：models.js（t.fighter / t.hull / ノズル・窓）、space.js（太陽の光）。
  - 06〜07 は原本がリポジトリに無い。
- `animation_formats.md`：ゲーム向けアニメーション形式のまとめ（利用者提供、2026-12-09）。Gemini はテクスチャのほか、スプライトシート・シェーダー・パーティクル設定なども作れる。次の指示書の題材を選ぶときの参考。
