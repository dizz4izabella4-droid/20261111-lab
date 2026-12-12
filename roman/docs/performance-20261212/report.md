# ORBITAL 負荷調査・改修報告（2026-12-12）

基準コミット: `f984ea4a5157fc3c533a74b650398056f3d3c703`。最新mainから作業専用のクリーンなcloneを作成。他の作業ツリー・作品は変更していない。

## 原因と修正

本編から120km離れたワープ先でも、本編のデブリは `frustumCulled=false` のため描画へ送られ、表示用の行列とGPU転送フラグも毎フレーム更新されていた。カメラの遠景40kmの外なので、画面に寄与しない処理だった。

- `roman/js/main.js`: ワープ滞在中だけ本編のデブリ表示を止め、帰還と再出撃で戻す。
- `roman/js/debris.js`: 非表示メッシュの表示用行列と転送を省略。位置・回転・当たり判定用の軸・空間索引は更新し続け、再表示したフレームで現在の行列を反映する。既存のテスト場にも同じ省略が効く。

最終差分は2ファイル、11行追加・4行削除。ルール・衝突・航路・シナリオ・最近の無線/BGM・素材・画質設定は維持。本番依存や外部へのログ送信は追加していない。

## 計測条件

Mac / Apple M4、Chrome 158.0.8127.109 ヘッドレス、ANGLE Metal Renderer: Apple M4。実GPUでありSwiftShaderではない。1280×720、DPR=1。高の実ピクセル比は1、低は0.7。

固定した修正前のコピーと最終版を同じ静的HTTPサーバー方式で配信し、同じブラウザプロセスの独立contextで前後を測定。タイトルのスタート／初回任務ボタンから入り、計測区間ではテストフックで位置・向き・速度を同じ経路へそろえた。ゲームの時間刻みは1/60秒、乱数seed=123456789。120フレームをウォームアップ、続く480フレームを記録した。

経路の開始点（m）と方向・速度:

- 通常飛行: (-28,49.5,-2100)、-Zへ300m/s。
- 密集地: (4947,445,1800)、-Zへ160m/s。seed=42のデブリ群中心（約4947,445,1145）を通る。
- 初回任務: (0,1500,-94400)、-Zへ160m/s。砲への接近からP2まで。
- ワープ: 第三ドック (64,40,120170)、-Zへ10m/s。

フレーム間隔は実requestAnimationFrameの時間差。CPU時間はゲームのframeコールバックの実経過時間で、GPU実行時間の直接測定ではない。送信三角形数は `renderer.info.render.triangles`。

## 前後比較

時間はms、各時間欄は中央値 / p95。描画命令と三角形数は中央値。

Scene key: free = normal flight; dense = dense debris; m1 = first mission approach; warp = Third Dock. baseline = before; candidate = published fix.

|quality / scene|version|frame median / p95 (ms)|CPU median / p95 (ms)|draw calls|submitted triangles|ready (ms)|
|---|---|---:|---:|---:|---:|---:|
|low / free|baseline|16.7 / 16.8|3.0 / 3.9|888|848,101|1,383|
|low / free|candidate|16.7 / 16.7|3.0 / 3.7|888|848,101|1,362|
|low / dense|baseline|16.7 / 16.8|3.4 / 4.4|881|858,297|1,288|
|low / dense|candidate|16.7 / 16.8|3.4 / 4.4|881|858,297|1,387|
|low / m1|baseline|16.7 / 16.8|2.3 / 3.5|350|1,058,511|1,391|
|low / m1|candidate|16.7 / 16.8|2.2 / 3.5|350|1,058,511|1,657|
|low / warp|baseline|16.7 / 16.8|2.0 / 3.6|139|832,407|1,410|
|low / warp|candidate|16.7 / 16.8|2.4 / 3.6|129|448,087|1,414|
|high / free|baseline|16.7 / 16.7|3.8 / 5.3|981|1,236,410|1,962|
|high / free|candidate|16.7 / 16.8|3.8 / 5.5|981|1,236,410|1,926|
|high / dense|baseline|16.7 / 16.8|4.2 / 5.6|909|1,246,350|1,702|
|high / dense|candidate|16.7 / 16.8|4.5 / 5.9|909|1,246,350|1,974|
|high / m1|baseline|16.7 / 16.8|2.9 / 4.3|485|1,448,220|1,966|
|high / m1|candidate|16.7 / 16.7|2.5 / 3.7|485|1,448,220|2,011|
|high / warp|baseline|16.7 / 16.7|2.4 / 3.8|163|1,230,462|1,866|
|high / warp|candidate|16.7 / 16.7|1.9 / 3.7|143|461,822|1,845|

