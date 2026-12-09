AIモジュール。`manifest.js`（部品の表と英訳）→ `ai_voice.js`。他のモジュールには依存しない。
- 部品が1つでも足りない台詞は、`AIVoice.fallback=true` なら端末の合成音声（日本語）で読む。`false` なら無音。
- `AIVoice.enabled=false` で無効、`AIVoice.stop()` で停止、`AIVoice.idle()` は再生が終わると解決する Promise。
- 検証: ディレクターを乱数で約1万1千回発言させ全件つながること、全テンプレート×代表値1,506通りでも部品が揃うことを確認済み（数字は0〜9999と小数）。
