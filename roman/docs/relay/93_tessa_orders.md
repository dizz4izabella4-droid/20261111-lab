# Claude テッサ（Sonnet）向けの指示書

- 2026-12-14 本人「簡単なものはclaude テッサにも回して」。テッサは本人が別の画面で動かす。リポジトリに触れるかは分からないので、入力は Claude が作る zip（Drive `My Drive/orbital-relay/tessa_S<n>/S<n>_inputs.zip`）、成果は `S<n>_output.zip` を本人が同じフォルダに置く。GitHub に書ける場合だけ `tessa/s<n>` の枝に push（main や既存の枝には書かない）。
- 形：1枚で完結、番号つきの手順、禁止事項、Claude が確かめる合否条件。成果は Claude が確かめて取り込む。

## 回せる候補

| 番号 | 中身 | 出せる時期 | 本来の担当から外す部分 |
|---|---|---|---|
| S1 | 砂漠の地形の式 `desert_shape.js` とテスト（純粋な関数だけ） | 済（2026-12-14、Claude が確認して砂丘の間隔の式だけ直し、stage/base 0c875ab に取り込み） | G16 の Step 2 |
| S2 | 峡谷の地形の式 `canyon_shape.js` とテスト（港の地面は差し込み口だけ） | 済（2026-12-14、Claude が確認して地面の縁の式だけ直し、stage/base 5544f5d に取り込み） | G15 の Step 2 |
| S3 | 洋上の母艦の動き・バリアの楕円体と光線の交わり・押し出し・よろい戸の開閉・太陽の向きの式とテスト `ocean_math.js` | 済（2026-12-14、Claude が確認して当たり判定の形だけ直し、stage/base 4adb81b に取り込み） | G17 の Step 2・3・5・6・7 の計算部分 |
| S4 | T1 の写真の質感の変換（2K→1K・スマホ用512、AO・粗さ・金属を1枚にまとめる、一覧表と出典） | Dots RUN 1 のあと | 66 の手順3〜5（登録は Claude） |
| S5 | D2 の画像の仕上げ（透明部分の整理、スマホ用の縮小。継ぎ目は本人の指示で後回し、2026-12-14） | 済（2026-12-14、Claude が参考変換と照合、取り違えなし、stage/base 42a151b） | 63 の Claude の仕上げ |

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

## S2 の結果（2026-12-14）
- テッサの試験10本は合格（Node 22）。Claude が再実行して同じ結果。Claude の下書きの式と2万点で突き合わせて全関数一致（壁の箱だけ最大0.74 m の差。指示どおり t1 を含めて刻んだテッサの方が正しい）。
- テッサの疑問1が本物だった：floorAt が「中心から幅の半分より外は縁の高さ」にしていたが、壁の面はそれより最大約12 m 外にある。壁ぎわの空いた空間の7割が地面の下の扱いになっていた（最大244 m）。縁の始まりを「いちばん外の壁面」より外（幅の半分＋上部の傾き＋8 m）に移した。壁の面と縁のあいだは壁の箱（奥行き60 m）が当たり判定を受け持つ。試験「壁ぎわの空いた空間は地面より上」を足して合格。下の貼り付け文の式も直した。
- 疑問2（壁の箱の上端が縁より最大6 m 上）と疑問3（盆地の口の誤差8.4 m、上限9 m）は細かいので後回し（本人「細かいのは後回しに」）。

## S2 貼り付け文（2026-12-14）
- 宛先：Claude テッサ（新しい Sonnet）。前提：なし（S1 は確認済み）。
- 入力：Drive `My Drive/orbital-relay/tessa_S2/S2_inputs.zip`（61、68、S1 の完成品2本、はじめに.md）。
- 成果：`tessa_S2/S2_output.zip`。G15 はこれがあれば Step 2 を作らずにこのファイルを使う。
- 式は Claude が先に手元で組んで全試験を確かめた（廊下への食い込み0、壁の面のずれ最大4.8 m・盆地の開口7.3 m、箱は最大182個、穴なし）。G15 の元の式から直した点：幅が s=3000 と 6000 で段になっていたのをなめらかに、縁の高さは rimAt(s)=40+wallH(s)、盆地の床は平らな40、張り出しの限度を w/2−18 に、当たり箱は 8 m 区切り×高さ40 m の帯で面は中央値、表は読み込み時に一度だけ作る、z の表を −14500 まで延長（氷瀑が s 12800〜14000 にあるため）。

