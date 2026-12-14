# 100 ステージの階層分け（全新ステージ共通・2026-12-14）

- ユーザーの指示（2026-12-14）：「改修て困らないように各階層で分けて作ってね」。
- 対象：G28（COLD WAKE）から先の新ステージすべて（G29 DRYDOCK・G30 SUNSAIL・G31 FAR DISH も）。指示書は貼り付け文の中でこのファイルを READ FIRST に入れる。
- 既存の WHITE VEIN・IRON TIDE・AZURE SPAN は今は作り直さない（分け直すなら別の発注）。

## English (for the orders)

Build every new stage in layers, one file per layer, so that one layer can be changed later without touching the others. For stage id `X`, in roman/js/stage/X/:

| Layer | File | Holds | Must not |
|---|---|---|---|
| 1 config | X_config.js | Every number the design gives: positions, sizes, colours, hp, speeds, timers, fog values, phase triggers, wingman distances, budgets. Export `CONFIG` (shared) and `TIER = { pc: {...}, phone: {...} }` (counts and detail that differ by tier). Plain data, `Object.freeze`. | import anything; contain functions |
| 2 world | X_world.js (split into more X_world_*.js files if over about 600 lines) | Terrain, scenery, sky, light, static look, materials, collision shapes of the static world. `buildWorld(THREE, tier)` returns meshes and colliders. | know phases, hostiles or lines |
| 3 actors | X_actors.js (or one file per actor: X_rig.js, X_drones.js ...) | Enemies and gimmicks: each one builds its meshes and has `update(dt)`, `hit(...)` and readable state (hp, cut, open, alive). Hazards that move (jets, shutters, beams) are actors too. | know phases or lines; call ctx.say |
| 4 flow | X_flow.js | The mission: the phase machine, triggers, which trigger key is said when, wingman goals, markers and bars, the end. Reads actor state; tells actors and cine what to do by calling their methods. | create meshes or materials; hold numbers (read CONFIG) |
| 5 cine | X_cine.js | Staged moments: camera moves, break-ups, flips, reveals, the end-card timing, fades. Each moment is a named function the flow calls, e.g. `cine.play('flip')`, with `cine.busy` while it runs. | decide when a moment happens (flow decides) |
| 6 lines | roman/conversation/stage_X_lines.json (the stage host already loads it) | The radio lines by trigger key. Write it in the same shape as roman/conversation/stage_ocean_lines.json: `{ "stage": "X", "lines": [], "keys": { "key": "when it fires; speakers", ... } }`, one key for every trigger key of the design. `lines` stays empty; ChatGPT fills it later. | contain real dialogue (do not write lines) |
| glue | X_dest.js and X_game.js | X_dest.js builds the layers and returns the destination object. X_game.js is the StageGame: update(dt) calls the layers in the order the order gives, and beam() routes hits to the actors. Short files: no numbers, no meshes. | hold logic that belongs to a layer |

Rules:
1. Numbers live only in X_config.js. Other files read `CONFIG.something`. A literal is fine only for 0, 1, -1, 2 and pure maths (PI, 0.5).
2. Imports go one way: config ← world ← actors ← cine ← flow ← game ← dest. A lower layer never imports a higher one. Actors talk upward only through their state (the flow reads it).
3. Tests follow the layers: one test file per layer in roman/tests/stage/X/ (t_config, t_world, t_actors, t_flow, t_cine), plus the order's own tests. A flow test runs with fake actors; an actor test runs without the flow.
4. REPORT.md lists the files by layer, with one line each on what to edit for a typical change (move a thing → config; change a look → world; change an enemy → actors; change the order of events → flow; change a scene → cine; change a line → lines JSON).
