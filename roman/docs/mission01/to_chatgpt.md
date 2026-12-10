# ChatGPT task: write ALL dialogue for Mission 01 "Hit and Run" (ORBITAL)

Paste text = this whole file. You write every line from scratch. No draft exists. Do not ask for one.

## 1. Context
- Fictional space flight game "ORBITAL". The player flies a transforming mech/fighter ("Lancer One", called "Lead" by wingmen) in low Earth orbit. Home carrier: "Albatross". Squad: "Lancer flight".
- Mission: an enemy forward carrier is parked about 12 kilometers out, beyond our industrial block. The squad flies in fast in fighter form. The enemy launches a swarm of ramming drones. The two wingmen pull the drones away (a 50-second decoy). Meanwhile the player charges the laser (the charge takes several seconds and the craft must hold still) and hits the carrier's core. The carrier breaks apart. The squad runs back to the anchorage; inside 1,500 meters of Albatross they are safe.
- Rules of this world: the laser can fire only 3 times per sortie; missiles 20 salvos; resupply only by landing on Albatross. The drones are leftovers of an old battle. Time limit 300 seconds.
- The mission starts with a full-screen BRIEFING (map on screen, captain's voice-over), like a briefing scene in a flight-combat game. The map shows: Albatross at the anchorage, the route through the industrial block, the enemy carrier, its core, the drone swarm, the 1,500-meter safe zone.
- Speech is English (text-to-speech). Subtitles are Japanese.

## 2. Speakers (keep these personalities)
- `CTRL` Captain Takamori (male). Commander of Albatross. Speaks the briefing.
- `L2` Haru (female pilot). Cheerful, reckless, rough boyish speech, taunts enemies. Japanese first person: 「私」 only (never 「オレ」「俺」「僕」); the roughness is in word endings and attitude, not the pronoun.
- `L3` Rin (female pilot). Calm, precise, polite, reports numbers. Japanese: です・ます. Japanese first person: 「私」 only.
- `AI` Mio (female onboard AI of the player's craft). Bright, supportive. Use sparingly (at most 4 lines total). Japanese first person: 「私」 only.
- RULE for all three women (Haru, Rin, Mio): the Japanese first person is always 「私」. Never 「オレ」「俺」「僕」「あたし」「うち」. Check every `ja` line before output.
- The player never speaks.

## 3. Keys to write (exact key names; the game triggers each key at the moment described)
| key | when it plays | lines per variant | variants |
|---|---|---|---|
| `m1_brief` | briefing screen, voice-over in order; each line has a `cue` (section 4) | 8–12 | 1 |
| `m1_launch` | on the catapult, just before launch | 2–3 | 1 |
| `m1_approach` | just after launch, flying toward the target | 2–3 | 1 |
| `m1_contact` | within 4 km; drones launch; wingmen break away | 3–4 | 1 |
| `m1_decoy` | during the decoy, one variant every 9–14 s | 1–2 | 5 |
| `m1_decoy_low` | 15 s left on the decoy | 1–2 | 1 |
| `m1_decoy_end` | decoy over; drones turn to the player | 1–2 | 1 |
| `m1_charge` | player first within laser range (3 km) | 1–2 | 1 |
| `m1_miss` | laser hit the hull but not the core | 1 | 2 |
| `m1_kill` | core destroyed, carrier breaking up | 3–4 | 1 |
| `m1_egress` | running home | 2–3 | 1 |
| `m1_chase` | drones chasing during the run home, one variant every 10–15 s | 1 | 3 |
| `m1_safe` | inside the safe zone, mission complete | 2–4 | 1 |
| `m1_fail_time` | 300 s passed, abort | 2 | 1 |
| `m1_fail_ammo` | laser empty, carrier alive, abort | 2 | 1 |

## 4. Briefing cues (`m1_brief` only)
Each `m1_brief` line has `"cue"` = one of: `map` (show whole map), `home` (Albatross and the safe zone), `route` (route arrow), `target` (enemy carrier), `core` (core highlight), `swarm` (drone swarm), `decoy` (wingmen pull the swarm away), `egress` (route home), `end` (fade out). Use each cue at least once, in a sensible order, starting with `map` and ending with `end`.

## 5. Writing rules
1. Original writing. Do not quote or imitate lines from any existing game, anime or film (no Ace Combat, Gundam, Star Wars, Top Gun, Macross lines or catchphrases).
2. Radio style: short. Each `en` at most 20 words. Briefing lines at most 28 words.
3. TTS-friendly English: write numbers and units as words where TTS might misread ("twelve kilometers", "fifteen hundred meters"); no abbreviations, symbols, ALL CAPS, or ellipses.
4. The Japanese `ja` is a natural subtitle, not a word-for-word translation, matching each speaker's tone.
5. The wingmen must feel like a real duo: Haru loud and teasing, Rin dry and steady, with a little banter between them. The captain is calm and brief, with one warm line at the end.
6. Facts must match section 1 (12 km, 3 laser shots, 50-second decoy, 1,500 meters, 300 seconds). Do not invent other numbers.
7. No profanity stronger than "damn". No real countries, companies, or people.

## 6. Output format
1. One JSON code block, valid JSON, exactly this shape:
```
{ "m1_brief": [[ {"id":"m1_brief_a_0","s":"CTRL","en":"...","ja":"...","cue":"map"}, ... ]],
  "m1_decoy": [[ {"id":"m1_decoy_a_0","s":"L2","en":"...","ja":"..."} ], [ {"id":"m1_decoy_b_0", ...} ], ... ],
  ... }
```
   - Outer array = variants; inner array = lines spoken in order.
   - `id` = `<key>_<variant letter a,b,c…>_<line index from 0>`.
   - `s` is one of `CTRL`, `L2`, `L3`, `AI`. Only `m1_brief` lines have `cue`.
2. After the JSON, a table: key | variants | lines | speakers used.
3. A final line, counted (not guessed): `LINES_CHECK: keys=<n> lines=<n> max_words=<n> brief_max_words=<n> ai_lines=<n> all_cues_used=<true|false>`.