```
Claude テッサ TASK S2: canyon_shape.js for the game ORBITAL

This text is complete by itself. Do only what it asks. The attached zip S2_inputs.zip holds design documents and one finished example for reference; this text wins where they differ.

WHAT YOU MAKE
A pure JavaScript module that describes the shape of an ice canyon for a browser flight game (Three.js r187, plain ES modules, no build step), plus a Node test file. No 3D objects, no Three.js import, no drawing. Two files:
1. roman/js/stage/canyon/canyon_shape.js
2. roman/tests/stage/canyon/canyon_shape.test.mjs
Plus S2_REPORT.md.

INPUT (read first)
1. S2_inputs.zip, attached by the user. It holds:
   - roman/docs/relay/61_stage_ice_canyon_design.md (the stage design; sections 1 and 6 matter here)
   - roman/docs/relay/68_gemini_order_G15_canyon.md (the larger order this module belongs to; read only its "Step 2" for context; this text replaces that step)
   - roman/js/stage/landship/desert_shape.js and roman/tests/stage/landship/desert_shape.test.mjs (a finished module of the same kind for another stage; copy its style: the noise helpers, the test layout, PASS/FAIL lines)
2. If the zip is not attached or a file is missing, search for it (sub-folders, parent folders). If you still cannot find it, continue with this text alone and write that in S2_REPORT.md under ASSUMPTIONS. Do not stop and do not ask.
3. The same files are also on GitHub: repository dizz4izabella4-droid/20261111-lab, branch relay/ember-line (docs) and branch stage/base (the desert module). Use that only if you can read it and the zip is missing.

RULES FOR THE MODULE
1. ES module, `export` only. No imports. No globals. No Math.random (everything is seeded and repeatable). No eval, no new Function.
2. Units are metres in stage-local space: Z runs along the canyon (the player flies toward -Z), X is across, Y is up. s is the distance travelled along the canyon centreline (arc length), s = 0 at z = 0.
3. No allocation in the per-call functions (sOfZ, zOfS, width, wallH, rimAt, canyonFloor, overhang, halfBase, halfOpen, wallDist, icefallH, floorAt, wallBoxesAt): no new arrays or objects inside them. Tables are built once at module load.
4. All numbers below are exact. Write them as given.

STEPS (do them in this order; check each step before the next)
Step 1. Noise helpers, the same as desert_shape.js but with SEED = 6101:
   export const SEED = 6101;
   function fract(v) { return v - Math.floor(v); }
   export function hash1(i) { return fract(Math.sin(i * 127.1 + SEED * 311.7) * 43758.5453); }
   export function hash2(i, j) { return fract(Math.sin(i * 127.1 + j * 311.7 + SEED * 74.7) * 43758.5453); }
   export function smoothstep(a, b, v) { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
   export function noise(a, b): value noise in [0, 1], 1D when b is undefined, else 2D (exactly as in desert_shape.js).
Step 2. Constants:
   export const S_END = 12500, RIM = 260, PORT_Z = -11200, FINISH_Z = -11900, FLOOR_Y = 40, Z_END = -14500;
Step 3. Centreline and arc length:
   export function cx(z) { return 380 * Math.sin(z / 1700) + 160 * Math.sin(z / 530 + 1.3); }
   Table ST: a Float64Array of 2901 entries for z = 0, -5, -10, ..., -14500. ST[0] = 0; for i = 1..2900: z = -5 * i; ST[i] = ST[i - 1] + Math.hypot(5, cx(z) - cx(z + 5)).
   export function sOfZ(z):
     if z >= 0: return -z (the plateau before the canyon, straight).
     u = -z / 5; if u >= 2900: return ST[2900] + (u - 2900) * 5.
     else k = Math.floor(u); return ST[k] + (ST[k + 1] - ST[k]) * (u - k).
   export function zOfS(s): the inverse. if s <= 0: return -s. if s >= ST[2900]: return -14500 - (s - ST[2900]). Else binary search for k with ST[k] <= s < ST[k + 1] and return -5 * (k + (s - ST[k]) / (ST[k + 1] - ST[k])).
   Check: zOfS(sOfZ(z)) equals z within 1e-6 for 2000 values of z in [-14500, 0].
Step 4. Width, wall height, rim, floor:
   export function width(s):
     s < 0: 0
     s < 300: 60 + 240 * s / 300
     s < 3000: w1 = 330 + 70 * sin(s / 400); a = 300 + (w1 - 300) * smoothstep(300, 400, s); return a + (280 - a) * smoothstep(2800, 3000, s)
     s < 4200: 280 + (120 - 280) * (s - 3000) / 1200
     s < 5200: 120
     s < 6000: 120 + 100 * (s - 5200) / 800
     s < 9000: w3 = 220 + 40 * (0.5 + 0.5 * sin(s / 600)); return 220 + (w3 - 220) * smoothstep(6000, 6200, s)
     s < 9600: w9 = 220 + 40 * (0.5 + 0.5 * sin(9000 / 600)); return w9 + (1600 - w9) * smoothstep(9000, 9600, s)
     else: 1600
   export function wallH(s): s < 6000: 220; s < 9600: 220 + 20 * smoothstep(6000, 6200, s); else: Math.max(60, 240 - 180 * (s - 9600) / 2900).
   export function rimAt(s): s < 0 ? RIM : FLOOR_Y + wallH(s).   (the plateau height beside the canyon)
   export function canyonFloor(s): FLOOR_Y + 6 * noise(s / 90) * (1 - smoothstep(9000, 9600, s)).   (snow drifts; flat 40 in the basin, which is a frozen lake)
   Check: width, wallH and rimAt never jump: |f(s + 0.5) - f(s)| * 2 <= 1.5 for s in [0, 15000], except width in s 8990..9610 (the basin opening) where the limit is 4.
Step 5. Wall profile (t = height above the canyon floor):
   export function overhang(s, t): k = Math.floor(s / 200); hk = 60 + 140 * hash1(k); dk = 5 + 20 * hash1(k + 0.5); return dk * Math.max(0, 1 - Math.abs(t - hk) / 12).
   export function overhangH(s): return 60 + 140 * hash1(Math.floor(s / 200)).
   export function crack(s): c = Math.floor(s / 60); center = c * 60 + 10 + 40 * hash1(c + 0.25); return Math.abs(s - center) < 1.5 ? -2 : 0.   (a narrow notch; negative = the wall opens 2 m; visual and wallDist only, not in collision boxes)
   const TAN3 = Math.tan(3 * Math.PI / 180);
   export function halfBase(s, t): width(s) / 2 + (t > 150 ? (t - 150) * TAN3 : 0) + 8 * noise(s / 40, t / 30).
   export function halfOpen(s, t): Math.max(width(s) / 2 - 18, halfBase(s, t) - overhang(s, t)) - crack(s).
   export function wallDist(lx, ly, lz): signed distance across X from the open air to the wall (positive = inside rock).
     s = sOfZ(lz); if s < 0: return ly <= RIM ? 1 : -1 (before the canyon mouth everything below the plateau is rock).
     t = ly - canyonFloor(s); return Math.abs(lx - cx(lz)) - halfOpen(s, t).
Step 6. Glacier icefall (the backdrop wall behind the basin):
   export function icefallH(lx, lz): s = sOfZ(lz); if s < 12800 return 0. u = Math.min(1, (s - 12800) / 1200); e = smoothstep(0, 0.15, u);
     return 700 * smoothstep(0, 1, u) + e * (60 * noise(lx / 90, lz / 90) + 25 * noise(lx / 25, lz / 25) + 80 * Math.max(0, noise(lx / 60, lz / 60) - 0.3)).
Step 7. The port hook (another file places an existing port model in the basin later; this module only offers the hook):
   Module variables: PORT_FN = null and PX0, PZ0, PX1, PZ1 = 0.
   export function setPortGround(fn, x0, z0, x1, z1): stores them (fn(lx, lz) returns the port's ground height; the rectangle is its footprint). setPortGround(null, 0, 0, 0, 0) removes it.
Step 8. Floor:
   export function floorAt(lx, lz):
     s = sOfZ(lz);
     if s < 0: f = RIM + 6 * noise(lx / 120, lz / 120).
     else: d = Math.abs(lx - cx(lz)); edge = width(s) / 2 + Math.max(0, wallH(s) - 150) * Math.tan(3 * Math.PI / 180) + 8; f = d < edge ? canyonFloor(s) : rimAt(s) + 6 * noise(lx / 120, lz / 120).
     if PORT_FN: dx = Math.max(PX0 - lx, 0, lx - PX1); dz = Math.max(PZ0 - lz, 0, lz - PZ1); dist = Math.hypot(dx, dz);
       if dist < 150: p = PORT_FN(lx, lz); f = p + (f - p) * smoothstep(0, 150, dist).
     ice = icefallH(lx, lz); return ice > 0 ? Math.max(f, FLOOR_Y + ice) : f.
Step 9. Collision boxes for the walls. A box is 6 numbers [x0, y0, z0, x1, y1, z1] (min corner, max corner).
   a. export const BOX_MAX = 192.
   b. Cells are 8 m long in z: cell ci (ci = 0, 1, 2, ...) covers z from za = -8 * (ci + 1) to zb = za + 8. CELLS = Math.ceil(-Z_END / 8) + 1. At module load, fill a Float64Array FACE of CELLS * 16 entries:
      for each cell: sm = sOfZ(za + 4); H = wallH(sm);
        bands b = 0, 1, 2, ... with t0 = 40 * b while t0 < H; t1 = Math.min(H, t0 + 40):
          over the samples z = za, za + 2, za + 4, za + 6, za + 8 and t = t0, t0 + 5, ..., t1 (include t1 within 1e-9):
            r = cx(z) + halfBase(s, t) and l = cx(z) - halfBase(s, t) with s = sOfZ(z);
          FACE[ci * 16 + 2 * b] = (min r + max r) / 2 (the right wall face); FACE[ci * 16 + 2 * b + 1] = (min l + max l) / 2 (the left wall face).
        the overhang ledge: hk = overhangH(sm); over the same z samples and t = hk - 8, hk - 4, ..., hk + 8: h = Math.max(width(s) / 2 - 18, halfBase(s, t) - overhang(s, t)); r = cx(z) + h; l = cx(z) - h;
          FACE[ci * 16 + 14] = (min r + max r) / 2; FACE[ci * 16 + 15] = (min l + max l) / 2.
      (At most 6 bands, so entries 0..11 are bands and 14, 15 the ledge. Filling all cells takes about 0.1 s; that is fine at load.)
   c. export function wallBoxesAt(lx, lz, out): out is a Float64Array of BOX_MAX * 6 numbers owned by the caller. Return the number of boxes written.
      n = 0; z0 = Math.floor(lz / 8) * 8;
      for c = -6 .. 6: za = z0 + 8 * c; zb = za + 8; if za + 4 > 0 skip (no canyon there); ci = -za / 8 - 1; if ci >= CELLS skip.
        sm = sOfZ(za + 4); H = wallH(sm); fl = canyonFloor(sm);
        for each band b as in 9b: fr = FACE[ci * 16 + 2 * b]; fL = FACE[ci * 16 + 2 * b + 1]; ya = (t0 === 0) ? fl - 10 : fl + t0; yb = fl + t1;
          write [fr, ya, za, fr + 60, yb, zb] (right wall, 60 m deep into rock) and [fL - 60, ya, za, fL, yb, zb] (left wall).
        if hk + 8 <= H (hk = overhangH(sm)): write [FACE[ci*16+14], fl + hk - 8, za, FACE[ci*16+14] + 60, fl + hk + 8, zb] and [FACE[ci*16+15] - 60, fl + hk - 8, za, FACE[ci*16+15], fl + hk + 8, zb].
        Before writing two boxes, if n + 2 > BOX_MAX return n.
      return n.
   Check: the largest count is 182 or less.
Step 10. The test file roman/tests/stage/canyon/canyon_shape.test.mjs (same layout as desert_shape.test.mjs; a fixed simple LCG for random numbers, never Math.random). Each test prints "PASS name" or "FAIL name: reason"; the last line is exactly ALL_PASSED=true or ALL_PASSED=false. Tests:
   (1) noise range and repeatability (1000 points).
   (2) zOfS(sOfZ(z)) round trip within 1e-6 (2000 values); sOfZ(500) === -500; sOfZ is increasing as z decreases.
   (3) continuity of width, wallH and rimAt (Step 4 check); print the largest step of each.
   (4) clear corridor: 3000 random points with s in [0, 12500], z = zOfS(s), x = cx(z) + (random in -1..1) * (width(s) / 2 - 25), y from canyonFloor(s) + 15 to rimAt(s); no point is strictly inside any box from wallBoxesAt(x, z, out). Print the largest box count seen.
   (5) wall faces: 2000 random wall points: s in [0, 12400], z = zOfS(s), t in [0, wallH(s) - 1], side = +1 or -1, surface x sx = cx(z) + side * halfBase(s, t), y = canyonFloor(sOfZ(Math.floor(z / 8) * 8 + 4)) + t. Among the boxes from wallBoxesAt(sx, z, out) that contain y and z and lie on that side (right: x0 < sx + 60; left: x1 > sx - 60), take the face (right: x0; left: x1) closest to sx. There must always be one (no holes), and |face - sx| <= 6 outside s 8950..9650 and <= 9 inside it. Print the worst of each.
   (6) floor: canyonFloor is within 40..46 for s < 9000 and exactly 40 for s > 9600; floorAt on the centreline equals canyonFloor(s); floorAt 200 m beyond the edge (x = cx + width / 2 + 200) is within rimAt(s) .. rimAt(s) + 6 for s in 0..12000.
   (7) port hook: setPortGround((x, z) => 0, -200, -11400, 200, -11000); floorAt(0, -11200) === 0; floorAt(360, -11200) equals what it was without the hook (within 1e-9); walking x from 200 to 400 in 1 m steps never changes floorAt by more than 2 m per step. Then setPortGround(null, 0, 0, 0, 0).
   (8) icefall: floorAt(cx(zOfS(12700)), zOfS(12700)) === 40; floorAt(cx(zOfS(14000)), zOfS(14000)) >= 740.
   (9) no allocation and speed: 100000 calls each of floorAt, wallDist and wallBoxesAt (one reused out array); heap growth (after global.gc() if available) under 2 MB; print the ms of each (expected roughly 30, 90, 700 on a laptop).
   (10) determinism: the sum of floorAt over a 41 x 41 grid (x -1000..1000, z 1000..-14000) printed, equal on a second run in the same process.
Step 11. If you can run Node (node 22 or newer), run the test and copy its full output into S2_REPORT.md. If you cannot run Node, write "NOT RUN" there. Do not install anything.

PROHIBITIONS
1. Do not create, edit or delete any file other than the two files and S2_REPORT.md.
2. No npm install, no packages, no network access in the code.
3. Do not change any number given in this text. If a number seems wrong, keep it and write your doubt in S2_REPORT.md.
4. No names, designs or data from other games or films.

DELIVERY
1. Make one zip named S2_output.zip with the two files at their full paths (roman/js/..., roman/tests/...) and S2_REPORT.md at the top. Offer it for download.
2. Also print each file in full in its own code block headed by its path (never partial files or diffs), so it can be copied if the zip fails.
3. The user saves S2_output.zip to Google Drive: My Drive/orbital-relay/tessa_S2/.
4. Do not commit or push anything to GitHub.

S2_REPORT.md must have: the files, the test output (or NOT RUN), the largest steps of test (3), the largest box count, the worst face errors of test (5), ASSUMPTIONS, doubts.

ACCEPTANCE (Claude checks; all must be true)
1. node --check passes for both files.
2. node roman/tests/stage/canyon/canyon_shape.test.mjs prints ALL_PASSED=true.
3. The module has no import line, no Math.random, and allocates nothing in the per-call functions of rule 3.
4. Every exported name of Steps 1 to 9 exists with exactly that name.

END OF TASK S2
```


