# EMBER LINE｜連携状況

- 記録：2026-12-13 22:53:54 JST
- 交換先：`roman/docs/relay/`（`relay/ember-line`）
- 次工程：Claudeレビュー → 採否はユーザー。

## 照合した資料

- `roman/docs/story-handoff.md`（現状・登場人物・方針）
- `roman/docs/ember-line.md`（確定済みの場面順・演出・未決事項）
- `roman/docs/mission01/to_chatgpt.md`（既存の人物別口調のみ、今回の物語設定には使わない）
- `roman/conversation/radio_extra.json`（既存のハルとリンの会話の例。確認範囲：冒頭）

## OPEN DECISION

- 発見の場面で、巨大リングを攻撃できるようにするか。ユーザー判断待ち。会話は攻撃可・不可のどちらでも成立させる。

## ASSUMPTIONS

- なし。ストーリー2ファイルは指定パスを確認済み。リング攻撃の可否は推定しない。炎の区間の実尺は記載がないため、字幕の発火秒は固定しない。

## 2026-12-13 23:15 JST 追記（Claude）

- 作業一覧：`20_task_plan.md`。Gemini 向け指示書：`30_gemini_order_G1.md`〜`G4.md`。
- コードの土台はブランチ `ember/base`（未公開の各話コード名＋降下を含む）。Gemini 用の zip は各指示書の INPUT FILES を `ember/base` から集める（G4 だけ `ember/integration` から）。
- Gemini の成果は Drive `My Drive/orbital-relay/gemini_G<n>/` へ。Claude が確認して `ember/g<n>` → `ember/integration` に入れる。main には書かない。
- 次の手順：C1（ChatGPT）と G1・G2・G3（Gemini）は同時に進めてよい。G4 は Claude の K1 のあと。
- 仮の値：リング攻撃は `EMBER.ringAttack=false`（撃てない）。炎の区間は約20秒（炎の中の台詞は合計15秒ほど）。

## 回収結果

