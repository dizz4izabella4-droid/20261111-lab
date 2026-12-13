# Gemini order G4 — EMBER LINE scene director and integration

SEND THIS ONLY AFTER CLAUDE HAS FINISHED K1 (G1–G3 merged into branch ember/integration and conversation/ember_lines.json created). Dots builds G4_inputs.zip from branch ember/integration, not from ember/base.

PASTE THE TEXT BELOW (from "TASK G4" to "END OF ORDER") DIRECTLY INTO GEMINI'S INPUT BOX. Attaching this file alone is not an order.

---

TASK G4: Implement the whole episode "EMBER LINE" in the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), using the modules that already exist in the zip.

STORY (fixed; do not change it)
An empty floating city sends a distress signal although its records say nobody lives there. The squad (the player, wingmen HARU and RIN, operator MIO) dives from space into the city. Red suicide drones attack. Then green repair drones appear that never fight back; they cut vines and mend walls. The squad follows them to a thick cloud wall guarded by red warden drones. The pilots fire the heavy laser at reduced power to drill a hole and slip inside before repair drones seal it. Inside, a huge broken ring is still being repaired by a few green drones; most of the wreckage around it is shells of the same drones. The signal comes from the centre of the ring. The squad can do nothing and leaves. One drone follows them to the edge of the cloud, faces them, blinks weakly, and goes back to work. Above the clouds MIO reports "no residents, no action required". The signal stops. Silence. End.
The full scene spec is roman/docs/ember-line.md (Japanese) in the zip. Follow it exactly; where this order and that file disagree, follow that file and write the conflict in ASSUMPTIONS.md.

INPUT FILES (G4_inputs.zip, from branch ember/integration)
- roman/docs/ember-line.md, roman/docs/relay/20_task_plan.md
- roman/index.html, roman/css/style.css
- roman/js/main.js, descent.js, episodes.js, hostiles.js, weapons.js, playerarms.js, audio.js, bgm.js, radio.js, warp.js, quality.js, m1_nav.js, wingmen.js, mission_m1.js, util.js, dest/icarus_stage.js
- roman/js/ember/repair_drones.js, roman/js/ember/cloud_wall.js (built in G1, G2; read their REPORT.md files too)
- roman/conversation/ember_lines.json (dialogue; format below), roman/conversation/speakers.json
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

DIALOGUE FILE FORMAT (conversation/ember_lines.json; already written, do not edit it)
`{ "lines": [ { "id": "EL_001", "scene": 1, "s": "AI"|"L2"|"L3", "ja": "...", "trigger": "<key>", "voiced": false } ] }`
Lines with the same trigger play in file order. Show them through the existing radio subtitle path (`radio.external`, see radio.js). Subtitles only; no speech synthesis for these lines. Trigger keys:
launch, space, shake, fire, fire_exit, descent_end, assault_start, assault_half, assault_clear, calm_start, repair_seen, shot_repair_1, shot_repair_2, chase_start, chase_wait, wall_guard, wall_thin_fail, wall_consult, wall_ready, wall_open, wall_hurry, wall_closed, wall_enter, discover, return_report.
A trigger with no lines is silent. Never invent extra dialogue.

FILES TO CREATE / EDIT
1. Create roman/js/ember/ember_line.js — `export const EMBER = {...}` (all tunables below) and `export class EmberLine` (the scene director). Put all episode logic here.
2. Edit roman/js/main.js only to: import EmberLine; create it; call it at the hook points listed under INTEGRATION. Keep main.js edits small and mark each with `// [EMBER G4]`.
3. Edit roman/js/descent.js: optional per-run burn length (see PHASE 1). Default behaviour unchanged.
4. Edit roman/js/hostiles.js: optional constructor config `new Hostiles(scene, { swarms, wardens, props, spread, safeR })`. When the second argument is absent, behaviour and placement are exactly as now.
5. Edit roman/index.html and roman/css/style.css only for a white overlay (`#emberWhite`) and an end card (`#emberEnd`).
Do not edit any other existing file. Never edit icarus/index.html (outside roman/).

