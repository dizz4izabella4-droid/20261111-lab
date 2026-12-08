# ロマン（ORBITAL LANCER）

Three.js（r187、jsdelivr の importmap）の3D宇宙フライト。コックピット視点で「エースパイロットごっこ」を楽しむ作品。ビルド不要、`index.html` を開くだけ（`python3 -m http.server`）。

- 操作：キーボード・マウス、Xboxパッド、スマホ（仮想スティック＋ボタン。仮）。巡航形態⇄MS形態の変形あり。
- 「飛行テスト場」と「巨大構造物テスト」（トレンチ／コロニー／反応炉／ソーラー畑／リング）で操縦感を確かめられる。
- 保存名：`roman.tune`（調整パネル）、`roman.bgmVol`・`roman.bgmOn`（BGM）。

## 素材・出典
- BGM `audio/bgm_distant_sun.mp3`「Beneath A Distant Sun」：Gemini生成（利用者提供）。
- `js/structures.js`：Gemini製の構造物（グレーボックス）。コロニー・リングの当たり判定は Claude が修正。
- 効果音・無線の声：ブラウザ生成／Web Speech（声の素材は未導入）。

## 確認の状況
ヘッドレスブラウザ（SwiftShader）での数値・画面確認のみ。実機の操作感・音・スマホ操作は未確認。
