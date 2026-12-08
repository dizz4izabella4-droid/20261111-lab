# とんとん格ゲー S（ドライブ）— 引き継ぎメモ

2026-12-05 に `crime-fight/` から分けた3本のうちの1本。**1対1の格闘ゲーム（S の対戦）**。今は派生の遊び方はない。面白くするための独自進化はしてよい（ほかの2本に合わせる必要はない）。

- 公開URL：`crime-fight/s/`
- 台帳の id：`crime-fight-s`
- 分ける前の記録（2026-12-04 まで）：`../HANDOFF.md`・`../DESIGN.md`。分けた時点の中身はここに書いてあるとおり。以後はこの作品のメモを正にする

## 担当の範囲（ここだけ直す）

| 直してよい | 中身 |
|---|---|
| `crime-fight/s/_src/` | 戦う仕組み（fighter.js・sf.js・game.js ほか）、CPU（cpu_s.js）、タイトル（head.html・screens.js・arcade.js）、レッスン（lesson.js）。組み立てると `crime-fight/s/index.html` |
| `crime-fight/s/manual.html` | この作品の説明書。遊び方・数値を変えたら同じコミットで直し、更新履歴の先頭に1行足す |
| `crime-fight/s/HANDOFF.md` | このメモ |

**直さない（共有・凍結）**：`crime-fight/assets/`・`crime-fight/tex/`（素材）、`crime-fight/_src/`・`crime-fight/index.html`（入口）、`crime-fight/g/`・`crime-fight/t/`（ほかの2本）、`data/works.json`。必要なら改修報告の「残っている問題」に書いて、push できる担当に頼む。

## 分けたときの形

- 戦い方は S に固定（`screens.js` で `MODE = 'S'`）。戦い方の選択欄（`#secModes`）は CSS で隠している。G・T の処理は**まだ中に残っている**（テストの一部が使う）。要らなければこの作品の中で消してよい（消したら `_src/tests/` も合わせる）
- ベルト・ダンジョンの読み込み（arcade.js）は消した。戦う仕組みの窓口 `window.CF_CORE` は残してある（使う物はない）
- 素材は1つ上を読む：`../assets/`（効果音・エフェクトの絵・BGM・見本の体・見本の技）、`../tex/`
- キャラは入口と共通：IndexedDB `crimeFight`、localStorage `crimeFight.pick.*`・`crimeFight.face.*`。**この名前は変えない**（入口・ほかの2本と共有）
- ランキング・設定（`crimeFight.ranking`・`crimeFight.crt` など）も今は3本で同じ名前。この作品だけのものにしたいときは、新しい名前 `crimeFightS.<項目>` を使う（古い名前は消さない）
- `index.html` には基本設計ブロック（IZ-GAME-BASE）が入っている。組み立て直しても引き継がれる

## キャラ：ルーク（2026-12-05）

利用者の依頼「S の見本キャラをルークに。外観はそのまま、フレームなどを準拠。技も足してよい」。元データは利用者の持ち込み `sf6_luke_data.json`（公式の技表＝`official` を正、Shoryu＝`community` を補い）。

