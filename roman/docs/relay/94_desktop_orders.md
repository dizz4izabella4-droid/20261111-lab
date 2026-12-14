# デスクトップ版ノラ（本人の Mac の Claude）向けの指示書

- 2026-12-14 本人「必要な素材はデスクトップ版ノラにダウンロードしてもらって」。素材のダウンロード（CC0 の質感・音・参考資料）はここに書き、Claude が出典と使用許諾を確かめてから出す。
- 形：1枚で完結、候補は Claude が存在と許諾を確かめたもの、保存先は Drive `My Drive/orbital-relay/...`、最後に決まった形の報告（`desktop_runs/DESKTOP_N<n>_REPORT.md` と最後のメッセージ）。
- 届いたら Claude が中身を確かめて、変換・色合わせ・登録を行う。

## 順番表

| 番号 | 中身 | 保存先（My Drive/orbital-relay/） | 前提 |
|---|---|---|---|
| N1 | T1 写真の質感8種のダウンロード（元は Dots RUN 1） | stage_art/T1_cc0/ | なし（2026-12-14 PARTIAL 5/8：法線マップ3つが Drive の1回の上限超え） |
| N1b | N1 の残り：法線マップ3つを Drive に置く | stage_art/T1_cc0/ | N1 |

## N1 貼り付け文（2026-12-14）

- 候補は ambientCG の API で存在とタグを確かめた（2026-12-14）。許諾：ambientCG は CC0 1.0（docs.ambientcg.com/license）、Poly Haven は CC0（polyhaven.com/license）、どちらも表記不要・商用可。
- ambientCG の 2K-JPG は zip で 25〜35 MB なので、zip は Drive に置かず、使う地図だけを置く。
- 届いたら：Claude が 66 の手順 3〜7（変換・色合わせ・登録。継ぎ目の確認は後回し）。S4 はこのあと。

