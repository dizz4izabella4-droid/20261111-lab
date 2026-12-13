# Gemini order G2 — Cloud wall around the ring (EMBER LINE)

PASTE THE TEXT BELOW (from "TASK G2" to "END OF ORDER") DIRECTLY INTO GEMINI'S INPUT BOX. Attaching this file alone is not an order.
The zip "G2_inputs.zip" (files listed under INPUT FILES) is attached together with the pasted text.

---

TASK G2: Build the "cloud wall" module for the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step).

CONTEXT
1. In the episode "EMBER LINE" a huge broken ring floats above an abandoned city. A thick wall of cloud completely hides it. The player must not see the ring until they are inside the cloud.
2. The player opens a hole in the wall with a reduced-power heavy laser. The hole is just big enough for the aircraft. Small drones come and close it. It must FEEL urgent but actually be easy: about 5 seconds of straight flight is needed, and the hole takes 22 seconds to close.
3. Inside the wall everything turns white for a moment; when the aircraft comes out of the inner side, the view opens and the ring is right there.
4. Coordinates: the ring centre is at (100, 732, -3790) in the city's local frame, ring radius 230 m, tube 15 m. The player arrives from +Z (from about z = 2200) flying toward -Z. The existing city cloud layer is a flat layer at y ≈ 300. All numbers below are metres in that local frame; the module takes `center` as an option so the caller can move it.

INPUT FILES (in G2_inputs.zip; read them before writing code)
- roman/js/dest/icarus_stage.js — how the city scene is assembled and how PC and phone quality differ.
- roman/js/hostiles.js — code style reference (InstancedMesh, glow sprites, no allocation per frame).
- roman/index.html — the import map (`three` = three@0.187.0).
If a file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

DELIVERABLES (exact paths)
1. roman/js/ember/cloud_wall.js — the module (new file).
2. roman/tests/ember/cloud_wall_view.html — a standalone viewer with a free-fly camera (WASD + mouse drag), a stand-in torus for the ring, buttons "open hole", "reset", "toggle PC/phone", and an on-screen readout of whiteness(), urgency, hole radius.
3. roman/tests/ember/t_cloud_wall.mjs — a Node test (see TESTS).
4. ASSUMPTIONS.md and REPORT.md (public API, one line per method, test output pasted verbatim).
Return all files as one zip named G2_output.zip with the paths above, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

MODULE API (implement exactly these names)
```js
export const WALL = {
  radii: [1150, 650, 1150],   // outer ellipsoid radii (x, y, z) around center
  thick: 260,                 // shell thickness (m); the inside of the inner surface is clear air
  holeR0: 34,                 // visual hole radius right after opening (m)
  holeFastTo: 24,             // radius after the fast phase
  fastSec: 2.0,               // fast shrink phase
  closeSec: 22,               // total time from opening to fully closed
  passScale: 1.6,             // pass test radius = visual radius * passScale (generous)
  closeBehind: 1.0,           // seconds to seal the hole after the player has passed the inner surface
  openPower: 0.5,             // beams weaker than this do not open a hole
};
export class CloudWall {
  constructor(parent, opts)          // parent: THREE.Object3D to add meshes to; opts = { pc: boolean, center: [x,y,z] }
  hitByBeam(origin, dir, power)      // origin/dir THREE.Vector3 (dir normalised), power 0..1. If the ray meets the outer surface and power >= openPower, open (or re-open) the hole there and return true. Otherwise return false (a weak hit only puffs the cloud).
  get hole()                         // null, or { pos: Vector3 (on the outer surface), normal: Vector3, r (visual), passR, age, state: 'open'|'held'|'closing'|'closed', urgency: 0..1 }
  blocks(pos, r, out)                // collision: if a sphere (pos, r) is inside the shell and not inside the open tunnel, write a push-out vector to `out` and return true
  whiteness(pos)                     // 0 outside, rises to 1 in the middle of the shell, 0 again in the clear inner air
  inside(pos)                        // true when pos is in the clear inner air (inside the inner surface)
  hides(eye, point)                  // true if the segment eye→point crosses the shell (use it to hide the ring and its drones until the player is inside)
  update(dt, playerPos)
  reset()                            // close the hole, restore everything
  setVisible(on)
  dispose()
}
```