- **技表**：`_src/src/sf.js`。`LK()`（通常技・必殺技）・`LJ()`（ジャンプ攻撃）・`SB()`（サンドブラスト）・`FK()`（フラッシュナックル）で、公式の 発生・持続・硬直・ヒット／ガード時有利・ダメージ・段・キャンセル欄・ゲージ をそのまま入れる。ダメージは ÷100（体力100の作り。表示の 100＝元の 10000、ダメージは小数2桁まで持つ）
- **距離**：Shoryu の range × `SF_K`（0.56＝ルークの身長を体格比 1.0 に）。歩き・ダッシュ・ジャンプ・投げ間合いも同じ係数（`fighter.js` の `SFM`）。攻撃判定の高さはデータにないのでオリジナル値
- **ダウン**：`sfHitResult`（sf.js）。KD の技は相手を浮かせ（`airF` フレームで着地）、起き上がって動けるまでを「当てた側の残り＋KD の値」にする（`kdLeft`・`SF_GETUP`=20）。ハードダウンは後ろ起き上がり不可
- **空中追撃**：Shoryu の juggle（開始／加算／上限）。浮いている相手には「技の上限 ≥ 相手の値」のときだけ当たる。上限のない通常技は当たらない
- **補正**：2段目100%・3段目から10%ずつ。始動補正（`st`）は2段目から、コンボ補正（`cs`）は当たったあとの技に足す。SA の最低保証（30／40／50%）、SA3 を必殺技からキャンセルすると即時10%。公開コンボ（2弱P×3→弱FK＝1170、5強P→中SB＝1400、5強P→強FK＝1800、2強P→中FK溜め→アベンジャー→ノーチェイサー＝2390）が合うことを `tests/luke.py` で確認
- **入力（モダン 4ボタン）**：方向＋弱・中・強で通常技（`SF_PICK`）。SP＝サンドブラスト、→SP＝弱アッパー、←SP＝中フラッシュナックル（押したままで溜め、溜めて18〜20Fで離すとジャスト）、↓SP＝アベンジャー（攻撃でノーチェイサー、↓攻撃でインパラー）。SP＋中＝OD（ドライブ2）、SP＋強＝SA（N＝1・←＝2・↓＝3、体力25%以下の SA3 は CA）。コマンド（236・214・623＋弱中強、236236＋攻撃＝SA1、214214＋攻撃＝SA2、236236＋SP＝SA3）でも出る（等倍。SP ボタンは0.8倍）。押したままの判定は `readHuman` の `h.held`
- **入れていないもの**：立ち強K（キャノンボール。ボタンが足りない）、起き上がり時のドライブリバーサル、ローハイド・ジャンプ強Pのバウンド（ダウンで代用）、SA1 の飛び道具属性、DDT の長い演出（全体70Fに短縮・有利は同じ）、モダンの「必殺技の強さ」は元ネタと違う（SP は固定の強さ）
- 攻撃判定の高さ：判定図（利用者の zip「sf6_luke_hitbox_reference_images」59枚。リポジトリに入れていない）から読んだ上下を `SF_YREF`・`SF_YREF_SP`・`SF_YREF_HOLD`（sf.js）に。前後の距離はデータの range のまま。立ち・しゃがみへの当たり方を変えないよう 5LP の下の端だけ広げた
- やられ判定の特徴（データの collision_observations）：技の `hurtW`（sf.js）→ `hurtBoxes`（game.js）。`headless`（頭が消える：上の端 0.80）・`retract`（前の端を後ろへ）・`extra`（技の前に手足の箱を足す）。フレーム番号は出したフレームを1。攻撃判定の距離はデータの range のまま（判定図の画像78枚はリンクだけで、こちらでは見ていない）
- 演出：技の `vfx`（出たとき）・`vfxHit`（当たったとき）・`vfxCharge`・`vfxTrail`・`vfxRun`・`vfxEach` → `Fighter.sfVfx`／`sfHitVfx`（sf.js）→ `FX.luke`（game.js）。参考図（利用者の zip、9枚：OD エアフラッシュナックル・CA・前後ステップ・ジャストパリィ2種・挑発3種）はリポジトリに入れていない。挑発は未実装
- 見本の名前は「ルーク」（`screens.js` の `SAMPLE_NAME`）。系統（赤・青・緑）は今までどおり倍率だけ（赤がデータどおり）
- 確認：`tests/luke.py`（技ごとの 発生・ヒット／ガード時有利・KD・溜め・派生・コンボのダメージ・投げ）

## 操作の種類と移動の形（2026-12-05）