高画質ワープでは三角形数を1,230,462→461,822（62.5%減）、描画命令を163→143に削減。CPU中央値2.4→1.9ms、p95 3.8→3.7ms。低画質では三角形数832,407→448,087（46.2%減）だったが、CPU中央値は2.0→2.4ms、p95は3.6msのまま。時間には揺れがあるため、全場面の速度向上は主張しない。

前後ともフレーム間隔は約16.7ms、約60fpsを維持。このM4上ではFPS向上までは確認できていない。ワープ外の描画回数・三角形数は維持した。

起動時間はnavigate開始から `window.__game` の準備完了まで。完全なネットワークコールドキャッシュや初めて使うiPhoneのロード時間ではない。ロード処理の変更はない。

## 切り分けと採用しなかった案

通常飛行の10秒間のCPUサンプルでは、frameの包含時間約1712msのうち描画約1366ms、simulate約307ms、updateMatrixWorld約216msだった（包含関係あり）。静的構造物1412ノードの行列を固定する案も試した。固定画面の画素は一致したが、同一画面で交互に描く対照実験はCPU中央値2.2→2.1ms、p95 3.2→3.4msで、走行の反復でも改善が安定しなかったため採用しなかった。

## 回帰確認

- PASS: 起動時の画質選択
- PASS: 通常の発艦・BGM開始
- PASS: 変形とMS横噴射
- PASS: 画質切替 min
- PASS: 画質切替 high
- PASS: 画質切替 mid
- PASS: 画質切替 low
- PASS: ワープ入場・非表示中の移動 arcgate04
- PASS: ワープ帰還・行列再反映 arcgate04
- PASS: ワープ入場・非表示中の移動 thirddock
- PASS: ワープ帰還・行列再反映 thirddock
- PASS: ワープ入場・非表示中の移動 hakuro
- PASS: ワープ帰還・行列再反映 hakuro
- PASS: ワープ先からの再出撃
- PASS: 静的行列・破壊・復元・破片
- PASS: 初回任務：甲板・発艦・P1
- PASS: 初回任務：接敵・P2
- PASS: 初回任務：P3・砲崩壊・復元
- PASS: 中画質での再起動
- PASS: 最軽量で起動・テスト場
- PASS: テスト場から母艦へ
- PASS: ページ例外なし

Page exceptions: 0. HTTP resource failures (excluding favicon): 0.

## 未検証・限界

- iPhone/iPad、Safari、Android、ゲームパッドの実機操作・体感。
- 音声の聞こえ方、無線とBGMの音量・間合い。
- 初回任務の全編を実時間でクリアする通しプレイ。回帰確認の給電と砲崩壊は台詞完了フックも使用した。
- 自由飛行全体が大きく速くなる変更ではない。効果が明確なのはワープ先での不要な描画・転送の削減。

## 公開

Published URL: https://dizz4izabella4-droid.github.io/20261111-lab/roman/

Commit: `04e501cc5dac41012a7b5d74441ec30061105b47`

https://github.com/dizz4izabella4-droid/20261111-lab/commit/04e501cc5dac41012a7b5d74441ec30061105b47

Immediately before publication, main was still the base commit. The connector compared the release with main: one commit ahead, zero behind, only the two roman files changed. Updated main with force=false and an expected head SHA.

GitHub Pages deployment run 48902184008 completed successfully for this commit. The public versions of both changed files matched the tested local SHA-256 hashes. Loaded the original public URL without test parameters, chose quality, clicked Start and launched to flight; no page exceptions, BGM started, debris visible.

Evidence: [measurements.json](measurements.json) (16 scenario/version cases; per-case median and p95), [regression.json](regression.json) (22 browser checks). Raw frame samples remain in the original local verification archive.
