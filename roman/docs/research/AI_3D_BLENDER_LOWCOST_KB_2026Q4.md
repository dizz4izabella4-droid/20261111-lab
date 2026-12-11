# AI_3D_BLENDER_LOWCOST_KB_2026Q4.md
# meta:
#   purpose: ローコスト最大ROIのAI 3Dモデリング＋Blender連携パイプライン技術ナレッジ（YouTube一次検証動画の文字起こし抽出）
#   target_consumer: dots (ChatGPT) / 開発エージェントによる調査・設計・スクリプト流用
#   verified_date: 2026-12-12
#   policy: 事実（動画実測値・公開URL）と運用上の推奨・注意点を明確に分離

---

## 1. BLENDER_MCP_AND_PYTHON_AUTOMATION

### 1.1 公式 Blender 5.1 MCP サーバー vs コミュニティ版
- **Official Blender Lab MCP**: `https://www.blender.org/lab/mcp-server/` (要件: Blender 5.1+, Python, Node.js, Git, `uv`)
- **Community版**: `https://github.com/ahujasid/blender-mcp` (`uvx blender-mcp`)
- **対応クライアント検証済み** (`https://www.youtube.com/watch?v=YQBO5de575Y`):
  - Claude Desktop (`claude_desktop_config.json`) / Claude Code
  - OpenAI Codex CLI (`~/.codex/config.toml`)
  - Gemini CLI (`~/.gemini/settings.json`)
- **セットアップ実地ハマりポイント（必須対処）**:
  1. 公式アドオンはブラウザからBlenderへ**2回ドラッグ＆ドロップ**が必要。
  2. 初回 `uv` 起動で `docutils` 不足エラーが出る場合 → `uv pip install docutils` 後に再実行。
  3. Blender側 `Edit > Preferences > System > Online Access` を有効化。
  4. 接続不可時はクライアントを**システムトレイから完全終了**＋Blender再起動。
  5. **セキュリティ警告**: Blender MCPはガードレール無しでBlender内Pythonを実行する → 必ずプロジェクトのコピー／Git管理下で実行。
- **ローカルLLM直接MCP接続の現実（重要）**:
  - 12GB VRAM環境でのQwen直接MCP接続テストでは、**2〜3往復でコンテキスト枯渇→クラッシュ**（単純な球体生成が限界）。
  - **低コスト最適解**: MCP対話による試行錯誤はクラウドLLM（Claude/Codex/Gemini）で行い、**再現手順が固まった瞬間にBlender Pythonバッチスクリプトへ凍結→以後はトークン消費ゼロでローカル自動実行**する。

### 1.2 「AI生成200万ポリゴン → ゲーム実装可能アセット」自動最適化パイプライン
- **ソース**: Building Aeon Part 1 (`https://www.youtube.com/watch?v=YwoPuZa8N_g`) / Part 2 (`https://www.youtube.com/watch?v=oBltlc4bD7c`)
- **公開スクリプト**: `https://github.com/mdj128/aeon-unity-tools/blob/main/hp_to_lp_bake.py`
- **基本戦略**:
  - 複雑な建築・構造物で3D生成AIの「Smart Low Poly」を最初から使うと穴開き・テクスチャ歪みが多発する。
  - 逆に**最高品質ハイポリ（180万〜200万tris）で生成 → Blender Pythonスクリプトで一括HP-to-LPベイク＆LOD化**する方が品質・コスト両面で優位。
  - 単なるBlender Decimate単体適用はUVが破綻してテクスチャが歪むためNG。
- **検証済み6段階Blender Python処理フロー**:
  1. ハイポリ複製 → Decimateで目標ポリゴン数へ削減（大型建築: `<40k tris`、小物プロップ: 元の1/3程度）
  2. ローポリ側へ新規 `Smart UV Project` を実行（UV破綻回避）
  3. High-Poly → Low-Poly へ **Color + Normal + Ambient Occlusion (AO)** をベイク
  4. **4段階LOD自動生成**（例: `LOD0` → `LOD1(約50%)` → `LOD2` → `LOD3(建築約1,500 tris / 小物<500 tris)`）をGLB階層として出力
  5. テクスチャのリサイズ・圧縮（例: 8K → 4K、Web/Three.js用途ならさらに1K〜2Kへ）＋共有テクスチャアトラス化
  6. Decimate後のジオメトリ自動清掃（`Merge by Distance` で重複頂点・非多様体エッジ除去、浮遊パーツ削除）
     - ※補足: 隠面除去（Hidden Surface Removal）は外装中心の建築では効果が薄かったとの実測報告あり。
