# Gemini 指示書 G25：僚機の見せ場（リンの最初の一撃をたどる・ハルが弾幕を抜けるスロー）

- 作成：2026-12-14 03:30 JST（Claude）
- もとのネタ：`cinematic_idea_bank.md` の F-01・G-01（束5）
- **前提**：G21 が入ってから（2026-12-14 stage/base 30b3f2e に入った。公開前なので main ではなく stage/base から zip を作る）。リンの狙撃（G8）はもう main にある。G22〜G24 と同時に出せる。
- 本人のリンの狙撃の言葉「一瞬　一撃　遠く　爆発でわかる」は変えない。カメラが動くのは、爆発が見えた**あと**だけ。
- 結果は Drive の My Drive/orbital-relay/gemini_G25/。
- 持ち主表（05）：新規 `roman/js/cine/wing_shots.js`、`roman/tests/cine/t_wing_shots.mjs`、rin_sniper.js の2か所、main.js の [CINE G25] の差し込み。
- 2026-12-14 入力 zip を作って Drive に置いた（stage/base 30b3f2e から、Drive id 1sjoBF77VWg9lxpMeF5i_BGosL1pi6Ret）。

## 貼り付け文

```
TASK G25: Add two directed camera moments about the wingmen to the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), using the cinematic layer `Cine` in roman/js/cine/cine.js. (1) Rin's first sniper kill of each episode: after the target bursts, the camera races back along the beam to Rin, holds on her for a moment, and returns. (2) Haru slipping through enemy fire, seen from the side in slow motion, once per episode.

READ THIS FIRST
- Write plain JavaScript ES modules. No TypeScript, no build step, no new libraries.
- New code goes in the new file roman/js/cine/wing_shots.js. Changes to existing files are small and marked with `// [CINE G25]`.
- Every number goes into one exported object `WSHOT` at the top of wing_shots.js, with a short English comment per value.
- No memory allocation inside per-frame functions.
- Do not change roman/js/cine/cine.js. Use only `cine.play`, `cine.stop`, `get active`. Read cine.js first: it explains the shot fields (`dur`, `anchor`, `from`, `to`, `look`, `lookTo`, `target`, `targetMid`, `up`, `fov`, `fovTo`, `ease`, `cut`, `handheld`, `slow`, `cockpit`) and the opts (`letterbox`, `lock`, `duck`, `skippable`, `onDone`).
- Rin's shot itself must stay exactly as it is: instant, one hit, from far away, known by the explosion. Do not add a charge, a warning line, an aim line or a delay to the shot. The camera moment starts only after the target has already burst.

INPUT FILES (in G25_inputs.zip; read them all first)
- roman/js/cine/cine.js, roman/js/main.js, roman/js/rin_sniper.js, roman/js/wingmen.js, roman/js/enemies.js, roman/js/hostiles.js, roman/js/player.js, roman/js/util.js, roman/js/quality.js
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

FACTS ABOUT THE CURRENT CODE (verify; if one is wrong, follow the file and note it in ASSUMPTIONS.md)
F1. rin_sniper.js exports `RIN` and `class RinSniper`. Its private method `_fire(rin, player, target, kill)` fires one shot: it computes the muzzle position (`_getMuzzle(rin, out)`), the hit position, shows the beam for about 0.2 s, calls `kill(target)`, and spawns the explosion. There is also a public `shoot(rin, player, target, kill)` used by the random events.
F2. main.js creates `const rinSniper = new RinSniper(scene, {...})` and calls `rinSniper.update(...)` every flight frame (marked `[G8]`).
F3. wingmen.js: class `Wingman`. `wing[0]` is Haru (`role === 'haru'`), `wing[1]` is Rin (`role === 'rin'`). Each has `pos` and `quat` and `state` ('formation', 'hold', ...). A wingman can do an acrobatic move; `startAcro(kind, dir, why)` calls `this.onAcro(kind, why)` when set, and `why === 'dodge'` means Haru just dodged a line of fire.
F4. Enemy bolts: enemies.js class `Bolts` has `list` of { on, p (position), v (velocity) }; the fleet's bolts are reachable from main.js (search `Bolts` and `bolts` in main.js and enemies.js). hostiles.js wardens also have `bolts` with { on, pos, vel }.
F5. `S.episode` is the current episode id; the "sortie" resets where main.js calls `rinSniper.clear()`.

