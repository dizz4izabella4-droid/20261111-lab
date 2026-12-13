# Gemini 指示書 G11：守るイベント3件（貨物船の救援・救命ポッドの護衛・ブイ修理の見張り）

- 本人：「イベント案全部採用　起きる場所はランダム」「この台本で作って」
- 入力の zip（G11_inputs.zip）は ブランチ `rescue/base`（5ff7213 以降）から、下の INPUT FILES をそのまま。仕様 `40_rescue_events_spec.md` は relay/ember-line から同じ zip に入れる。
- 結果は Drive の My Drive/orbital-relay/gemini_G11/。
- G10・G12・G13 と同時に出してよい。

## 貼り付け文

```
TASK G11: In the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), build three random space events where the player protects civilians: cargo, pods and buoy. Top-quality visuals, on PC and on phone. Another order (G10) builds the director that starts these modules; build each module exactly to the contract in section 4 of roman/docs/relay/40_rescue_events_spec.md and follow every rule there.

THE EVENTS (one file each; triggers are the keys in roman/conversation/random_event_lines.json for that event)
1. roman/js/rescue/ev_cargo.js, class CargoEvent, id 'cargo'.
   - A civilian cargo ship (about 180 m long, a cab at the front, an open cargo rack with 8 containers, warm hull colours, lit windows, navigation lights) flies along ctx.dir at 60 m/s.
   - 4 grabber drones (box-made, red eyes, two claw arms) are latched to containers and slowly pull them off the rack (a container moves 0 to 40 m away over 25 s, with a visible tether beam). 2 more grabbers arrive from ahead 15 s after the player comes within 1500 m.
   - Grabbers are foes (hp 2, r 9, lockable). When one dies, its container drifts back onto the rack over 4 s. Containers, the ship and the rack are never destroyed by anything.
   - Lines: say('start') at start. say('engage') when the player first comes within 1500 m. When all grabbers are dead: say('clear'), then 'thanks' (spec section 3), then 'done'.
   - Marker label: CARGO SHIP. Haru: while grabbers are alive, holdWing(0, a point 120 m off the farthest grabber) and every 2.5 s wingShot at it without killing (Haru draws their attention, "私が目を引く"). Release Haru when clear.
2. roman/js/rescue/ev_pods.js, class PodsEvent, id 'pods'.
   - 3 life pods (small capsules, 6 m, a lit porthole, a slow blinking beacon) drift 150 to 300 m apart. A recovery ship (about 120 m, a lit open bay with a tractor light) arrives from the side and visits them in turn, about 20 s per pod (approach, tractor light, the pod rises into the bay).
   - Swarm drones (spec section 4 rule 6) come in 3 groups of 4 or 5, every 15 s, and fly at the pod that is not yet collected. A drone that reaches a pod bounces off, the pod rocks, and the drone comes again. Pods and the ship are never destroyed.
   - Lines: say('start') at start. say('guard') when the recovery ship begins the first pod. When all 3 pods are in and no drones are left: say('clear'), then 'thanks', then 'done'.
   - Marker label: LIFE PODS. Haru stays near the pods (holdWing(0, a point 80 m beside the next pod)), Rin stays outside (holdWing(1, a point 600 m outside the pods on the side the drones come from)). Release both at clear.
3. roman/js/rescue/ev_buoy.js, class BuoyEvent, id 'buoy'.
   - A relay buoy (a mast about 40 m, a dish, a red top light) with a repair worker in a space suit (box-made, a helmet light, a small tool with sparks) and a small work pod parked next to it. ctx.bar shows repair progress 0 to 100 % over 60 s, label RELAY REPAIR.
   - Wave 1: 5 swarm drones at about 8 s; wave 2: 7 swarm drones at about 35 s, from a different side. They fly at the worker; a drone that reaches the worker bounces off, the sparks stop for 1 s. Nothing is destroyed but drones.
   - Lines: say('start') at start. say('wave1_clear') when wave 1 is all dead. say('wave2') when wave 2 appears (if wave 1 is still alive then, start wave 2 only after wave 1 is dead). When progress is 100 % and no drones are left: say('done'), then 'thanks', then 'done'. Then the buoy light turns from red to steady green.
   - Marker label: RELAY BUOY.

QUALITY
Follow spec section 4 rules 1 to 3. PC: lit windows and bay lights as emissive parts with glow sprites, tether and tractor beams with soft additive glow, sparks with small particles. Phone: the same shapes with fewer parts and particles. Both must look finished next to the existing space scene.

DELIVERABLES
1. The three new files in full.
2. roman/tests/g11/t_events.mjs (real `three`, a fake ctx that records say() calls and supplies talking() = false after each say). One line each, PASS or FAIL:
   (1) each module's start() says 'start' exactly once;
   (2) cargo: killing all grabbers through kill() leads to 'clear' then 'thanks' then update() returns 'done'; containers are never in foes or props;
   (3) pods: with no foes killed, pods are never removed; after the ship collects 3 pods and foes are killed, the event ends with 'clear' then 'thanks';
   (4) buoy: 'wave1_clear' comes before 'wave2'; progress reaches 1 in 60 s plus or minus 2 s; the event ends with 'done' then 'thanks';
   (5) each module: 600 updates allocate no new objects per frame; dispose() removes everything it added to the scene;
   final line ALL_PASSED=true or ALL_PASSED=false.
3. roman/tests/g11/events_view.html: runs alone with a fake ctx, a free camera, buttons per event: start, kill all foes, PC/phone.
4. ASSUMPTIONS.md and REPORT.md (file by file; what differs between PC and phone; draw calls on PC and phone per event).
Return everything as one zip named G11_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/. Use only the triggers listed for each event.
2. Do not edit main.js or any existing file. Other orders are editing main.js, hostiles.js, descent.js, space.js, fx.js, acefx.js, audio.js, wingmen.js, enemies.js, style.css and ember/ at the same time. Import from existing files only to read constants or reuse classes, never to change them.
3. Do not use names, characters, designs, music or images from other works. No image, model or audio files; build everything in code. No network loads except `three` through the import map and the game's own files.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G11_inputs.zip; read them all first)
- roman/docs/relay/40_rescue_events_spec.md
- roman/conversation/random_event_lines.json
- roman/js/hostiles.js, roman/js/drones.js, roman/js/enemies.js, roman/js/wingmen.js, roman/js/models.js
- roman/js/space.js, roman/js/fx.js, roman/js/weapons.js, roman/js/quality.js, roman/js/util.js, roman/js/audio.js
- roman/js/ember/repair_drones.js (an example of an earlier delivered module: how it builds lit box-made craft for PC and phone)
- roman/index.html

ACCEPTANCE (Claude checks)
1. node --check passes for every JS file.
2. t_events.mjs prints ALL_PASSED=true.
3. In the game with ?ev=cargo, ?ev=pods and ?ev=buoy, each event plays from start to thanks, its lines in order, and looks finished on PC and phone.

END OF ORDER
```
