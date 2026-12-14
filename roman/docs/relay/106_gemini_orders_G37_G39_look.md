# 106 既存部分の見た目の強化（G37〜G39）

- ユーザー：「既存部分も改良してよい」「映像品質をmacM4レベルまで引き上げていい」「スマホ用の品質も合わせて作ってね」（毎回 PC 用とスマホ用の2段）、2026-12-14「geminiにもっともっと仕事を振って」。
- 3本とも足し算：今の見た目の上に重ね、どの改良も1か所の旗で消せる（気に入らなければ旗だけ戻す）。動き・数値・書き出しの名前は変えない。
- G37 宇宙の背景（space.js）／G38 ステージ共通部品（roman/js/stage/*.js）／G39 自機・僚機・母艦の形（models.js）。触るファイルが別なので同時に出してよい。G28〜G36 とも重ならない（G38 は部品の中身だけ、呼び方は変えない）。
- 入力：Drive `orbital-relay/gemini_G3x/G3x_inputs.zip`（stage/base ec72d8d）。貼り付け文：project-files orbital/paste/G37〜G39_paste.txt。

| 番号 | 対象 | 旗のファイル | 見本（zip に入れるもの） |
|---|---|---|---|
| G37 | roman/js/space.js（地球・大気・太陽・星・天の川・遠景） | roman/js/space_look.js | space.js、quality.js、main.js、cine/space_shots.js |
| G38 | roman/js/stage/*.js（空・霧・光の粒・爆発・塵・岩・輪郭・質感） | roman/js/stage/stage_look.js | キット一式、tests/stage/kit と space、5ステージのフォルダ（呼び方の見本、読むだけ） |
| G39 | roman/js/models.js（自機・僚機・母艦・残骸の形と塗り） | roman/js/models_look.js | models.js、main.js、wingmen.js、enemies.js、hostiles.js、quality.js |

## 貼り付け文（{N} {TARGET} {FLAGS} {WHAT} を置き換える）

```
TASK {N}: In the browser game ORBITAL (Three.js r187, plain ES modules, no build step), raise the visual quality of {WHAT} ({TARGET}). Top quality on PC within the Apple M4 budget, and a phone version designed for its load. The user likes the current look and asked for it to be improved, not replaced.

READ FIRST (in the zip)
1. {TARGET}: the code to improve. Read all of it before changing anything.
2. roman/docs/relay/63_stage_graphics_plan.md section 5 and roman/docs/relay/60_stage_common.md section 8: the PC and phone tiers and the speed budget (PC 16.7 ms per frame at the 95th percentile on an M4 Mac).
3. roman/js/quality.js: the quality tiers (high, mid, low, min) and the phone cap. Read the tier from there; do not add new tiers.
4. The other files in the zip: how the code you change is called. Read only.

STEPS
Step 1. In ASSUMPTIONS.md, list what you will improve, most visible first (about 6 to 12 items), each with its PC cost and its phone version.
Step 2. Make {FLAGS}: export const LOOK = { item1: true, ... }, one flag per item. Every change checks its flag; with every flag false, the result must be exactly the current look.
Step 3. Make the changes in {TARGET}. Keep every exported name, signature and return shape. On phone and the low and min tiers use the lighter version or the current look.
Step 4. Preallocate: no `new` inside per-frame code. No extra render targets on phone.
Step 5. REPORT.md: TESTS NOT RUN at the top; the items with their flags, cost and phone version; anything you were unsure about.

EDIT ONLY
{TARGET} and the new file {FLAGS}. Nothing else.

PROHIBITIONS
1. No change of gameplay, collision, timing, numbers that gameplay reads, or exported names.
2. No names, designs, music or images from other works. No network loads except `three` and this game's files. No new image files.
3. No dark sea, storms or underwater scenes.

DELIVER
The changed and new files at their paths, plus ASSUMPTIONS.md and REPORT.md, in Drive My Drive/orbital-relay/gemini_{N}/ (one zip under 10 MB).
```