- `game.js`：`CTRL`（'modern'／'classic'、localStorage `crimeFight.ctrl`）と `MOVE`（'stick'／'dpad'／'hitbox'、`crimeFight.move`）。タイトルの「操作」（#secCtrl）で選ぶ。`setCtrlClass()` が body に `ctrlC`・`mvDpad`・`mvHit` を付ける
- クラシックのボタンは入力のキー `c1`〜`c6`（弱中強P・弱中強K）。キーボード `KMAP_C`／2人は `KMAP2_C`、パッド `PADB_C`、画面は #bC1〜#bC6。同時押し `COMBO_C`（弱P＋弱K＝投げ、中P＋中K＝パリィ、強P＋強K＝インパクト）
- 人の入力だけクラシックになる（CPU・トレーニングの相手はいままでの形の入力のまま）。`sf.js` の `sfInputC` が c1〜c6 を「強さ btn＋種類 kind（P／K）」に読み替え、`sfPick`・`sfSpecial`・`sfSaCmd`・ターゲットコンボ（`tc` の 'MP'・'HP'・'2HP'）・派生・OD（同じ種類を3F以内に重ねる）がクラシックの決まりで動く。使ったボタンは `afterHuman` で消す（`h._cl`）
- 移動：十字キーは #pad を 8方向×45° で読む（つまみを隠して十字を表示）。ヒットボックスは #hbox（←↓→↑）で、←→同時＝ニュートラル、↑↓同時＝↑
- 確認：`tests/ctrl.py`（クラシックの技・コマンド・同時押し・ヒットボックス・十字キー）

## 基本の攻防の強化（2026-12-08）

利用者の依頼「スト6の面白さに簡単に触れられる作品に。基礎部分を大幅に強化」。改修前に CPU 同士で6ラウンド回して数えたら、ガード約1回／ラウンド・被弾約7回、コンボは1〜2発、ドライブラッシュ2回だった（CPU が T・G と共通の大ざっぱな頭脳）。

- **CPU（`_src/src/cpu_s.js`、新規）**：`cpuInput` が S のときは `cpuS(me, op, ai, dv)` を使う（T・G の `cpuInputRaw` は残してある）。考える順は ①投げられた・ダウン ②相手のインパクト（見てから返す）③跳び込み（着地までを先読みして 2強P／弱アッパー。落とすと決めたらその場で待つ）④相手の技の硬直（届く技でいちばん痛い反撃 `S_PUN`。ガードした技は見てすぐ、空振りは見てから）⑤自分の技が当たった（`sRoute`：ルークの実戦コンボ。2中K→ラッシュ→5強P→強FK→SA3 など。ガードされたら止めるか、ラッシュで攻め続ける）⑥ラッシュ中 ⑦有利なとき（`readPlan` の読みで 投げ／シミー／暴れ潰し）・起き攻め ⑧相手の技の出だし・飛び道具（届くならガード、中段は見てから立つ、パリィ・インパクトで抜ける）⑨差し合い（`sNeutral`：相手の技が届く約1.75m の外で前後に歩き、届いたら 2中K・5中P・5強P を置く）。
  - 難易度は `CPU_S`（やさしい・ふつう・つよい）の 反応フレーム・確率・使う仕組み。アーケードは段ごとの強さ、デモは `game.demoDv`（なければふつう）。CPU の入力はモダン（P 弱・HP 中・LK 強、必殺技は `inp.SP='fkH'` などの名前＝コマンド扱いで等倍）。
  - CPU 同士（ふつう・6ラウンド、両者の合計。ガード・被弾は状態に入った回数）：改修前 ガード14・被弾79・ラッシュ4・1ラウンド18〜43秒 → 改修後 ガード134・被弾66・ラッシュ19・PUNISH COUNTER 28・インパクト返しあり・1ラウンド33〜57秒。数字は乱数で毎回変わる。
