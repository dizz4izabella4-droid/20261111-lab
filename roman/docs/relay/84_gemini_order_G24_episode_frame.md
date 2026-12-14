# Gemini 指示書 G24：各話の型（始まりのコード名・アイキャッチ・終わりの引きの空撮）

- 作成：2026-12-14 03:20 JST（Claude）
- もとのネタ：`cinematic_idea_bank.md` の M-01・M-02・M-03（束4）
- **前提**：G21 が入ってから（2026-12-14 stage/base 30b3f2e に入った。公開前なので main ではなく stage/base から zip を作る）。G22・G23 と同時に出せる。
- 呼び出し場所：始まり（M-01）は各話ボタンの入口（main.js の `epGo`）につなぐ。アイキャッチ（M-02）と終わり（M-03）は「呼べば出る部品」まで作り、どの場面で呼ぶかは各話の作業（G4・G9 など）の合体のあとに Claude がつなぐ。EMBER LINE の終了画面（ember/endcard.js）は G9 が持っているので触らない。
- 結果は Drive の My Drive/orbital-relay/gemini_G24/。
- 持ち主表（05）：新規 `roman/js/cine/epframe.js`、`roman/tests/cine/t_epframe.mjs`、main.js の [CINE G24] の差し込み。
- 2026-12-14 入力 zip を作って Drive に置いた（stage/base 30b3f2e から、Drive id 1LU1FdO_27egCAQJM-gNM8VDfoMS840e4）。

## 貼り付け文

```
TASK G24: Add the "TV episode frame" to the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step): (1) a title card at the start of every episode where the episode's code name is typed one letter at a time, (2) a short eyecatch card that can be shown between scenes, (3) an ending: a slow wide aerial pull-back from the player's aircraft, then an end card. Use the cinematic layer `Cine` in roman/js/cine/cine.js for the camera part.

READ THIS FIRST
- Write plain JavaScript ES modules. No TypeScript, no build step, no new libraries.
- New code goes in the new file roman/js/cine/epframe.js. Changes to main.js are small and marked with `// [CINE G24]`.
- Every number and every text goes into one exported object `EPF` at the top of epframe.js, with a short English comment per value.
- Fonts: only the system font stack "Hiragino Sans", "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif. No web fonts, no decorative fonts.
- Do not change roman/js/cine/cine.js. Use only `cine.play`, `cine.stop`, `cine.duck`, `cine.unduck`, `get active`.

INPUT FILES (in G24_inputs.zip; read them all first)
- roman/js/cine/cine.js, roman/js/main.js, roman/js/episodes.js, roman/js/ember/endcard.js (read only, as an example of the end-card look), roman/js/audio.js, roman/js/bgm.js, roman/js/quality.js, roman/index.html, roman/css/style.css
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

FACTS ABOUT THE CURRENT CODE (verify; if one is wrong, follow the file and note it in ASSUMPTIONS.md)
F1. episodes.js exports `EPISODES` (array of { id, code, kana, desc, start }) and `epById(id)`. Example code names: 'FIRST FEATHER', 'SPEARPOINT', 'EMBER LINE'.
F2. main.js `const epGo = (id) => { S.episode = id; ... }` starts an episode when its button is pressed. It then calls one of startTut(), startM1(), startIcarusEp(), startFree().
F3. main.js `frame(now)` has `if (S.paused || window.__hold) dt = 0;` and then (from G21) `cine.update(...); dt *= cine.timeScale;`.
F4. roman/js/ember/endcard.js shows a black full-screen card with a title and 'END'. Its style (black background, white text, system font, fade) is the look to match. Do not edit it.

WHAT TO BUILD

Step 1. Create roman/js/cine/epframe.js exporting `EPF` and `class EpFrame`.
  Constructor: `new EpFrame({ cine, audio, pc })`. Create one full-screen DOM layer (`position: fixed; inset: 0; z-index` above the HUD and the letterbox bars, below the pause menu; `pointer-events: none` except while a card waits for a click). All styles inline in epframe.js. Hidden by default.
  Properties and methods:
  - `get holding()`: true while a card covers the screen and the game must not advance (Step 5).
  - `title(code, onDone)`: Step 2.
  - `eyecatch(code, onDone)`: Step 3.
  - `outro(code, { player, onDone })`: Step 4.
  - `update(raw)`: once per frame with real seconds; drives all timers. Does nothing while the game is paused (main.js passes 0).
  - `cancel()`: hides everything at once and calls nothing (used when the player leaves to the title or episode list).
  - `dispose()`.

Step 2. M-01 title card.
  a. Full-screen black. In the center, the episode code name (for example 'EMBER LINE') appears one letter at a time, one letter every EPF.typeSec (0.07 s). Spaces take the same time. Font size: 6vmin on PC, 8vmin on phone; letter-spacing 0.35em; white.
  b. Each letter plays a soft tick (`audio.ctx`: square wave 1900 Hz, 12 ms, gain 0.025, through a lowpass at 4000 Hz, to `audio.master`). After the last letter, wait 0.12 s and play the "confirm" sound: two short sine tones 660 Hz then 990 Hz, 60 ms each, gain 0.06. If `audio.ready` is false, show the card without sound.
  c. Under the code name, after the confirm sound, a thin horizontal line (1 px, white 60 %) grows from the center to 30 vmin wide over 0.35 s.
  d. Hold EPF.titleHold (1.1 s), then fade the whole card out over EPF.titleFade (0.7 s). Call `onDone` once when the fade is finished.
  e. While the card is fully black (from start until the fade begins), `holding` is true.
  f. A click, tap, Enter, Space or gamepad A during the card skips to the fade (it must not reach the game as an input; stop the event).

