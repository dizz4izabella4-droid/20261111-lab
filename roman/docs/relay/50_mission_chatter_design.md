# ミッション中の無線：今あるものと足りないもの（設計書）

- 本人（2026-12-14）：「ミッション中のセリフが全然足りない気がする。設計書だけ作っておいて、work復活してから働いてもらうので設計だけ。」
- この文書は設計だけ。台詞は書かない（台本は ChatGPT が書く。今回は ChatGPT Work が復活してから）。最後に ChatGPT Work への貼り付け文がある。
- 調べた土台：main e45df9a（＝ember/base ＋ 公開）と rescue/base 5ff7213。数は 2026-12-14 01:20 JST に数えた。

## 1. 今ある台詞（場面ごとの数）

### 1-1. 反応の台詞（場面のキーで呼ぶ。毎回どれか1つを選ぶ）
`radio.say(key)` と `wingSay(key)`（main.js）で鳴る。中身は `conversation/lines.json`（内蔵の置き換え）と `conversation/wing_lines.json`（僚機の追加案）。

| キー | 場面 | 案の数 | 呼ばれ方 |
|---|---|---|---|
| boot / launch_ready / launch_go | 起動・発進 | 4 / 3 / 3 | radio.say |
| wing_launch / formation / brief | 僚機の発進・編隊・自由飛行のブリーフ | 3 / 3 / 3 | radio.say |
| near / razor / chain / roll | ニアミス・すれすれ・連続・ロール | 6+4 / 5+3 / 5+3 / 5+3 | radio.say |
| dense / hulk | 密集・残骸 | 4 / 3 | radio.say |
| chatter | 雑談（自由飛行で45〜85秒ごと） | 36 | radio.say |
| rtb_offer / rtb_start / rtb_manual / landed / down | 帰投・着艦・撃墜 | 2 / 1 / 2 / 3+3 / 3+3 | radio.say |
| laser_clear / laser_after | 極太の射線から退く・撃ったあと | 6 / 6 | wingSay |
| wing_kill_haru / wing_kill_rin | 僚機が落とした | 6 / 6 | wingSay |
| player_kill | 自機が落とした | 8 | wingSay（武器の onKill） |
| enemy_launch / enemy_pass | 敵機の発進・敵弾がかすめた | 6 / 6 | wingSay |
| player_hit / drone_ram / hull_low | 被弾・体当たり・損傷 | 6 / 4 / 4 | wingSay |
| player_dodge | 自機の回避 | 6 | wingSay |
| travel_start | 移動の隊形に入った | 4 | wingSay |
| haru_acro / haru_dodge | ハルの曲芸・回避 | 8 / 6 | wingSay |
| 機体AI（ミオ）の実況 | 被弾・警告・助言 | テンプレート | director.js（AIDirector） |

### 1-2. 雑談のまとまり（無線が空いたときだけ抽選。字幕のみ）
`conversation/radio_extra.json`：74話。場面の内訳：待機 9、発進直後 1、巡航 16、長い巡航 5、着艦後 15、帰投 5、危険のあと 6、コロニー 2、その他 15。うち映画回 18。

### 1-3. 台本（順番が決まっている）
- SPEARPOINT（初回任務）：`m1_lines.json` 29行。
- FIRST FEATHER（チュートリアル）：`tutorial_lines.json`。
- EMBER LINE：`ember_lines.json` 140行。
- 宇宙のランダムイベント7件：`random_event_lines.json` 50行（rescue/base）。

## 2. 足りないところ

1. **任務の中で反応が止まる。** `wingSay` は初回任務（SPEARPOINT）の間は鳴らない（`inM1()` で止めている）。100km の移動と戦闘のあいだ、聞こえるのは台本の29行と機体AIだけ。EMBER LINE の間は雑談（chatter）も止めている。
2. **場面そのものに台詞がない。** ロックオン、ミサイルの一斉射、敵の群れの出現と全滅、最後の1機、番機（硬い機械）の発見には台詞も呼び出しもない。
3. **僚機の持ち味が反応に出ない。** ハル（先に飛ぶ・当たらない・無茶を言う）、リン（後ろから撃つ・エネルギーを渡す・慎重）、ミオ（機械の声の短い報告）、タカモリ（短い命令）の役割に合わせた反応が少ない。リンの狙撃（G8）には今の `wing_kill_rin` しかない。
4. **数が少なく、すぐ同じ台詞になる。** 6案前後のキーは、戦闘が続くと数分で一巡する。
5. **ランダムイベントは台本だけ。** 途中経過（半分済んだ）、無視したとき、終わったあとの一言がない。
6. **呼び方がそろっていない。** 古い台詞は「隊長」、新しい台詞は「リード」。これからは「リード」に合わせる（古い台詞は変えない）。