```
デスクトップ版ノラ TASK N1: download 8 CC0 photo texture sets for the game ORBITAL

This text is complete by itself. Do only what it asks. You run on the user's Mac with a web browser, a Downloads folder and Google Drive. Do not rely on any earlier chat.

WHAT THIS IS FOR
Photo textures for two ground stages of a browser flight game: an ice canyon and a desert with a land battleship. Another Claude converts and recolours them later. You only download, pick the right map files and save them. Do not edit, convert, rename or recolour any image.

LICENCE (checked by Claude on 2026-12-14)
- ambientCG: every asset is "Creative Commons CC0 1.0 Universal"; no credit needed; commercial use allowed (https://docs.ambientcg.com/license/).
- Poly Haven: every asset is CC0 (https://polyhaven.com/license).
Use only these two sites. Use nothing else.

THE 8 MATERIALS
For each material, open the candidate pages in order, look at the preview, and take the first one that fits the description. If none fits, you may take another set from the same site (search the site for the words in the description) and say why in the report. Asset page address on ambientCG: https://ambientcg.com/view?id=<ID>.
Canyon (cold blue-white look; colour is fixed later, so judge the shape and grain, not the colour):
1. snow: wind-packed or fresh snow, fine grain, no footprints, no grass or dirt. Candidates: Snow008A (wind ripples), Snow014 (smooth), Snow010A (clean), Snow005 (fresh).
2. ice: clear or glacier ice with bubbles or cracks, no snow on top. Candidates: Ice002, Ice001, Ice003, Ice004 (these are frozen-lake ice; that is acceptable, say so in the report).
3. rock: dark grey cliff rock with layered fractures, no moss, no grass. Candidates: Rock030, Rock058, Rock035, Rock051. Do not take Rock063 or Rock064 (mossy).
Desert (warm sand look):
4. sand_dune: rippled dune sand, clean ripples, no big stones. Candidates: Ground093C, Ground097, Ground093A.
5. sand_packed: packed or trampled dry sand or dirt. Candidates: Ground102, Ground080, Ground088.
6. desert_rock: red-brown or orange layered desert rock. Candidates: Rock029, Rock061, Rock062.
7. steel_paint: painted metal plates with worn paint (any colour). Candidates: PaintedMetal014, PaintedMetal004, PaintedMetal013.
8. rust_metal: rusty metal or worn metal with paint chips. Candidates: Rust009, Metal064, MetalPlates013, Metal021.

STEPS (in this order)
1. For each material: open the asset page, choose the download "2K-JPG" (on Poly Haven: 2K, JPG). On ambientCG this is a zip of about 25 to 35 MB; download it to the Mac's Downloads folder and unzip it there.
2. From the unzipped folder keep only these map files (keep the site's own file names exactly):
   - colour: ..._Color.jpg (Poly Haven: ..._diff_2k.jpg)
   - normal, OpenGL: ..._NormalGL.jpg (Poly Haven: ..._nor_gl_2k.jpg). Not NormalDX.
   - roughness: ..._Roughness.jpg (Poly Haven: ..._rough_2k.jpg)
   - ambient occlusion if present: ..._AmbientOcclusion.jpg (Poly Haven: ..._ao_2k.jpg)
   - metalness if present (materials 7 and 8 only): ..._Metalness.jpg (Poly Haven: ..._metal_2k.jpg)
   Do not keep displacement, height, NormalDX, previews, .mtlx, .usda or the zip itself.
3. Check every kept file is 10 MB or less. If one is larger, keep it anyway and write its size in the report (do not resize it).
4. Save the kept files to Google Drive: My Drive/orbital-relay/stage_art/T1_cc0/<material name>/ (for example My Drive/orbital-relay/stage_art/T1_cc0/snow/). Create the folders if they are missing. Use the Google Drive app folder on the Mac if it is installed; otherwise upload at drive.google.com. If a file with the same name is already there, do not make a copy; keep one.
5. Write T1_SOURCES.md and save it to My Drive/orbital-relay/stage_art/T1_cc0/. One row per material:
   | material | site | asset ID | asset page URL | licence | resolution | files saved | why this one (one line) |
   Then a section ASSUMPTIONS for anything you decided yourself (a candidate replaced, a file missing from a set, a size over 10 MB).
6. Delete the downloaded zips and unzipped folders from Downloads when everything is saved.

IF SOMETHING GOES WRONG
- A page or download fails: try the next candidate. Do not stop for one failure.
- A set has no roughness or no OpenGL normal: take the next candidate. If none has it, keep the best one and write that in ASSUMPTIONS.
- If you cannot finish all 8, save what is done, write the report with STATUS: PARTIAL, and stop. The same text will be sent again; then check what is already in the folders and do only the rest.

DO NOT
1. Do not use any site other than ambientCG and Poly Haven.
2. Do not edit, convert, rename, recolour or resize images.
3. Do not sign in anywhere, buy anything or install anything.
4. Do not change any other file or folder in the Drive.

REPORT (fixed form)
Save DESKTOP_N1_REPORT.md to My Drive/orbital-relay/desktop_runs/ (create the folder if missing), and end your last message with exactly the same text:
DESKTOP N1 REPORT
STATUS: DONE | PARTIAL | FAILED
SAVED: <n>/8 materials
FOLDER: My Drive/orbital-relay/stage_art/T1_cc0/
SOURCES FILE: T1_SOURCES.md saved yes/no
PER MATERIAL: <material> = <asset ID> (<maps saved, e.g. Color, NormalGL, Roughness, AO>) — one line each
OVER 10 MB: <file names or none>
PROBLEMS: <one line each, or none>

END OF TASK N1
```

## N1b 貼り付け文（2026-12-14）

- N1 の報告：Rock030・Rock029・PaintedMetal014 の NormalGL（8.8〜10.2 MB）が Drive の1回の上限（約7.5 MB）を超えて保存できなかった。Mac の Downloads/T1_cc0_tmp_N1/ に残っている。
- 原本のまま置けるなら置く（Google Drive アプリ、またはブラウザの drive.google.com）。だめなときだけ同じ大きさで JPEG 品質90に作り直す（法線マップはこの程度なら見た目に差が出ない。ゲーム側でどのみち WebP にする）。