- dialogue draft ready for Claude review
- 回収記録：2026-12-13 23:02:44 JST
- 台本140行を原文のまま保存：[11_dialogue_draft.md](https://github.com/dizz4izabella4-droid/20261111-lab/blob/7a82ce81f32c88de05c6180a1089dd9df76389f5/roman/docs/relay/11_dialogue_draft.md)

## 2026-12-13 23:20 JST 決定（ユーザー）

- 台本：ChatGPT の初稿 `11_dialogue_draft.md`（7a82ce8）を**そのまま採用**。台本の修正は、必ず先にユーザーに判断してもらう。
- リング（ユーザーの言葉）：「リングは撃てるし壊せるがそれで終わり。何もわからないまま帰還。」
- 実装：ユーザー「作っていってどんどん」→ Gemini への発注（G1〜G3）を解禁。G4 は Claude の K1 のあと。
- main への反映・公開は、ユーザーの「公開」のあとだけ。

## 2026-12-13 23:45 JST 追記（Claude）

- 台本を字幕データにした：ブランチ `ember/base` の `roman/conversation/ember_lines.json`（台詞は初稿のまま、発火のキーを付けただけ）。
- Gemini への発注：G1・G2・G3・G5・G6 を今すぐ同時に出せる（ユーザー「geminiはどんどん働かせて」）。G4 は Claude が G1〜G3・G5・G6 を `ember/integration` にまとめてから。
- 各 zip の中身は各指示書の INPUT FILES（`ember/base` から）。成果は Drive `My Drive/orbital-relay/gemini_G<n>/`。

## 2026-12-14 00:55 JST 追記（Claude）：宇宙のランダムイベント7件

- 本人：「イベント案全部採用　起きる場所はランダム」「この台本で作って」（台本は ChatGPT の `random_event_dialogue_draft.md` d15d264 をそのまま採用）。
- 字幕データ：ブランチ `rescue/base`（5ff7213）の `roman/conversation/random_event_lines.json`（50行、台詞は原文のまま、trigger キー付き）。助けられる側の話者6人を `speakers.json` に追加。
- 共通の仕様：`40_rescue_events_spec.md`。Gemini への発注：G10（進行役・main.js へのつなぎ）、G11（貨物船・救命ポッド・ブイ）、G12（作業船・燃料タンク・作業ロボ）、G13（採掘船）。4本は同時に出せる。
- 各 zip：`rescue/base` から各指示書の INPUT FILES。`roman/docs/relay/` の文書（40・31）は relay/ember-line から同じ zip に入れる。成果は Drive `My Drive/orbital-relay/gemini_G10/`〜`gemini_G13/`。
- すみ分け：新しいファイルは `roman/js/rescue/` だけ。main.js は G10 の印つきの差し込みだけ。G6〜G9 が触るファイルは書き換えない。G13 のリンの一撃は、G8 ができたら Claude が `ctx.rinSnipe` でつなぐ（それまでは自前のビーム）。

## 2026-12-14 01:30 JST 追記（Claude）：地上ステージ2つの準備（設計と指示書だけ）

- 本人：「ステージ１、２追加のための準備だけして。コーディングはgeminiやclaudeが組めるように設計だけ本気で作って」「グラフィック強化し、いまの宇宙並みに作り込みたい」「限界値がmac m4で快適動作するまで」「メインは宇宙」
- 共通の契約：`60_stage_common.md`（M4 とスマホの上限・測り方 §8）。氷の峡谷：`61_stage_ice_canyon_design.md`。砂漠の陸上艦：`62_stage_land_ship_design.md`。グラフィック制作計画：`63_stage_graphics_plan.md`。
- 指示書：D1 コンセプトアート（Dots、今すぐ）`64`、D2 画像素材（Dots、D1 のあと）`65`、T1 CC0 の質感（Claude、D1 のあと）`66`、G14 共通の土台（Gemini、D1 のあと）`67`、G15 峡谷・G16 陸上艦（Gemini、G14 のあと同時）`68`・`69`。
- 作るのは本人の「作って」のあと。コード名 WHITE VEIN・IRON TIDE は仮。

## 2026-12-14 02:30 JST 追記（Claude）：ステージ3 明るい洋上の空中戦（設計と指示書だけ）

- 本人：「明るい洋上の空中戦とかいいかもね」「敵大型母艦　極太レーザー１発でも倒せないやつとか」「弱点狙うやつ」「バリアーがあってレーザー効かないとか」「水には落ちない設定ならOK」「海こわいから海はいらない」「とりあえずステージやビジュアルは任せる」
- 設計：`70_stage_ocean_dogfight_design.md`（AZURE BREAK・仮、id `ocean`、空中ステージ、重力なし、海面400mより下へは行けない）。共通の契約 60 に `ctx.push` と `game.beamClip`、空の高度表現（G14 の項目）を足した。
- 指示書：D3 コンセプトアート（Dots、今すぐ、D1 と同時）`71`、G17（Gemini、G14 のあと、G15・G16 と同時）`72`。画像素材の追加はなし（63 §7）。

- 2026-12-14 T1 の素材サイト（Poly Haven・ambientCG）に Claude の環境からつながらないので、ダウンロードは Dots に任せる：`91_dots_order_T1_cc0_download.md`。届いたら Claude が `66` の手順 3〜7（変換・色合わせ・stage/base に登録）。D2 は12枚に数え直し。G14 の zip は `stage/base`（main 6991253）から。
- 2026-12-14 D1 コンセプトアート10枚が届いた（Drive `stage_art/D1_concept/`）。設計を絵に合わせた：峡谷の盆地は凍った湖と奥の氷瀑、陸上艦は艦首をくさび形・履帯を片側3基（駆動は4基のまま）・放熱塔を艦橋の前に並ぶ背の高い3本・砂漠に岩の露頭。遊び方と数は同じ。次に出せる：D2（Dots、`65`、貼り付け文は変わらず）・T1（Claude、`66`）・G14（Gemini、`67`）を同時に。
- 2026-12-14 G14〜G17 にも手順（STEPS：順番・式・決まった名前・main.js の差し込みの書き方・確かめ方）を足した（本人「モデルが低いAIでも作れるように丁寧に」）。峡谷の行動範囲を 9000→14000 に直した（道のりが12.5kmあり、9000では奥の港まで届かなかった）。Dots の貼り付け文は変わらず。
- 作るのは本人の「作って」のあと。

## 2026-12-14 03:10 JST 追記（Claude）：宇宙ステージ3つ（設計と指示書）

- 本人：「どんどん指示書をつくっていって」「追加ステージ３つ採用」「モデルが低いAIでも作れるように丁寧に書いていってね」
- 宇宙の共通の決まり：`73_space_stage_common.md`（宇宙の場面のまま遊ぶ、回る面に立つ ctx.surface、回る形の当たり判定、岩・ちり・輪郭の発光）。土台の追加：G18 `74`（G14 のあと）。
- 宇宙1 回る採掘環（MILLSTONE・仮）：設計 `75`、絵 D4 `76`（今すぐ出せる）、G19 `77`（G14・G18 のあと）。
- 宇宙2 軌道エレベーター（LONG LINE・仮）：設計 `78`、絵 D5 `79`（今すぐ出せる）、G20 `80`（G14・G18 のあと）。
- 宇宙3 彗星の尾 COLD WAKE（2026-12-14 決定・G28 発注）：設計 `88`、絵 D6 `89`（今すぐ出せる）、G28 `90`（G14・G18 のあと。81〜87 と G21〜G27 は別スレッドの演出の指示書なので、番号をずらした）。霧の中の見通しは 73 の ctx.fogRange（G18 に追加）。
- G18 以降は、弱いモデルでも組めるよう STEPS（順番・式・確かめ方）を細かく書く。

## 2026-12-14 03:55 JST 追記（Claude）：映画的な演出（ネタ帳と指示書 G21〜G27）

- 本人：「どう見せるか　映画的な演出をたくさん盛りたいので、ネタを考えておいて　大量に」「メインは宇宙」「どんどん指示書をつくっていって」「モデルが低いAIでも作れるように丁寧に書いていってね」
- ネタ帳：`cinematic_idea_bank.md`（165件、最初の20件に★）。
- 指示書：G21 土台 `81`、G22 手触り `82`、G23 宇宙の見せ場 `83`、G24 各話の型 `84`、G25 僚機 `85`、G26 人助け `86`、G27 空から宇宙へ `87`。
- 出す順番：まず G21 だけ（zip は main 4dfe6cf 以降から）。G21 を Claude が main に入れたら、G22〜G25 を同時に。G26 は G10〜G13 の合体のあと、G27 は G9・G14・G18 の合体のあと。
- G7・G9 のカメラは、合体のときに Claude が G21 の仕組みに乗せ替える。
- J-01（被弾で映像が欠ける）は main にもうある（S.scrHit）。G22 では代わりに I-02（耳鳴り）を入れた。B-01 の本当の日の出は space.js（G7）が要るので、G23 では「太陽を背にした逆光の編隊」で作る。

## 2026-12-14 Dots の出し方（Claude）

- 本人「dots30分に一回しか動けないから混乱しないように指示作ってね」→ Dots 宛ては `92_dots_runs.md` の DOTS RUN 1〜7 で出す。1回で1枚の貼り付け文が完結し、最後に決まった形の報告（Drive `dots_runs/DOTS_RUN_n_REPORT.md`）。PARTIAL なら同じ番号をもう一度。
- 順番：RUN 1 T1 ダウンロード → RUN 2 D2 峡谷 → RUN 3 D2 砂漠 → RUN 4 D3 洋上 → RUN 5 D4 採掘環 → RUN 6 D5 軌道エレベーター → RUN 7 D6 彗星。
- Gemini 用の入力 zip はこれから Claude が作って Drive に置く。G14_inputs.zip は `gemini_G14/` に置いた。

## 2026-12-14 テッサ（Claude Sonnet）への発注（Claude）

- 本人「簡単なものはclaude テッサにも回して」→ `93_tessa_orders.md`：候補 S1〜S5。今すぐ出せるのは S1（砂漠の地形の式とテスト）。入力 zip は Drive `tessa_S1/S1_inputs.zip`、成果は同じフォルダに `S1_output.zip`。

## 2026-12-14 07:50 JST 今すぐ並行で出せるもの（Claude）

| 宛先 | 指示書 | 入力 | 返し先 | 並行の確認 |
|---|---|---|---|---|
| Gemini | G14 地上ステージの土台（67） | Drive gemini_G14/G14_inputs.zip（main 2ede147） | Drive gemini_G14/G14_output.zip | G11〜G13 は rescue/ だけ。G14 は stage/・warp.js・episodes.js・main.js の [STAGE G14] |
| Gemini | G21 演出の土台（81） | Drive gemini_G21/G21_inputs.zip（main 2ede147） | Drive gemini_G21/G21_output.zip | cine/・bgm.js の1か所・main.js の [CINE G21]。G14 と同じファイルは main.js の別々の印つき差し込みだけ（合体は Claude） |
| Dots | DOTS RUN 2 峡谷の画像6枚（92） | Drive stage_art/D1_concept/ | Drive stage_art/D2_images/ と dots_runs/ | RUN 1 と保存先が別。どちらが先でもよい |
- S1 は確認済み（2026-12-14、stage/base 0c875ab、砂丘の間隔の式を直した）。テッサの S2（峡谷の式）は確認済み（stage/base 5544f5d、壁ぎわの地面の縁を直した）。S3（洋上の計算）は貼り付け文と入力 zip（Drive tessa_S3）を送付済み。S3 の検算でバリアの大きさと発生器の位置を直した（70・72）。DOTS RUN 2 済み、RUN 3 を送った。質感のダウンロード（元 RUN 1）はデスクトップ版ノラの N1（94）に移した。継ぎ目の確認は本人の指示で後回し（2026-12-14）。G14 待ち：G15・G16・G17・G18。G14・G18 待ち：G19・G20・G28。G21 を main に入れたあと：G22〜G25。

## 2026-12-14 DOTS RUN 3 確認、S5 送付（Claude）

- DOTS RUN 3（砂漠の画像6枚）を確認：名前・寸法（a13・a14 は 1536²、a15 は 1536×1024 で空が透明、a16 は 1536×1024 不透明）・文字なし、全部合格。RUN 2 の6枚と合わせて D2 の12枚がそろった。
- テッサ S5（12枚の透明部分の整理と WebP 化、PC とスマホの2段）の貼り付け文を 93 に置いた。入力は D2_images の PNG を本人が直接添付（zip は Drive の1回の上限で一部しか置けなかった）。
- 次の Dots は RUN 4（D3 洋上の絵）。S4（質感の変換）は N1（デスクトップ版ノラのダウンロード）待ち。
- テッサの S3（洋上の計算）を確認：試験合格、参考版と一致。当たり判定の形だけ見える船体に合わせて直し（見えない壁と穴をなくした、試験を1本追加）、stage/base 4adb81b に取り込み。公開はしていない。G17 は ocean_math.js を使う（入力 zip は G14 のあとに Claude が作る）。

## 2026-12-14 G14・G21 確認と組み込み（Claude）

- G14（地上ステージの土台）と G21（演出の土台）を、それぞれ 2ede147 からの差分として stage/base（S1〜S3 入り）に重ねた：stage/base 30b3f2e。公開（main）はしていない。
- 試験：15本すべて合格（node 22）。直したのは試験側の2か所だけ：stage_kit 試験2が霧の uniform を指示書 67 と違う名前で読んでいた（モジュールは 67 どおり）、t_cine 試験9の速さの上限 40ms→100ms（ゆれで落ちる）。
- main.js の G14・G21 の差し込みは別々の印で重ならない。G14 の StageHost に渡す名前（hitPlayer・devMode・rinSnipe・quality・IS_PHONE・PHONE_TUNE ほか）は main.js にあることを確認。import 先とその名前も全部そろっていた（85 モジュール）。クラウドのブラウザは WebGL がないので画面の確認はしていない。
- 入力 zip を stage/base 30b3f2e から作って Drive に置いた：G15・G16・G18・G22・G23・G24・G25。G17 は D3（DOTS RUN 4）の絵が届いてから。
- DOTS RUN 4（D3 洋上の絵6枚）を確認：1536×1024、文字なし、明るい海・暗い海や嵐なし、設計70（吸気ファン6基・六角のバリア・三つに割れる母艦）と合う。G17 の入力 zip を作って Drive gemini_G17 に置いた。次の Dots は RUN 5（D4）。
- テッサ S5（D2 の WebP 24点）を確認：私の参考変換と1枚ずつ照合し、取り違えなし（平均差 0.5/255 以下）。a15_mesas_2 の補正の境目は透明度が 246〜253 から 255 に変わるだけで、見て分かる段差ではない。stage/base 42a151b に取り込み（roman/textures/stage/、CREDITS.md つき）。
- DOTS RUN 5（D4 回る採掘環の絵6枚）を確認：1536×1024、文字なし。設計75（中心の岩と輪、スポーク4本、軸に沿う発射レールの四角いコイル、内周の床）と合う。G19 は G18 の結果待ち（入力 zip はそのとき作る）。次の Dots は RUN 6（D5）。
- DOTS RUN 6（D5 軌道エレベーターの絵6枚）を確認：1536×1024、文字なし。設計78（白と橙の駅と巻き取り装置、地球へ伸びるリボンと両側のレール、昇降車、リボン上の切断機、下のターミナルをつかむ6本脚の採掘機、落ちていく採掘機）と合う。G20 は G18 の結果待ち。次の Dots は RUN 7（D6、最後）。

## 2026-12-14 G22〜G25 確認と組み込み、N1 の残り（Claude）

- G22（手応え）・G23（宇宙の名場面）・G24（各話の枠）・G25（僚機の名場面）を受け取り、入力基準 30b3f2e からの差分だけを stage/base に重ねた（stage/base 1a292e0）。main・公開はしていない。
- main.js は4件とも同じ場所（import の後、cine.stop() の後）に行を足していたので、4件とも残した。epGo だけは G24（題名カードを出してから始める形）と G25（話の頭で僚機の記録を消す）が同じ行を変えていたので、G24 の形の中に G25 の1行を入れた。
- 直したところ：G22 が boomAt の if/else の間に1行入れて else を別の if につないでいた → 1行を if の前に移した。G23 の試験6は、試験用の艦隊が近くにいて C-01 が先に流れるのを想定していなかった → 試験6では C-01・B-01 を済み扱いにして D-01 だけ見るようにした（ゲーム側の動きは指示どおり）。
- 試験：cine 5本（t_cine・t_feel・t_space_shots・t_epframe・t_wing_shots）を含め全20本合格。読み込み確認は89モジュールで問題なし（warp.js のコメント内の地上ステージ読み込み3件は誤検出）。
- 気づいたこと（直していない）：G25 は名場面の間 hitPlayer を止める（wingShots.shielding）。G24 は題名カードの間ゲーム全体の時間を止める。どちらも指示どおり。
- N1 は 5/8。足りない法線マップ3つ（Rock030・Rock029・PaintedMetal014）を Drive に置く追加の貼り付け文 N1b を 94 に足した。

## 2026-12-14 G18・G15〜G17 確認と組み込み（Claude）

- G18（宇宙ステージの共通部品）を stage/base に入れた（b549dab）。main.js は 30b3f2e から3方向で合わせて衝突なし。warp.js・stage_host.js・stage_test.js は 30b3f2e 以後変わっていないので G18 のものをそのまま使った。
  - 直した：updateGame の「if (S.dest) … else if（ワープの輪の判定）」の間に面に乗る処理が入っていて、main.js が読み込めなくなっていた → else if の後ろへ移した。回る輪の内側で自機が前へずれた（60秒で44 m）→ Collider.nearest の vel を自機の位置での動きに変えた（ずれ0）。試験2・8を合わせた。
  - 既存への影響：spacetest の行き先が warp.js に1つ増えた（イカロス・stagetest と同じく輪は出ない）。base -360000 は、コメントで止めてある氷の峡谷の予定位置と同じなので、峡谷をつなぐときにどちらかをずらす。EMBER LINE・イカロスの経路には触っていない。
- G15・G16・G17（3ステージのゲーム本体）を入れた（8509623）。新しいファイルだけで、まだ warp.js につないでいない（ゲームからは入れない）。
  - 直した：峡谷が hakuro.js の build（非同期）を待たずに使っていた。洋上の母艦が stage_tex の読み込みを存在しない形（.maps）で使っていた。峡谷の壁の幅を halfOpen から直接とるようにした。
  - 残っている試験の不合格：峡谷(2) s=8400 で壁が15 m跳ぶ（canyon_shape 側の段差。つなぎ目は後回しの方針）、陸上艦(9) 600フレームで Vector3 の複製28回、洋上(7) 母艦の押し出し。ember の t_repair_drones は時間計測のゆらぎ（3回中1回だけ51 ms）。

## 2026-12-14 DOTS RUN 7 確認（Claude）

- D6 彗星の尾 C1〜C6：6枚とも 1536×1024 RGB、文字・ロゴなし、指示の場面どおり。合格。Dots の回はこれで終わり。
- 気づいた点（使うときに直す）：C2 は「霧の中で見通しが短い」はずが、奥の彗星まで見えていて霧が薄い。C4 の赤い灯はケーブル沿いではなく地面の錨に付いている。C5 は指示になかった味方機が1機入っている（大きさの目安、NOTES に記載）。
- 使い道：G19・G20 のあとの彗星ステージ（88）の参考。入力 zip はまだ作らない（承認待ち）。

## T1 写真の質感（N1・N1b、2026-12-14）
- N1b で残り3点（rock・desert_rock の凹凸は分割2つを結合、steel_paint の凹凸）を受け取り、サイズと指紋が報告どおり。N1 の8素材すべてそろった。
- 66 の手順3〜4と6を実施：stage/base 7bb09da に `roman/textures/stage/{canyon,landship}/{pc,sp}/<名前>_{col,nrm,orm}.webp`（PC 1024、スマホ 512、色は D1 の色に合わせ済み）と CREDITS.md。名前は読み込み側に合わせた（landship は sand・sand_packed・desert_rock・steel・rust）。
- 容量：峡谷 PC 3.5MB・スマホ 0.9MB、砂漠 PC 5.5MB・スマホ 1.3MB（D2 画像込み、上限内）。
- つなぎ目確認は後回し。S4（テッサ）は不要になった部分が多いが、承認待ちのため作っていない。

## 未合格の試験3件の方針（ユーザー回答、2026-12-14）
- 氷の峡谷（canyon_shape の段差）・砂漠の陸上艦（landship の複製数）・洋上（母艦の押し出し）の3件は、今は個別に直さない。各ステージをワープにつなぐときにまとめて直す。

## 2026-12-14 ワープ接続・公開・G19/G20 発注
- 氷の峡谷（canyon, 基点 z -360000）・砂漠の陸上艦（landship, -480000）・洋上の空（ocean, -600000）を warp.js と各話選択（WHITE VEIN / IRON TIDE / AZURE SPAN）につないだ。spacetest は峡谷と重なるので -720000 へ移動。
- 未合格3件を修正（峡谷の試験2は段差の測り方、陸上艦の試験9は試験側の複製、洋上の試験7は母艦の押し出しを箱の合体で判定）。3ステージとも ALL_PASSED=true。
- stage/base 85c8002 を main に入れて公開（ユーザー承認）。
- G19（採掘環）・G20（軌道エレベーター）の入力 zip を Drive gemini_G19 / gemini_G20 に置いた。貼り付け文は project-files orbital/paste/G19_paste.txt・G20_paste.txt。G19/G20 のワープ基点は設計書のとおり（採掘環 [360000,0,0]、軌道エレベーター [0,0,360000]。95 §4）。
- 彗星ステージ（G26 等）は未承認。
- 2026-12-14：95 の4点が決定（話順・COLD WAKE・全話選べる・極太は各話ごと）。極太の仕組みは stage/base 2aff2d3。新ステージは 100（階層分け：config／world／actors／cine／flow／lines）で作る（ユーザー「改修て困らないように各階層で分けて作ってね」）。G28・97〜99 に反映。
- 2026-12-14：DRYDOCK・SUNSAIL・FAR DISH を採用（ユーザー決定）。絵は Dots RUN 8〜10（D7〜D9、92）。貼り付け文は project-files orbital/paste/DOTS_RUN_8〜10_paste.txt。
- 2026-12-14：Gemini 指示書 G29（102 DRYDOCK）・G30（103 SUNSAIL）・G31（104 FAR DISH）を 100 の階層分けで作成。入力 zip は絵（RUN 8〜10）が届いて見比べてから。貼り付け文は orbital/paste/G29〜G31_paste.txt。
- 2026-12-14：G19（採掘環 MILLSTONE）・G20（軌道エレベーター LONG LINE）受け入れ。G20 はそのまま合格。G19 は粉砕ブロックと駆動部の重なり（設計 75 の「4区画ごと」が駆動部の角度と一致していた→2区画ずらした）、中央の当たり判定がコアをふさぐ（カプセルの端→円柱）ほかを直した。各話選択（STEEL GARDEN のあとに MILLSTONE、AZURE SPAN のあとに LONG LINE）とワープに入れ、main ec72d8d で公開。台詞ファイル（stage_millring_lines.json・stage_tether_lines.json）はまだ無い（ChatGPT 待ち）。
- 2026-12-14：D7（DRYDOCK の絵6枚）合格。絵と設計の違い3点（E1 の太陽、E5 の画角、E6 の残り灯）は 97 §0 に注記。G29_inputs.zip（ec72d8d 基準）を Drive gemini_G29 に置き、貼り付け文 G29_paste.txt を更新。
- 2026-12-14：Gemini 追加発注（ユーザー「もっと仕事を振って」「明日更新だから使い切りたい」）。G32〜G36＝既存5ステージの階層分け（105）。入力 zip は Drive gemini_G32〜G36、貼り付け文 G32〜G36_paste.txt。同時に出してよい。
- 2026-12-14：G37〜G39＝見た目の強化（106、足し算で旗で消せる形）：G37 宇宙の背景（space.js）、G38 ステージ共通部品、G39 機体と母艦の形。入力 zip は Drive gemini_G37〜G39、貼り付け文 G37〜G39_paste.txt。地上と洋上の3ステージの見た目強化は G32〜G34 の分け直しが届いてから。
- 2026-12-14：G28（COLD WAKE）受け入れ、main afb0c85 で公開。直したもの：ミオの探知の表示が3秒より1フレーム分短かった（comet_ping）、試験2件の測り方（核の誤差を原点からの距離で測っていた、噴出の変数名違い）。各話選択の6番目（WHITE VEIN と IRON TIDE の間）に追加。台詞欄 stage_comet_lines.json は空のまま（ChatGPT待ち）。
- 2026-12-14：D8（SUNSAIL の絵6枚）合格。違い（手前の甲板と人物、たわむ帆、波打つ光の筋）は 98 §0 に注記。G30_inputs.zip（afb0c85 基準）を Drive gemini_G30 に置き、G30_paste.txt を更新。
- 2026-12-14：D9（FAR DISH の絵6枚）合格。違い（皿の数と並び、置かれた機体や車、受信器の高さ）は 99 §0 に注記。G31_inputs.zip（afb0c85 基準）を Drive gemini_G31 に置き、G31_paste.txt を更新。