## 3. 足す場面の一覧（台詞はまだ書かない）

書き方の決まり（全キー共通）：
- 話者は CTRL（タカモリ）、L2（ハル）、L3（リン）、AI（ミオ）だけ。自機（リード）は話さない。
- 1案は1〜2行（「掛け合い」と書いたキーだけ2〜4行）。日本語は1行30字以内、英語は1行12語以内。
- 「優先」は radio.say の pri（3＝警告、2＝ふつう、1＝空いているときだけ）。「間隔」は同じキーをもう一度鳴らすまでの最短秒（radio.js の COOLDOWN に足す）。
- 「どこで」は、この場面を鳴らしてよい話。全＝NO ORDERS・SPEARPOINT・EMBER LINE（台本の行が流れていない間）・ランダムイベントの間。

| キー | 場面（いつ） | 話者 | 案の数 | 優先 | 間隔 | どこで | つなぎ方（コード） |
|---|---|---|---|---|---|---|---|
| contact_spot | 敵（群れ・敵機・ドローン）を初めて見つけた（2000m以内に入った） | L2, L3, AI | 10 | 2 | 30 | 全 | hostiles / drones / fleet の一覧で、見えた最初の1機 |
| warden_spot | 番機（硬い機械）を見つけた | L3, AI, CTRL | 6 | 2 | 60 | 全 | hostiles.list の t.warden |
| swarm_charge | 群れが一斉に突っ込み始めた | L2, L3 | 8 | 2 | 25 | 全 | hostiles の群れの状態が突撃に変わった |
| lock_on | 戦闘で初めてロックした | L3, AI | 8 | 1 | 25 | 全 | weapons のロック数が0から1以上 |
| missile_salvo | ミサイルを4発以上まとめて撃った | L2, L3 | 8 | 1 | 20 | 全 | weapons の一斉射の瞬間 |
| player_kill | 自機が落とした（今ある8案に足す） | L2, L3 | 8 足して16 | 1 | 12 | 全 | 今と同じ（武器の onKill の wingSay） |
| multi_kill | 自機が3秒以内に3機以上落とした | L2, L3, CTRL | 8 | 2 | 30 | 全 | onKill の時刻を数える |
| last_enemy | 近くの敵が残り1機になった | L2, L3 | 6 | 2 | 40 | 全 | 1500m以内の生きている敵の数 |
| wave_clear | 近くの敵を全部落とした | L2, L3, CTRL, AI | 10 | 2 | 40 | 全 | 同上が0になった |
| enemy_behind | 敵が自機の後ろ（後方120度、600m以内）にいる | L2, L3 | 8 | 2 | 20 | 全 | 敵の一覧と自機の向き |
| haru_lead | ハルが先に飛んで偵察・囮になった | L2（返しに L3） | 8（掛け合い可） | 1 | 60 | 全 | wingmen.js の移動の並び（travelK）・ランダムイベントの holdWing |
| rin_snipe | リンの狙撃で落とした（G8） | L3（返しに L2・AI） | 10（掛け合い可） | 1 | 10 | 全 | G8 の RinSniper が kill したとき（wing_kill_rin の代わり） |
| rin_energy | リンがリードにエネルギーを送る | L3, AI | 6 | 2 | 60 | 送る仕組みがある話 | 今は初回任務の台本だけ。仕組みが全話に広がったら使う |
| energy_low | 極太がまだ撃てない（冷却中に撃とうとした）・ミサイルが空 | AI, L3 | 8 | 1 | 30 | 全 | weapons の冷却中の発射入力・弾切れ |
| shield_recover | シールドが30%未満から80%以上に戻った | AI, L2 | 4 | 1 | 60 | 全 | player.shield |
| player_hit | 被弾して、ハルかリンが気づかう（今ある6案に足す） | L2, L3 | 6 足して12 | 1 | 10 | 全 | 既存の hitPlayer の wingSay |
| wing_xform | 自機が変形したのを僚機が見た | L2, L3 | 6 | 1 | 90 | 全 | 変形のとき（機体AIの報告のあと） |
| mission_cruise | 任務中の移動。短い掛け合い（任務の話・景色・相手の心配） | CTRL, L2, L3, AI | 16（掛け合い 2〜4行） | 1 | 50 | SPEARPOINT の移動中・EMBER LINE の宇宙 | radio_extra と同じ抽選（台本が流れていない間） |
| long_silence | 任務中に無線が60秒黙っている | L2, L3, AI | 10 | 1 | 90 | SPEARPOINT・EMBER LINE | 無線の空き時間 |
| objective_seen | 目標（照射砲・救難信号の元・イベントの現場）が見えた | L3, AI, CTRL | 8 | 2 | 60 | 全 | 目印までの距離と見通し |
| waypoint_near | 目標まで1000mを切った | AI, CTRL | 6 | 2 | 60 | 全 | 目印までの距離 |
| off_route | 任務中に目標から大きくそれた（向きが90度以上・20秒） | CTRL, AI | 6 | 2 | 45 | SPEARPOINT・EMBER LINE の宇宙 | 目印の向き |
| belt_ahead | 岩の帯・破片帯に入る手前 | L3, L2, AI | 6 | 2 | 45 | 全 | 既存の dense の手前（M1 の岩の帯を含む） |
| rtb_call | 任務の目的が済んで帰り道に入った | CTRL（返しに L2・L3） | 8（掛け合い可） | 2 | 120 | SPEARPOINT・ランダムイベントのあと | 任務・イベントの終わり |
| event_half | ランダムイベントが半分済んだ（ポッド2つ目・修理50%・ロボが半分の道のり など） | L2, L3, AI | 8 | 1 | 40 | ランダムイベント | rescue/director.js にイベントから知らせる口を足す |
| event_ignored | イベントの目印から離れていく（5000m を超えた、1回だけ） | CTRL, L3 | 4 | 2 | 300 | ランダムイベント | rescue/director.js の距離 |
| event_after | イベントが終わって30秒後の、僚機の短い感想 | L2, L3 | 12（掛け合い 2行） | 1 | 120 | ランダムイベントのあと | rescue/director.js の終わり |