WHAT TO BUILD

Step 1. rin_sniper.js (marked `// [CINE G25]`):
  a. Add `this.onShot = null;` in the constructor.
  b. At the end of `_fire(...)` (after `kill(target)` and the explosion), call `if (this.onShot) this.onShot(<muzzle world position>, <hit world position>, target);`. Pass the module-level vectors; the receiver copies them.
  c. Add `holdGlow(sec)`: for `sec` seconds, keep a faint afterglow of the last beam visible (opacity 0.25 of the normal beam, then fade over the last 0.3 s). This must not change how the shot looks in its first 0.2 s. If the beam meshes are reused for the next shot, stop the glow when the next shot fires.

Step 2. Create roman/js/cine/wing_shots.js exporting `WSHOT` and `class WingShots`.
  Constructor: `new WingShots({ cine, player, wing, rinSniper, camera, pc })`. It sets `rinSniper.onShot` to its own handler. It does NOT set `wing[0].onAcro` (main.js may already use it for radio lines); main.js forwards Haru's acrobatics by calling `wingShots.onHaruAcro(kind, why)` (Step 5c).
  Methods: `update(dt, ctx)`, `onHaruAcro(kind, why)`, `resetEpisode()`, `dispose()`.
  `ctx` = { inDest: !!S.dest, bolts: <array of live enemy bolt positions this frame>, foesNear: <live enemies within 3000 m of the player> }. Build `bolts` in main.js without allocating (Step 5d).
  Keep a set of moments already shown in this episode, cleared by `resetEpisode()`. main.js calls `resetEpisode()` when an episode starts (in `epGo`) and next to every `cine.stop()` added by G21.

