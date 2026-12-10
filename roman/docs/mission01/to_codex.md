# Codex task: Mission 01 "Hit and Run" (ORBITAL / roman)

Paste text for Codex = this whole file. The design (Japanese) is `roman/docs/mission01/design.md`; when this file and design.md disagree, design.md wins. Write ASSUMPTIONS for every judgement call. Do not stop with "blocked": if a file or name is not where this file says, search the repo (child/parent folders, grep) and continue.

## 0. Base
- Repo: `dizz4izabella4-droid/20261111-lab`, folder `roman/` (three.js, plain ES modules, no build step).
- REQUIRED base commit: one that contains `roman/js/drones.js`, `roman/js/collapse.js` and `roman/docs/mission01/`. If your checkout lacks them, STOP and report "base commit too old" (this is the only allowed stop).
- Read first: `AGENTS.md` (repo root), `roman/HANDOFF.md`, `roman/docs/world_layout.md`, `roman/docs/mission01/design.md`.

## 1. Goal
Implement the mission flow in design.md: title button → briefing screen (full-screen 2D map + voiced captain lines with cues) → launch → approach → contact (drone waves, wingmen decoy 50 s) → laser the enemy carrier core → carrier collapses → escape to within 1,500 m of the origin → result panel. Fail on 300 s timeout or laser ammo 0 with the carrier alive.

## 2. Files you may create or change (nothing else)
1. CREATE `roman/js/mission01.js` — all mission logic (state machine, timers, enemy carrier object, drone waves, decoy assignment, HUD marker, result panel).
2. CHANGE `roman/js/main.js` — only small hooks (target: under 60 added lines). Mark each hook with the comment `// [mission01]`.
3. CHANGE `roman/js/drones.js` — only to add: (a) spawning extra drones at a given position/velocity, (b) an optional per-drone chase target (default: the player). Existing behaviour without the mission must stay identical.
4. CHANGE `roman/js/wingmen.js` — only to add a `decoy` state (fly away from the player in a wide weave for N seconds, then return to `formation`). Wingmen never die from drones.
5. CHANGE `roman/index.html` and `roman/css/style.css` — the title button and the result panel only.
6. Do NOT change `roman/conversation/lines.json`. The mission lines (written by ChatGPT; Claude will place them in `roman/conversation/mission01_lines.json`) may not exist yet. Load mission lines at runtime from `roman/conversation/mission01_lines.json` if present (same JSON shape as lines.json, plus an optional `cue` on `m1_brief` lines) and register them into the radio line table; if the file is missing, use one placeholder line per key (`s: 'CTRL'`, `en`/`ja` = the key name) so the flow still runs.