```
デスクトップ版ノラ TASK N1b: save the 3 missing normal maps for ORBITAL (follow-up to N1)

This text is complete by itself. Do only what it asks. You run on the user's Mac with a web browser, a Downloads folder and Google Drive. Do not rely on any earlier chat.

WHAT IS MISSING
TASK N1 saved 5 of 8 texture sets. Three normal maps could not be saved because each is larger than the Drive connector accepts in one call (about 7.5 MB):
1. Rock030_2K-JPG_NormalGL.jpg (10,244,967 bytes) -> My Drive/orbital-relay/stage_art/T1_cc0/rock/
2. Rock029_2K-JPG_NormalGL.jpg (10,138,137 bytes) -> My Drive/orbital-relay/stage_art/T1_cc0/desert_rock/
3. PaintedMetal014_2K-JPG_NormalGL.jpg (8,814,911 bytes) -> My Drive/orbital-relay/stage_art/T1_cc0/steel_paint/
Everything else from N1 is already in the Drive. Do not touch it.

LICENCE (checked by Claude on 2026-12-14)
All three are from ambientCG, Creative Commons CC0 1.0, no credit needed, commercial use allowed (https://docs.ambientcg.com/license/).

STEPS (in this order)
1. Find the three files on the Mac in Downloads/T1_cc0_tmp_N1/<asset ID>/ (asset IDs: Rock030, Rock029, PaintedMetal014). If a file is not there, open https://ambientcg.com/view?id=<asset ID>, download "2K-JPG" to Downloads, unzip it, and take the ..._NormalGL.jpg file (not NormalDX).
2. Save each file, unchanged and with its exact name, into its folder listed above. Try these ways in order and use the first one that works:
   a. Copy the file into the Google Drive folder on the Mac (Google Drive for desktop), if that app is installed and shows My Drive.
   b. Upload it at https://drive.google.com in the browser: open the folder, then New > File upload. The user's browser is already signed in; if it is not, stop and say so in the report (do not sign in yourself).
   c. Only if a and b both fail for a file: make a smaller copy with the Mac's built-in sips tool, same 2048 x 2048 size, JPEG quality 90:
      sips -s format jpeg -s formatOptions 90 "<file>" --out "<same name without .jpg>_q90.jpg"
      Check the copy is under 7 MB (if not, use quality 85 and the suffix _q85). Save that copy to the folder with the Drive connector. Write in the report which files are re-encoded and their quality.
3. In the Drive, check each folder now has its NormalGL file and the file size matches what you saved.
4. Open My Drive/orbital-relay/stage_art/T1_cc0/T1_SOURCES.md and change only the "files saved" cell of these three rows so NormalGL is listed (add "(q90 copy)" or "(q85 copy)" if step 2c was used). In its ASSUMPTIONS section, remove or update the lines that said these normal maps were missing.
5. When all three are in the Drive, delete Downloads/T1_cc0_tmp_N1/ and any zip you downloaded for this task.

IF SOMETHING GOES WRONG
- One file fails every way: save the others, write STATUS: PARTIAL, and stop.

DO NOT
1. Do not use any site other than ambientCG and Google Drive.
2. Do not edit, rename or resize any image, except the quality-90 (or 85) copy in step 2c.
3. Do not sign in anywhere, buy anything or install anything.
4. Do not change any other file or folder in the Drive.

REPORT (fixed form)
Save DESKTOP_N1b_REPORT.md to My Drive/orbital-relay/desktop_runs/, and end your last message with exactly the same text:
DESKTOP N1b REPORT
STATUS: DONE | PARTIAL | FAILED
SAVED: <n>/3 normal maps
PER FILE: <file name as saved> = <folder> (<size in bytes>, way a/b/c) — one line each
T1_SOURCES.md updated: yes/no
PROBLEMS: <one line each, or none>

END OF TASK N1b
```
