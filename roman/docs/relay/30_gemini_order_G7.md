# Gemini 指示書 G7：EMBER LINE の降下の演出（操作なし・映像で見せる）

- 本人：「ビジュアル強化してね　降下のところ重要だから」「操作はできなくていいからね。演出に力入れて」
- 入力の zip（G7_inputs.zip）は main（4158f9b 以降）から、下の INPUT FILES をそのまま。
- 結果は Drive の My Drive/orbital-relay/gemini_G7/。
- G6 の descent.js（burnHold）とは重なる。G7 の descent.js を正とし、合体のときに Claude が G6 の (B) を外す。

## 貼り付け文

```
TASK G7: Turn the space-to-city descent of the episode "EMBER LINE" in the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step) into a directed, cinematic sequence with top-quality visuals, on PC and on phone. The player does not control the aircraft during the descent.

CONTEXT
1. Today: the player launches from the mothership, flies through guide rings toward the planet (descent.js, phase 'nav'), then re-entry flames grow (phase 'burn': an orange screen-edge overlay #entryGlow, shake, roar, a few particles in front of the nose), and at the brightest moment main.js `descentArrive()` moves the aircraft 120 km to the city sky of the Icarus stage (dest/icarus_stage.js) at local (-50, 700, 2200), heading -Z. Then the flames fade (phase 'reveal').
2. The space scene (space.js) and the Icarus city are the quality bar. The descent must look at least as good. You may improve the existing descent, flame, space and post-processing code when the result is as good or better on both PC and phone.
3. Dialogue: roman/js/ember/ember_line.js plays subtitles from roman/conversation/ember_lines.json (keys space_dive, shake, fire, fire_exit, city_seen, cloud_seen, green_light, descent_end). Inside the flames only the dialogue is heard. ember_line.js holds the flames until its fire lines are done by passing `ready = false` to `descent.update()`. Subtitles must stay readable over every shot.

INPUT FILES (in G7_inputs.zip; read them all first)
- roman/js/descent.js, roman/js/main.js, roman/js/space.js, roman/js/fx.js, roman/js/acefx.js, roman/js/cockpit.js
- roman/js/player.js, roman/js/models.js, roman/js/wingmen.js, roman/js/m1_nav.js, roman/js/warp.js, roman/js/quality.js
- roman/js/dest/icarus_stage.js, roman/js/ember/ember_line.js, roman/conversation/ember_lines.json
- roman/index.html, roman/css/style.css
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

WHAT TO BUILD
1. Control: from the moment the player passes the first descent guide ring until the descent ends, take control away. The aircraft flies itself along the descent path (smooth, no snapping, speed rising), and through the city arrival. Give control back when the aircraft is level at local (-50, 650 ± 100, 2000 ± 300) heading -Z at 230 m/s or less. Show nothing that asks for input.
2. Camera direction: a short sequence of shots with smooth cuts or blends, for example: cockpit view with heat building on the canopy → outside chase view of the aircraft with a glowing plasma sheath and a long burning trail, wingmen burning beside it → wide shot of three streaks against the planet → back to the cockpit inside the brightest flames (violent shake, flicker) → break out of the flames above a sea of clouds → dive through the cloud deck (white-out, wisps rushing past) → the first view of the abandoned city opening below, a slow reveal → back to the cockpit as control returns. Pick the shots and timing yourself; it must feel like a film, not a game menu.
3. Re-entry visuals: plasma sheath shaped around the aircraft (shader, not sprites only), heat glow on the hull and canopy, shock-front glow, sparks and ablation debris, heat shimmer/distortion, colour going from deep red to orange to white-hot, bloom used well. The existing #entryGlow overlay may be replaced or kept as a layer.
4. Flame length: the flame section has a ramp (about 3 s), a hold, and a final rise to the near-white peak (DSC.peakWhite, never a full white cut) where the city switch happens. Support `descent.begin(free, { burnHold })` (seconds of hold). In addition, while `ready` passed to update() is false at the end of the hold, stay in the hold (keep flickering; never loop back to a weaker state). `update()` returns at least { prompt, burn, go, phaseT, hold, shake }.
5. Cloud punch-through and city reveal: arrive above the Icarus cloud layer (W.CLOUD_Y, about 300) high enough for a visible dive, go through it with the stage's mist (U.uMist) plus your own wisps, and come out with the city in view. Use the Icarus stage's own sky and sun so the new effects match its lighting.
6. Sound: keep the existing calls (audio.whoosh, audio.impact, rumble). You may add synthesized Web Audio layers inside audio.js (no audio files). Inside the flames, world sounds stay muted when audio.muteWorld exists.
7. Quality levels: PC (Apple M4 class, 1440p) at 60 fps with full effects; phone (`PHONE_TUNE` true) at 30 fps with the same shots and lighter effects (fewer particles, half-resolution passes, no extra full-screen render targets beyond one half-resolution target). The phone version must still look finished, not stripped.

EDIT ONLY: roman/js/descent.js, roman/css/style.css, roman/js/space.js, roman/js/fx.js, roman/js/acefx.js, roman/js/audio.js, and main.js through small hooks only. New files go in roman/js/ember/ (for example descent_fx.js, descent_cam.js). Mark every change in existing files with `// [EMBER G7]`.

PROHIBITIONS
1. Do not change ember_line.js, ember_lines.json, or any dialogue text, speaker or order.
2. Do not edit icarus/index.html. Do not change other episodes (FIRST FEATHER, SPEARPOINT, STEEL GARDEN, NO ORDERS) or saved-data keys.
3. Do not use names, characters, designs, music or images from other works. No image or audio files; generate textures in code. No network loads except `three` through the import map.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals.

DELIVERABLES
1. Every changed or new file in full, at its original path.
2. roman/tests/ember/t_descent.mjs — Node test with fakes: without opts the flame time is unchanged; with { burnHold: 20 } `go` happens at 25 s ± 0.1; with ready=false the state stays in the hold and never drops below hold brightness; control is returned at the end with the aircraft inside the box given in WHAT TO BUILD 1. One line per check, final line `ALL_PASSED=true` or `ALL_PASSED=false`.
3. roman/tests/ember/descent_view.html — runs the whole descent sequence alone (no mothership needed), with buttons "play", "PC/phone".
4. ASSUMPTIONS.md and REPORT.md (every change, file by file; the shot list with times; what differs between PC and phone).
Return everything as one zip named G7_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

ACCEPTANCE (Claude checks)
1. `node --check` passes for every JS file.
2. t_descent.mjs prints `ALL_PASSED=true`.
3. In the game, EMBER LINE plays from launch to the city with no input needed after the first guide ring, and every subtitle line of space_dive, shake, fire and fire_exit is shown.

END OF ORDER
```
