# ChatGPT task: polish the English radio lines of Mission 01 (ORBITAL)

Paste text = this whole file. Attach `lines_m01.json`. If the attachment is missing, ask for it once; if it never comes, work from nothing else and report it.

## Context
- Fictional space flight game. These are short radio lines during a hit-and-run strike on an enemy carrier. English is spoken (text-to-speech); Japanese is shown as subtitles.
- Speakers:
  - `CTRL` = Captain Takamori (male), calm commander, short orders.
  - `L2` = Haru (female pilot), cheerful, reckless, rough boyish way of talking, taunts enemies.
  - `L3` = Rin (female pilot), calm, precise, polite, reports numbers.
- The player is "Lancer One" / "Lead". The squad is "Lancer flight". Our carrier is "Albatross".

## Do
1. Rewrite each `en` so it sounds like natural, tight military-radio talk for that speaker. Keep the meaning, the facts and the numbers (12 km, 1,500 m, 20 seconds, etc.).
2. Keep each `en` short: never longer than the original line (count the words). Shorter is better.
3. Make the lines easy for text-to-speech: no abbreviations that TTS misreads (write "kilometers", not "km"), no symbols, no ALL CAPS, no ellipses.
4. If your `en` changes the meaning noticeably, also rewrite the `ja` (Japanese subtitle) to match. Haru's Japanese uses 「オレ」 and a rough tone; Rin's Japanese is polite (です・ます).
5. Keep every `id`, `s`, key and the array structure exactly as given. Do not add, remove or reorder lines.

## Do not
1. Do not copy or imitate lines from existing anime, games or films.
2. No profanity stronger than "damn".
3. Do not change ids or speakers.

## Output
1. The full JSON (same structure), in one code block, valid JSON.
2. Then a table: id | old en | new en | ja changed (yes/no).
3. A final line: `LINES_CHECK: count=<number of lines> ids_unchanged=<true|false> max_words=<number>`. Count them; do not guess.
