# G49 ローポリ近景モデル（Gemini 作、Chi 検品の修正済みZIP 2026-12-17）

- 6つとも Gemini の納品のまま（中身は変えていない）。three.js r187、import なし、画像なし、flatShading＋頂点色。
- 使っているもの：`worm_mech.js`・`scorpion_mech.js`（砂漠 `js/stage/landship/desert_mechs.js`）、`heavy_tank.js`・`smoke_puffs.js`（氷原 `js/stage/canyon/canyon_tanks.js`）。
- `desert_monolith.js`・`snow_drift.js` は今は使っていない。大岩と吹き溜まりは当たり判定・がれき・小岩つきで5つ／39個を描画1回にまとめた自作（`desert_monoliths.js`・`canyon_drifts.js`）のほうを使う。
- 向きは原点・+Y 上・正面 −Z。`create*(THREE, { pc, seed })` → `{ group, update(dt, time), dispose() }`、煙は `{ group, emit(x, y, z, dark), update, dispose }`。