BEHAVIOUR
1. Hole life: radius holeR0 → holeFastTo during fastSec (ease-out), then slowly to 0 at closeSec (ease-in at the very end). `urgency` goes 0 → 1 over the same time so the caller can shorten beep intervals. Never show remaining time.
2. The hole is a tunnel through the whole shell along the surface normal, with soft swirling edges (cloud wisps curling inward).
3. When the player sphere enters the tunnel, the shrink stops (`state = 'held'`). After the player passes the inner surface, the hole closes within closeBehind seconds (`state = 'closing'` then `'closed'`).
4. If the hole closes before the player enters, `state = 'closed'`; hitByBeam may open a new one. This is never a failure.
5. Wisps: the outer surface must look like a thick, slowly rolling cloud from 3 km away, bright on top and grey-blue underneath, matching a daytime sky. From outside it must be opaque enough that the ring behind it is not visible.
6. whiteness(pos) is meant for a full-screen white overlay controlled by the caller. The module does not draw any overlay itself.

QUALITY
1. PC (pc=true): layered soft shells or billboard puffs, up to about 3000 puffs or an equivalent shader; target 60 fps on an Apple M4 laptop at 1440p.
2. Phone (pc=false): at most one quarter of the PC cost; no extra render targets; target 30 fps on a mid-range phone.
3. No allocation inside update(), blocks(), whiteness(), hides().

PROHIBITIONS
1. Do not edit any existing file. Create only the deliverable files.
2. Do not use names, designs or images from other games, films or anime.
3. Do not load anything from the network except `three` through the import map. No image files: generate any texture in code (canvas or shader noise).
4. Do not add npm dependencies to the game. Tests may install `three@0.187.0` in a temporary folder outside the repository; do not include node_modules.
5. Do not use `eval`, `new Function`, or global variables.
6. Do not touch, replace or lower the quality of the existing space scene, sky, stars, planets, lighting, post-processing (bloom, tone mapping), renderer, camera, fog, quality.js settings or the Icarus city stage (roman/js/dest/icarus_stage.js, icarus/index.html), except exactly what this order lists. If something you need seems to require such a change, do not make it; write it in ASSUMPTIONS.md instead.

TESTS (t_cloud_wall.mjs, run with `node roman/tests/ember/t_cloud_wall.mjs`; one line per check, final line `ALL_PASSED=true` or `ALL_PASSED=false`)
1. With default center, `hides(eye=(100,700,2200), point=(100,732,-3790))` is true; `inside((100,732,-3790))` is true.
2. hitByBeam from (100,732,1000) toward -Z with power 0.3 → false, hole stays null. With power 1 → true, hole.pos.z is about center.z + radii[2] (± 5 m).
3. Hole radius: at t = fastSec it is holeFastTo (± 1); at t = closeSec it is 0 and state is 'closed'; at t = 10 s it is still > 10 m.
4. A sphere r = 8 flying straight through the hole centre at 200 m/s starting 1000 m before the hole (5 s) passes without blocks() returning true, ends with inside() true, and the hole state becomes 'closed' within closeBehind + 0.1 s after it passes the inner surface.
5. The same sphere 3 × passR off the hole axis is blocked (blocks() returns true at the outer surface).
6. whiteness() is 0 at (100,700,2200), > 0.9 halfway through the shell on the hole axis, and 0 at the ring centre.
7. After the hole closes before entry, hitByBeam with power 1 opens a new hole.

ACCEPTANCE (all must be true)
1. `node --check roman/js/ember/cloud_wall.js` passes.
2. The test prints `ALL_PASSED=true`.
3. The module imports only `three`.
4. REPORT.md contains the full test output.

END OF ORDER
