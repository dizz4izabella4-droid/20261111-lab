# Gemini order G1 — Repair drones (EMBER LINE)

PASTE THE TEXT BELOW (from "TASK G1" to "END OF ORDER") DIRECTLY INTO GEMINI'S INPUT BOX. Attaching this file alone is not an order.
The zip "G1_inputs.zip" (files listed under INPUT FILES) is attached together with the pasted text.

---

TASK G1: Build the "repair drone" module for the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step).

CONTEXT
1. The game is a cockpit-view 3D flight shooter that runs in desktop browsers and on phones.
2. The new episode "EMBER LINE" takes place in an abandoned city. Small repair drones keep the city alive: they cut vines, carry parts and mend broken walls. They never attack. The player follows them to a huge ring hidden in clouds. At the end, drones whose work is done switch their light off and drop as dead shells.
3. Hostile things in this game glow RED. Repair drones glow GREEN (0x4dff9a). Every object in this world is built from boxes (BoxGeometry). Use no image files, no external assets, no fonts.

INPUT FILES (in G1_inputs.zip; read them before writing code)
- roman/js/hostiles.js — style reference: InstancedMesh boxes, glow sprites, the `props` interface `{ list, hit(p, dmg, at) }` that the weapons use.
- roman/js/util.js — helpers (rng etc.).
- roman/index.html — the import map (`three` = three@0.187.0 from jsdelivr).
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

DELIVERABLES (exact paths)
1. roman/js/ember/repair_drones.js — the module (new file).
2. roman/tests/ember/repair_drones_view.html — a standalone viewer page using the same import map as roman/index.html. It shows 3 drones doing the 3 jobs, one drone following a path, and buttons: "retire one", "wreck field", "toggle PC/phone".
3. roman/tests/ember/t_repair_drones.mjs — a Node test (see TESTS).
4. ASSUMPTIONS.md — every decision you made that this order did not fix.
5. REPORT.md — what you built, the public API with one line per method, test output pasted verbatim.
Return all files as one zip named G1_output.zip with the paths above, or, if you cannot make a zip, print each file in full in its own code block headed by its path. Never print partial files or diffs.

MODULE API (implement exactly these names)
```js
export const REPAIR = {
  r: 6,               // hit radius (m)
  light: 0x4dff9a,    // green
  pathSpeed: 90,      // m/s while following a path
  waitDist: 1800,     // if the player is farther than this, the drone stops and hovers, turning toward the player
  resumeDist: 1200,   // resume the path when the player is closer than this
  retireFade: 1.5,    // seconds for the light to fade out before the drop
  fallMax: 900,       // a retired drone falls at most this far (m), then lies still
  maxActive: 8,
  wreckPC: 300, wreckPhone: 120,
};
export class RepairDrones {
  constructor(scene, opts)        // opts = { pc: boolean }  (pc=false means phone quality)
  spawn(defs)                     // defs: [{ id: string, pos: [x,y,z], job: 'vines'|'carry'|'mend', at: [x,y,z], to?: [x,y,z] }]
  get list()                      // array of { id, pos: THREE.Vector3, r, alive: true, hp: Infinity, repair: true, lockable: false }
  hit(p, dmg, at)                 // called by weapons. Never destroys the drone: spark + short wobble, keeps working. Calls opts.onShot?.(p.id) once per call.
  setPath(id, pts)                // pts: [[x,y,z], ...]
  follow(id)                      // start flying the path. While following, honor waitDist / resumeDist against the player.
  progress(id)                    // 0..1 along the path; 1 = arrived
  moveTo(id, pos, speed)          // fly straight to a point (used in the ending)
  lookAt(id, pos)                 // turn smoothly to face a point
  setLight(id, level, blinkHz)    // level 0..1; blinkHz 0 = steady
  retire(id)                      // light fades (retireFade), then the drone drops tumbling under gravity, then stays as a static shell
  makeWreckField(center, radius, count)  // static dark shells with the same shape, one InstancedMesh; count is capped by wreckPC/wreckPhone
  update(dt, player)              // player = { pos: THREE.Vector3 }
  setVisible(on)
  dispose()
}
```

LOOK AND MOTION
1. Body: about 4 m wide, made of 3 to 6 boxes (a core, two short arms, a sensor). Dull gray-green metal, slightly worn (vertex color variation is fine, no textures).
2. One green glow (additive sprite, like the red eyes in hostiles.js) visible from 3 km.
3. Job 'vines': hover 6–10 m from point `at`, one arm swings, small leaf bits fall (max 40 particles per drone, reused, no allocation per frame).
4. Job 'carry': carries one box (2×1×1 m) under the body between `at` and `to`, slower (40 m/s), body tilts and sags a little as if heavy.
5. Job 'mend': hovers at `at`, short white-blue weld flashes at random intervals of 0.3–1.2 s.
6. Being shot: orange sparks for 0.3 s, a wobble of about 10 degrees, then back to work. Never fires back. Never flees.
7. Retire: light fades, then gravity 9.8 m/s² with slow random tumbling; stop when it has fallen `fallMax` or when its y reaches opts.groundY if given.

PERFORMANCE
1. At most `maxActive` live drones; draw live drones with InstancedMesh or a few shared geometries and materials.
2. No object or vector allocation inside update(). Reuse temporaries.
3. Phone (pc=false): no shadows, half the particles, wreck count capped at wreckPhone.

PROHIBITIONS
1. Do not edit any existing file. Create only the deliverable files.
2. Do not use names, characters, designs, logos, sounds or images from other games, films or anime.
3. Do not load anything from the network except `three` through the import map.
4. Do not add npm dependencies to the game. (Tests may install `three@0.187.0` in a temporary folder outside the repository; do not include node_modules in the output.)
5. Do not use `eval`, `new Function`, or global variables.
6. Do not touch, replace or lower the quality of the existing space scene, sky, stars, planets, lighting, post-processing (bloom, tone mapping), renderer, camera, fog, quality.js settings or the Icarus city stage (roman/js/dest/icarus_stage.js, icarus/index.html), except exactly what this order lists. If something you need seems to require such a change, do not make it; write it in ASSUMPTIONS.md instead.

TESTS (t_repair_drones.mjs, run with `node roman/tests/ember/t_repair_drones.mjs`; print one line per check and a final line `ALL_PASSED=true` or `ALL_PASSED=false`)
1. spawn 3 drones → `list.length === 3`, every entry has `lockable === false` and `alive === true`.
2. hit() 10 times → the drone is still alive and its job continues; onShot was called 10 times.
3. setPath + follow with the player 500 m behind → progress increases; with the player 2500 m away → progress stops increasing within 1 s; player back to 500 m → progress increases again.
4. retire → after retireFade the light level is 0, the drone's y decreases, and it stops falling after at most fallMax.
5. makeWreckField with count 1000 and pc=false → instance count is 120.
6. 600 calls of update(1/60) with 8 drones finish in under 50 ms total in Node.

ACCEPTANCE (all must be true)
1. `node --check roman/js/ember/repair_drones.js` passes.
2. The test prints `ALL_PASSED=true`.
3. The module imports only `three` (and optionally `../util.js`).
4. REPORT.md contains the full test output.

END OF ORDER
