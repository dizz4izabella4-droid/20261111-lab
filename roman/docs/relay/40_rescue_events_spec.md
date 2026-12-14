# 宇宙のランダムイベント（人助け・お手伝い）7件：共通の仕様

- 本人（2026-12-14）：「イベント案全部採用　起きる場所はランダム」「この台本で作って」
- 台本：ChatGPT の `random_event_dialogue_draft.md`（d15d264）をそのまま採用。字幕データはブランチ `rescue/base` の `roman/conversation/random_event_lines.json`（台詞・話者・順番は変えていない。場面のキー trigger を付けただけ）。助けられる側の話者6人は `roman/conversation/speakers.json` に追加済み。
- コードの土台：ブランチ `rescue/base`（main e45df9a ＋ 上の2ファイル）。
- Gemini への発注：G10（進行役）、G11（貨物船・救命ポッド・ブイ）、G12（作業船・燃料タンク・作業ロボ）、G13（採掘船）。4本とも、この仕様の「契約」に合わせて同時に作れる。合体と試験は Claude。
- 他の発注とのすみ分け：G6 は hostiles.js・descent.js、G7 は descent.js・space.js・fx.js・acefx.js・audio.js・style.css、G8 は wingmen.js・enemies.js・audio.js・fx.js、G9 は ember/ の帰り道。ランダムイベントは新しいフォルダ `roman/js/rescue/` だけに作り、main.js へは印つきの差し込みだけ。上の共有ファイルは書き換えない。

The rest of this file is the shared contract for Gemini orders G10 to G13. It is written in English on purpose.

## 1. What the player experiences

While flying in open space, at a random moment, a civilian calls for help on the radio. A marker shows where. The player flies there and helps (protects, pushes, clears, escorts, guides). The wingmen Haru (L2) and Rin (L3), the captain Takamori (CTRL) and the machine AI Mio (AI) talk using the adopted lines. The helped party thanks them and the event ends. No twist, no failure screen: if the player ignores the event or flies far away, it ends quietly.

The seven events (event id, file, owner order):

| id | file | order | flow |
|---|---|---|---|
| cargo | rescue/ev_cargo.js | G11 | A cargo ship flees slowly. Grabber drones latch onto its containers and pull them off. The player destroys the grabbers. Containers cannot be damaged by any weapon; a freed container drifts back onto the ship. |
| pods | rescue/ev_pods.js | G11 | Three life pods drift. A recovery ship picks them up one by one (about 20 s each). Swarm drones approach the pods; the player destroys them. Pods cannot be damaged; a drone that reaches a pod bounces off and comes again. |
| tug | rescue/ev_tug.js | G12 | A work ship with a dead engine. The player, in Assault Form, pushes it by contact to a marker ring about 900 m away. Haru flies in front of the ship's window to signal. No combat. |
| tanks | rescue/ev_tanks.js | G12 | 10 to 14 loose fuel tanks drift in a loose stream toward the residential side. Shooting a tank makes it explode and set off nearby tanks. The last straggler, far from the rest, is destroyed by Haru. |
| miner | rescue/ev_miner.js | G13 | A slow mining ship is stuck in front of a debris band. Haru flies into the one gap and leaves a light trail; the mining ship follows that path. Behind the band a large hostile machine waits; Rin destroys it in one sniper shot. The ship passes the band. |
| robot | rescue/ev_robot.js | G12 | A small lost work robot. When the player comes within 300 m it follows the player at about 60 m. If the player gets more than 400 m ahead, it stops and waits. The player leads it to the supply depot's pickup point (a small tender craft) about 1200 m away. No combat. |
| buoy | rescue/ev_buoy.js | G11 | A repair worker in a space suit fixes a relay buoy (progress 0 to 100 % over about 60 s, shown as a bar). Two waves of swarm drones come (wave 1 at about 8 s, 5 drones; wave 2 at about 35 s, 7 drones). Drones that reach the worker bounce off. |

## 2. Where and when (director, G10)

Eligible = all true: `S.mode === 'flight'`, not `S.title`, not `S.paused`, not `S.range` (courses and the test field), not `S.dest` (destinations such as cities), the episode start (`curStart()` in main.js) is not `'tut'`, not landing, and:
- in the episode SPEARPOINT (`inM1()`): only while the cruise leg is running (the same test as `m1Cruise` in main.js);
- in the episode EMBER LINE (`ember && ember.active`): only while `ember.phase === 'space'` and the dive has not started (`!ember.said.has('space_dive')`).

Timing: the first event may start after 90 to 150 s of eligible flight; after an event ends, the next may start 240 to 420 s later; at most 2 events per sortie (from launch to landing or game over). Order: a shuffled bag of the 7 ids, refilled when empty, so no id repeats until all 7 have been seen in this page session. Do not start while the radio is busy (`radio.busy()`); wait until it is free.

Place: the event centre is 2500 to 4000 m ahead of the player, within 35 degrees of the player's flight direction, at least 1500 m from the carrier (origin), and not inside any box of `world.boxes` (try up to 12 random points; if none fits, try again in 20 s). Each event receives `at` (centre) and `dir` (unit vector, the player's heading at start).

End: an event ends when its module returns `'done'`. It is cancelled quietly (no more lines, objects removed over 1 s) when the player is more than 8000 m from `at`, or when the flight stops being eligible (landing, destination, game over, title).

Dev test: URL `?ev=<id>` (for example `?ev=tug`) starts that event 5 s after launch in any eligible flight. When dev mode is on (`localStorage['roman.devMode'] === '1'`, see `devMode()` in main.js), the first event may start after 10 s.

## 3. Radio

