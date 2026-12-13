# Gemini order G4 — EMBER LINE scene director and integration

SEND THIS ONLY AFTER CLAUDE HAS MERGED G1, G2, G3, G5 AND G6 INTO BRANCH ember/integration. Dots builds G4_inputs.zip from branch ember/integration, not from ember/base.

PASTE THE TEXT BELOW (from "TASK G4" to "END OF ORDER") DIRECTLY INTO GEMINI'S INPUT BOX. Attaching this file alone is not an order.

---

TASK G4: Implement the whole episode "EMBER LINE" in the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), using the modules that already exist in the zip.

STORY (fixed; do not change it)
An empty floating city sends a distress signal although its records say nobody lives there. The squad (the player, wingmen HARU and RIN, operator MIO) dives from space into the city. Red suicide drones attack. Then green repair drones appear that never fight back; they cut vines and mend walls. The squad follows them to a thick cloud wall guarded by red warden drones. The pilots fire the heavy laser at reduced power to drill a hole and slip inside before repair drones seal it. Inside, a huge broken ring is still being repaired by a few green drones; most of the wreckage around it is shells of the same drones. The signal comes from the centre of the ring. The squad leaves. One drone follows them to the edge of the cloud, faces them, blinks weakly, and goes back to work. Above the clouds MIO reports "no residents, no action required". The signal stops. Silence. End.
RING DECISION (the user's words, final): 「リングは撃てるし壊せるがそれで終わり。何もわからないまま帰還。」 = The ring CAN be shot and destroyed. If the player destroys it, the discovery scene ends there and the squad returns without learning anything (see PHASE 6b).
The full scene spec is roman/docs/ember-line.md (Japanese). Follow it exactly, except that the ring decision above replaces its "未決定" item. Where this order and that file disagree, follow that file and write the conflict in ASSUMPTIONS.md.

INPUT FILES (G4_inputs.zip, from branch ember/integration)
- roman/docs/ember-line.md, roman/docs/relay/20_task_plan.md
- roman/index.html, roman/css/style.css
- roman/js/main.js, descent.js, episodes.js, hostiles.js, weapons.js, playerarms.js, audio.js, bgm.js, radio.js, warp.js, quality.js, m1_nav.js, wingmen.js, mission_m1.js, player.js, util.js, dest/icarus_stage.js
- roman/js/ember/repair_drones.js (G1), cloud_wall.js (G2), autoflight.js and endcard.js (G5), and the REPORT.md of G1, G2, G3, G5, G6
- roman/conversation/ember_lines.json (dialogue), roman/conversation/speakers.json
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

DIALOGUE (conversation/ember_lines.json; adopted by the user exactly as written — never change, add, remove or reorder any line)
1. Format: `{ "keys": { "<key>": "<when, in Japanese>" }, "lines": [ { "id", "scene", "s": "AI"|"L2"|"L3", "ja", "trigger": "<key>", "when", "voiced": false } ] }`.
2. Fire a key when the event described in `keys[key]` happens. Lines with the same key play in file order, one after another. Each key fires at most once unless its description is about a repeatable event (chase_far, chase_wait, chase_resume: at most once per occurrence, at most 2 occurrences).
3. Show lines through the existing radio subtitle path (`radio.external`, see radio.js). Subtitles only. Display time per line = max(1.8, characters / 6 + 0.5) seconds, plus 0.3 s gap.
4. Key `fire`: compute T = the total display time of the `fire` lines. Start the descent flames with `descent.begin(free, { burnHold: max(20, T + 2) - 5 })` (descent.js from G6: 3 s ramp + hold + 2 s rise) and play the `fire` lines from 1.0 s after the flames start.
5. A key that never happens (for example `tank_aim` if the player never aims at a tank) is simply skipped.
6. If the player destroys the ring, no further discovery keys fire (6b).

FILES TO CREATE / EDIT
1. Create roman/js/ember/ember_line.js — `export const EMBER = {...}` and `export class EmberLine` (the scene director). Put all episode logic here.
2. Edit roman/js/main.js only to import EmberLine, create it, and call it at the hook points under INTEGRATION. Keep main.js edits small and mark each with `// [EMBER G4]`.
3. Do not edit any other existing file. Never edit icarus/index.html (outside roman/).

TUNABLES (EMBER in ember_line.js)
```js
export const EMBER = {
  ringAttack: true,    // user decision: the ring can be shot and destroyed. false = weapons safed inside the cloud (kept only as a switch)
  signalSpace: 0.15, signalCity: 0.35, signalRing: 0.8,
  calmBgm: 0.3,
  shotGap: 0.8,        // hits closer than this (s) count as one shot
  hostileAfter: 2,     // shots at repair drones after the first warning that turn the city hostile
  chaseDelay: 25,      // seconds of calm before the drones leave (or earlier if the player comes within 600 m)
  repairCount: 3,
  ringStay: 40,        // seconds at the ring before the return starts (or after the key discover_end has finished)
  endHold: 4,          // seconds of silent clouds before the end card
};
```

PHASES (city local frame: ring centre (100, 732, -3790), descent arrival (-50, 700, 2200), the player flies toward -Z; convert with the destination base from warp.js / main.js)
1. DESCENT (existing descent.js). Signal at signalSpace from launch. Keys launch, space, space_dive, shake (also apply the camera shake from descent's `shake`). During the flames: `audio.muteWorld(true)`, `bgm.fadeTo(0, 1)`, `audio.signal(0)`; key fire. On leaving the flames: restore world sound and BGM; keys fire_exit, city_seen. At the end of the reveal: the cloud wall is visible far ahead (key cloud_seen); one green repair-drone light crosses the view once in the distance (key green_light); key descent_end; signal at signalCity.
2. ASSAULT. City Hostiles via `new Hostiles(scene, cfg)` with `respawn: false`: swarms ahead along the street, fuel tanks and crates between them. `lightsOn(false)` first, then `lightsOn(true)` all at once (assault_start), then they charge (assault_charge). Keys assault_close, lock_first, tank_aim, crate_aim, tank_blast, assault_half, assault_clear (`allDown()`).
3. CALM. bgm.fadeTo(calmBgm). repairCount repair drones (vines / carry / mend) on buildings ahead; register them with weapons.addProps / arms.addProps. Keys calm_start, repair_seen, repair_vines, repair_carry, repair_mend, repair_watch. Shots at repair drones (shotGap): first → shot_repair_1, 2 s later shot_repair_1b; no further shot for 5 s → shot_repair_stop; hostileAfter more shots → shot_repair_2 and `hostiles.wake('all')` plus new swarms from the buildings. Never a failure; the story continues.
4. CHASE. After chaseDelay (or proximity) the drones fly a fixed path to the cloud wall entrance. Build the path from waypoints at 450–700 m altitude and check every segment with the game's obstacle ray test (main.js `rayObstacle` or the city collision used by icarus_stage.js); shift waypoints sideways until clear. Keys chase_start, chase_mid, chase_close, chase_far, chase_wait, chase_resume.
5. WALL. Keys wall_approach, wall_drones_in (drones vanish into the cloud; use cloudWall.hides). Two wardens at the entrance (wall_guard). Thin weapons and missiles never open the wall (wall_thin_fail on the first thin hit on the wall). After 6 s at the entrance or on that first thin hit: wall_consult, then wall_ready → `weapons.setNarrow(true)` and allow the heavy laser even if the first mission is not cleared. `weapons.onBeam` → `cloudWall.hitByBeam`. On open: wall_open; 2–3 repair drones fly to the hole edge (moveTo) as if sealing it (wall_hurry); wall_shrink 4 s after opening; wall_near_hole within 600 m; `audio.urgentBeep(hole.urgency)` every frame until the player enters or the hole closes. Closed before entry: silent, allow another shot. Through the hole: wall_passed, stop the beep, setNarrow(false); wall_inside while whiteness > 0.5.
6. DISCOVERY. White overlay (create it in ember_line.js, full-screen div, white, opacity = cloudWall.whiteness(player)). On reaching the inner air: key discover_exit; muteWorld(true), bgm.fadeTo(0), signal(signalRing). The ring is fully visible. Wreck field of drone shells around the ring (makeWreckField). 4 repair drones work on the ring; over ringStay seconds 3 of them retire one by one (first one → retire_first, then wreck_seen). One keeps working alone. Never show or say "last". Keys discover, discover_source, discover_empty, discover_repair, discover_work, discover_end in that order, spaced so that no two groups overlap and at least 5 s pass between groups.
6b. RING DESTROYED (EMBER.ringAttack true). The ring is destroyable by the heavy laser exactly as today (icarus_stage.js breaking). The moment the ring is destroyed: stop all discovery keys and pending discovery lines, `audio.signalStop()` (the signal source is gone), remaining repair drones at the ring retire at once, then go to RETURN without the see-off (steps 7.2–7.4 are skipped). Write in ASSUMPTIONS.md exactly what you did here, because the user will review this branch.
7. RETURN. 7.1 AutoFlight (G5) takes control: back out through the wall (open a passage for the aircraft; no beam needed), then climb above the cloud layer. 7.2 The remaining drone follows to the cloud edge, 7.3 stops and faces the player, blinks weakly (setLight 0.4, 1.2 Hz), 7.4 turns away and goes back; the cloud closes. No dialogue in 7.2–7.4. 7.5 Above the clouds: key return_report. 7.6 `audio.signalStop()` (if still playing). 7.7 Nobody speaks, no music: clouds only for endHold seconds, then EndCard (G5) `show('EMBER LINE', 'END', …)`, then return to the episode list with the same function the pause menu's "各話選択へ" uses. Store `localStorage['roman.ep.ember-line.cleared'] = '1'`.

INTEGRATION (main.js hook points; keep each edit a few lines)
1. Start: when the episode start is 'descent', create/reset EmberLine and pass what it needs (scene, the destination group used by the city, player, weapons, arms, audio, bgm, radio, hud, descent, quality flags).
2. Every frame in flight: `ember.update(dt)` after the player and before the radio/HUD updates. EmberLine does nothing when not active. While AutoFlight is active, skip the player's input-driven flight update.
3. Pause menu "各話選択へ", game over and leaving the destination call `ember.stop()`, which removes everything it added (drones, wall, hostiles, props sets, overlays, sounds, narrow mode, BGM fade/hold, auto-flight, end card).
4. Developer jump: URL `?ember=<phase>` (assault | calm | chase | wall | discover | return) starts EMBER LINE directly in the city at that phase, for testing.

QUALITY (PC and phone)
1. Pass `pc = !IS_PHONE && quality is high` (see quality.js and main.js PHONE_TUNE) to RepairDrones and CloudWall.
2. Phone: keep the existing phone reductions; no new render targets; total new draw calls under 40.
3. No allocation in per-frame code.

PROHIBITIONS
1. Do not change the story, the dialogue, the order of scenes, or add characters. No ground forces, no other ally units.
2. Do not use names, characters, designs, music or images from other works. No network loads except `three`.
3. Do not edit icarus/index.html, other episodes' behaviour, saved-data keys, or numbers of existing weapons/enemies (only use the new APIs).
4. Do not remove or rename existing exports.
5. Do not use `eval`, `new Function`, or new globals.
6. Do not touch, replace or lower the quality of the existing space scene, sky, stars, planets, lighting, post-processing (bloom, tone mapping), renderer, camera, fog, quality.js settings or the Icarus city stage (roman/js/dest/icarus_stage.js, icarus/index.html), except exactly what this order lists. If something you need seems to require such a change, do not make it; write it in ASSUMPTIONS.md instead.

DELIVERABLES
1. roman/js/ember/ember_line.js and roman/js/main.js in full. If your output limit cannot hold main.js in full, instead deliver roman/docs/relay/G4_main_hooks.md listing each main.js edit as: the exact existing line to search for (must be unique in the file), "insert after" or "replace", and the new lines.
2. roman/tests/ember/t_ember_line.mjs — Node test with fakes for the game objects, driving the director through all phases at 60 fps simulated.
3. ASSUMPTIONS.md and REPORT.md (what you built, every main.js hook, full test output).
Return everything as one zip named G4_output.zip, or print each file in full in its own code block headed by its path.

TESTS (one line per check, final line `ALL_PASSED=true` or `ALL_PASSED=false`)
1. Phase order descent → assault → calm → chase → wall → discover → return → end with a scripted fake player.
2. Every line of ember_lines.json whose key happened is shown exactly once, in file order within its key; no line text is altered.
3. One shot at a repair drone → shot_repair_1 lines only; 1 + hostileAfter shots → shot_repair_2 and hostiles woken.
4. Ring destroyed during discovery → no further discovery lines, signalStop called, return starts, see-off skipped, return_report still shown.
5. During the flames muteWorld(true) and bgm.fadeTo(0) were called and restored after fire_exit; all fire lines finish before the flames end.
6. stop() at every phase leaves no added objects in the scene (count children before/after), narrow mode off, auto-flight inactive.
7. `node --check` passes for every created or edited JS file.

ACCEPTANCE (all must be true)
1. The test prints `ALL_PASSED=true`.
2. Other episodes (FIRST FEATHER, SPEARPOINT, STEEL GARDEN, NO ORDERS) run exactly as before: no EmberLine code runs unless the episode is EMBER LINE or `?ember=` is used.
3. REPORT.md lists every main.js hook with its line context.

END OF ORDER