- **実測パフォーマンス改善値**:
  - 描画トライアングル数: **-74%**
  - フレームレート: **+140%**（村シーン: 30–40 FPS → 90–100 FPS / 建築単体: ~50 FPS → 170–180 FPS）
  - CPU/GPUフレームタイム: **約-60%**
  - GLB容量: **100MB超 → 20MB未満**
  - スクリプト構築コスト: Claude MCPで1体目を約28分かけて検証＋約300行のPython化（出力約13万トークン）→ 残り8棟は数分で一括処理。

### 1.3 クレジット消費を1/2〜1/6に削る「複数プロップ一括生成→Blender分割」技
- **ソース**: `https://www.youtube.com/watch?v=YwoPuZa8N_g`
- **手順**: 樽・木箱・小物パーツ等は1個ずつ3D生成せず、**1回の生成（Tripo Smart Poly等）で2〜6個まとめて生成** → GLBをBlenderに読み込み → `Separate by Loose Parts` で分割 → 原点センタリング → プレハブパックとしてGLB書き出し。
- **効果**: 有料3D生成クレジット消費を1/2〜1/6に圧縮しつつ、各プロップのポリゴン数も自然に抑えられる。

---

## 2. FREE_AND_OPEN_SOURCE_3D_AI_STACK_2026

| ツール / モデル | 種別・機能 | VRAM / 動作環境 | ライセンス / 商用可否 | 特徴・限界（実測） | リンク / ソース |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TRELLIS.2** | Image-to-3D (ComfyUI) | NVIDIA 6GB(1K) / 12-16GB(1.5K) / 16GB+(2K)。GGUF対応 | Open-Source (商用可) | ローカル3D生成の標準ベースライン。MostAadTech製Watertightノード併用で穴を減らせる | `https://github.com/PozzettiAndrea/ComfyUI-TRELLIS2/tree/main/workflows` / `https://www.youtube.com/watch?v=MxSKaafnqt8` |
| **Hi3D 1.0 Refiner** | 3Dメッシュ高精細化・穴修復リファイナー | NVIDIA 12–16GB (6GB版開発中) | Open License (月間20万MAU または 月商$1M未満は商用可) | TRELLIS.2/Pixal3D出力を入力し、顔・細部を鮮明化。**穴を13,000個→26個へ激減**させた実測あり | `https://www.youtube.com/watch?v=Mi2-AFifowU` |
| **Pixal3D** | Pixel-Aligned Image-to-3D (Tencent SIGGRAPH 2026) | NVIDIA **24GB VRAM** (RunPod推奨) | **要注意: GitHubはAcademic/非商用** (fal.ai経由の商用扱いは要再確認) | 画像ピクセルを3Dへ直接投影しシルエット再現度が極高。反面、銃など厳密なハードサーフェス角度には弱い | `https://ldyang694.github.io/projects/pixal3d/` / `https://www.youtube.com/watch?v=v22dtm3-vqM` |
| **3D Gen Studio** | 無料ローカル3D統合デスクトップアプリ | ComfyUI連携 (1クリック導入) | Open-Source (`visualbruno`) | Kanban管理＋TRELLIS.2＋Auto Retopo＋Watertight＋1クリックAuto UV＋Qwen Image Edit多視点/パーツ分離＋Tripo/Hunyuan/Hi3D API連携 | `https://github.com/visualbruno/3DGenStudio` / `https://www.youtube.com/watch?v=P3EqzErB4l4` |
| **StableGen** | Blender直接統合AIアドオン | NVIDIA 8–16GB (ComfyUI経由) | Free / Open-Source | Blender内でText/Image→3D(TRELLIS.2)→PBR(SDXL/Qwen)→自動リグ(SkinTokens)→FBX/BVHリターゲットまで完結 | `https://www.youtube.com/watch?v=VLObu0Pl9D0` |
| **Effigy** | ローカル完結ゲームアセットパイプライン | NVIDIA 16GB (完全オフライン) | **Commercial-Clean** (商用可モデルのみ採用) | 画像/文章→リトポ→テクスチャ→リグ(A-Pose)→アニメ(Kimoto)→出力＋2Dスプライト生成まで1リポジトリで完結 | `https://www.youtube.com/watch?v=Mi2-AFifowU` |
| **SUPRA-TEX** | 高精度アラインメント3Dテクスチャ生成 | NVIDIA CUDA 12.4+ | **MIT License** | ボトルのラベル文字や建築ディテールまで精密に貼れる。UltraTexが破綻するケースの有力代替 | `https://www.youtube.com/watch?v=Mi2-AFifowU` |
| **UltraTex** | 12視点法線参照PBRテクスチャ生成 (ComfyUI) | ComfyUIローカル | Open | 12視点＋法線からMetallic/Roughness/Colorを生成。**注意点**: 薄い布（腰布等）は破綻しやすい→TRELLIS.2標準へフォールバック | `https://www.youtube.com/watch?v=Janlg9BOt1A` |
| **Idol** | 3D Gaussian Splat生成 (ComfyUI) | **ピークVRAM 5.8GBのみ** | Open-Source | ロボット・プロップ・植物等でTripo Splat超えの実測。軽量環境でも動作 | `https://www.youtube.com/watch?v=Mi2-AFifowU` |
| **Instant Meshes 2026** | 自動リトポロジーアプリ＋Blenderアドオン | ローカルCPU/軽量 | Open-Source (無料) | 定番リトポツールの2026年更新版＋Blender連携アドオン | `https://github.com/MondRubberduck/instant-meshes-2026` / `https://www.youtube.com/watch?v=2MHLm8a-FpU` |
| **Construct** | LLM向けパーツ構造化3D生成スクリプト群 | 非AI（Python/スクリプト） | Library | 1枚岩のベイクメッシュではなく、**名前付き・実寸パーツ群から決定論的に3Dオブジェクトを組み立てる**知識をLLMに付与 | `https://www.youtube.com/watch?v=Mi2-AFifowU` |
| **HairDeck** | 編集・リグ可能なAIヘア生成 | NVIDIA **6GB VRAM** (ComfyUI対応) | Free | ジオメトリ付きアニメ調ヘアを生成・自動リグ可能 | `https://www.youtube.com/watch?v=Mi2-AFifowU` |

