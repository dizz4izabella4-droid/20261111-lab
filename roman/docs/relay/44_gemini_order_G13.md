# Gemini 指示書 G13：採掘船の護衛（ハルが抜け道を先導、リンが奥の大型機を一撃）

- 本人：「イベント案全部採用　起きる場所はランダム」「この台本で作って」。リンの狙撃（本人「一瞬　一撃　遠く　爆発でわかる」）は G8 が作っている。
- 入力の zip（G13_inputs.zip）は ブランチ `rescue/base`（5ff7213 以降）から、下の INPUT FILES をそのまま。仕様 `40_rescue_events_spec.md` と `31_gemini_order_G8.md` は relay/ember-line から同じ zip に入れる。
- 結果は Drive の My Drive/orbital-relay/gemini_G13/。
- G10・G11・G12 と同時に出してよい。G8 の狙撃とは、Claude が合体のときに `ctx.rinSnipe` でつなぐ。

## 貼り付け文

```
TASK G13: In the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), build one random space event, miner: the player escorts a mining ship through a debris band, Haru leads through the gap, and Rin destroys a large hostile machine with one sniper shot. Top-quality visuals, on PC and on phone. Another order (G10) builds the director that starts this module; build it exactly to the contract in section 4 of roman/docs/relay/40_rescue_events_spec.md and follow every rule there.

THE EVENT (triggers are the keys in roman/conversation/random_event_lines.json for event 'miner')
1. File roman/js/rescue/ev_miner.js, class MinerEvent, id 'miner'.
2. The mining ship: about 220 m, heavy and slow, a drill head at the front, ore bins along the sides, work floodlights, lit bridge windows, warm hull colours. It waits 300 m before the debris band, facing through it.
3. The debris band: a wall of drifting broken plates, beams and rocks across the ship's path, about 1500 m wide, 600 m tall, 250 m deep, with exactly one gap about 70 m wide, not in the centre. Use InstancedMesh; pieces drift and tumble slowly. The player bumps off pieces through ctx.hitPlayer (no damage, like today's debris). Pieces are not foes and not props.
4. The gap: when the player first comes within 1500 m of the band, say('lead'); Haru goes in front (holdWing(0, points along the gap, one after another, at 80 m/s)) and leaves a soft light trail through the gap (a ribbon that fades after 20 s). The ship starts to follow Haru's trail at 25 m/s once Haru has entered the gap.
5. The large machine: a hostile heavy machine (about 30 m, box-made, red eyes and red glow like the wardens of hostiles.js, a slow scanning red light) holds 900 m behind the band, in line with the gap. It is a foe (hp 30, r 16, lockable, rinOnly: true). When the player is within 3000 m of it and it is visible from the player: say('snipe_call'); then, when talking() is false, call ctx.rinSnipe(machine). If that returns false, do the shot yourself: one thin, very bright beam from Rin's position (ctx.wing[1].pos) to the machine, gone within 0.2 s, then kill it at once with a sharp bright flash, debris and a short shock ring readable at 3000 m (the look described in 31_gemini_order_G8.md, THE SNIPER SHOT A to D). If the player kills it first, that is fine; then skip 'after_snipe'.
6. After the machine dies by Rin's shot: say('after_snipe').
7. When the ship's stern has passed the far side of the band: say('pass'), then 'thanks', then 'done'. Haru is released (holdWing(0, null)) at 'pass'.
8. Marker label: MINING SHIP.

QUALITY
Follow spec section 4 rules 1 to 3. PC: the ship's floodlights as cones with soft glow, the trail ribbon with additive glow, a dense band (up to 600 pieces). Phone: the same look with up to 200 pieces and fewer lights. Both must look finished next to the existing space scene.

DELIVERABLES
1. The new file in full.
2. roman/tests/g13/t_miner.mjs (real `three`, a fake ctx that records say() calls and supplies talking() = false after each say, a fake player you can move, ctx.rinSnipe returning false). One line each, PASS or FAIL:
   (1) start() says 'start' exactly once;
   (2) the band has exactly one gap at least 60 m wide, and the straight line from the ship's start through the gap is clear of pieces;
   (3) moving the player within 1500 m says 'lead' and Haru's hold points go through the gap;
   (4) within 3000 m of the machine: 'snipe_call', then the fallback beam kills it in the same update that fires, then 'after_snipe';
   (5) the ship passes the band within 120 s of 'lead' and the event ends with 'pass' then 'thanks';
   (6) 600 updates allocate no new objects per frame; dispose() removes everything it added to the scene;
   final line ALL_PASSED=true or ALL_PASSED=false.
3. roman/tests/g13/miner_view.html: runs alone with a fake ctx, a free camera, and buttons: start, move player in, fire Rin, PC/phone.
4. ASSUMPTIONS.md and REPORT.md (what differs between PC and phone; draw calls on PC and phone).
Return everything as one zip named G13_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/. Use only the triggers listed for each event.
2. Do not edit main.js or any existing file. Other orders are editing main.js, hostiles.js, descent.js, space.js, fx.js, acefx.js, audio.js, wingmen.js, enemies.js, style.css and ember/ at the same time. Import from existing files only to read constants or reuse classes, never to change them.
3. Do not use names, characters, designs, music or images from other works. No image, model or audio files; build everything in code. No network loads except `three` through the import map and the game's own files.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G13_inputs.zip; read them all first)
- roman/docs/relay/40_rescue_events_spec.md
- roman/conversation/random_event_lines.json
- roman/js/hostiles.js, roman/js/drones.js, roman/js/enemies.js, roman/js/wingmen.js, roman/js/models.js
- roman/js/space.js, roman/js/fx.js, roman/js/weapons.js, roman/js/quality.js, roman/js/util.js, roman/js/audio.js
- roman/js/ember/repair_drones.js (an example of an earlier delivered module: how it builds lit box-made craft for PC and phone)
- roman/index.html
- roman/docs/relay/31_gemini_order_G8.md (only for the look of Rin's shot)
- roman/js/debris.js (how debris looks and bumps today; read only)

ACCEPTANCE (Claude checks)
1. node --check passes for the JS file.
2. t_miner.mjs prints ALL_PASSED=true.
3. In the game with ?ev=miner, the event plays from start to thanks, its lines in order, Rin's shot reads as one flash from far behind and the machine bursts, on PC and phone.

END OF ORDER
```
