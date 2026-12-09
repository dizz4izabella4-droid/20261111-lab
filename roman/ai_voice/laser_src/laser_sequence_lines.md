# ORBITAL LANCER 発射シークエンスの台詞（声の依頼用）

## 作り方（共通）
- 形式：mp3。前後の無音を詰め、音量は既存の ai_voice・wingman_voice とそろえる（`ai_voice/build_ai_voice.py` の `prep` と同じ：RMS −20dBFS、ピーク −1dBFS 以内）。
- 置き場所：表の「ファイル」（`roman/` からのパス）。
- 声：
  - 機体AI（ミオ）＝Kokoro `af_bella` 70％＋`jf_alpha` 30％、英語（en-us）。速度0.95（「撃てます」だけ0.8）。
  - 春（L2）＝`af_heart`（wingman_voice と同じ）。
  - 凛（L3）＝`af_bella`、速度1.08（wingman_voice と同じ）。
  - 艦長（CTRL）＝未定。案：`bm_george`、速度0.95（声の聞き比べページの暫定値）。
- 機体AIの読み上げ（1〜10・中止・発射・照射完了）は、感情を入れずに淡々と機械らしく読む。「撃てます」だけは人の声らしく、少しためてから。

## 機体AI（ミオ）：発射シークエンス
この順に、1つ言い終えるごとに次へ進む（ため時間は台詞の長さで決まる）。

| 順 | ファイル | 英語（声） | 日本語（字幕） | 速度 |
|---|---|---|---|---|
| 1 | `ai_voice/seq/seq_start_a.mp3` | Firing sequence, initiated. | 発射シークエンス、開始。 | 0.95 |
| 1 | `ai_voice/seq/seq_start_b.mp3` | Firing stance. Thrusters, locked. | 照射体制。スラスター、固定。 | 0.95 |
| 2 | `ai_voice/seq/seq_generator.mp3` | Main generator, linked. | 主動力、直結。 | 0.95 |
| 3 | `ai_voice/seq/seq_safety.mp3` | Safety, released. | 安全装置、解除。 | 0.95 |
| 4 | `ai_voice/seq/seq_charge.mp3` | Capacitor charge, commencing. | 充填、開始。 | 0.95 |
| 5 | `ai_voice/seq/seq_fifty.mp3` | Output, fifty percent. | 出力、50パーセント。 | 0.95 |
| 6 | `ai_voice/seq/seq_convergence.mp3` | Beam convergence, calculating. | 収束演算、実行。 | 0.95 |
| 7 | `ai_voice/seq/seq_solution.mp3` | Firing solution, confirmed. | 射撃諸元、確定。 | 0.95 |
| 8 | `ai_voice/seq/seq_lock.mp3` | Target, locked. | 照準、固定。 | 0.95 |
| 9 | `ai_voice/seq/seq_count.mp3` | Seventy. Eighty. Ninety. | 70。80。90。 | 0.95 |
| 10 | `ai_voice/seq/seq_full.mp3` | Output, one hundred percent. | 出力、100パーセント。 | 0.95 |
| 11 | `ai_voice/seq/seq_ready.mp3` | Ready to fire. | 撃てます。 | **0.8** |

1 は a・b の2本を作る（毎回どちらか）。

| 場面 | ファイル | 英語（声） | 日本語（字幕） |
|---|---|---|---|
| 中止（途中で離した。毎回どちらか） | `ai_voice/seq/seq_abort_a.mp3` | Sequence, aborted. | シークエンス、中断。 |
| 中止 | `ai_voice/seq/seq_abort_b.mp3` | Charge lost. Resetting. | 充填喪失。初期化。 |
| 発射の瞬間 | `ai_voice/seq/seq_fire.mp3` | Fire! | 発射！ |
| 照射が終わったとき | `ai_voice/seq/seq_after.mp3` | Beam discharge complete. Cooling. | 照射完了。冷却します。 |

## 僚機・艦長：照射体制に入ったとき（12組から毎回どれか）
春（L2）は陽気、凛（L3）は淡々、艦長は短く厳格に。1組の中は上から順に話す。