---

## 3. AI_RETOPOLOGY_AND_TOPOLOGY_AUDIT_BENCHMARK

- **ソース**: Stefan 3D AI (`https://www.youtube.com/watch?v=3hagi51IxeY`)
- **共通の致命的欠陥**: 現行の3D生成AI・AIリトポの多くは「未結合の重複頂点（最大11,000頂点）」「非多様体エッジ（Non-Manifold Edges）」「浮遊ノイズパーツ」を含む。**Blenderでの自動修復（`Merge by Distance` + `Delete Loose` + Non-Manifold検査）をパイプラインに必須組み込み**すべき。
- **主要4ツール比較実測**:
  1. **Hunyuan 3D Studio (PolyGen 1.5)**:
     - トポロジー品質・ハードサーフェス再現度ともに**首位**。ピストル検証で非多様体エッジ僅か5箇所・未結合頂点ゼロ。
     - 制約: テクスチャベイク非同梱（Blender等で別途ベイク必須）／中国語版ウェイトリスト制（承認まで平均3〜4日）。
  2. **Tripo AI (Smart Low Poly V2)**:
     - クアッドフロー良好＋テクスチャ自動ベイクあり。Agentic Canvas（対話型ノード構築・パーツ分割）も強力。
     - 制約: 未結合頂点が大量に残る（11,000頂点規模）ためBlender側で `Merge by Distance` 必須。
  3. **Meshy Remesh**:
     - アダプティブリメッシュ＋HP→LPノーマル/テクスチャベイク品質が安定。`Merge by Distance` 後はピストル検証で非多様体エッジ0を達成。ただし厳密なトポロジーというより高精度リメッシュ寄り。
  4. **Rodin Smart Low Poly**:
     - Beta段階で低速・クレジット消費大 → ローコスト用途では現状非推奨（※Rodinの**AI Rigging**は非人型・尻尾・揺れ物対応で優秀だが有料）。

---

## 4. PART_SPLIT_3D_AND_LOWCOST_RIG_ANIM_WORKFLOW

- **ソース**: PixelArtistry × Stefan (`https://www.youtube.com/watch?v=Janlg9BOt1A`)
- **公開リポジトリ**: `https://github.com/pixelartistry/PixelArtistry-Split-Character`
- **なぜ効くか**: 1枚の全身絵から一発3D化すると顔・手・細部の解像度が潰れる。2D段階で事前クロップ→パーツ分離→個別3D化→Blender結合すると、ローカル無料モデルでも商用級ディテールに到達。
- **再現手順**:
  1. **2D事前クロップ＋分離**: ComfyUIで部位ごとにクロップしてから `Qwen Image 2.1` で「素体／頭／腕／脚／腰布」等に白背景分離（※全体画像のまま渡すより事前クロップした方が認識精度が圧倒的に高い）。
  2. **部位別3D化**: 各パーツを `TRELLIS.2`（Watertight + 12k–30kローポリ設定）＋ `UltraTex`（布系で破綻したらTRELLIS.2標準）で個別GLB化。
  3. **Blender統合**: GLB一括インポート→位置合わせ・接合部調整→1メッシュ化。
  4. **超低コスト・リギング＆アニメ化**:
     - 基本リグ: 無料の **Mixamo** / **AccuRIG** / ローカル **SkinTokens**。
     - 揺れ物・追加ボーン（腰布・尻尾等）: **Claude（$20プランで可）＋Blender MCP/Python** で追加ボーンとコンストレイント設定を自動生成。
     - アニメーション: 無料モーションライブラリから好みの動き（歩き・腕振り等）をClaudeに選別・合成させ、半日でボス用アニメ一式を完了。
     - **枠節約の鉄則**: 「全アニメを一括生成しろ」と投げず、**1動作ずつ段階的イテレーション**させれば$20サブスク枠内で1ヶ月以上破綻なく回る。

