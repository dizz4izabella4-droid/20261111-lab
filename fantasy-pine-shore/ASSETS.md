# 素材の出典と許諾（海風の松原と白い砂浜 v1.1）

外部から取得した画像・写真・3Dモデル・音源・フォント、生成AIの画像は、公開物に入っていない。第三者の著作物は three.js だけ。

## 画像素材 11枚
すべて、このリポジトリの Python スクリプト（numpy・scipy・Pillow）で数式から焼いた自作の画像。2026-12-23 に3つのスクリプトを空のフォルダで実行し直し、11枚とも `assets/` のファイルとバイト単位で一致することを確認した。

| ファイル | 内容 | 作ったスクリプト |
|---|---|---|
| pine.webp / pine_n.webp | 松の樹皮（色・法線） | fantasy-pine-shore/tools/bake_textures.py |
| sand.webp / sand_n.webp | 白い砂（色・法線） | 同上 |
| rock.webp / rock_n.webp | 岩（色・法線） | fantasy-wheat-pilgrimage/tools/bake_textures.py |
| noise.webp | 汎用ノイズ | 同上 |
| clouds.webp | 雲 | 同上 |
| wood.webp / wood_n.webp | 木（色・法線） | fantasy-wisteria-court/tools/bake_textures.py |
| dapple.webp | 木もれ日の分布 | 同上 |

## そのほか
- 形（松・草花・岩・城・地形・海）：`src/` のコードで生成した自作
- 音：`src/sound.js` がブラウザ内で合成。音源ファイルなし
- 操作部品 `src/controls-v1.js`：このリポジトリの `fantasy-controls/controls-v1.js` の写し（無改変）
- preview.jpg：この版の3D画面をそのまま撮ったもの

## three.js r180
MIT License。Copyright © 2010-2025 three.js authors。許諾の全文は `THREE-LICENSE.txt` と `index.html` の中（three.js のコードの直前）に入れてある。npm の three@0.180.0 に付属する LICENSE と一致することを確認した。
