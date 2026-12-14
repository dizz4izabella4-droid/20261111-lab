# 107 G40 Orbit Form fighter (flier) — specification

2026-12-14. User's request: 「変形後の飛行形態も作ってほしい。戦闘機（ラプター）風デザイン。変形の過程とか要らない。一瞬で変形。自機、僚機の分も。」
Paste text: project-files orbital/paste/G40_paste.txt. Integration into main.js and wingmen.js is done by Claude after delivery, not by Gemini.

## 1. What it is

- Today the player and both wingmen use `buildMobileSuit` (roman/js/ms.js) in both forms. `player.form` is `'ms'` or `'cruise'`; the game starts in cruise.
- New: in Orbit Form the robot is hidden and a fighter is shown. In Assault Form the robot is shown and the fighter is hidden.
- The switch is instant (one frame). No transformation animation, no morphing, no parts flying.
- Collision, speed, handling and the transform timer (`FLIGHT.transformTime`) do not change.

## 2. Shape

- An angular twin-engine stealth air-superiority fighter, our own design. Inspired by modern stealth fighters, not a copy of any real aircraft.
- Axes: nose toward −Z, up +Y, right +X (same as ms.js and models.js `buildFighter`). Origin at the centre of the fuselage, roughly the centre of lift.
- Size: length 19 m (nose tip z = −10.5, nozzle exits z = +8.5), wingspan 13.5 m, height 5 m including the tails.
- Fuselage: flat, wide, with sharp chines running from the nose along both sides. Faceted (flat panels with hard edges), no round tube.
- Nose: pointed, diamond cross-section, slightly drooped.
- Canopy: one-piece bubble, tinted gold-amber, set well forward. No visible pilot required.
- Intakes: two angled box intakes on the sides behind the canopy, the opening edges swept (diamond shape).
- Wings: large swept trapezoid, leading edge about 42 degrees, trailing edge swept forward slightly. Flaperons on the trailing edge.
- Horizontal tails: two, behind the wings, same sweep as the wings, all-moving.
- Vertical tails: two, canted outward about 28 degrees, swept, with rudders.
- Engines: two, close together. Flat two-dimensional nozzles (rectangular openings) with serrated (sawtooth) edges on the nozzle flaps.
- Details: sawtooth edges on panel doors and the canopy frame line, small antenna blisters, a gun port bump on the right wing root, panel lines, formation light strips (thin glowing bars) on the fuselage sides and tails, nav lights red on the left wingtip and green on the right.

## 3. Code contract (roman/js/flier.js)

```js
import * as THREE from 'three';
export function buildFlier(t, schemeName = 'lead') // returns THREE.Group
export function poseFlier(fl, dt, st)              // st has the same fields poseMS gets
export function attachFlier(msRoot, flier)         // adds flier as a child of the robot root; flier starts hidden
export function setShownForm(msRoot, form)         // form 'ms' | 'cruise'
```

- `t`: the same textures object ms.js gets (`t.fighter.map`, `t.fighter.bump`, `t.fighter.rough`). Use it like ms.js `armor()`.
- Colours: import `MS_SCHEMES` from './ms.js' and use the same scheme name, so lead (player) is white/grey with teal accent and orange trim, `two` is blue, `three` is red. Each machine looks like the fighter version of its own robot.
- Materials: one material per colour role (main, sub, accent, trim, frame, glass, glow), geometry merged per material, like ms.js. Use `loft` and `convexGeo` from './models.js'.
- `flier.userData`:
  - `nozzles.main`: an array of exactly 2 THREE.Group objects (left, right), each built like ms.js `mkNozzle` with `userData.plume` from `makePlume` (import from './fx.js') and `userData.r`. Plume points +Z (backwards).
  - `muzzle`: a THREE.Object3D at the gun port, pointing forward. The game fires from here in Orbit Form.
  - `surfaces`: { flaperonL, flaperonR, stabL, stabR, rudderL, rudderR } THREE.Object3D pivots.
  - `navLights`: the light meshes, so their brightness can be changed.
- `poseFlier(fl, dt, st)`:
  - `st` = { mode, angVel: {x,y,z} (local frame, rad/s), boost, brake, throttle (0..1), speed (m/s) }.
  - Plume strength like poseMS: fly → `st.boost ? 1.6 : 0.35 + throttle * 0.7`; mode 'limp' → 0. Use a copy of ms.js `setPlume`.
  - Control surfaces deflect smoothly (damp) with angVel: pitch (x) moves both stabilators together, roll (z) moves the flaperons opposite, yaw (y) moves the rudders. Max ±20 degrees.
  - Brake: the two rudders splay outward ±25 degrees (speed brake).
  - Nav and formation lights: slow blink, no allocation.
- `attachFlier(msRoot, flier)`: `msRoot.add(flier)`, `flier.visible = false`, store the flier in `msRoot.userData.flier`. Does not change any other field of `msRoot.userData`.
- `setShownForm(msRoot, form)`: 'cruise' → every child of msRoot except the flier gets visible = false and the flier visible = true. 'ms' → the opposite. Remember the last form and return at once if unchanged. Do not touch anything else (no change to J, nozzles, rcs or materials of the robot).

## 4. Quality (roman/js/flier_look.js)

- PC (`high`, not phone): full shape, sawtooth edges, panel-line geometry or bump detail, clearcoat-like look with MeshPhysicalMaterial on the main colour, emissive light strips, 24-segment plumes. Budget: at most 12 draw calls and 40,000 triangles per fighter.
- Lite (`mid` or phone): same silhouette, fewer facets and details, MeshStandardMaterial, at most 8 draw calls and 12,000 triangles per fighter.
- `low` / `min`: the lite version without the small details.
- The function returns 'pc' | 'lite' | 'off' per flag like models_look.js `lookMode`; the basic shape is always built.

## 5. Test file (roman/tests/flier/t_flier.mjs)

Node 22, no browser. Stub `document.createElement('canvas')` with a 2D context whose methods are no-ops, `globalThis.location = { search: '?q=high' }`, `localStorage` and `matchMedia` stubs. Textures object: `{ fighter: { map, bump, rough } }` with `new THREE.Texture()`.

1. buildFlier(t,'lead'), ('two'), ('three') each return a THREE.Group with no thrown error.
2. Bounding box of 'lead': length along Z between 18 and 20, width along X between 12.5 and 14.5, height between 4 and 6. Nose (min Z) is negative.
3. userData.nozzles.main.length === 2 and each has userData.plume and userData.r; both nozzles have z > 6.
4. userData.muzzle exists and is a descendant of the flier.
5. attachFlier then setShownForm(root,'cruise'): flier visible, every other child of root invisible; setShownForm(root,'ms'): the opposite. The robot's userData keys are the same before and after attach (except the added `flier`).
6. poseFlier runs 600 frames (dt 1/60) with changing angVel, boost, brake and throttle; no error, and with mode 'limp' both plumes are invisible.
7. Counts: draw calls (meshes) and triangles within the PC budget at ?q=high and within the lite budget at ?q=mid.
8. poseFlier 600 frames take under 50 ms in total.

## 6. After delivery (Claude)

- Integration: main.js and wingmen.js build the flier for each machine, attach it, and every frame call `setShownForm(root, shownForm)` and `poseFlier`. Shown form = `player.xf ? player.xf.to : player.form`, so the switch happens on the first frame of the transform. Launch, landing roll, deck crouch and title always show the robot. Wingmen show the same form as the player while in formation.
- Trails and the Orbit Form weapon muzzle read the flier's nozzles and muzzle while the fighter is shown.
