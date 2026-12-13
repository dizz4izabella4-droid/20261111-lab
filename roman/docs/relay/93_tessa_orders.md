# Claude テッサ（Sonnet）向けの指示書

- 2026-12-14 本人「簡単なものはclaude テッサにも回して」。テッサは本人が別の画面で動かす。リポジトリに触れるかは分からないので、入力は Claude が作る zip（Drive `My Drive/orbital-relay/tessa_S<n>/S<n>_inputs.zip`）、成果は `S<n>_output.zip` を本人が同じフォルダに置く。GitHub に書ける場合だけ `tessa/s<n>` の枝に push（main や既存の枝には書かない）。
- 形：1枚で完結、番号つきの手順、禁止事項、Claude が確かめる合否条件。成果は Claude が確かめて取り込む。

## 回せる候補

| 番号 | 中身 | 出せる時期 | 本来の担当から外す部分 |
|---|---|---|---|
| S1 | 砂漠の地形の式 `desert_shape.js` とテスト（純粋な関数だけ） | 済（2026-12-14、Claude が確認して砂丘の間隔の式だけ直し、stage/base 0c875ab に取り込み） | G16 の Step 2 |
| S2 | 峡谷の地形の式 `canyon_shape.js` とテスト（港の地面は差し込み口だけ） | 今すぐ（S1 確認済み） | G15 の Step 2 |
| S3 | 洋上の母艦の動き・バリアの楕円体と光線の交わり・よろい戸の開閉の式とテスト | 今すぐ（S1 確認済み） | G17 の Step 2・4・6 |
| S4 | T1 の写真の質感の変換（2K→1K・スマホ用512、AO・粗さ・金属を1枚にまとめる、一覧表と出典） | Dots RUN 1 のあと | 66 の手順3〜5（登録は Claude） |
| S5 | D2 の画像の仕上げ（左右の継ぎ目消し、透明部分の整理、スマホ用の縮小） | Dots RUN 2・3 のあと | 63 の Claude の仕上げ |

## S1 の結果（2026-12-14）
- テッサの試験8本は合格（Node 22）。Claude が再実行して同じ結果。
- 直したのは砂丘の式1行だけ：波長を x で変えていたため原点から遠いほど間隔が崩れていた（170〜1030 m）。平均330 m の一定波長＋ゆがみ項に替えて 276〜417 m。試験(9)「峰の間隔 260〜420 m」を足した。
- 高さの最大53 m は式どおりで正しい。設計書 62 の「約0〜90 m」が誤記だったので 62 と 69 を直した。
- Node 18：このリポジトリの試験はどれも package.json なしで .js を import するので、Node 22 で回す決まりのまま。何も足さない。
- 下の貼り付け文の式は直した版に替えてある（再発注するときはこのまま使える）。

## S1 貼り付け文

- 入力：Drive `My Drive/orbital-relay/tessa_S1/S1_inputs.zip`（62 と 69、はじめに.md）。
- 成果：`tessa_S1/S1_output.zip`。G16 はこれがあれば Step 2 を作らずにこのファイルを使う。

