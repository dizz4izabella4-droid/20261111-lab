# ミッション01「一撃離脱」作業フォルダ

- `design.md`：設計（正）。流れ・数字・分担と順番。
- `lines_m01.json`：台詞。**ChatGPT が書く**（Claude は書かない）。届いたらここに置く。
- 指示書（dots が回収して各担当へ）
  - `to_gemini_shiji27.md` → Gemini：敵の前線母艦の形（添付：`../gemini_kit/check_common.mjs`、`../../js/structures_g.js`）
  - `to_codex.md` → Codex：ミッションの進行の実装
  - `to_chatgpt.md` → ChatGPT：台詞をすべて書く（ブリーフィングの語りを含む。添付なし）
  - `to_tessa.md` → Claude テッサ：組み込み後の点検（Claude の組み込みが終わってから）
- 順番：Gemini・Codex・ChatGPT は並行 → Claude が組み込み・声づくり → テッサが点検。
