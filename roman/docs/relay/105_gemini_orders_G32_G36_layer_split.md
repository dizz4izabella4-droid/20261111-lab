# 105 既存5ステージの階層分け（G32〜G36）

- ユーザー（2026-12-14）：「週間上限に全然届かないので、geminiにもっともっと仕事を振って」「明日更新だから使い切りたい geminiの分」。100 の「既存は今は作り直さない（分け直すなら別の発注）」の、その別の発注。
- 中身は分け直しだけ。動き・見た目・数値は変えない。大きい順：G32 AZURE SPAN（ocean 4176行）、G33 IRON TIDE（landship 3766行）、G34 WHITE VEIN（canyon 3399行）、G35 LONG LINE（tether 2951行）、G36 MILLSTONE（millring 2644行）。
- 入力 zip：Drive `orbital-relay/gemini_G3x/G3x_inputs.zip`（stage/base ec72d8d）。結果：同じフォルダ。5本とも別フォルダのファイルしか触らないので同時に出してよい。
- 貼り付け文：project-files orbital/paste/G32〜G36_paste.txt（下の英文に段ごとの値を入れたもの）。

## 段ごとの値

| 番号 | stage id | フォルダ | 設計 | 元の指示書 |
|---|---|---|---|---|
| G32 | ocean | roman/js/stage/ocean/ | 70 | 72 |
| G33 | landship | roman/js/stage/landship/ | 62 | 69 |
| G34 | canyon | roman/js/stage/canyon/ | 61 | 68 |
| G35 | tether | roman/js/stage/tether/ | 78 | 80 |
| G36 | millring | roman/js/stage/millring/ | 75 | 77 |

## 貼り付け文（{N} {X} {NAME} {DESIGN} を置き換える）

```
TASK {N}: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), split the existing stage {NAME} (stage id `{X}`, folder roman/js/stage/{X}/) into layers, so that one layer can be changed later without touching the others. This is a refactor only: the stage must play, look and sound exactly the same, with the same numbers.

READ FIRST (in the zip)
1. roman/docs/relay/100_stage_layers.md: the layers (config, world, actors, cine, flow, lines, glue) and the rules 1 to 4.
2. roman/js/stage/{X}/ (every file) and roman/tests/stage/{X}/ (every test): the code to split and the tests that must still pass.
3. roman/docs/relay/{DESIGN}: the stage's design, to understand what each part is.
4. roman/docs/relay/60_stage_common.md and roman/js/stage/*.js: the stage contract and the kit (read only).

STEPS
Step 1. In ASSUMPTIONS.md, map every current function and class of the stage to its layer.
Step 2. {X}_config.js: move every number into CONFIG and TIER.pc / TIER.phone, with the same values. Other files read CONFIG.
Step 3. Split the rest into world, actors, cine and flow files as 100 says (more files per layer are fine; about 600 lines per file at most). Imports go one way: config ← world ← actors ← cine ← flow ← game ← dest.
Step 4. Keep {X}_dest.js and {X}_game.js as the glue, with the same exported names and signatures, so main.js, warp.js and the stage host need no change.
Step 5. Keep the old tests unchanged. If an old test imports a file or a name you moved, keep that old file as a thin re-export (`export { ... } from './new_file.js'`) so the test still runs as it is.
Step 6. Add one test per layer in roman/tests/stage/{X}/ (t_config, t_world, t_actors, t_flow, t_cine) as 100 rule 3 says, in the style of the old tests.
Step 7. REPORT.md: the files by layer, one line each on what to edit for a typical change (100 rule 4); the list of re-export files; write TESTS NOT RUN at the top.

EDIT ONLY
Files in roman/js/stage/{X}/ and roman/tests/stage/{X}/. Do not edit the old tests, the kit (roman/js/stage/*.js), roman/conversation/, or any other file.

PROHIBITIONS
1. No change of behaviour, look, numbers, random seeds, update order or exported names. If you find a bug, do not fix it: write it in REPORT.md under "bugs seen".
2. Do not write radio lines. Do not change saved-data keys.
3. No network loads except `three` and this game's files.

DELIVER
The new and changed files only, at their paths, plus ASSUMPTIONS.md and REPORT.md, in Drive My Drive/orbital-relay/gemini_{N}/ (one zip under 10 MB).
```
