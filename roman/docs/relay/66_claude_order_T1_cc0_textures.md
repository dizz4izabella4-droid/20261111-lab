# Claude の作業 T1：CC0 の写真の質感を集める（地上ステージ用）

- やる人：このプロジェクトの Claude（作業のスレッド）。始めるのは D1 を本人が受け入れたあと。
- 何を：`63_stage_graphics_plan.md` §2 の A02・A03・A04・A08・A09・A10・A11・A12（雪・氷・岩・砂2種・砂漠の岩・塗装鋼板・錆びた金属）。
- どこから：Poly Haven（polyhaven.com）と ambientCG（ambientcg.com）。どちらも CC0。素材の名前は見て選ぶ（この文書では決めない）。
- 2026-12-14：Claude の作業環境から両サイトにつながらない（接続拒否）。手順 1〜2 はデスクトップ版ノラが行う（2026-12-14、`94_desktop_orders.md` の N1。元は Dots の `91`、Drive `stage_art/T1_cc0/<名前>/` と T1_SOURCES.md）。Claude は手順 3〜7。フォルダ名と質感の名前：snow・ice・rock（峡谷）、sand_dune・sand_packed・desert_rock・steel_paint・rust_metal（砂漠）。

## 手順（Claude 用、英語）

1. For each material A02–A12, search both sites' catalogues (their public pages or public API) for three candidates. Pick the one whose colour and scale match the D1 material sheets (A5, B5) best. Prefer sets that include colour, normal (OpenGL convention) and roughness; take AO if present.
2. Download the 2K set (or the nearest larger, then downscale). If the cloud cannot reach a site, write the shortlist (site, asset name, page URL) into `stage_art/T1_cc0/T1_SOURCES.md` and ask the user, through the main chat, to download those exact sets into `My Drive/orbital-relay/stage_art/T1_cc0/` (the way the Icarus textures came in).
3. Convert: `<material>_col.webp` (q85), `<material>_nrm.webp` (q92; flip green if the source is DirectX), `<material>_orm.webp` (R = AO or white, G = roughness, B = metalness or black; q90). PC 2048², phone 512².
4. Colour-match each colour map to the D1 palette (same method as `textures/icarus/CREDITS.md`: Lab mean and spread, spread factor limited to 0.35–2.0). Keep a copy of the unmatched original in Drive.
5. Check seams on a 4×4 repeat at 400%. Check the per-stage totals (63 §3).
6. Commit to branch `stage/base` under `roman/textures/stage/<stage>/{pc,sp}/` with `roman/textures/stage/CREDITS.md` (file, use, site, asset name and URL, licence CC0, what was changed).
7. Report: the list, the totals in MB on disk and in GPU memory, and any material that is a stand-in.