## S3 の結果（2026-12-14）
- テッサの試験11本は合格（Node 22）。Claude が再実行して同じ結果。Claude の参考版と2万点で比べて、全部の関数が一致（太陽の角度の差 4e-14 だけ）。
- 直したのは当たり判定の形だけ（テッサの申し送り1・2）：船首・船尾を幅±120の箱1つずつ、両脇に翼の筒2本としていたため、見える船体（先端へ細くなる六角形、翼なし）から最大130 m離れた所に見えない壁があり、逆に船体の付け根では中に入り込める穴があった。船首・船尾をそれぞれ4段の箱にして見える形に沿わせ、翼の筒をなくした。試験「collision follows the visible hull」を足した（直す前は壁1798か所・穴552か所、直した後は0）。押し出しの試験は7通りの乱数で56万こま、はまりなし。
- 申し送り3（沈む途中の3秒間、vel に落下の動きが入らない）は小さいので後回し。押し出しが毎こま位置を直すので遊びは壊れない。
- 船底の先端がバリアの楕円体からわずかに出る点（1.5%）も後回し（船体の先端は撃っても何も起きない）。
- 下の貼り付け文の HULL_BOXES と押し出しの手順は直した版に替えてある。G17 の注文（72）も「箱10個、見える船体を70の形どおりに作る」に直した。