```
Claude テッサ TASK S1: desert_shape.js for the game ORBITAL

This text is complete by itself. Do only what it asks. The attached zip S1_inputs.zip holds two design documents for reference; this text wins where they differ.

WHAT YOU MAKE
A small pure JavaScript module that describes the shape of a desert for a browser flight game (Three.js r187, plain ES modules, no build step), plus a Node test file. No 3D objects, no Three.js import, no drawing. Two files:
1. roman/js/stage/landship/desert_shape.js
2. roman/tests/stage/landship/desert_shape.test.mjs
Plus S1_REPORT.md.

INPUT (read first)
1. S1_inputs.zip, attached by the user. It holds roman/docs/relay/62_stage_land_ship_design.md (the stage design) and roman/docs/relay/69_gemini_order_G16_landship.md (the larger order this module belongs to; read only its "Step 2" for context).
2. If the zip is not attached or a file is missing, search for it (sub-folders, parent folders). If you still cannot find it, continue with this text alone and write that in S1_REPORT.md under ASSUMPTIONS. Do not stop and do not ask.
3. The same files are also on GitHub: repository dizz4izabella4-droid/20261111-lab, branch relay/ember-line, folder roman/docs/relay/. Use that only if you can read it and the zip is missing.

RULES FOR THE MODULE
1. ES module, `export` only. No imports. No globals. No Math.random (everything is seeded and repeatable). No eval, no new Function.
2. Units are metres in stage-local space: X is the ship's direction of travel, Y is up, Z is across.
3. No allocation in the per-call functions swell, dunes, duneH, pathH, groundH (no new arrays or objects inside them). Tables are built once, the first time they are needed, or at module load.
4. All numbers below are exact. Write them as given.

STEPS (do them in this order; check each step before the next)
Step 1. Noise. Write these helpers at the top (exported, so other files can reuse them):
   export const SEED = 6201;
   function fract(v) { return v - Math.floor(v); }
   export function hash1(i) { return fract(Math.sin(i * 127.1 + SEED * 311.7) * 43758.5453); }
   export function hash2(i, j) { return fract(Math.sin(i * 127.1 + j * 311.7 + SEED * 74.7) * 43758.5453); }
   export function smoothstep(a, b, v) { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
   export function noise(a, b): value noise with output in [0, 1].
     If b is undefined (1D): i = Math.floor(a); f = a - i; u = f * f * (3 - 2 * f); return hash1(i) + (hash1(i + 1) - hash1(i)) * u.
     Else (2D): i = Math.floor(a), j = Math.floor(b); fx = a - i, fy = b - j; ux, uy with the same curve; bilinear mix of hash2(i, j), hash2(i + 1, j), hash2(i, j + 1), hash2(i + 1, j + 1) by ux and uy.
   Check: noise(0.5) and noise(3.2, -7.9) are between 0 and 1; calling twice gives the same value.
Step 2. Constants:
   export const SHIP_X0 = -5200, SHIP_X1 = 6000, V0 = 30, DECK_Y_ABOVE = 110, PATH_W = 300;
Step 3. Dunes:
   export function swell(x, z) { return 35 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (x + 40 * noise(z / 900)) / 1800)); }
   export function dunes(x, z) {
     const p = fract((x + 280 * noise(x / 1500, z / 2000) + 60 * noise(z / 500)) / 330);
     const shape = p < 0.75 ? smoothstep(0, 0.75, p) : 1 - smoothstep(0.75, 1, p);
     return 18 * shape;
   }
   export function duneH(x, z) { return swell(x, z) + dunes(x, z); }
   Check: over a 20 km square (x and z from -10000 to 10000, step 50) the minimum is >= 0 and the maximum is <= 53 (35 + 18). Print both in the test.
Step 4. The track path height (the ship drives along z = 0, so the sand under it is smoothed):
   a. Table T with 1801 entries for x = -9000, -8990, ..., 9000 (step 10).
   b. T[k] = the mean of duneH(x', 0) for x' = x - 600, x - 550, ..., x + 600 (25 samples).
   c. Smooth 3 times with a 5-tap box filter: new[k] = mean of T[k-2..k+2]; at the ends use only the entries that exist.
   d. Limit the slope to 2 percent: walk forward k = 1..1800 and clamp T[k] to [T[k-1] - 0.2, T[k-1] + 0.2]; then walk backward k = 1799..0 and clamp T[k] to [T[k+1] - 0.2, T[k+1] + 0.2].
   e. export function pathH(x): clamp x to [-9000, 9000]; linear interpolation in T.
   Build T once (lazily on the first pathH call, or at load). Keep it in a Float64Array.
   Check: |pathH(x + 10) - pathH(x)| <= 0.2 + 1e-9 for every table step.
Step 5. Ground:
   export function groundH(x, z) { const k = smoothstep(PATH_W / 2, PATH_W / 2 + 200, Math.abs(z)); return pathH(x) + (duneH(x, z) - pathH(x)) * k; }
   Check: groundH(x, 0) === pathH(x); groundH(x, 400) === duneH(x, 400) (within 1e-9).
Step 6. Fixed placements (write the numbers out as literal arrays; frozen with Object.freeze):
   a. export const STORM = Object.freeze({ z: -6000, h: 1200, w: 30000 });
   b. export const WRECKS: exactly 7 entries { x, z, yaw, tilt, len } (yaw and tilt in degrees). x spread from -4000 to 5500 in increasing order; z alternates sign (+, -, +, ...) with |z| from 600 to 2500; tilt 8 to 25; len 120 to 260; yaw any value 0 to 359. Pick varied values (not evenly stepped).
   c. export const ROCKS: exactly 30 entries { x, z, w, h, yaw, seed }. w 20 to 80, h 6 to 25, yaw 0 to 359, seed an integer 1 to 9999. Every rock: |z| > 150 + w / 2 (outside the track corridor) and |x| <= 9000 and |z| <= 9000. Spread them over the desert, not in rows. Two rocks never closer than (w1 + w2) / 2 + 20 between centres (in XZ).
      Three of them sit in front of measurement point 1 = (-8800, y, 2500) looking +X: x between -8650 and -8200, |z - 2500| <= 300.
      Three of them sit in front of measurement point 6 = (-5200, y, -3000) looking -Z: z between -3600 and -3150, |x + 5200| <= 300.
   Check: all the constraints above, in the test.
Step 7. One more helper used later by the stage:
   export function rockTop(r) { return groundH(r.x, r.z) + r.h; }
Step 8. The test file roman/tests/stage/landship/desert_shape.test.mjs:
   Imports the module by relative path (../../../js/stage/landship/desert_shape.js). Uses only Node built-ins. Each test prints "PASS name" or "FAIL name: reason". The last line is exactly ALL_PASSED=true or ALL_PASSED=false. Tests:
   (1) noise range and repeatability (1000 random points from a fixed simple LCG, not Math.random).
   (2) duneH min and max over the 20 km square (Step 3); print them.
   (3) pathH slope limit (Step 4).
   (4) groundH equals pathH on z = 0 and duneH at |z| >= 350 (100 x values).
   (5) WRECKS: 7 entries, every constraint of Step 6b.
   (6) ROCKS: 30 entries, every constraint of Step 6c, including the 3 + 3 near the measurement points and the spacing rule.
   (7) No allocation: call duneH and groundH 200000 times; check with process.memoryUsage().heapUsed before and after (after a global.gc() if available) that the heap did not grow by more than 2 MB; also time it and print ms.
   (8) Determinism: the sum of groundH over a 41 x 41 grid is printed and equals itself on a second run in the same process.
Step 9. If you can run Node (node 18 or newer), run the test and copy its full output into S1_REPORT.md. If you cannot run Node, write "NOT RUN" there. Do not install anything.

PROHIBITIONS
1. Do not create, edit or delete any file other than the two files and S1_REPORT.md.
2. No npm install, no packages, no network access in the code.
3. Do not change any number given in this text. If a number seems wrong, keep it and write your doubt in S1_REPORT.md.
4. No names, designs or data from other games or films.

DELIVERY
1. Make one zip named S1_output.zip with the two files at their full paths (roman/js/..., roman/tests/...) and S1_REPORT.md at the top. Offer it for download.
2. Also print each file in full in its own code block headed by its path (never partial files or diffs), so it can be copied if the zip fails.
3. The user saves S1_output.zip to Google Drive: My Drive/orbital-relay/tessa_S1/.
4. Only if you are running with write access to the GitHub repository dizz4izabella4-droid/20261111-lab: also commit the two files and S1_REPORT.md to a new branch tessa/s1 made from branch stage/base, and push it. Never push to main or to any other existing branch.

S1_REPORT.md must have: the files, the test output (or NOT RUN), the duneH min and max, the WRECKS and ROCKS you chose (as tables), ASSUMPTIONS, doubts.

ACCEPTANCE (Claude checks; all must be true)
1. node --check passes for both files.
2. node roman/tests/stage/landship/desert_shape.test.mjs prints ALL_PASSED=true.
3. The module has no import line, no Math.random, and allocates nothing in swell, dunes, duneH, pathH, groundH.
4. Every exported name of Steps 1 to 7 exists with exactly that name.

END OF TASK S1
```