Step 3. F-01 "trace Rin's first shot".
  a. Trigger: the first `onShot` of the episode for which ALL are true: the hit position is inside the camera's view (project it with `camera`; x and y between -0.9 and 0.9, z between -1 and 1); the hit position is more than WSHOT.f01MinDist (1500 m) from Rin's muzzle; `cine.active` is false. If the first shot of the episode does not meet these, wait for the next one (the moment is still "first" when it finally plays).
  b. Copy muzzle M and hit H at that moment. Let D = (M − H) normalised (from the burst back toward Rin). Let S = a unit vector perpendicular to D and to world up (if D is nearly vertical, use the player's right vector).
  c. Wait WSHOT.f01Wait (0.45 s, real time) after the shot so the player sees the burst first. During this wait call `rinSniper.holdGlow(2.2)`.
  d. Then play:
     shot 1: `{ anchor: 'world', from: H + S × 40 + (0, 12, 0) − D × 30, to: M + S × 25 + (0, 6, 0) + D × 60, target: 'wing1', look: [0, 0, 0], fov: 55, fovTo: 40, dur: WSHOT.f01Run (0.9), ease: 'in', cut: 'white', slow: 0.5 }` — the camera races from beside the burst back along the beam toward Rin, always looking at Rin;
     shot 2: `{ anchor: 'wing1', from: [14, 3, -12], to: [11, 2.5, -9], look: [0, 0.5, 0], fov: 38, dur: WSHOT.f01Hold (0.8), cut: 'hard', handheld: 0.4, slow: 0.5 }` — Rin in the frame, rifle toward the target side;
     shot 3: `{ cockpit: true, dur: 0.1, cut: 'blend' }`.
     opts: `{ letterbox: true, lock: true, skippable: true, duck: 0.5 }`.
  e. If Rin is closer than 300 m to the player when the moment would start, skip it for this shot and wait for the next one.

Step 4. G-01 "Haru slips through the fire".
  a. Trigger, once per episode, when ALL are true for this frame: Haru (`wing[0]`) is within WSHOT.g01Range (2500 m) of the player; in the last WSHOT.g01Window (1.5 s), at least WSHOT.g01Count (3) different live enemy bolts came within WSHOT.g01Near (45 m) of Haru, OR `onHaruAcro(kind, 'dodge')` was called in the last 0.3 s; `cine.active` is false; `ctx.foesNear` ≥ 1.
     To count bolts without allocation: keep a small ring buffer of (bolt index, time) entries; reset entries older than the window.
  b. Play:
     shot 1: `{ anchor: 'wing0', up: 'world', from: [-34, 3, -16], to: [-34, 3, 18], look: [0, 0, 0], fov: 36, dur: WSHOT.g01Dur (2.4), ease: 'linear', cut: 'white', slow: WSHOT.g01Slow (0.32), handheld: 0.5 }` — side view of Haru while bolts streak past him;
     shot 2: `{ cockpit: true, dur: 0.1, cut: 'blend' }`.
     opts: `{ letterbox: true, lock: true, skippable: true, duck: 0.55 }`.
  c. The player cannot be hit while this moment plays. In WingShots keep a boolean `shielding`: set it true when you call `cine.play` for this moment, and false in that sequence's `onDone`. In main.js, at the top of `hitPlayer(...)`, add `if (wingShots.shielding) return;` marked `// [CINE G25]`.

Step 5. main.js hooks (marked `// [CINE G25]`):
  a. Import and create `const wingShots = new WingShots({ cine, player, wing, rinSniper, camera, pc: !PHONE_TUNE });` after `cine` and `rinSniper` exist.
  b. Call `wingShots.update(dt, ctx)` once per flight frame, near the `rinSniper.update` call.
  c. Find where main.js handles the wingmen's `onAcro` (search `onAcro`). Inside that handler, for Haru (`wing[0]`), add `wingShots.onHaruAcro(kind, why);`. If main.js does not set `onAcro` for Haru, set it in main.js (not in wingmen.js) and keep any existing behaviour.
  d. Bolts: keep one module-level array of Vector3 references; each frame set `length = 0` and push `b.p` for live fleet bolts and `b.pos` for live warden bolts (references, no copies).
  e. `wingShots.resetEpisode()` in `epGo` and next to every `cine.stop()` added by G21; `hitPlayer` early return from Step 4c.

Step 6. Phone and PC: the same shots and timings. No new meshes, lights or render passes, except what Step 1c needs inside rin_sniper.js (reuse the existing beam meshes; do not add new ones).

TESTS AND DELIVERABLES
1. Every changed or new file in full, at its original path: roman/js/cine/wing_shots.js, roman/js/rin_sniper.js, roman/js/main.js.
2. roman/tests/cine/t_wing_shots.mjs — Node test with fakes (real `three`; a fake cine that records `play` calls with their shots and opts and has `active`; fake player at the origin facing -Z; fake wing[0] at (0, 0, -300) and wing[1] at (200, 60, 700); a real THREE.PerspectiveCamera at the origin looking -Z; a fake rinSniper with `onShot` and a `holdGlow` spy). Print one line per check, `PASS` or `FAIL`:
   (1) a shot whose hit is at (0, 0, -3000): after 0.5 s of updates, exactly one `play`; its first shot has `target: 'wing1'` and `slow: 0.5`; `holdGlow` was called once;
   (2) a second shot in the same episode does not play; after `resetEpisode()`, the next valid shot plays;
   (3) a shot whose hit is behind the camera (z = +3000) does not play, and the next visible one does;
   (4) three bolts passing within 40 m of Haru within 1 s, with `foesNear` 1, play the Haru moment once with `slow` 0.32, and `shielding` is true until `onDone`;
   (5) bolts passing 80 m from Haru do not play it;
   (6) nothing plays while `cine.active` is true; the moment plays on a later frame when it becomes false and the conditions are still met;
   (7) 10,000 `update` calls with 40 bolts run in under 40 ms;
   final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. ASSUMPTIONS.md and REPORT.md (every change, file by file; the shot list with numbers).
Return everything as one zip named G25_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/.
2. Do not edit roman/js/cine/cine.js, roman/js/wingmen.js, roman/js/descent.js, space.js, fx.js, acefx.js, audio.js, css/style.css, anything in roman/js/ember/, roman/js/rescue/ or roman/js/stage/. Do not edit icarus/index.html. Do not change saved-data keys.
3. Do not change how Rin's shot looks or behaves in its first 0.2 s (Step 1 adds only the callback and the optional afterglow).
4. Do not use names, characters, designs, music or images from other works. No image or audio files. No network loads except `three` through the import map.
5. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
6. Do not use `eval`, `new Function`, or new globals.

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_wing_shots.mjs prints `ALL_PASSED=true`.
3. In the game (NO ORDERS, fly to the enemy fleet): Rin's first visible kill bursts, then the camera races back along the fading beam to Rin and returns; once in the fight, Haru is shown from the side in slow motion with bolts streaking past. Each once per episode, skippable with fire or boost.

END OF ORDER
```
