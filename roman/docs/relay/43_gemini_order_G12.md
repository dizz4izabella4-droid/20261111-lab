# Gemini 指示書 G12：お手伝いイベント3件（止まった作業船・流れてくる燃料タンク・迷子の作業ロボ）

- 本人：「イベント案全部採用　起きる場所はランダム」「お手伝いもあり」「この台本で作って」
- 入力の zip（G12_inputs.zip）は ブランチ `rescue/base`（5ff7213 以降）から、下の INPUT FILES をそのまま。仕様 `40_rescue_events_spec.md` は relay/ember-line から同じ zip に入れる。
- 結果は Drive の My Drive/orbital-relay/gemini_G12/。
- G10・G11・G13 と同時に出してよい。

## 貼り付け文

```
TASK G12: In the browser game ORBITAL LANCER (Three.js r187, plain ES modules, no build step), build three random space events where the player helps out: tug, tanks and robot. Top-quality visuals, on PC and on phone. Another order (G10) builds the director that starts these modules; build each module exactly to the contract in section 4 of roman/docs/relay/40_rescue_events_spec.md and follow every rule there.

THE EVENTS (one file each; triggers are the keys in roman/conversation/random_event_lines.json for that event)
1. roman/js/rescue/ev_tug.js, class TugEvent, id 'tug'.
   - A small work ship (about 60 m, a bridge with a front window, a crane arm, a dark engine with no flame, slow blinking hazard lights) floats still. A marker ring (about 80 m wide, softly glowing, "the harbour entrance") stands 900 m away.
   - Pushing: when the player is in Assault Form (player.form === 'ms') and touching the ship's hull (player within the hull's box plus 6 m), the ship takes up the player's velocity along the contact normal, damped like a heavy mass (it reaches the player's speed over about 2 s, max 40 m/s), and turns slowly toward the push when the player pushes off-centre. Keep the player outside the hull (push the player out, no damage). In Orbit Form, contact only bumps (no push).
   - Arrival: the ship's centre within 50 m of the ring centre; then it stops gently and its lights turn steady.
   - Lines: say('start') at start. say('contact') the first time the player pushes it. say('steer') the first time the ship's motion points more than 25 degrees away from the ring while moving faster than 5 m/s. On arrival: say('arrive'), then 'thanks', then 'done'.
   - Haru: after 'steer' is said, holdWing(0, a point 40 m in front of the ship's window, offset toward the ring) and blink Haru's position with a small light (the signal); release on arrival.
   - Marker label: WORK SHIP, then the ring (label: HARBOR) once the player has pushed. No foes, no props.
2. roman/js/rescue/ev_tanks.js, class TanksEvent, id 'tanks'.
   - 10 to 14 loose fuel tanks (the look of the tanks in hostiles.js: cylinder tanks with warning stripes, a slow spin, a blinking amber light) drift at 25 m/s in a loose stream across ctx.dir, toward "the residential side". Show the stream's path faintly (a dotted guide line ahead of the stream).
   - Tanks are props (spec section 4: props.hit). A hit tank explodes (ctx.explode) and sets off every tank within 130 m after 0.15 s each (a visible chain). One tank, the straggler, drifts 500 m away from the rest.
   - When only the straggler is left: say('straggler'); Haru goes to it (holdWing(0, a point 150 m from it)), fires 3 wingShot bolts at it over 2 s, and it explodes. If the player destroys it first, that is fine too.
   - Lines: say('start') at start. say('engage') when the player first comes within 1500 m. When no tank is left: say('clear'), then 'thanks', then 'done'.
   - Marker label: FUEL TANKS. No foes.
3. roman/js/rescue/ev_robot.js, class RobotEvent, id 'robot'.
   - A small lost work robot (about 3 m, box-made, two short arms, one round eye light, a tiny thruster puff when it moves, cute and clumsy) drifts and turns slowly. A supply depot pickup tender (a small craft about 30 m, an open lit hatch and a guide light) waits 1200 m away.
   - Following: when the player first comes within 300 m, it starts following the player at about 60 m behind, at up to 120 m/s, a little wobbly. If the player is more than 400 m away, it stops, its eye blinks, and it waits until the player is back within 250 m.
   - Home: when the robot is within 40 m of the tender's hatch, it flies inside and the hatch light turns green.
   - Lines: say('start') at start. say('found') when it starts following, then 'follow' after 'found' (spec section 3). say('wait') the first time it stops and waits. On home: say('home'), then 'thanks', then 'done'.
   - Marker label: WORK ROBOT, then the tender (label: DEPOT PICKUP) once the robot follows. No foes, no props.

QUALITY
Follow spec section 4 rules 1 to 3. PC: lit windows and hatches as emissive parts with glow sprites, a soft glow on the ring and guide line, chain explosions that read clearly at 2000 m. Phone: the same shapes with fewer parts and particles. Both must look finished next to the existing space scene.

DELIVERABLES
1. The three new files in full.
2. roman/tests/g12/t_events.mjs (real `three`, a fake ctx that records say() calls and supplies talking() = false after each say, and a fake player you can move and set to 'ms' or 'cruise'). One line each, PASS or FAIL:
   (1) each module's start() says 'start' exactly once;
   (2) tug: a fake player in Assault Form pushing the ship toward the ring for 60 s brings it within 50 m and ends with 'arrive' then 'thanks'; in Orbit Form the same contact does not move it more than 2 m;
   (3) tanks: hitting one tank in a group of tanks 100 m apart destroys the whole group by chain; the straggler is left and then removed by Haru within 3 s after 'straggler'; the event ends with 'clear' then 'thanks';
   (4) robot: it starts following within 300 m, stops beyond 400 m and says 'wait' once, and moving the fake player to the tender brings it home with 'home' then 'thanks';
   (5) each module: 600 updates allocate no new objects per frame; dispose() removes everything it added to the scene;
   final line ALL_PASSED=true or ALL_PASSED=false.
3. roman/tests/g12/events_view.html: runs alone with a fake ctx, a free camera, and buttons per event (start, auto-push, hit a tank, lead the robot, PC/phone).
4. ASSUMPTIONS.md and REPORT.md (file by file; what differs between PC and phone; draw calls on PC and phone per event).
Return everything as one zip named G12_output.zip, or print each file in full in its own code block headed by its path. Never print partial files or diffs.

PROHIBITIONS
1. Do not change any dialogue text, speaker or order, or any file in roman/conversation/. Use only the triggers listed for each event.
2. Do not edit main.js or any existing file. Other orders are editing main.js, hostiles.js, descent.js, space.js, fx.js, acefx.js, audio.js, wingmen.js, enemies.js, style.css and ember/ at the same time. Import from existing files only to read constants or reuse classes, never to change them.
3. Do not use names, characters, designs, music or images from other works. No image, model or audio files; build everything in code. No network loads except `three` through the import map and the game's own files.
4. Do not install anything and do not run anything that needs network access. Write the tests, but do not run them; mark each test NOT RUN in REPORT.md.
5. Do not use `eval`, `new Function`, or new globals.

If an input file is missing or in a different folder, search the whole zip (sub-folders and parent folders) and continue. Write what you did in ASSUMPTIONS.md. Do not stop and do not ask.

INPUT FILES (in G12_inputs.zip; read them all first)
- roman/docs/relay/40_rescue_events_spec.md
- roman/conversation/random_event_lines.json
- roman/js/hostiles.js, roman/js/drones.js, roman/js/enemies.js, roman/js/wingmen.js, roman/js/models.js
- roman/js/space.js, roman/js/fx.js, roman/js/weapons.js, roman/js/quality.js, roman/js/util.js, roman/js/audio.js
- roman/js/ember/repair_drones.js (an example of an earlier delivered module: how it builds lit box-made craft for PC and phone)
- roman/index.html
- roman/js/player.js (form, pos, vel; read only)

ACCEPTANCE (Claude checks)
1. node --check passes for every JS file.
2. t_events.mjs prints ALL_PASSED=true.
3. In the game with ?ev=tug, ?ev=tanks and ?ev=robot, each event plays from start to thanks, its lines in order, and looks finished on PC and phone.

END OF ORDER
```