- **アーマー（game.js の landHit）**：元ネタどおり、ドライブインパクトのアーマーが**相手のインパクトと飛び道具も受け止める**ようにした（以前は `!proj && !h.di` で除いていて、返しのインパクトが負けていた）。スーパーアーツ（`o.super`）とドライブリバーサル（`id==='rev'`）はアーマーを割る。飛び道具を受けたときは、受けた側だけ6F止まる（`atk.armFrz`、fighter.js の stepAttack）。インパクトでインパクトを受けたら「インパクト返し」の帯と `st.diBack`。
- **止まる時間**：S は `HIT_STOP_S`／`GUARD_STOP_S`（弱9・中11・強13・必殺12・SA20、ガードも同じ。SA のガードは16）。段（`hitTier`）は S ならボタンの強さ（技の id の末尾 LP〜HK、ターゲットコンボはその段のボタン。インパクト・リバーサルは強）。COUNTER +3・PUNISH +6 は今までどおり。
- **レッスン（`_src/src/lesson.js`、新規）**：タイトルの「レッスン」（`#tLesson`）。トレーニングの上で動く。課題は `LS`（ガード・対空・インパクト返し・パリィ・ドライブラッシュ・パニッシュカウンター・投げ・投げ抜け・スーパーアーツ）。相手の動きは `lessonDummy`（`dummyInput` の先頭で横取り）、数えるのは `lessonTick`（`step` のトレーニング分岐から）。説明のカード `#lsCard`（出ている間は `game.mode='lessonCard'` で止める）、上の帯 `#lsBar`。クリアした課題は localStorage `crimeFightS.lesson`（この作品だけの名前）。画面に元ネタの作品名は出さない。
- 確認：`tests/basics.py`（アーマー3・止まる時間5・CPU（つよい）4・難易度の差1・レッスン9＋おわり＝23項目。CPU は回数で見る）。

## 組み立てと確認

```
python3 crime-fight/s/_src/build.py          # crime-fight/s/index.html を作る
# リポジトリ直下で python3 -m http.server 8765 を立ててから（THREE_DIR は three r128 の node_modules/three/）
THREE_DIR=... python3 crime-fight/s/_src/tests/sf6sys.py  # S の戦うシステム（ルークにして PASS 34）
THREE_DIR=... python3 crime-fight/s/_src/tests/frames.py  # S の技のフレーム・判定・移動（ルークにして PASS 59）
THREE_DIR=... python3 crime-fight/s/_src/tests/luke.py   # ルークのデータどおりか（PASS 99）
THREE_DIR=... python3 crime-fight/s/_src/tests/ctrl.py   # クラシック操作・十字キー・ヒットボックス（PASS 27）
THREE_DIR=... python3 crime-fight/s/_src/tests/basics.py # 基本の攻防・CPU・レッスン（PASS 23。CPU は乱数なので、まれに回数が足りず FAIL することがある）
```
- `_src/tests/` のほかのテストは分ける前からの物。動かない物があるのは分ける前から（`../HANDOFF.md` の「基本の攻防の改良」）


## ゲーム映像が消える不具合（2026-12-05）

- `screens.js`：自動画質調整（`perfTick`）を描画前に実行する。`PIX.setLevel` はキャンバスをリサイズして既存の映像を消すため、描画後に呼ぶとそのフレームが真っ黒になっていた。外部モードへ描画を任せる分岐も同じ順序にした。
- 対面表示の `resizeFace`：縦横比を求める前に高さを既存の下限 80px に収める。高さ 451px 未満の画面では計算が負になり、縮小処理を通らず、レンダーターゲットが負またはゼロの高さになっていた。
- 同じ原因を持つ S・G・T の3本へ適用。入口・共有素材・キャラ保存・技の数値は変更していない。
- 回帰テスト：`crime-fight/tests/render.cjs`。ヘッドレス Chrome・WebKit の実際の WebGL 出力を読み、画質の上下・外部モードへの描画委譲・対面表示の縦横切り替えを確認（各ブラウザとも3本合計 PASS 42 / FAIL 0）。修正前の公開版では同じテストが FAIL 33。外部モードの確認は描画用の代役を使い、ベルト・ダンジョン本体の進行をテストするものではない。実機 Safari・iPhone・Android は未確認。

```
THREE_DIR=... PLAYWRIGHT_MODULE=... CHROME=... node crime-fight/tests/render.cjs
```

`PLAYWRIGHT_MODULE` は Playwright のモジュールパス（通常の `node_modules` に入っていれば省略可）、`CHROME` は Chrome の実行ファイル（Mac の標準位置なら省略可）。サーバーはテストが自動で起動する。

Safari と同系統の WebKit で確認するときは `CF_BROWSER=webkit` を付ける（Playwright の WebKit がインストールされている環境）。