TUNABLES (EMBER in ember_line.js)
```js
export const EMBER = {
  ringAttack: false,   // UNDECIDED BY THE USER. false: inside the cloud all weapons are safed (HUD "WEAPONS SAFE"). true: weapons work and the ring can be destroyed as today.
  fireSec: 20,         // length of the re-entry flame section (flames hold, violent flicker, dialogue only)
  signalSpace: 0.15, signalCity: 0.35, signalRing: 0.8,
  calmBgm: 0.3,
  shotGap: 0.8,        // hits closer than this (s) count as one shot
  hostileAfter: 2,     // shots at repair drones after the warning that turn the city hostile
  chaseDelay: 25,      // seconds of the calm scene before drones leave (or earlier if the player comes within 600 m)
  repairCount: 3,
  ringStay: 25,        // seconds at the ring before the return starts (or when the player comes within 800 m of the ring)
  endHold: 4,          // seconds of silent clouds before the end card
};
```

PHASES (city coordinates are the city's local frame: ring centre (100, 732, -3790), descent arrival (-50, 700, 2200), the player flies toward -Z; convert with the destination base from warp.js / main.js)
1. DESCENT (existing descent.js, carrier launch → path rings → re-entry → city). Signal at signalSpace from launch with a faint static. Trigger `launch` on deck, `space` after launch, `shake` when the last path point is near (start camera shake). Flames: ramp to strong in 3 s, hold with violent flicker for the rest of fireSec, then the existing white peak and switch to the city. During the flames: `audio.muteWorld(true)`, `bgm.fadeTo(0, 1)`, `audio.signal(0)`, play `fire` lines spread evenly over the flame time. On exit: restore world sound and BGM, trigger `fire_exit`. At the end of the reveal: the cloud wall is visible far ahead; one green light crosses the view once in the distance; trigger `descent_end`; signal at signalCity.
2. ASSAULT. Swarms placed ahead along the street, fuel tanks between them (tanks chain-explode and are not lockable — existing rules). All red lights switch on at once, then they charge. `assault_start`, `assault_half` at half destroyed, `assault_clear` when all are gone. No respawn in this episode.
3. CALM. bgm.fadeTo(calmBgm). repairCount repair drones (one each of vines / carry / mend) working on buildings ahead. `calm_start`, `repair_seen` when the player first comes within 900 m of one. Repair drones are added with weapons.addProps / arms.addProps. Count shots (shotGap): first shot → `shot_repair_1` (wingmen tell the player to stop); hostileAfter more shots → `shot_repair_2`, wardens wake and swarms attack from the buildings (the city turns hostile). The story continues either way; this game has no contact damage, so this is never a failure.
4. CHASE. After chaseDelay (or proximity), the drones finish and fly a fixed path toward the cloud wall entrance. Build the path from waypoints at 450–700 m altitude and check every segment with the game's obstacle ray test (main.js `rayObstacle` or the city collision used by icarus_stage.js); shift waypoints sideways until clear. Drones wait when the player is far (built into RepairDrones). `chase_start`; `chase_wait` the first time a drone waits.
5. WALL. The drones enter the cloud and vanish (cloudWall.hides). Two wardens guard the entrance. `wall_guard`. Thin weapons and missiles do not open the wall (`wall_thin_fail` on the first thin hit on the wall). After 6 s at the entrance (or on the first thin hit) `wall_consult`, then `wall_ready`: call `weapons.setNarrow(true)` and allow the heavy laser even if the player has not cleared the first mission. `weapons.onBeam` → `cloudWall.hitByBeam`. On open: `wall_open`, 2–3 repair drones fly to the hole edge (moveTo) as if sealing it, `wall_hurry` once, `audio.urgentBeep(hole.urgency)` every frame until the player enters or the hole closes. Closed before entry: `wall_closed`, allow another shot. Player enters the tunnel: `wall_enter`, stop the beep, setNarrow(false).
6. DISCOVERY. White overlay = cloudWall.whiteness(player). On reaching the inner air: muteWorld(true), bgm.fadeTo(0), signal(signalRing). The ring is fully visible. A wreck field of drone shells around the ring (makeWreckField). 4 repair drones work on the ring; over ringStay seconds 3 of them retire one by one (light out, drop into the wreck). One keeps working alone. Do not say or show "last". Trigger `discover` once. Weapons follow EMBER.ringAttack.
7. RETURN (ending). Take control away (auto-flight; player input ignored; cockpit camera stays): fly back out through the wall the way you came (the wall opens a passage for this; no beam needed), then climb above the clouds. The remaining drone follows to the cloud edge, stops, turns to face the player, blinks weakly (setLight 0.4, 1.2 Hz), turns away and goes back; the cloud closes and it is gone. No dialogue in these steps. Above the clouds: `return_report`, then `audio.signalStop()`. Then nobody speaks and no music plays: show only clouds for endHold seconds, then fade in the end card `#emberEnd` ("EMBER LINE" and a small "END", standard sans-serif font), then return to the episode list (the same function the pause menu's "各話選択へ" uses). Store `localStorage['roman.ep.ember-line.cleared'] = '1'`.

INTEGRATION (main.js hook points; keep each edit a few lines)
1. Start: when the episode start is 'descent', create/reset EmberLine and pass it what it needs (scene, the destination group used by the city, player, weapons, arms, audio, bgm, radio, hud, quality flags).
2. Every frame in flight: `ember.update(dt)` after the player and before the radio/HUD updates. EmberLine must do nothing when not active.
3. Pause menu "各話選択へ", game over, and leaving the destination call `ember.stop()` which removes everything it added (drones, wall, hostiles, props sets, overlays, sounds, narrow mode, BGM hold/fade).
4. Developer jump: URL `?ember=<phase>` (assault | calm | chase | wall | discover | return) starts EMBER LINE directly in the city at that phase, for testing.

QUALITY (PC and phone)
1. Pass `pc = !IS_PHONE && quality is high` (see quality.js and main.js PHONE_TUNE) to RepairDrones and CloudWall.
2. Phone: keep the existing phone reductions; no new render targets; total new draw calls under 40.
3. No allocation in per-frame code.

PROHIBITIONS
1. Do not change the story, the order of scenes, or add characters. No ground forces, no other ally units.
2. Do not use names, characters, designs, music or images from other works. No network loads except `three`.
3. Do not edit icarus/index.html, other episodes' behaviour, saved-data keys, or numbers of existing weapons/enemies (except through the new APIs).
4. Do not remove or rename existing exports.
5. Do not use `eval`, `new Function`, or new globals.

DELIVERABLES
1. All created and edited files in full at their paths. If your output limit cannot hold roman/js/main.js in full, instead deliver roman/docs/relay/G4_main_hooks.md listing each main.js edit as: the exact existing line to search for (must be unique in the file), "insert after" or "replace", and the new lines.
2. roman/tests/ember/t_ember_line.mjs — a Node test with fakes for the game objects, driving the director through all 7 phases at 60 fps simulated (see TESTS).
3. ASSUMPTIONS.md and REPORT.md (what you built, every main.js hook, full test output).
Return everything as one zip named G4_output.zip, or print each file in full in its own code block headed by its path. Never print partial files except the G4_main_hooks.md fallback.

TESTS (one line per check, final line `ALL_PASSED=true` or `ALL_PASSED=false`)
1. Phase order is descent → assault → calm → chase → wall → discover → return → end, with a scripted fake player.
2. Every trigger key fires at most once, except chase_wait / wall_hurry / wall_closed which fire at most once per occurrence; triggers fire in the documented order.
3. One shot at a repair drone → shot_repair_1 only; 1 + hostileAfter shots → shot_repair_2 and wardens active.
4. With ringAttack false, the weapons are safed inside the cloud; with true they are not.
5. During the flames muteWorld(true) and bgm.fadeTo(0) were called, and restored after fire_exit.
6. stop() at every phase leaves no added objects in the scene (count children before/after) and narrow mode off.
7. `node --check` passes for every created/edited JS file.

ACCEPTANCE (all must be true)
1. The test prints `ALL_PASSED=true`.
2. Other episodes (FIRST FEATHER, SPEARPOINT, STEEL GARDEN, NO ORDERS) run exactly as before: no EmberLine code runs unless the episode is EMBER LINE or `?ember=` is used.
3. REPORT.md lists every main.js hook with its line context.

END OF ORDER