## S3 貼り付け文（2026-12-14）

- 入力：Drive `My Drive/orbital-relay/tessa_S3/S3_inputs.zip`（file id 1g0tTBqgvXFUrAgXEY6ezQJP0gzi1hM5k。70・72、砂漠の完成例、はじめに.md）。
- 成果：`tessa_S3/S3_output.zip`。G17 はこれを import して、姿勢・バリア・押し出し・よろい戸の式を自分で書かない。
- Claude が式を下書きで検算済み（試験11本すべて合格、押し出しは7通りの種で各8万フレーム重なりなし）。
- 検算で見つけて直したこと：設計の「バリア＝船体の1.15倍の楕円体」だと船体の角と発生器（±170, ±560）が膜の外に出ていた。バリアを半径 260・150・720 にし、発生器を (±110, 80, ±420) に移し、船体の形（上から見て六角形、先端に向けて甲板が下がる）を 70 に書いた。塔は膜の上に突き出る。当たり判定は箱4つ（中央・艦首・艦尾・塔）と翼の円柱2本。塔の箱は船体の中まで下ろさないと、塔の付け根で押し出しが船体に押し込む向きになるので y 0 から。沈むときの機首下げの向きの符号も確かめた。

```
Claude テッサ TASK S3: ocean_math.js for the game ORBITAL

This text is complete by itself. Do only what it asks. The attached zip S3_inputs.zip holds design documents and one finished example for reference; this text wins where they differ.

WHAT YOU MAKE
A pure JavaScript module with the math of a sky-over-the-sea stage for a browser flight game (Three.js r187, plain ES modules, no build step): the path and tilt of a large flying carrier, its shield (an ellipsoid) and where a straight beam meets it, pushing the player out of the carrier, the timing of 6 belly fans whose shutters open and close, and the sun direction. No 3D objects, no Three.js import, no drawing. Two files:
1. roman/js/stage/ocean/ocean_math.js
2. roman/tests/stage/ocean/ocean_math.test.mjs
Plus S3_REPORT.md.

INPUT (read first)
1. S3_inputs.zip, attached by the user. It holds:
   - roman/docs/relay/70_stage_ocean_dogfight_design.md (the stage design; sections 2 and 3 matter here)
   - roman/docs/relay/72_gemini_order_G17_ocean.md (the larger order this module belongs to; read only Steps 2, 3, 5, 6 and 7 for context; this text replaces the math in them)
   - roman/js/stage/landship/desert_shape.js and roman/tests/stage/landship/desert_shape.test.mjs (a finished module of the same kind; copy its style: the test layout, PASS/FAIL lines)
2. If the zip is not attached or a file is missing, search for it (sub-folders, parent folders). If you still cannot find it, continue with this text alone and write that in S3_REPORT.md under ASSUMPTIONS. Do not stop and do not ask.
3. The same files are also on GitHub: repository dizz4izabella4-droid/20261111-lab, branch relay/ember-line (docs) and branch stage/base (the desert module). Use that only if you can read it and the zip is missing.

RULES FOR THE MODULE
1. ES module, `export` only. No imports. No globals. No Math.random. No eval, no new Function.
2. Units: metres, seconds, radians. Y is up. Two spaces: world space (the stage) and carrier space (local to the carrier: -Z is the bow / the direction it flies, +X its right side, +Y up; the carrier centre is the origin).
3. Vectors are plain objects with fields x, y, z; a quaternion has x, y, z, w. Read and write only those fields (so Three.js Vector3 and Quaternion objects work too). Never create objects or arrays inside the exported functions; write into the `out` object the caller gives. The one module-level scratch object `_n` in Step 7 is allowed.
4. All numbers below are exact. Write them as given.

STEPS (do them in this order; check each step before the next)
Step 1. Constants (all exported):
   const DEG = Math.PI / 180;   (not exported)
   export const FLOOR = 400, SOFT = 600, PUSH_MAX = 40;
   export const CIRCLE_C = { x: 0, y: 2200, z: 0 }, CIRCLE_R = 6000, CARRIER_V = 60;
   export const BANK = 3 * DEG, ANG0 = 1.94505;
   export const SPAWN = { x: -9000, y: 2600, z: 4000 };
   export const BARRIER = { a: 260, b: 150, c: 720 };
   export const EMITTERS = [{ x: 110, y: 80, z: 420 }, { x: -110, y: 80, z: 420 }, { x: 110, y: 80, z: -420 }, { x: -110, y: 80, z: -420 }];
   export const EMITTER_TOP = 14;
   export const FANS = [{ x: 120, y: -80, z: -350 }, { x: -120, y: -80, z: -350 }, { x: 120, y: -80, z: 0 }, { x: -120, y: -80, z: 0 }, { x: 120, y: -80, z: 350 }, { x: -120, y: -80, z: 350 }];
   export const VENT = { x: 0, y: 80, z: -100, w: 40, l: 60 };
   export const HULL_BOXES = [
     [-190, -80, -250, 190, 80, 250],
     [-172.5, -80, -337.5, 172.5, 80, -250], [-137.5, -80, -425, 137.5, 80, -337.5], [-102.5, -80, -512.5, 102.5, 76.25, -425], [-67.5, -80, -600, 67.5, 58.75, -512.5],
     [-172.5, -80, 250, 172.5, 80, 337.5], [-137.5, -80, 337.5, 137.5, 80, 425], [-102.5, -80, 425, 102.5, 76.25, 512.5], [-67.5, -80, 512.5, 67.5, 58.75, 600],
     [-35, 0, 310, 35, 240, 390]];
      (each box is [x0, y0, z0, x1, y1, z1] in carrier space: middle hull, bow, stern, tower. The tower box starts at y 0 on purpose, inside the hull.)
      (each box is [x0, y0, z0, x1, y1, z1] in carrier space: middle hull, bow in 4 steps, stern in 4 steps, tower. The steps follow the visible taper. The tower box starts at y 0 on purpose, inside the hull.)
   export const LOUVRE_PERIOD = 12, LOUVRE_OPEN = 4, FAN_STAGGER = 2;
   export const SUN_BREAK = 12 * DEG, MISSILE_V = 450, MISSILE_TURN = 1.2, MISSILE_LIFE = 12, CLIMB_KM = 15;
   export const SINK_DROP = 40, SINK_LIST = 2 * DEG, SINK_EASE = 3, SINK_PITCH = 8 * DEG, SINK_RATE = 8, SINK_MAX = 900;
   export const SUN_DIR = { x: 0.063607, y: 0.848048, z: 0.526088 };
   Right after SUN_DIR, normalise it once at load (divide each field by its length).
Step 2. Helpers:
   export function smoothstep(a, b, v) { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
   export function floorPush(y) { return PUSH_MAX * Math.min(1, Math.max(0, (SOFT - y) / (SOFT - FLOOR))); }
Step 3. Carrier pose. export function carrierPose(t, sink, out):
   t = seconds since stage start. sink = { lost, sinceLast, since4 }: lost = fans destroyed (0..6), sinceLast = seconds since the latest fan was destroyed, since4 = seconds since the 4th fan was destroyed (0 if fewer than 4). out = { pos, quat, vel }. Return out.
   ang = ANG0 + CARRIER_V / CIRCLE_R * t; c = cos(ang); s = sin(ang); forward f = (fx, 0, fz) with fx = -s, fz = c.
   n = min(sink.lost, 6); steps = n > 0 ? n - 1 + smoothstep(0, SINK_EASE, sink.sinceLast) : 0.
   drop = SINK_DROP * steps; pitch = 0; vy = 0.
   if n >= 4: pitch = SINK_PITCH * smoothstep(0, SINK_EASE, sink.since4); d = SINK_RATE * max(0, sink.since4); drop += min(SINK_MAX, d); if sink.since4 > 0 and d < SINK_MAX: vy = -SINK_RATE.
   roll = BANK + SINK_LIST * steps.
   pos = (CIRCLE_C.x + CIRCLE_R * c, CIRCLE_C.y - drop, CIRCLE_C.z + CIRCLE_R * s); vel = (fx * CARRIER_V, vy, fz * CARRIER_V).
   Rotation matrix columns (carrier X, Y, Z axes in world space). cr = cos(roll), sr = sin(roll), cp = cos(pitch), sp = sin(pitch):
     X = (-fz * cr, -sr, fx * cr)
     Y0 = (-fz * sr, cr, fx * sr)
     Z0 = (-fx, 0, -fz)
     Y = cp * Y0 - sp * Z0
     Z = cp * Z0 + sp * Y0
   (X points toward the circle centre and its tip dips by roll; the pitch tips the bow down.)
   m00 = X.x, m10 = X.y, m20 = X.z, m01 = Y.x, m11 = Y.y, m21 = Y.z, m02 = Z.x, m12 = Z.y, m22 = Z.z. Quaternion from the matrix, exactly:
     tr = m00 + m11 + m22; q = out.quat;
     if (tr > 0) { S = 0.5 / Math.sqrt(tr + 1); q.w = 0.25 / S; q.x = (m21 - m12) * S; q.y = (m02 - m20) * S; q.z = (m10 - m01) * S; }
     else if (m00 > m11 && m00 > m22) { S = 2 * Math.sqrt(1 + m00 - m11 - m22); q.w = (m21 - m12) / S; q.x = 0.25 * S; q.y = (m01 + m10) / S; q.z = (m02 + m20) / S; }
     else if (m11 > m22) { S = 2 * Math.sqrt(1 + m11 - m00 - m22); q.w = (m02 - m20) / S; q.x = (m01 + m10) / S; q.y = 0.25 * S; q.z = (m12 + m21) / S; }
     else { S = 2 * Math.sqrt(1 + m22 - m00 - m11); q.w = (m10 - m01) / S; q.x = (m02 + m20) / S; q.y = (m12 + m21) / S; q.z = 0.25 * S; }
Step 4. Space conversion. A private function, exactly:
   function rotate(qx, qy, qz, qw, x, y, z, out) {
     const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
     out.x = ix * qw - iw * qx - iy * qz + iz * qy;
     out.y = iy * qw - iw * qy - iz * qx + ix * qz;
     out.z = iz * qw - iw * qz - ix * qy + iy * qx;
     return out;
   }
   pose is the out object of carrierPose. Read all input fields into locals before writing out (out may be the same object as the input).
   export function dirToWorld(pose, d, out): rotate by pose.quat.
   export function dirToLocal(pose, d, out): rotate by the inverse (-q.x, -q.y, -q.z, q.w).
   export function toWorld(pose, p, out): rotate by pose.quat, then add pose.pos.
   export function toLocal(pose, p, out): subtract pose.pos, then rotate by the inverse.
Step 5. Barrier (carrier space).
   export function insideBarrier(p): (p.x / BARRIER.a)^2 + (p.y / BARRIER.b)^2 + (p.z / BARRIER.c)^2 < 1.
   export function rayBarrier(o, d, L): o = beam start, d = beam direction (unit length), L = beam length, all in carrier space. Returns the distance along the beam to the first shell crossing in (0, L], or L if there is none.
     o' = (o.x / a, o.y / b, o.z / c), d' = (d.x / a, d.y / b, d.z / c) (do not normalise d').
     A = d'.d', B = 2 o'.d', C = o'.o' - 1. If A === 0 return L. disc = B * B - 4 * A * C; if disc < 0 return L.
     r = sqrt(disc); t1 = (-B - r) / (2A); t2 = (-B + r) / (2A). If 0 < t1 <= L return t1; if 0 < t2 <= L return t2; return L.
     (A beam starting inside that leaves through the shell also stops on it.)
Step 6. Louvres (fan shutters), fan index i = 0..5:
   function phase(i, t) { const v = (t + i * FAN_STAGGER) % LOUVRE_PERIOD; return v < 0 ? v + LOUVRE_PERIOD : v; }
   export function louvreK(i, t): ph = phase(i, t); if ph >= LOUVRE_OPEN return 0; return smoothstep(0, 0.5, ph) * (1 - smoothstep(LOUVRE_OPEN - 0.5, LOUVRE_OPEN, ph)).
   export function fanOpen(i, t): louvreK(i, t) > 0.5. (A fan can take damage only when this is true.)
   export function nextOpenIn(t, aliveMask): aliveMask bit i set = fan i alive. For each living fan: ph = phase(i, t); wait = ph < LOUVRE_OPEN ? 0 : LOUVRE_PERIOD - ph. Return the smallest wait, or Infinity if no fan is alive.
   export function louvreBar(t, aliveMask): if (aliveMask & 63) === 0 return 0; else return 1 - nextOpenIn(t, aliveMask) / LOUVRE_PERIOD.
Step 7. Push-out (carrier space). export function carrierPushOut(p, r, outN): p = player centre, r = player radius. Tests every box of HULL_BOXES; returns the deepest overlap depth (0 if none) and writes that shape's outward unit normal into outN (outN is left unchanged when the result is 0). The caller moves the player by outN * depth.
   Box [x0, y0, z0, x1, y1, z1]:
     q = p clamped into the box per axis; d = p - q.
     If |d| > 0: if |d| >= r no overlap; else normal = d / |d|, depth = r - |d|.
     If |d| === 0 (centre inside): ex = min(p.x - x0, x1 - p.x), ey = min(p.y - y0, y1 - p.y), ez = min(p.z - z0, z1 - p.z). The smallest of ex, ey, ez picks the axis (ties: x before y before z). The normal points to the nearer face on that axis (-1 if p is nearer the low face, else +1); depth = that distance + r.
   Keep one module-level scratch object `const _n = { x: 0, y: 0, z: 0 };` for the per-shape normal; copy into outN only for the deepest shape.
Step 8. Sun.
   export function sunAngle(d): angle in radians between d (any length) and SUN_DIR; Math.PI if |d| is 0; clamp the cosine to [-1, 1] before Math.acos.
   export function missileLosesSun(d): sunAngle(d) < SUN_BREAK. (d is the missile-to-player direction.)
Step 9. The test file roman/tests/stage/ocean/ocean_math.test.mjs (same layout as desert_shape.test.mjs). Random numbers only from this LCG: let seed = 12345; rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }. Each test prints "PASS name" or "FAIL name: reason" and may print one indented line of numbers; the last line is exactly ALL_PASSED=true or ALL_PASSED=false. NOSINK = { lost: 0, sinceLast: 0, since4: 0 }. Tests:
   (1) floor push: floorPush(700) 0, (600) 0, (500) 20, (400) 40, (300) 40, each within 1e-9.
   (2) start pose: carrierPose(0, NOSINK): distance from pos to SPAWN is 7000 within 1 m; the carrier comes toward the player: dot(normalise(vel.x, vel.z), normalise(SPAWN.x - pos.x, SPAWN.z - pos.z)) > 0.95. Print both.
   (3) pose basis at t = 0, NOSINK: |quat| = 1 within 1e-9; dirToWorld((0, 0, -1)) equals vel / CARRIER_V within 1e-9; dirToWorld((1, 0, 0)).y equals -sin(BANK) within 1e-9; the x, z part of dirToWorld((1, 0, 0)) points to CIRCLE_C (normalised dot > 0.99); pose at t = 2 * PI * CIRCLE_R / CARRIER_V is back at the t = 0 position within 0.01 m.
   (4) round trip: 1000 times: lost = floor(rnd() * 7), t = rnd() * 1200, sink = { lost, sinceLast: rnd() * 5, since4: lost >= 4 ? rnd() * 200 : 0 }, p with each field (rnd() * 2 - 1) * 2000; toLocal(toWorld(p)) equals p within 1e-6.
   (5) sinking at t = 0 (y0 = the NOSINK pos.y), each within 1e-9: { 1, 0, 0 } -> y0; { 1, 3, 0 } -> y0 - 40; { 2, 1.5, 0 } -> y0 - 60; { 2, 3, 0 } -> dirToWorld((1, 0, 0)).y = -sin(7 deg); { 4, 3, 3 } -> dirToWorld((0, 0, -1)).y = -sin(8 deg) * cos(11 deg), pos.y = y0 - 184, vel.y = -8; { 4, 3, 1000 } -> pos.y = y0 - 1060, vel.y = 0. (Written as { lost, sinceLast, since4 }.)
   (6) barrier: every emitter top (e.x, e.y + EMITTER_TOP, e.z) is inside. 200 beams: emitter k % 4; th = rnd() * 2 PI, ph = (rnd() - 0.3) * 1.4, D = 900 + rnd() * 1500; o = emitter + D * (cos ph cos th, sin ph, cos ph sin th); if o is inside the barrier draw again (do not count it); d = normalise(emitter - o), L = |emitter - o|; t = rayBarrier(o, d, L) must be < L and the point o + d * t must be on the shell: |sqrt((x/a)^2 + (y/b)^2 + (z/c)^2) - 1| * 720 <= 1. From inside: o = (0, 120, 200) toward EMITTERS[0] with L = the distance returns exactly L; o = (0, 120, 200), d = (1, 0, 0), L = 1000 returns less than 1000 and ends on the shell (same 1 m rule).
   (7) louvres: stepping t from 0 to 12 by 0.001, fan 0 has louvreK > 0 for 4 s (within 0.01) and fanOpen for 3.5 s (within 0.01); for every fan, fanOpen never holds while louvreK is 0; the first t > 0 where louvreK(i, t) > 0 and louvreK(i, t - 0.001) === 0 is 0 (none found counts as 0), 10, 8, 6, 4, 2 for i = 0..5 (within 0.01); nextOpenIn(0, 1 << 5) = 2; louvreBar(0, 63) = 1; louvreBar(0, 0) = 0.
   (8) sun: |SUN_DIR| = 1 within 1e-5; its elevation asin(y) is 58 deg within 0.05; it is on the right of the start heading: h = normalise(pos.x - SPAWN.x, pos.z - SPAWN.z) at t = 0, right = (-h.z, 0, h.x), dot(SUN_DIR, right) > 0.3; SUN_DIR turned by 11 deg (about any axis perpendicular to it) loses lock, turned by 13 deg does not.
   (9) push-out: 40 approach paths. For each: th = rnd() * 2 PI, ph = (rnd() - 0.5) * 2, start p = (1500 cos ph cos th, 450 sin ph, 1500 cos ph sin th); goal g = ((rnd() * 2 - 1) * 150, (rnd() * 2 - 1) * 100, (rnd() * 2 - 1) * 550). 400 frames: move p 5 m toward g (if farther than 5 m); then up to 3 times: depth = carrierPushOut(p, 6, n); if depth <= 0 stop; p += n * depth. After the frame, carrierPushOut(p, 6, n) must be <= 0.01. 16000 frames, no failures. Print the count of bad frames.
   (10) no allocation and speed: 100000 calls each of carrierPose (with NOSINK and one reused out), toLocal, rayBarrier and carrierPushOut (reused objects); heap growth (after global.gc() if available) under 2 MB; print the ms of each (expected about 15, 5, 6, 9 on a laptop).
   (11) determinism: the sum of pos.x + pos.y + pos.z + quat.x + quat.y + quat.z + quat.w over t = 0, 1, ..., 600 (NOSINK) printed, equal on a second run in the same process.
Step 10. If you can run Node (node 22 or newer), run the test (node --expose-gc if you can) and copy its full output into S3_REPORT.md. If you cannot run Node, write "NOT RUN" there. Do not install anything.

PROHIBITIONS
1. Do not create, edit or delete any file other than the two files and S3_REPORT.md.
2. No npm install, no packages, no network access in the code.
3. Do not change any number given in this text. If a number seems wrong, keep it and write your doubt in S3_REPORT.md.
4. No names, designs or data from other games or films.

DELIVERY
1. Make one zip named S3_output.zip with the two files at their full paths (roman/js/..., roman/tests/...) and S3_REPORT.md at the top. Offer it for download.
2. Also print each file in full in its own code block headed by its path (never partial files or diffs), so it can be copied if the zip fails.
3. The user saves S3_output.zip to Google Drive: My Drive/orbital-relay/tessa_S3/.
4. Do not commit or push anything to GitHub.

S3_REPORT.md must have: the files, the test output (or NOT RUN), ASSUMPTIONS, doubts.

ACCEPTANCE (Claude checks; all must be true)
1. node --check passes for both files.
2. node roman/tests/stage/ocean/ocean_math.test.mjs prints ALL_PASSED=true.
3. The module has no import line, no Math.random, and allocates nothing in the exported functions.
4. Every exported name of Steps 1 to 8 exists with exactly that name.

END OF TASK S3
```

