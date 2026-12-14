# 宇宙ステージの共通の決まり（60 への追加）

- 本人（2026-12-14）：「メインは宇宙」「どんどん指示書をつくっていって」「追加ステージ３つ採用」（回る採掘環・軌道エレベーター・彗星の尾）。
- 地上ステージの決まり `60_stage_common.md` をそのまま使い、宇宙ならではの違いだけをここに書く。土台の追加は Gemini 指示書 G18（`74_gemini_order_G18_space_kit.md`、G14 のあと）。
- 3つのステージ：回る採掘環 `75`、軌道エレベーター `78`、彗星の尾 `88`。

The rest is the contract for Gemini and Claude. English on purpose.

## 1. Stages

| id | episode code (provisional) | base (world, m) | radius (m) | design |
|---|---|---|---|---|
| millring | MILLSTONE | [360000, 0, 0] | 9000 | 75_stage_millring_design.md |
| tether | LONG LINE | [0, 0, 360000] | 16000 | 78_stage_tether_design.md |
| comet | COLD WAKE | [-360000, 0, 0] | 12000 | 88_stage_comet_design.md |

All three are space stages: gravity 0, no ground (`ground` returns null), the normal space backdrop (space.js: Earth below, sun at SUN_DIR, stars) stays on.

## 2. Space mode of StageHost (built by G18)

1. `build()` returns `space: true` and no `stage` (no own scene, no StagePass). Everything the stage owns goes into `group`, in the main scene, lit by the main scene's existing sun (main.js `sun`, colour 0xfff3e4, direction SUN_DIR from space.js) and its shadow map.
2. `fog` (optional) as today (`info.fog`). The game can change it every frame with `ctx.fogRange(near, far, color)` (sets the main scene's THREE.Fog near, far and colour, eased over 0.5 s; reset on leave). The comet uses it.
3. The host keeps the space backdrop running; the stage may tint it through `ctx.space.tint(color, k)` (multiplies the backdrop's final colour, k 0..1, eased) and `ctx.space.dim(k)` (0..1, darkens stars and Earth for dust), both reset on leave.
4. `ctx.space.altitude(km)` (tether only): moves the backdrop camera's altitude above Earth from 400 km toward 0 so the Earth grows; implemented in stage_space.js by scaling the backdrop camera offset, without editing space.js (space.js is owned by G7). If that is impossible without editing space.js, write the change as a patch file `space_altitude.patch.md` in REPORT.md for Claude to merge.

## 3. Surfaces that move, turn or curve (`ctx.surface`)

Ground in 60 is a height above a flat XZ plane. In space the player in Assault Form may stand on a turning ring, a falling elevator car or a tumbling ice block. So the host gets one more call:

```js
ctx.surface(point, normal, vel)  // this frame the player stands on a surface: stage-local contact point, unit normal (the new "up"), surface velocity (m/s) at that point
ctx.surface(null)                // not standing
```

The host then, for this frame:
1. keeps the player's centre at `point + normal * (PLAYER_R + 1.5)`;
2. aligns the AF body up to `normal` (the existing `alignUp` path in main.js) instead of world +Y;
3. adds `vel` to the player's motion (carry), and treats the player as grounded for walk, jump (jump pushes along `normal`) and wall-kick;
4. leaves Orbit Form alone: in Orbit Form the game never calls surface (it only pushes the player out of shapes).

The game decides when the player stands (Assault Form, within 4 m of a standable shape, speed relative to the surface below 40 m/s) and when it leaves (jump, boost, transform, or moving off the shape's edge).

## 4. Collision with turning shapes (`stage_collide.js`, G18)

The world's boxes are axis-aligned and fixed. Turning things (the ring, a tumbling block) use a small collider kept by the game:

- `Collider(THREE)` with `addBox(localCenter, halfSize, frame)`, `addCapsule(a, b, r, frame)`, `addCylinderShell(axisFrame, rIn, rOut, halfLen)` (the inner face of a ring), where `frame` is a `THREE.Object3D` the shape follows.
- `push(p, r, out)` returns true and writes the push-out vector into `out` when a sphere of radius `r` at stage-local `p` overlaps a shape; `nearest(p, maxD, out)` returns the closest surface point, normal and the surface velocity (from the frame's motion since last frame); `ray(P, D, L, out)` for beams.
- No allocation per call. Used through `ctx.push` (60 §6) for Orbit Form and `ctx.surface` for Assault Form.

## 5. Shared space pieces (G18)

- `stage_rocks.js`: asteroid and ice rock fields: 6 base shapes made in code (noise-displaced icospheres, 3 LODs each), instanced per shape and LOD, colours and roughness per instance, slow tumble in the vertex shader (no per-frame matrix updates for distant rocks). A rock can be broken: the thick laser splits a big rock into 3 to 6 smaller ones (taken from a pool) with dust; small ones break into dust. Collision: spheres, only for rocks within 600 m of the player.
- `stage_dust.js`: space dust and ice glitter near the camera (instanced streaks lit by the sun, bright when looking toward the sun), and a cheap volumetric look for dense dust: 3 to 5 large camera-facing sheets with soft noise, sorted, fading with view angle (comet).
- `stage_outline.js`: a reveal outline (Mio's ping): draws chosen objects again with a back-face shell in a flat colour for a set time. One draw per revealed kind.

## 6. Budgets

Same table as 60 §8.1. The space backdrop is already counted in "whole". The stage's own share:

| | PC (M4) | phone |
|---|---|---|
| stage draw calls | 200 | 70 |
| stage triangles | 2.0 M | 0.35 M |
| particles and dust | 6000 | 1200 |
| collider shapes tested per frame | 400 | 200 |

Measured as in 60 §8.3 (`?perf=1` with the stage's `perfPoints`).

## 7. Radio and wingmen

As 60 §9: lines go in `roman/conversation/stage_<id>_lines.json`, trigger keys only from the design docs. Rin's long shot uses `ctx.rinSnipe` (G8: one flash, one hit, far, the explosion shows it).
