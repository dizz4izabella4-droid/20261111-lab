# G41 Tutorial rebuild: Orbit Form course and Assault Form course (spec)

Date 2026-12-14. Owner of the design: Claude Duet. Builder: Gemini. Tests are run later by the integrating side.

## 1. Why
The current tutorial (roman/js/tutorial.js, 9 steps) was written before the weapons were split by form. Problems the player reported:
1. Orbit Form (OF, fighter, code name `cruise`) and Assault Form (AF, humanoid, code name `ms`) need their own tutorial each.
2. The weapons differ by form and the tutorial must teach each form's weapons.
3. There is nothing to shoot. Weapon steps need practice targets.
4. (Already fixed in weapons.js, do not touch: missiles fired in a tube spread too far.)

## 2. Facts about the current controls (read input.js, player.js, playerarms.js, weapons.js to confirm; if the code differs, follow the code and write it in ASSUMPTIONS.md)
- OF weapons: attack 1 = missile salvo (`out.msl`, locks targets in a 40 degree cone in front); attack 2 = laser (`out.laser`; short press = thin laser, hold 1 s or more = charge, release when ready = thick laser).
- AF weapons: attack 1 = spread needle (`out.ndl`, hold to keep firing, strong when near); attack 2 = homing orb (`out.orb`, press, explodes on hit); blade = automatic when attack 1 is pressed and a target is within about 240 m in front (`arms.bladeNear`, playerarms.js BLADE).
- OF moves: throttle, roll, pitch and yaw, boost, air brake, barrel roll, quick dodge (`player.dodge`, event 'dodge'), quick turn (event 'flip').
- AF moves: forward/back, slide left/right, up/down, aim, quick boost (event via `tut.event('qb')`), boost hold, quick turn (event 'flip'), wall kick (`tut.event('kick')`), landing on the rock (`S.stick`).
- Both: transform (`out.xform`, player.xf while changing).
- Device labels: keep the PC / pad / touch label tables of tutorial.js and update them from input.js and touch.js. Where a label is unknown, show the action name and write it in ASSUMPTIONS.md.

## 3. The new flow
1. Intro: the overlay shows three buttons: "Orbit Form course", "Assault Form course", "Both". Default after 8 s without input: "Both". Pad: D-pad left/right to move, A to choose. Keyboard: 1, 2, 3 or arrow keys and Enter.
2. Each step keeps today's pattern: ask line → autopilot demo → "your turn" line → player does it → "ok" line → next step. Keep the buttons Next / Demo again / Quit and the Enter / Backspace / D-pad right shortcuts.
3. OF course (starts in OF at OPEN):
   - tof_fly: throttle, roll, pitch/yaw. Check: throttle changed by 0.15 or heading turned 0.45 rad (today's check).
   - tof_boost: boost and air brake. Check: boosting 0.8 s.
   - tof_evade: quick dodge and barrel roll. Check: one 'dodge' or one barrel roll.
   - tof_msl: missile. 8 static practice targets appear 700–1300 m ahead inside the lock cone. Check: 4 of them destroyed by missiles.
   - tof_lz_thin: thin laser. 3 static targets 500–900 m ahead in a line. Check: 1 destroyed while the laser is thin.
   - tof_lz_thick: thick laser. A cluster of 6 targets 900 m ahead. Check: the thick laser fired (`weapons.lz.state === 'fire'` and not thin) and 3 targets destroyed.
   - tof_end.
4. Shared step (in "Both" it sits between the courses; in a single course it is the last step of the OF course and the first step of the AF course):
   - tut_xform: transform OF → AF. Check: form 'ms' and no xf.
5. AF course (starts in AF at OPEN unless noted):
   - taf_move: forward, slide, up/down, aim. Check: moved 40 m (today's check).
   - taf_qb: quick boost and boost hold. Check: event 'qb'.
   - taf_turn: quick turn. Check: event 'flip'.
   - taf_kick: wall kick at SIDE. Check: event 'kick'.
   - taf_land: landing at TOP. Check: `S.stick` set.
   - taf_needle: spread needle. A swarm of 10 weak targets (hp 1) 250–450 m ahead, slowly drifting. Check: 5 destroyed.
   - taf_orb: homing orb. 3 targets circling at radius 120 m, 800 m ahead, at 60 m/s. Check: 1 destroyed by an orb.
   - taf_blade: blade. 1 target (hp 20) placed 180 m ahead. Check: the blade hit it (playerarms reports a blade start; destroying it is not required).
   - taf_end.
6. End: `tut_end` line, then today's finish() (go to the test range).

## 4. Practice targets (new module roman/js/tut_targets.js)
1. `export class TutTargets { constructor(scene, quality) ; list ; spawn(kind, origin, fwd, opts) ; clear() ; update(dt) ; kill(t) ; counts }`.
2. Each target is `{ pos: Vector3, r, alive, hp?, tut: true, kind, by? }`. `r` 9 like targets.js. The look copies targets.js (core plus two rings) with a different colour so the player sees they are practice targets. One InstancedMesh per part type; no new textures.
3. Kinds: 'static', 'swarm' (small, r 6, hp 1, slow drift ±8 m/s), 'orbit' (circles a centre), 'tough' (hp set by opts).
4. Destroyed targets do not come back during the step. `clear()` on every step change and on stop().
5. Record what destroyed each target in `t.by` = 'msl' | 'lz' | 'lzThick' | 'ndl' | 'orb' | 'blade' | 'other' when the information is available; if it is not, count any kill and write that in ASSUMPTIONS.md.
6. PC and phone: the same targets; on the 'low' and 'min' quality tiers skip the rings' second torus. Under 6 draw calls for all practice targets.

## 5. Changes in main.js (the only lines you may change there)
1. Create `tutTargets` next to `targets`.
2. `tgtAll.list` adds `tutTargets.list`; `tgtAll.kill` routes `t.tut` to `tutTargets.kill(t)`.
3. `tutTargets.update(dt)` in the frame update, next to `targets.update`.
4. Pass `tgt: tutTargets` and `arms` to `new Tutorial({...})`.
Mark each changed line with `// [G41]`.

## 6. Lines
1. New line keys: tut_pick, tof_fly, tof_boost, tof_evade, tof_msl, tof_lz_thin, tof_lz_thick, tof_end, tut_xform, taf_move, taf_qb, taf_turn, taf_kick, taf_land, taf_needle, taf_orb, taf_blade, taf_end, tut_end, plus the existing tut_intro, tut_you, tut_ok.
2. The new wording is being written separately. Put placeholder entries for the new keys in roman/conversation/tutorial_lines.json in the same format (`{ "id", "s", "en", "ja" }`, no "file", "voiced": false), with `"en": "TODO"` and `"ja": "TODO"`. Keep the existing entries that have a "file".
3. The tutorial must still run if a key is missing (subtitles only or silence).

## 7. Tests (roman/tests/tutorial/t_tutorial.mjs)
Headless with stubs like roman/tests/ember/t_g3.mjs. Print "ok N" or "FAIL N reason"; last line exactly ALL_PASSED=true or ALL_PASSED=false.
1. The step list of each course has exactly the keys of section 3 in that order.
2. Every step has rows, a demo and a check; every row label resolves for 'pc', 'pad' and 'touch' to a non-empty string.
3. For each weapon step, spawn() makes the number of targets in section 3, all inside the lock cone where section 3 says so.
4. tgtAll routing: a target with `tut: true` is killed by TutTargets.kill.
5. clear() leaves `list.length === 0` and no objects in the scene group.
6. 600 calls of TutTargets.update(1/60) with 10 targets run in under 30 ms.
