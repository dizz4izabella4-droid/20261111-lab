# Gemini order G3 — Reduced-power heavy laser and EMBER LINE sounds

PASTE THE TEXT BELOW (from "TASK G3" to "END OF ORDER") DIRECTLY INTO GEMINI'S INPUT BOX. Attaching this file alone is not an order.
The zip "G3_inputs.zip" (files listed under INPUT FILES) is attached together with the pasted text.

---

TASK G3: Add three small features to the existing browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step): (A) a reduced-power mode of the heavy laser, (B) a way to hit extra "prop" objects with every weapon, (C) new sounds and a world-sound mute for one episode.

CONTEXT
1. The heavy laser (the "thick" laser in weapons.js) destroys everything on its line. In one scene of the episode "EMBER LINE" the pilots decide to fire it at reduced power so it only drills a narrow hole in a cloud wall instead of wrecking the city. That scene is the only place the reduced mode is used.
2. The episode also adds friendly repair drones that are not lockable but must be hittable by every weapon, like the existing crates and fuel tanks (`weapons.props`, `arms.props`).
3. The episode needs a quiet, sad distress-signal tone, a warning beep whose interval tightens with urgency, and a way to silence engine/sfx/world sounds while keeping radio voices audible (inside the re-entry flames only the dialogue is heard).

INPUT FILES (in G3_inputs.zip; read them all before editing)
- roman/js/weapons.js — LASER, visR(), thick/thin laser, props hit tests.
- roman/js/playerarms.js — the other weapons (spread, blade...) and `arms.props`.
- roman/js/audio.js — AudioSys (Web Audio graph; everything currently connects to `this.master`; voices via voice()/robot()).
- roman/js/bgm.js — Bgm (two HTML audio elements through Web Audio gains).
- roman/js/main.js — READ ONLY. Shows how weapons, arms, audio and bgm are called (search for `laserDestroy`, `weapons.props`, `arms.props`, `bgm.`). Do not edit it.
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

EDIT ONLY THESE FILES: roman/js/weapons.js, roman/js/playerarms.js, roman/js/audio.js, roman/js/bgm.js. Every existing behaviour must stay exactly the same unless the new API is called. Mark every change with a comment `// [EMBER G3]`.

(A) REDUCED-POWER HEAVY LASER (weapons.js)
1. Add `LASER.narrowScale = 0.12` and `LASER.narrowPower = 0.6`.
2. Add `weapons.setNarrow(on)` and the getter `weapons.narrow`. Default false.
3. While narrow is true: `visR(s)` returns its normal value × narrowScale (so the beam looks thin, and main.js `laserDestroy`, which already uses visR for the thick beam, automatically destroys only along a thin line); the charge sequence, timings, cooling and controls are unchanged.
4. Add the callback `weapons.onBeam = null`. While the thick laser is firing (narrow or not), call `weapons.onBeam(origin, dir, power)` once per frame, where origin and dir are THREE.Vector3 (dir normalised; reuse the same objects every frame) and power is `LASER.narrowPower` when narrow and `1` otherwise.
5. setNarrow(false) must restore the exact previous visuals and hit radius.

(B) EXTRA PROPS (weapons.js and playerarms.js)
1. Add `weapons.addProps(set)` / `weapons.removeProps(set)` and the same on the arms object in playerarms.js. A `set` has the same shape as the existing props object: `{ list: [{ pos, r, alive, ... }], hit(p, dmg, at) }`.
2. Everywhere the code tests hits against `this.props`, also test every added set, with the same radius rules. Missiles and homing shots never lock on to extra props (they only collide).
3. No allocation per frame (do not build a new array each frame).

(C) SOUNDS (audio.js, bgm.js). Synthesize everything with Web Audio. No new audio files.
1. Add a world bus: `this.world` (GainNode → master). Route engine, thrusters, rumble, hiss, boost, cockpit hum, static, warning tone and every sfx()/sfxLoop() sound to `this.world` instead of `this.master`. Voices (voice(), robot() and the radio path) stay on master.
2. `audio.muteWorld(on, fadeSec = 0.6)` fades the world bus to 0 or back to 1.
3. `audio.signal(level)` — a continuous distress-signal tone, level 0..1 (0 = silent, fade 0.4 s). Character: soft, quiet, sad; a slow two-note figure (for example a falling minor third) repeating every ~2.4 s, sine/triangle with gentle attack and long release, a little lowpass and a faint radio-static texture. At level 1 it must stay below the radio voice loudness. It plays on master (not on the world bus) so it can be the only sound left. Add `audio.signalStop()` (cuts it instantly, for the moment the signal "breaks off").
4. `audio.urgentBeep(urgency)` — call every frame with 0..1, or `null` to stop. The beep interval goes from 1.2 s at 0 to 0.18 s at 1 (exponential), short 1.4 kHz blips, on the world bus.
5. bgm.js: add `bgm.fadeTo(level, sec)` (0..1 multiplier on top of the user's volume setting; does not change the saved setting) and `bgm.hold(on)` (when on, the playlist does not advance and no track starts). Existing scene/playlist logic must keep working when these are never called.

PROHIBITIONS
1. Do not edit main.js or any file not listed under EDIT ONLY THESE FILES.
2. Do not rename or remove existing exports, functions, constants or localStorage keys.
3. Do not change existing numbers (damage, timings, ranges, volumes).
4. Do not use sounds, names or designs from other games, films or anime. No network loads, no new files.
5. Do not use `eval`, `new Function`, or global variables.
6. Do not touch, replace or lower the quality of the existing space scene, sky, stars, planets, lighting, post-processing (bloom, tone mapping), renderer, camera, fog, quality.js settings or the Icarus city stage (roman/js/dest/icarus_stage.js, icarus/index.html), except exactly what this order lists. If something you need seems to require such a change, do not make it; write it in ASSUMPTIONS.md instead.

DELIVERABLES
1. The four edited files in full, at their original paths.
2. roman/tests/ember/t_g3.mjs — a Node test (see TESTS). It may stub `window`, `AudioContext` and `document` with small fakes; it may install `three@0.187.0` in a temporary folder outside the repository (do not include node_modules).
3. ASSUMPTIONS.md and REPORT.md (every change, file by file, and the full test output).
Return everything as one zip named G3_output.zip with the paths above, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

TESTS (one line per check, final line `ALL_PASSED=true` or `ALL_PASSED=false`)
1. visR(s) for s = 0, 50, 100, 500 is unchanged with narrow off; equals unchanged × 0.12 with narrow on; unchanged again after setNarrow(false).
2. With a fake firing state, onBeam is called with power 0.6 (narrow) and 1 (normal).
3. An extra prop set placed on the laser line receives hit(); removed with removeProps it no longer does.
4. With a fake AudioContext: after init(), the engine nodes connect to `world`, and voice() connects to `master` (inspect the fake connect calls).
5. urgentBeep scheduling: simulated 10 s at urgency 0 gives 8–9 beeps; at urgency 1 gives 50–60 beeps.
6. `node --check` passes for all four files.

ACCEPTANCE (all must be true)
1. The test prints `ALL_PASSED=true`.
2. A text diff of each file against the input shows only additions or changed lines marked `// [EMBER G3]`.
3. REPORT.md contains the full test output.

END OF ORDER
