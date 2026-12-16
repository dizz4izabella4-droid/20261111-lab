# オービタル 効果音のクレジット

`sfx/` の音は「オービタル効果音ライブラリ」（Googleドライブ、目録は 20261111 リポジトリの docs/roman-sfx-library）から選び、mp3（モノラル・96kbps）に変換したもの。

| ファイル | 使う場面 | ライセンス | 作者・作品 |
|---|---|---|---|
| laser_charge_01 | 極太レーザー 充填 | CC0 | jwiese |
| laser_fire_01 | 極太レーザー 発射 | CC0 | TAD |
| laser_fire_02 | 通常レーザー 発射 | CC0 | Kenney |
| laser_beam_loop_03 | 極太レーザー 照射中 | CC0 | zeroisnotnull |
| laser_cancel_02 | 充填の中止 | CC BY 4.0 | JC Sounds「JC Sounds - Sci-Fi Pack Vol 1」 |
| lockon_02 | 充填完了 | CC0 | Kenney |
| missile_launch_03 | ミサイル一斉発射 | CC BY 3.0 | qubodup「4 projectile launches」 |
| missile_fly_03 | ミサイル飛翔 | CC0 | mikeask |
| needle_shot_01 | 拡散ニードル | CC0 | Kenney |
| homing_shot_01 | 追尾光弾 発射 | CC BY 4.0 | JC Sounds「JC Sounds - Sci-Fi Pack Vol 1」 |
| homing_hit_01 | 追尾光弾 着弾 | CC0 | Kenney |
| blade_swing_01 | 光刃 振り抜き | CC BY 3.0 | Little Robot Sound Factory「Electric Sound Effects Library」 |
| blade_hit_03 | 光刃 命中 | CC0 | StarNinjas |
| enemy_flyby_01 | 敵弾の通過音 | CC BY 3.0 | Little Robot Sound Factory「Electric Sound Effects Library」 |
| player_hit_01 | 被弾・衝突・着地など | CC0 | Kenney |
| explosion_near_04 | 大きな爆発 | CC0 | rubberduck |
| explosion_near_01 | 中くらいの爆発 | CC0 | Kenney |
| explosion_far_03 | 小さい・遠い爆発 | CC0 | Kenney |
| boost_loop_03 | ブースト中 | CC0 | Kenney |
| quick_boost_02 | ブースト点火・クイックブースト | CC0 | EZduzziteh |
| transform_01 | 変形 | CC BY 4.0 | JC Sounds「JC Sounds - Mechanical Pack Vol 1」 |
| alarm_warning_04 | 損傷警告 | CC0 | EZduzziteh |
| proximity_alert_01 | 敵に気づかれた瞬間 | CC0 | yd |
| ui_warning_01 | 敵に狙われ始めた合図 | CC0 | Yuki Capital「uisfx」（利用者がGoogleドライブに集めた素材） |
| ui_lock_01 | ミサイルの最初のロック完了 | CC0 | Yuki Capital「uisfx」（同上） |
| metal_clank_01 | 着艦・変形の金属音 | パブリックドメイン | code4fukui「metal-rack」（同上、音量を下げた） |
| rcs_hiss_01 | 姿勢制御の噴射（プシュッ） | CC BY 4.0 | JC Sounds「JC Sounds - Sci-Fi Pack Vol 1」（ライブラリの rcs_thrust_01 の頭0.6秒） |
| rcs_loop_01 | スラスターを噴き続ける音（輪にして鳴らし続ける） | CC BY 4.0 | JC Sounds「JC Sounds - Sci-Fi Pack Vol 1」（ライブラリの rcs_thrust_02 の続く部分） |
| ui_error_01 | 使えない時・弾切れ（レーザー未解放・LASER/MISSILE EMPTY） | CC0 | Yuki Capital「uisfx」scifi/error（利用者がGoogleドライブに集めた素材） |
| ui_success_01 | ゲート通過・補給完了 | CC0 | Yuki Capital「uisfx」scifi/success（同上） |
| switch_click_01 | 武装セットの切替（B は少し低く鳴らす） | パブリックドメイン | code4fukui「sound-cc0」switch1（同上、音量を下げた） |
| door_slide_01 | LONG LINE の掘削機の扉が開く | CC0 | yd「yd-Sounds」door_open（同上、OpenGameArt） |
| machine_cogs_01 | 発艦カタパルトの駆動音（合成音に重ねる） | CC0 | yd「yd-Sounds」cogs（同上） |

## 作者表記（タイトル画面に掲載）
- "JC Sounds - Sci-Fi Pack Vol 1" by JC Sounds (https://opengameart.org/content/jc-sounds-sci-fi-pack-vol-1), licensed under CC-BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
- "JC Sounds - Mechanical Pack Vol 1" by JC Sounds (https://opengameart.org/content/jc-sounds-mechanical-pack-vol-1), licensed under CC-BY 4.0
- "Electric Sound Effects Library" by Little Robot Sound Factory (https://opengameart.org/content/electric-sound-effects-library), licensed under CC-BY 3.0 (https://creativecommons.org/licenses/by/3.0/)
- "4 projectile launches" by qubodup (https://opengameart.org/content/4-projectile-launches), licensed under CC-BY 3.0

改変：モノラル化・mp3 変換・先頭の無音の削除。ゲーム内で音量・速さ（音の高さ）を変えて鳴らす。

## 差し替え方
`js/audio.js` の `SFX_FILES` と、各メソッドの中の名前を変える。ファイルが読めないときは合成音で鳴る。
