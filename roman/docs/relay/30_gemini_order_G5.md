# Gemini order G5 — Auto-flight and end card (EMBER LINE)

PASTE THE TEXT BELOW (from "TASK G5" to "END OF ORDER") DIRECTLY INTO GEMINI'S INPUT BOX. Attaching this file alone is not an order.
The zip "G5_inputs.zip" (files listed under INPUT FILES) is attached together with the pasted text.

---

TASK G5: Build two small self-contained modules for the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step): (A) an auto-flight controller that flies the player's aircraft along a path without player input, (B) a quiet end card shown at the end of an episode.

CONTEXT
1. At the end of the episode "EMBER LINE" control is taken away from the player. The aircraft flies itself back out of a cloud and climbs above the clouds. A small drone follows it, stops, and turns back. Nobody speaks. Then only clouds are shown for a few seconds, then the end card fades in, then the game returns to the episode list.
2. The cockpit camera stays as it is; the game's own camera code follows `player.pos` and `player.quat`. Your controller only moves the player object.

INPUT FILES (in G5_inputs.zip; read them before writing code)
- roman/js/player.js — the Player object: `pos` (Vector3), `vel` (Vector3), `quat` (Quaternion), `angVel`, `throttle`, `form` ('cruise' or 'ms'), `fwd` (forward = local -Z).
- roman/js/m1_nav.js — an existing path helper (style reference).
- roman/index.html and roman/css/style.css — page structure and fonts (read only).
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

DELIVERABLES (exact paths; new files only)
1. roman/js/ember/autoflight.js
2. roman/js/ember/endcard.js
3. roman/tests/ember/t_autoflight.mjs — Node test (see TESTS).
4. roman/tests/ember/endcard_view.html — opens the end card with a button.
5. ASSUMPTIONS.md and REPORT.md (public API one line per method, full test output).
Return everything as one zip named G5_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

(A) AUTO-FLIGHT API (autoflight.js)
```js
export const AUTO = { speed: 160, maxTurn: 0.6 /* rad/s */, maxBank: 0.45 /* rad */, ease: 1.5 /* s to blend in/out */ };
export class AutoFlight {
  constructor()
  start(player, pts, opts)   // pts: [[x,y,z], ...] world coordinates; opts = { speed?, onDone? }
  stop()                     // release control immediately (blend out over AUTO.ease)
  get active()
  get progress()             // 0..1
  update(dt)                 // moves player.pos, sets player.vel (so speed-based effects still work), rotates player.quat smoothly toward the path with a gentle bank in turns; sets player.angVel to the turn rate; zeroes player.throttle input effects is NOT your job
}
```
1. Start by blending from the player's current velocity and orientation to the path over AUTO.ease seconds (no snap).
2. Follow a smooth curve through the points (Catmull-Rom or similar), constant speed, turn rate capped by maxTurn, bank angle capped by maxBank and proportional to the turn rate.
3. If the player is in 'ms' form, still works (only pos/vel/quat are touched).
4. When the last point is reached, keep flying straight at the same speed and call onDone once.
5. No allocation inside update().

(B) END CARD API (endcard.js)
```js
export class EndCard {
  constructor(parent = document.body)   // creates its own DOM and its own style element (id "emberEndStyle"); does not need index.html or style.css changes
  show(title, sub, opts)               // e.g. show('EMBER LINE', 'END', { fadeIn: 2.5, hold: 4, fadeOut: 1.5, onDone })
  hide()
  get visible()
  dispose()
}
```
1. Full-screen, black background fading in over the game, centred title in large letter-spaced capitals and a small sub line under it. Thin, quiet, no animation besides fades.
2. Font: font-family "Hiragino Sans", "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif. No web fonts, no decorative fonts.
3. Sizes in vw/vh with min/max so it fits phones in portrait and landscape and desktop.
4. pointer-events none until the card is fully shown; then a click/tap or any key calls onDone early.
5. lang="ja" on the root element of the card.

PROHIBITIONS
1. Do not edit any existing file.
2. Do not use names, designs, fonts or images from other games, films or anime. No network loads except `three` through the import map.
3. Do not add npm dependencies to the game. Tests may install `three@0.187.0` in a temporary folder outside the repository; do not include node_modules.
4. Do not use `eval`, `new Function`, or global variables.
5. Do not touch, replace or lower the quality of the existing space scene, sky, stars, planets, lighting, post-processing (bloom, tone mapping), renderer, camera, fog, quality.js settings or the Icarus city stage (roman/js/dest/icarus_stage.js, icarus/index.html), except exactly what this order lists. If something you need seems to require such a change, do not make it; write it in ASSUMPTIONS.md instead.

TESTS (t_autoflight.mjs; one line per check, final line `ALL_PASSED=true` or `ALL_PASSED=false`)
1. A fake player at (0,0,0) moving +X at 200 m/s, path [(0,0,-2000),(0,800,-4000),(0,1500,-5000)]: after 60 s simulated at 60 fps, onDone was called exactly once and progress is 1.
2. The angle between consecutive frames' forward vectors never exceeds maxTurn × dt × 1.05.
3. Speed after the blend stays within ±2 % of AUTO.speed.
4. The bank angle never exceeds maxBank.
5. stop() → active is false after AUTO.ease seconds.
6. `node --check` passes for both modules.

ACCEPTANCE (all must be true)
1. The test prints `ALL_PASSED=true`.
2. Both modules import only `three` (endcard.js imports nothing).
3. REPORT.md contains the full test output.

END OF ORDER