| 組 | ファイル | 話者 | 英語（声） | 日本語（字幕） |
|---|---|---|---|---|
| a | `conversation/audio/CTRL/laser_clear_a_0.mp3` | CTRL | All units, clear the firing line. | 全機、射線を空けろ。 |
| a | `conversation/audio/L2/laser_clear_a_1.mp3` | L2 | Copy! Moving, moving! | 了解！ どくどく！ |
| b | `conversation/audio/L2/laser_clear_b_0.mp3` | L2 | Whoa, Leader's charging! Out of the way! | うわ、隊長がためてる！ どいてどいて！ |
| b | `conversation/audio/L3/laser_clear_b_1.mp3` | L3 | Clearing the line of fire. | 射線から退避します。 |
| c | `conversation/audio/L3/laser_clear_c_0.mp3` | L3 | Lead is charging. Breaking right. | 隊長がチャージ中。右へ離脱します。 |
| c | `conversation/audio/L2/laser_clear_c_1.mp3` | L2 | Then I'm going left! | じゃあ私は左！ |
| d | `conversation/audio/CTRL/laser_clear_d_0.mp3` | CTRL | Lancer One is committing. Give Lead some room. | ランサー1が撃つ。場所を空けてやれ。 |
| d | `conversation/audio/L3/laser_clear_d_1.mp3` | L3 | Understood. Clear. | 了解。退避完了。 |
| e | `conversation/audio/L2/laser_clear_e_0.mp3` | L2 | Here it comes... the big one! | 来るよ……でっかいのが！ |
| e | `conversation/audio/L3/laser_clear_e_1.mp3` | L3 | Two, watch your spacing. | 2番、間隔を見て。 |
| f | `conversation/audio/L3/laser_clear_f_0.mp3` | L3 | No friendlies on the firing line. Confirmed. | 射線上に味方なし。確認しました。 |
| g | `conversation/audio/L2/laser_clear_g_0.mp3` | L2 | Hey, I'm still right there! | ちょっ、私まだそこにいるって！ |
| g | `conversation/audio/L3/laser_clear_g_1.mp3` | L3 | Then move, Two. Quickly. | 早く動いてください、2番。 |
| h | `conversation/audio/CTRL/laser_clear_h_0.mp3` | CTRL | Two, Three, get behind Lead. | ランサー2、ランサー3、隊長の後ろへ回れ。 |
| h | `conversation/audio/L2/laser_clear_h_1.mp3` | L2 | Okay! | はーい！ |
| h | `conversation/audio/L3/laser_clear_h_2.mp3` | L3 | Copy. | 了解。 |
| i | `conversation/audio/L2/laser_clear_i_0.mp3` | L2 | Leader's going all out! I can't miss this! | 隊長の本気だ……！ 見逃せない！ |
| i | `conversation/audio/L3/laser_clear_i_1.mp3` | L3 | Watch from a distance, please. | 見るなら、離れて見てください。 |
| j | `conversation/audio/L3/laser_clear_j_0.mp3` | L3 | Estimated twenty seconds to discharge. Opening distance. | 照射まで推定20秒。距離を取ります。 |
| k | `conversation/audio/L2/laser_clear_k_0.mp3` | L2 | Leader can't move, so I'll cover you! | 動けない隊長は私が守るよ！ |
| k | `conversation/audio/L3/laser_clear_k_1.mp3` | L3 | So will I. | 私も、です。 |
| l | `conversation/audio/CTRL/laser_clear_l_0.mp3` | CTRL | Lead is defenseless while firing. Watch the perimeter. | 照射中の隊長は無防備だ。周りを見ておけ。 |
| l | `conversation/audio/L2/laser_clear_l_1.mp3` | L2 | Leave it to me! | 任せて！ |

## 僚機・艦長：発射したあと（任意。入れるかは未定）

| 組 | ファイル | 話者 | 英語（声） | 日本語（字幕） |
|---|---|---|---|---|
| a | `conversation/audio/L2/laser_after_a_0.mp3` | L2 | Whoa... there's nothing left... | すっご……何も残ってない…… |
| b | `conversation/audio/L3/laser_after_b_0.mp3` | L3 | All targets on the firing line, gone. | 射線上の目標、全て消失。 |
| c | `conversation/audio/L2/laser_after_c_0.mp3` | L2 | Do you think the carrier saw that?! | 今の、母艦から見えたかな！？ |
| c | `conversation/audio/CTRL/laser_after_c_1.mp3` | CTRL | We saw it. I'm preparing the incident report. | 見えた。始末書の準備をしておく。 |
| d | `conversation/audio/L3/laser_after_d_0.mp3` | L3 | ...That was beautiful. | ……きれいでした。 |
| e | `conversation/audio/CTRL/laser_after_e_0.mp3` | CTRL | ...That was quite a show. | ……派手にやったな。 |
| f | `conversation/audio/L2/laser_after_f_0.mp3` | L2 | My ears are ringing! | 耳がキーンってした！ |
| f | `conversation/audio/L3/laser_after_f_1.mp3` | L3 | It came through the radio, Two. | 無線越しです、2番。 |