合計：27キー（新しいキー25、今あるキーへの足し2）、案 212、行 およそ250。

## 4. 鳴らすときの決まり（作るときに使う。台本の人には関係ない）

1. 台本（m1_lines・ember_lines・random_event_lines・tutorial）が流れている間と、その行が順番待ちの間は、この表のキーを鳴らさない（今の `ember.idle()` や `radio.busy()` と同じ考え）。
2. `wingSay` の止め方を変える：初回任務の間でも、台本が流れていなければ、この表で「どこで」に SPEARPOINT を含むキーは鳴らしてよい。チュートリアル・射撃場では今までどおり鳴らさない。
3. 優先1は、無線が空いていて、前の反応から6秒たっているときだけ（今の wingSay の決まりのまま）。
4. 同じ案は、そのキーの案が一巡するまで出さない（radio.js の今の巡回のまま）。
5. 声はまだ無いので字幕だけ（txt）。声は台本が決まってから Mac で作る（今までと同じ流れ）。

## 5. 台本を受け取る形

ファイル：`roman/docs/relay/51_mission_lines_draft.json`（relay/ember-line）。形は `conversation/wing_lines.json` と同じ：
```json
{
  "contact_spot": [
    [ { "no": 4001, "s": "L2", "ja": "…", "en": "…" } ],
    [ { "no": 4002, "s": "L3", "ja": "…", "en": "…" }, { "no": 4003, "s": "L2", "ja": "…", "en": "…" } ]
  ],
  "ASSUMPTIONS": [ "…" ]
}
```
採否は本人。採った台本は Claude が `conversation/mission_lines.json` にして、上の決まりでつなぐ。