---

## 5. HARDWARE_CONSTRAINT_ROUTING (NON_NVIDIA_MAC_LOWCOST_STRATEGY)

- **技術的制約（事実）**: TRELLIS.2 / Pixal3D / Hi3D 1.0 / SUPRA-TEX / ComfyUI 3Dカスタムノードの大半は **NVIDIA CUDA（6〜24GB VRAM）** 前提。Apple Silicon（M4 Mac 16GB RAM等）ローカルではそのまま動作しない／極端に遅いケースが多い。
- **ローコスト最大ROIのハイブリッド構成案**:
  1. **重GPU推論だけ従量クラウドへ瞬間オフロード**:
     - **RunPod** の既存テンプレート（例: `https://get.runpod.io/Trellis2-3D-ComfyUI`）を使い、必要な時だけ数十分起動してバッチ3D生成（TRELLIS.2 + Hi3D 1.0 Refiner + SUPRA-TEX / UltraTex）→ GLBをまとめて回収して即停止。月額高額サブスク不要。
     - あるいは有料3D API（Tripo等）を使う場合は **「1回に2〜6プロップ一括生成」** で単価を圧縮。
  2. **ローカルMac（完全無料）でBlender 5.1＋Pythonバッチ処理**:
     - 回収したハイポリGLBをローカルBlender 5.1へ投入。
     - `hp_to_lp_bake.py` 系の自動スクリプトで **非多様体修復（Merge by Distance）→ Smart UV → HP-to-LPベイク（Color/Normal/AO）→ 4段階LOD生成 → Web/Three.js向けテクスチャ圧縮（1K–2K / WebP・KTX2等）→ GLB出力** をトークン消費ゼロで一括実行。
  3. **ハードサーフェス・構造物の別解（生成AI不要ルート）**:
     - 宇宙ステーション・艦船・機械構造物など厳密な寸法・対称性が必要な対象は、3D生成AIより **Construct思想（名前付き実寸パーツのPython/Blenderプロシージャル組み立て）** または **Blender MCPで1回プロトタイプ→再利用可能なBlenderアドオン／Pythonジェネレータ化**（Max Novak手法: `https://www.youtube.com/watch?v=r7H60u0kHRA`）の方が、ポリゴン効率・修正性・コストの全てで優位。

---

## 6. ACTIONABLE_HANDOFF_FOR_DOTS

`dots` にそのまま渡して調査・実装させられる具体タスク候補：
1. **Blender Python一括最適化スクリプトのThree.js向け移植**:
   - `https://github.com/mdj128/aeon-unity-tools/blob/main/hp_to_lp_bake.py` の構造を参照し、Three.js（GLB + 4段階LOD + `Merge by Distance` + 非多様体エッジチェック + 1K/2K圧縮テクスチャ + Draco/Meshopt対応）向けのヘッドレスBlender CLIバッチスクリプト（`blender --background --python optimize_glb.py -- ...`）を作成。
2. **RunPodスポット起動のComfyUI 3Dバッチ生成手順書**:
   - `TRELLIS.2` + `Hi3D 1.0 Refiner` + `SUPRA-TEX`（または `3D Gen Studio`）をRunPodで短時間起動し、複数枚の入力画像から一括GLB生成→回収→自動終了する最小コスト手順を設計。
3. **公式 Blender 5.1 MCP のMacローカル接続＆安全ラッパー**:
   - `https://www.blender.org/lab/mcp-server/` のMac環境向けセットアップ手順と、自動バックアップ＋GLBエクスポート検証コマンドを整備。
4. **プロップ一括生成→自動分割Blenderスクリプト**:
   - 複数プロップを1枚画像から生成したGLBに対し、`Separate by Loose Parts` → ノイズ小片削除 → 各パーツ底面/重心へ原点移動 → 個別GLB書き出しを行うBlender Pythonスクリプトを作成。