## S5 貼り付け文（2026-12-14）

- RUN 2・3 の12枚は Claude が確認済み：名前・寸法・透明（空と地平線の札の空は完全に透明、下端は不透明）・文字なし。直すのは2点だけ：
  - a13・a14 などの透明部分に、見えない（不透明度 0〜1/255）赤や黄の色ノイズがある。縮小するとふちに色がにじむので、不透明度2以下を0にし、透明部分の色を隣の色で埋める（色のにじみ止め）。
  - a15_mesas_2 だけ下端が透明へ消えていて、空の色が帯になって見える。870行目から下を不透明なもやに替える。
- 大きさ：PC は元の大きさのまま（拡大しない。63 の表の 2048 は元が 1536 なので 1536 にした）。スマホは札 768×512、図集 512²、泡と台座の飾り 256²。Claude の試作で 24 ファイル合計 3.4MB、スマホは2ステージとも 1MB 未満。
- 入力：12枚の PNG（Drive `stage_art/D2_images/` にあるもの）を本人がそのまま添付する。`tessa_S5/S5_inputs_1.zip`（a05・a06・a07_1・a07_2）だけは Drive に置けたが、残りは Drive に送れる1回の大きさ（約7.5MB）を超えたので置いていない。貼り付け文は PNG の直接添付でも zip でも動くように書いた。
- 成果：`tessa_S5/S5_output.zip`。Claude が確かめて stage/base に取り込み、CREDITS.md に「このゲーム用に Dots が生成（D2）」として載せる。