番号：どの行にも "no" を付ける。台本一覧 `roman/docs/relay/scripts_all.txt` の番号と同じで、ダメ出しはこの番号でする。キーごとに100番の区画（第3節の表の順）：contact_spot 4001 / warden_spot 4101 / swarm_charge 4201 / lock_on 4301 / missile_salvo 4401 / player_kill 4501 / multi_kill 4601 / last_enemy 4701 / wave_clear 4801 / enemy_behind 4901 / haru_lead 5001 / rin_snipe 5101 / rin_energy 5201 / energy_low 5301 / shield_recover 5401 / player_hit 5501 / wing_xform 5601 / mission_cruise 5701 / long_silence 5801 / objective_seen 5901 / waypoint_near 6001 / off_route 6101 / belt_ahead 6201 / rtb_call 6301 / event_half 6401 / event_ignored 6501 / event_after 6601。区画の中は、案の順・行の順に1から連番。あとで案を足すときは、そのキーの最後の番号の続きから付け、今の番号は変えない。

## 6. ChatGPT Work への貼り付け文

```
TASK: Write new radio lines for the browser game ORBITAL LANCER, from the design document roman/docs/relay/50_mission_chatter_design.md on branch relay/ember-line of the GitHub repository dizz4izabella4-droid/20261111-lab. Write lines only. Do not write or change code.

STEPS
1. Read these files first, all of them:
   - roman/docs/relay/50_mission_chatter_design.md (branch relay/ember-line). Section 3 is the list of keys you write.
   - roman/docs/story-handoff.md, roman/docs/ember-line.md (branch main): the characters and the world.
   - roman/conversation/wing_lines.json, roman/conversation/lines.json, roman/conversation/radio_extra.json, roman/conversation/m1_lines.json, roman/conversation/ember_lines.json (branch main), and roman/conversation/random_event_lines.json (branch rescue/base): how each character already talks. Do not copy any of these lines.
2. For every key in the table of section 3, write exactly the number of variants in the column 案の数. Where it says "8 足して16" or "6 足して12", write the added number only (8 or 6). Where the column says 掛け合い, a variant may have 2 to 4 lines; otherwise each variant has 1 or 2 lines.
3. Use only the speakers listed for that key in the column 話者. Speaker ids: CTRL = Takamori (captain, short commands), L2 = Haru (wingman, red hair, flies ahead, reckless talk, casual, uses 私), L3 = Rin (wingman, silver hair, shoots from behind, careful, polite です/ます), AI = Mio (machine AI, robot voice, very short reports, no feelings). The player is called リード in Japanese and Lead in English, and never speaks.
4. Each line has "no", "s", "ja" and "en". "no" is the line number used in roman/docs/relay/scripts_all.txt: key number k in the table of section 3 (counting from 0) owns the block 4001+100*k (contact_spot 4001, warden_spot 4101, ... event_after 6601); inside a key, number the lines 1 by 1 in variant order then line order. Never reuse or skip a number inside a key. "ja" is natural spoken Japanese, at most 30 characters. "en" is a natural English line with the same meaning, at most 12 words. Both describe only the situation in the column 場面 for that key; a line must make sense whenever that situation happens, in any episode listed in the column どこで.
5. Do not mention names, places, ships or events from other works. Do not name episodes, enemy types or places that are not in the files you read. Do not repeat the same idea twice within one key.
6. Write the result as one JSON file in exactly the format of section 5 of the design document: top-level keys are the keys of section 3, each a list of variants, each variant a list of lines. Add "ASSUMPTIONS": a list of strings for every guess you made. No other top-level keys.
7. Save it as roman/docs/relay/51_mission_lines_draft.json on branch relay/ember-line and commit it with the message "Add mission chatter draft". Do not change any other file.

CHECKS (run them on your file before you commit, and print the results)
1. The file parses as JSON.
2. The set of top-level keys equals the keys of section 3 plus "ASSUMPTIONS".
3. For each key, the number of variants equals the required number.
4. Every "s" is one of the speakers allowed for that key.
5. Every "ja" is 30 characters or fewer; every "en" is 12 words or fewer.
6. No "ja" string appears twice anywhere in the file, and none equals a line in the files of step 1.
7. Every "no" is unique, lies inside the block of its key, and the numbers inside each key run 4001+100*k, 4001+100*k+1, ... with no gaps.
Print one final line: CHECK keys=<n> variants=<n> lines=<n> max_ja=<n> max_en_words=<n> all_ok=<true|false>.

If a file is missing or in a different folder or branch, search the repository (other branches, parent and child folders) and continue. Write what you did in ASSUMPTIONS. Do not stop and do not ask.
```