Lines come from `conversation/random_event_lines.json` (`lines[]`: `id`, `event`, `s` speaker id, `ja`, `trigger`). Never change any `ja`, `s` or order. Play them exactly like `EmberLine` does (`ember/ember_line.js` `say()` / `_talk()`): queue all lines whose `event` and `trigger` match, in file order, then each frame, when `radio.busy()` is false, show the next with `radio.external({ s, ja, en: '' }, null, false)` and call `radio.textOnly()` if it exists. Each trigger plays once per event run. The meaning of each trigger is in the file's `keys`. A module asks for a line with `ctx.say(trigger)`; `ctx.talking()` is true while that event's lines are queued or showing.

`thanks` always follows the line before it (`clear`, `arrive`, `pass`, `home` or `done`): the module calls `say(<that trigger>)`, waits until `ctx.talking()` is false, then calls `say('thanks')`, waits again, then returns `'done'`. `follow` (robot) follows `found` the same way.

## 4. The contract between the director (G10) and each event module (G11 to G13)

Each event file exports one class, default-free: `export class CargoEvent`, `PodsEvent`, `TugEvent`, `TanksEvent`, `MinerEvent`, `RobotEvent`, `BuoyEvent`. Each class has `static id = '<id>'`.

```js
// ctx (given by the director)
{
  THREE,                 // the three module
  scene, camera,
  player,                // pos, vel, quat (THREE), form ('cruise' | 'ms'), speed (getter)
  wing,                  // [haru, rin]: Wingman objects (pos, vel, quat, model)
  pc,                    // true = PC quality, false = phone (PHONE_TUNE)
  at, dir,               // event centre and the player's heading at start (Vector3, read-only)
  say(trigger),          // queue this event's lines with that trigger (once per run)
  talking(),             // true while this event's lines are queued or showing
  explode(pos, size),    // existing explosion effect (main.js explosions.spawn)
  shake(k),              // camera shake (main.js shake.add)
  sfx,                   // existing audio object (call only methods that exist today, e.g. explosion(k), beep(f, d))
  hitPlayer(dmg, at, kind), // main.js hitPlayer (only shake and screen noise today)
  holdWing(i, goal, look), // i: 0 Haru, 1 Rin. goal: Vector3 or null (null = give back to normal formation). The director moves that wingman smoothly toward goal after the normal wingman update, without editing wingmen.js
  wingShot(i, from, to), // draws one short rifle bolt from the wingman to a point (the director draws it)
  rinSnipe(target),      // ask Rin to snipe this target now. Returns true if the sniper (G8) took it; false means the module must draw its own beam and kill
  marker,                // the director's marker: marker.set(pos, label) / marker.clear()
  bar,                   // the director's progress bar: bar.set(0..1, label) / bar.clear()
}

// event module
class XEvent {
  static id = 'x';
  constructor(ctx) {}
  start() {}             // build objects at ctx.at, say('start')
  update(dt) {}          // returns 'run' | 'done'
  get foes() {}          // lockable enemies: array of { pos, r, alive, hp, rescue: true }, same shape weapons.js uses (missiles and lasers lock these)
  kill(t) {}             // called when a weapon destroys one of foes
  get props() {}         // null, or a set { list, hit(p, dmg, at) } like hostiles.props: things weapons hit but cannot lock
  cancel() {}            // quiet removal (fade out over 1 s), no lines
  dispose() {}           // free all geometry, materials and DOM
}
```

Rules every module follows:
1. Everything is built in code from boxes and simple shapes, in the world's style ("made of boxes", see hostiles.js and drones.js), with no image, model or audio files. Civilian craft must read as civilian at a glance: warm hull colours, lit windows, blinking navigation lights (red port, green starboard, white tail), a registration-style stripe. Hostile machines keep the red eyes and red glow of drones.js / hostiles.js.
2. Quality: the space scene (space.js) is the bar. PC (Apple M4 class, 1440p, 60 fps): full detail. Phone (`ctx.pc === false`, 30 fps): the same look with fewer parts and lights; no extra render targets, no real-time shadows from event objects. Each event at most 60 draw calls on PC and 25 on phone (use InstancedMesh and merged geometry).
3. No per-frame allocation in `update` (reuse vectors).
4. The player's weapons hit foes through `foes` / `kill`, and props through `props.hit`. Things that must not be destroyed (containers, pods, ships, the worker, the robot) are not in `foes` and not in `props`.
5. Nothing can fail. Damage to the player only through `ctx.hitPlayer`, the same as swarm drones today.
6. Every swarm-type drone the event spawns: hit points 1, radius about 5 m, speed about 380 m/s, red glow, like hostiles.js `HOSTILE.swarm`. It attacks the thing being protected, not the player (it may ram the player if the player is in its way).

## 5. main.js hooks (G10 only)

Small and marked `// [RESCUE G10]`:
1. Create one `RescueDirector` (rescue/director.js) after `ember` is created, with the callbacks it needs (eligibility, world boxes, explosions, shake, hitPlayer, radio, wing, player, camera, scene, pc).
2. Each frame in flight: `rescue.update(dt)`, after the wingman update.
3. Add `rescue.foes` to `tgtAll.list`, and in `tgtAll.kill` send `t.rescue` targets to `rescue.kill(t)`.
4. `propMux.add(rescue.propSet)` once.
5. When a sortie ends (landing, game over, title, destination), call `rescue.reset()`.

## 6. Tests (each order writes them, does not run them)

Node tests with the real `three` package and fakes for the scene, radio and player. Each line prints PASS or FAIL; the last line prints `ALL_PASSED=true` or `ALL_PASSED=false`. Mark every test NOT RUN in REPORT.md. Each order also writes one view page that runs alone (no game) with a free camera and buttons to step through the event.