## 3. Requirements (numbered; each is checked in section 5)
1. Title: add a button `id="m1Btn"` with text `ミッション：一撃離脱` next to `#start`. Clicking it uses the existing `enterOnce()` guard, then shows the briefing screen (requirement 1b), then starts the normal carrier launch (`setupLaunch`) with the mission active and says `m1_launch`.
1b. Briefing screen: a full-screen overlay with a top-down 2D map drawn on a `<canvas>` from game data (no new 3D models, no images): Albatross at the origin, the 1,500 m safe-zone circle, the industrial block structures (from `LAYOUT` in `js/hakoniwa.js`), the enemy carrier, its core, a route arrow. Play the `m1_brief` lines in order through the radio (voiced if audio exists); for each line, apply its `cue`: `map`=whole map, `home`=highlight Albatross + safe zone, `route`=draw the route arrow, `target`=highlight the carrier, `core`=pulse the core, `swarm`=show a cloud of drone dots around the carrier, `decoy`=animate two wingman dots pulling dots away, `egress`=draw the return arrow, `end`=fade out. Show each line's `ja` as the subtitle (existing `#subs`). Click / Enter / pad A skips the rest. Fonts: system Japanese sans-serif only (Hiragino Sans, Yu Gothic, Meiryo, Noto Sans JP).
2. Enemy carrier: create it inside mission01.js. If `roman/js/structures_i.js` exists and exports `buildStructure('enemy_carrier')`, use it; otherwise build a placeholder from boxes: a 1,300×300×360 m hull made of ~30 boxes, plus 6 boxes marked `core: true` in the middle (X −60..60). Place its center at `[9500, 600, -8000]` by shifting both the group and every box (no rotation; same method as `Hakoniwa` in `js/hakoniwa.js`). Call `indexVisuals()` on it (from `js/destruct.js`).
3. Collision: the player must collide with the enemy carrier boxes the same way as with other world structures. Find where world boxes are used for collision/raycasts (`sweepWorld`, `rayObstacle`, `gapAt` in main.js) and include the enemy carrier boxes while the mission is active.
4. Laser: in `laserDestroy` (main.js), while the mission is active, also test the enemy carrier boxes. Any hit box is destroyed with `destroyBox()`. If a hit box has `core: true` → start `collapse.cascade(...)` on the whole enemy carrier, spawn a large explosion (size ≥ 40), and switch to the `kill` stage. A non-core hit says `m1_miss` (at most once per laser shot).
5. Drone waves: on contact (player within 4,000 m of the carrier center) spawn 12 drones at the bays (from `structures_i.js` `bays`, or at ±Z sides of the placeholder), and 8 more 25 s later. Drones spawned by the mission are removed when the mission ends.
6. Decoy: from contact, for 50 s, two thirds of the mission drones chase the wingmen (alternate L2/L3), one third chase the player. At 35 s say `m1_decoy_low`; at 50 s say `m1_decoy_end` and all drones chase the player. During the decoy, say one random `m1_decoy` variant every 9–14 s.
7. Lines: use `radio.say(key, 2, true)` for every mission line key in design.md at the stage it names. `m1_charge` once, when the player first comes within 3,000 m of the carrier.
8. HUD: while approach/contact/charge, show a marker toward the enemy carrier with the distance in km (follow the style of the existing HOME marker). During egress, show the distance to home.
9. Success: after `kill`, when the player is within 1,500 m of the origin → `m1_safe` → result panel (time, drones destroyed, result). Fail: 300 s since launch, or `weapons.lzAmmo === 0 && !weapons.unlimited` with the carrier alive and no laser firing → the fail line → result panel after the player reaches home or after 20 s, whichever is first.
10. Result panel: click/Enter/pad A closes it and returns to normal free flight via `setupLaunch()` with the mission inactive and the enemy carrier removed.
11. Debug: expose `window.__game.mission` with at least `{ active, stage, t, dronesKilled, carrier }`, where `stage` is one of `brief, approach, contact, kill, egress, done, fail`.
12. Without the mission (normal start, warps, tutorial, test range) nothing changes: no enemy carrier, no extra drones, same behaviour as before.

## 4. Prohibited
1. Do not change files outside section 2. Do not reformat files.
2. Do not change weapon numbers (`LASER`, `MISSILE` in weapons.js), the laser charge sequence, or `collapse.js` / `destruct.js`.
3. Do not add libraries or external URLs. Do not use `localStorage` keys other than ones starting with `roman.` (none should be needed).
4. Do not push to `main`.

## 5. Checks (run them; paste the full output)
Write `roman/tests/mission01_check.py` (Playwright + Chromium, headless; serve the repo root with `python3 -m http.server`; three.js comes from `cdn.jsdelivr.net` — if that host is blocked, route it to a local `node_modules/three`). It must print one line per check `CHECK n PASS|FAIL detail` and finish with `MISSION01_CHECK_PASSED=true|false`:
1. Page loads with no page errors; `#m1Btn` exists.
2. Normal `#start`: after launch, `__game.mission.active === false` and no enemy carrier object in the scene.
3. `#m1Btn`: the briefing overlay is visible with a canvas; after skipping it, stage goes `brief` → `approach` after launch.
4. Teleport the player to 3,500 m from the carrier center (use `__game.player.pos`), step the game (`__game.step(n)`): stage becomes `contact`, 12 mission drones exist; after 25 s simulated, 20.
5. During the decoy at least 1 drone has a wingman as its chase target; after 50 s simulated, all chase the player.
6. Fire the laser at a core box: call the same function the laser uses (`laserDestroy` path) with a ray from the player through a `core: true` box center → stage `kill`, cascade started; after 30 s simulated the carrier has 0 boxes left.
7. Teleport the player to 1,000 m from the origin → stage `done`, result panel visible.
8. Time-out: start again, simulate 301 s → stage `fail`.
9. After closing the result panel: mission inactive, enemy carrier removed, mission drones removed.

## 6. Delivery
You cannot push → follow `AGENTS.md` section 3 exactly: one zip `roman_<YYYYMMDD>_mission01.zip` with `改修報告.md` (base commit hash = `git rev-parse HEAD` of your checkout), `changes.patch`, and `files/` with only the changed/added files. In `改修報告.md` add the section `ASSUMPTIONS` and paste the full output of section 5.