Step 3. M-02 eyecatch.
  a. Duration EPF.eyeSec (2.2 s) total. The screen behind does not become black: a dark panel (black 78 %) covers the screen, so the frozen 3D image is faintly visible behind it.
  b. On the panel: the code name small at the bottom right (3.2vmin, letter-spacing 0.3em), and in the center a simple flat silhouette of the player's aircraft drawn with an inline SVG made of straight lines and simple polygons (an original angular fighter outline seen from above, about 30 vmin wide, filled white 85 %). Do not copy any real or fictional aircraft design.
  c. In: 0.25 s (panel fades in, silhouette slides in from the left by 6 vmin). Out: 0.3 s.
  d. A short sound at the start: filtered noise swish 0.3 s (bandpass 1200 Hz) plus one sine tone 1320 Hz 80 ms, gain 0.05, to `audio.master`.
  e. `holding` is true for the whole eyecatch (the game is frozen behind it).

Step 4. M-03 outro (wide aerial pull-back, then end card).
  a. Play with `cine.play`: one shot `{ anchor: 'world', from: P + (0, 20, 60) rotated by the player's heading (yaw only), to: P + (0, EPF.outroUp (420), EPF.outroBack (950)) rotated the same way, target: 'player', look: [0, 0, 0], fov: 50, fovTo: 34, dur: EPF.outroSec (6.5), ease: 'inOut', cut: 'black', up: 'world' }`, where P = `player.pos` at the start. opts `{ letterbox: true, lock: true, duck: null, skippable: false }`.
  b. Sound: over the 6.5 s, call `cine.duck(0, EPF.outroSec, null)` so music and world sound fade to silence. Radio voices are not affected.
  c. At 6.5 s, fade the screen to black over 0.8 s using the DOM layer, then show the end card: the code name (5vmin, letter-spacing 0.35em) and under it 'END' (2.6vmin, letter-spacing 0.6em, 70 %). Fade in 0.6 s. After EPF.endWait (1.2 s) the card accepts a click/tap/key; then fade out 0.5 s, call `cine.unduck(0.5)`, call `onDone` once, and hide the layer.
  d. `holding` is false during the camera part (the game keeps running, so the aircraft keeps flying) and true from the black fade until `onDone`.

Step 5. main.js hooks (marked `// [CINE G24]`):
  a. Import and create `const epFrame = new EpFrame({ cine, audio, pc: !PHONE_TUNE });` after `cine` exists.
  b. In `frame(now)`, next to the G21 line: `epFrame.update(S.paused ? 0 : Math.min(0.1, raw)); if (epFrame.holding) dt = 0;`
  c. In `epGo(id)`: show the title card first, then run the original start function. Change it so that the original body runs inside `epFrame.title(code, () => { ...original body... })`, where `code` is `epById(id).code`. If `epById(id)` is null, run the original body directly. Make sure the original body still runs exactly once per button press.
  d. URL `?epf=test`: the key `KeyY` calls `epFrame.eyecatch(code of the current episode)`; the key `KeyU` calls `epFrame.outro(code of the current episode, { player, onDone: () => <go back to the episode list the same way the pause menu's "各話選択へ" button does> })`.
  e. Next to every `cine.stop()` added by G21, call `epFrame.cancel()`.

Step 6. Phone and PC: same cards. On phone the text sizes in Step 2a and 3b use the phone values; the SVG keeps its proportions in portrait and landscape.

TESTS AND DELIVERABLES
1. Every changed or new file in full, at its original path: roman/js/cine/epframe.js, roman/js/main.js.
2. roman/tests/cine/t_epframe.mjs — Node test with fakes (no DOM: EpFrame must work when `document` is undefined by skipping DOM work but keeping all timers and callbacks; fake cine that records `play` and `duck` calls; audio = { ready: false }; fake player with `pos` and `quat`). Print one line per check, `PASS` or `FAIL`:
   (1) `title('EMBER LINE', cb)`: `holding` is true right after; `cb` is called exactly once, between (10 letters × 0.07 + 0.12 + 0.35 + 1.1 + 0.7) − 0.1 s and the same + 0.3 s of `update` time;
   (2) `holding` is false after `cb`;
   (3) `eyecatch('SPEARPOINT', cb)`: `holding` is true for 2.2 s ± 0.05 and `cb` is called once;
   (4) `outro('EMBER LINE', { player, onDone })`: one `cine.play` call whose shot has dur 6.5 and target 'player'; `holding` is false at 3 s and true at 7.5 s; after a simulated click at 9.5 s, `onDone` is called once within 1 s;
   (5) `cancel()` during a title makes `holding` false and the title callback is never called;
   (6) `update(0)` (paused) for 100 frames does not advance any timer;
   final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. roman/tests/cine/epframe_view.html — buttons "title", "eyecatch", "outro (card only)", "PC/phone"; runs epframe.js with a fake cine.
4. ASSUMPTIONS.md and REPORT.md (every change, file by file).
Return everything as one zip named G24_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/. Do not change the episode code names or their order in episodes.js.
2. Do not edit roman/js/cine/cine.js, roman/js/ember/endcard.js or anything else in roman/js/ember/, roman/js/rescue/, roman/js/stage/, or roman/js/descent.js, space.js, fx.js, acefx.js, audio.js, css/style.css. Do not edit icarus/index.html. Do not change saved-data keys.
3. Do not use names, characters, designs, music or images from other works. No image or audio files (the SVG is written as text in the code). No network loads except `three` through the import map.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals.

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_epframe.mjs prints `ALL_PASSED=true`.
3. In the game, pressing any episode button shows its code name typed letter by letter, then the episode starts as before. With `?epf=test`, Y shows the eyecatch and U plays the aerial pull-back and the end card, then returns to the episode list.

END OF ORDER
```
