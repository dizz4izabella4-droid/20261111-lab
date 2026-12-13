# Gemini order G6 — City enemy layout option and long re-entry flames (EMBER LINE)

PASTE THE TEXT BELOW (from "TASK G6" to "END OF ORDER") DIRECTLY INTO GEMINI'S INPUT BOX. Attaching this file alone is not an order.
The zip "G6_inputs.zip" (files listed under INPUT FILES) is attached together with the pasted text.

---

TASK G6: Make two small, backward-compatible additions to the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step): (A) let the enemy module accept a custom layout so the same enemies can be placed in the city of a new episode, (B) let the space-to-city descent hold its re-entry flames for a chosen time.

CONTEXT
1. Episode "EMBER LINE": the aircraft dives from space into a city. Inside the re-entry flames the music and sound effects stop and only the radio dialogue is heard, so the flames must last about 20–30 seconds instead of the current 3.4 seconds. The flames ramp up, then hold with a violent flicker, then reach the existing near-white peak where the city appears.
2. In the city, the existing suicide drones (swarm), red warden drones and floating props (crates, fuel tanks) are reused at new positions. The city is at a different place in the world; the caller gives coordinates.

INPUT FILES (in G6_inputs.zip; read them all)
- roman/js/hostiles.js — edit.
- roman/js/descent.js — edit.
- roman/js/main.js — READ ONLY; shows how Hostiles and Descent are created and called (search `new Hostiles`, `hostiles.`, `descent.`).
- roman/js/hakoniwa.js — READ ONLY; defines SPREAD used by hostiles.js.
- roman/css/style.css — READ ONLY; `#entryGlow` styles.
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

EDIT ONLY: roman/js/hostiles.js and roman/js/descent.js. Every existing behaviour must stay exactly the same when the new options are not used. Mark every change with `// [EMBER G6]`.

(A) hostiles.js
1. Constructor becomes `constructor(scene, cfg)`. When `cfg` is undefined, use the existing SWARMS, WARDENS, PROPS, SPREAD and HOSTILE.safeR exactly as now.
2. `cfg = { swarms: [{ c:[x,y,z], n }], wardens: [{ c:[x,y,z] }], props: [{ c:[x,y,z], n, sig }], spread: number, safeR: number, respawn: boolean, seed: number }`. Coordinates are world coordinates multiplied by `spread` (pass 1 for none). `respawn: false` means destroyed things never come back.
3. Add `wake(kind)` where kind is 'swarm' | 'warden' | 'all': makes them start chasing/firing at the player immediately regardless of sight distance (for "the city turns hostile").
4. Add `allDown()` → true when every swarm drone and warden is destroyed; `countAlive()` → { swarm, warden }.
5. Add `lightsOn(on)`: when false the red eye glows are hidden and the drones hold still; when set true they all switch on in the same frame (the scene "all red lights switch on at once").
6. The instance buffers must be sized from the layout actually used.

(B) descent.js
1. `begin(free, opts)`: opts optional, `{ burnHold: seconds }`. Without opts, everything is exactly as now (DSC.burn 3.4 s).
2. With burnHold: total flame time = 3.0 s ramp + burnHold + 2.0 s final rise to the existing white peak (DSC.peakWhite). During the hold, edge glow stays 0.85–1.0 with a random flicker (changes at 8–14 Hz, smoothed) and white stays below 0.35 so the screen never looks like a cut.
3. `update()` additionally returns `phaseT` (seconds since the flames started) and `hold` (true during the hold) so the caller can time dialogue and sound.
4. Camera shake is not your job; return `shake` 0..1 in the update result (0 before flames, rising to 1 during the hold, falling during reveal).
5. The existing "waiting for the city to load" behaviour must still work at the end of the flames.

PROHIBITIONS
1. Do not edit any file other than the two listed. Do not rename or remove existing exports or numbers.
2. No names or designs from other works. No network loads. No new dependencies.
3. Do not use `eval`, `new Function`, or global variables.
4. Do not touch, replace or lower the quality of the existing space scene, sky, stars, planets, lighting, post-processing (bloom, tone mapping), renderer, camera, fog, quality.js settings or the Icarus city stage (roman/js/dest/icarus_stage.js, icarus/index.html), except exactly what this order lists. If something you need seems to require such a change, do not make it; write it in ASSUMPTIONS.md instead.

DELIVERABLES
1. roman/js/hostiles.js and roman/js/descent.js in full.
2. roman/tests/ember/t_g6.mjs — Node test (fake scene/DOM allowed; `three@0.187.0` may be installed in a temporary folder outside the repository; no node_modules in output).
3. ASSUMPTIONS.md and REPORT.md (every change and the full test output).
Return everything as one zip named G6_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

TESTS (one line per check, final line `ALL_PASSED=true` or `ALL_PASSED=false`)
1. `new Hostiles(scene)` produces exactly the same positions (compare a snapshot of all swarm/warden/prop positions) as the original file.
2. `new Hostiles(scene, cfg)` with 2 swarms of 5, 1 warden, 1 prop group of 6 → counts match; with respawn false, a killed drone is still dead after 120 s simulated.
3. lightsOn(false) then lightsOn(true) → all glows visible in the same update.
4. wake('all') → every swarm drone is chasing on the next update even with the player 5 km away.
5. Descent without opts: total flame time 3.4 s (unchanged). With { burnHold: 20 }: `go` becomes true at 25 s ± 0.1; during the hold white < 0.35 and edge ≥ 0.85.
6. `node --check` passes for both files.

ACCEPTANCE (all must be true)
1. The test prints `ALL_PASSED=true`.
2. A diff against the input files shows only additions or lines marked `// [EMBER G6]`.
3. REPORT.md contains the full test output.

END OF ORDER