```
Claude テッサ TASK S5: finish 12 stage images for the game ORBITAL (transparency tidy, WebP for PC and phone)

This text is complete by itself. Do only what it asks. Do not judge or change how the pictures look.

WHAT YOU MAKE
24 WebP files (each of 12 PNG images in a PC size and a phone size), made by one Python script, plus S5_REPORT.md. Nothing else.

INPUT (read first)
1. The user attaches these 12 PNG files, either directly or inside zips named S5_inputs_1.zip, S5_inputs_2.zip, ... (any number):
   a05_strata.png, a06_bubbles.png, a07_ice_mountains_1.png, a07_ice_mountains_2.png, a07_ice_mountains_3.png, a17_pad_decals.png,
   a13_ship_decals.png, a14_grime.png, a15_mesas_1.png, a15_mesas_2.png, a15_mesas_3.png, a16_sandstorm.png
2. Unzip any zips. Put all 12 PNG files in one folder named src/. Ignore はじめに.md and any other file.
3. If a file is missing, search for it (sub-folders, parent folders). If you still cannot find a file, skip that file, finish the others, and list it in S5_REPORT.md under MISSING. Do not stop and do not ask.

TOOLS
Python 3 with Pillow (PIL) and numpy. Pillow must be able to write WebP: check with `from PIL import features; print(features.check('webp'))`. If it prints False or Pillow or numpy is missing, write "CANNOT RUN: <reason>" in S5_REPORT.md, still deliver the script (Step 7), and stop. Do not install anything.

THE PLAN TABLE (exact; stage, file, PC size, phone size, has alpha)
canyon   a05_strata.png           PC 1536x1024  phone 768x512  alpha no
canyon   a06_bubbles.png          PC 1024x1024  phone 256x256  alpha yes
canyon   a07_ice_mountains_1.png  PC 1536x1024  phone 768x512  alpha yes
canyon   a07_ice_mountains_2.png  PC 1536x1024  phone 768x512  alpha yes
canyon   a07_ice_mountains_3.png  PC 1536x1024  phone 768x512  alpha yes
canyon   a17_pad_decals.png       PC 1024x1024  phone 256x256  alpha yes
landship a13_ship_decals.png      PC 1536x1536  phone 512x512  alpha yes
landship a14_grime.png            PC 1536x1536  phone 512x512  alpha yes
landship a15_mesas_1.png          PC 1536x1024  phone 768x512  alpha yes
landship a15_mesas_2.png          PC 1536x1024  phone 768x512  alpha yes
landship a15_mesas_3.png          PC 1536x1024  phone 768x512  alpha yes
landship a16_sandstorm.png        PC 1536x1024  phone 768x512  alpha no
(Width x height in pixels. Every PC size equals the source size, so PC images are never resized.)

STEPS (write one script named s5_finish.py that does Steps 1 to 5 for every row of the table, in table order)
Step 1. Open the PNG. If "alpha no": convert to RGB and go to Step 5.
Step 2. If "alpha yes": convert to RGBA and make a numpy array a (uint8, shape H x W x 4). Set every alpha value that is 2 or less to 0. Change nothing else in this step.
Step 3. Only for a15_mesas_2.png (its bottom edge fades out; it must end in solid haze like the other two):
   r0 = 870. base = the RGB of row r0 (shape W x 3, as float). m = the mean of base over all columns (3 numbers).
   For every row y from r0 to H-1: t = (y - r0) / (H - 1 - r0); RGB of row y = round(base * (1 - t) + m * t); alpha of row y = 255.
Step 4. Colour bleed (stops dark or coloured fringes when the game shrinks the image). Work on the array from Step 2 or 3:
   1. filled = (alpha >= 128). If no pixel is filled, use filled = (alpha > 0).
   2. mean = the mean RGB of the filled pixels (as float).
   3. rgb = the RGB of the array as float32.
   4. Repeat 32 times (stop early if every pixel is filled):
      for each pixel that is not filled, look at its 4 neighbours (up, down, left, right; no wrap-around at the image edges);
      if one or more neighbours are filled, set this pixel's rgb to the average rgb of those filled neighbours.
      Mark these pixels as filled only after the whole pass (one ring per pass).
   5. Every pixel still not filled: rgb = mean.
   6. Write the new rgb back ONLY into pixels whose alpha is 0 (rounded, clipped to 0..255). Pixels with alpha 1..255 keep their original RGB. Alpha does not change in this step.
   (Use numpy for the passes; a pure Python per-pixel loop is too slow.)
Step 5. Save two WebP files with the source name and .webp:
   PC:    out/roman/textures/stage/<stage>/pc/<name>.webp  at the PC size (no resize).
   Phone: out/roman/textures/stage/<stage>/sp/<name>.webp  resized to the phone size with Image.LANCZOS.
   Alpha yes: save with format "WEBP", quality=90, alpha_quality=90, method=6, exact=True. (exact=True is required: without it WebP throws away the bleed colours from Step 4.)
   Alpha no:  save with format "WEBP", quality=85, method=6.
   Example name: out/roman/textures/stage/landship/sp/a13_ship_decals.webp
Step 6. Check every output file (write the results into S5_REPORT.md as a table):
   1. It opens with Pillow; its size equals the table; mode is RGBA for alpha yes, RGB for alpha no.
   2. File size in bytes.
   3. For alpha yes: share of pixels with alpha 0, and mean alpha of the bottom row.
   4. Totals: bytes of canyon/pc, canyon/sp, landship/pc, landship/sp.
   Pass lines (all must be true; write PASS or FAIL for each):
   a. 24 files exist with exact names and sizes.
   b. Every file is 10 MB or less.
   c. canyon/sp and landship/sp are each 2 MB or less in total.
   d. a15_mesas_2 PC: mean alpha of the bottom row is 255.
   e. a07_ice_mountains_1..3 and a15_mesas_1..3 PC: the top row of each has only alpha 0 (the sky stays clear).
Step 7. Make S5_output.zip containing: the folder out/roman/... with the 24 files (keep the paths starting at roman/), s5_finish.py, and S5_REPORT.md at the top. Offer it for download.

PROHIBITIONS
1. Do not change colours, contrast, sharpness or content of any image, except Step 3 and Step 4 exactly as written.
2. Do not crop, pad, flip, rotate, or resize the PC files.
3. Do not check or fix tiling seams (the user said seams are not checked for now).
4. Do not create any other file, do not rename, do not skip Step 4.
5. Do not use any image from anywhere else, and do not generate images.
6. If something in this text seems wrong, keep to the text and write your doubt in S5_REPORT.md.

S5_REPORT.md must have: the check table and the pass lines from Step 6, MISSING (or none), ASSUMPTIONS, doubts, and the Pillow version.

RETURN
The user puts S5_output.zip into Google Drive My Drive/orbital-relay/tessa_S5/. If you can push to GitHub repository dizz4izabella4-droid/20261111-lab, you may also push the same files to a new branch tessa/s5 (never to main or any existing branch). If you cannot, the zip is enough.

END OF TASK S5
```
