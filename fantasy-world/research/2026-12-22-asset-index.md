# 高品質自然素材｜導入候補・ライセンス台帳
確認日：2026-12-22 JST。キャンプの世界・共同制作向け。公開ブラウザ作品／商用／改変／素材そのものの再配布を別々に管理する。品質・性能の実装比較は別途行う。無料＝権利無制限ではない。

## A. 実ファイル取得・共有確認済（5点）
ambientCGは公式 https://docs.ambientcg.com/license/ にて配布素材・プレビューを含むCC0 1.0、商用・改変・再配布可を明示。個別公式ページとダウンロードを確認。1K JPG、全ZIP整合性検査、保存後ハッシュ・共有親確認済。各パックにColor／AO／Roughness／NormalGL/DX／Displacement、複数のツール用マテリアル設定を含む。WebGLではまずColorはsRGB、他はlinear、NormalGLを使用、必要に応じKTX2化。
- Ground086 — 森の小径・土、落葉の近距離。公式 https://ambientcg.com/view?id=Ground086 | 取得 https://ambientcg.com/get?file=Ground086_1K-JPG.zip | 9502287 bytes | SHA256 88dd7ad5b757e2835c61292452f173c9aaede9c907cbfa12b365e9d81b6ae081 | CC0 1.0
- Rock056 — 赤砂・崖の赤橙色岩肌。公式 https://ambientcg.com/view?id=Rock056 | 取得 https://ambientcg.com/get?file=Rock056_1K-JPG.zip | 5115664 bytes | SHA256 0f3d72d4a882d4d8ff5126c9159d86eea6929d5f96f6f4cce496b45fd89db40d | CC0 1.0
- Snow006 — 踏まれた雪・足跡。公式 https://ambientcg.com/view?id=Snow006 | 取得 https://ambientcg.com/get?file=Snow006_1K-JPG.zip | 7620054 bytes | SHA256 442ff74e547014523aaa7a4579ba6bf3e61992644e44a8cb539dd430cda1a321 | CC0 1.0
- Snow015 — 融雪・草が混じる境界。公式 https://ambientcg.com/view?id=Snow015 | 取得 https://ambientcg.com/get?file=Snow015_1K-JPG.zip | 9787035 bytes | SHA256 fec69366eff0ac88bd5b7477119771599c4d376192e25a57e2d6540784d48bb4 | CC0 1.0
- Poly Haven Tree Stump 01（Rob Tuytel、幅1.6m、公称41K tris）。近景の苔・根・地面への接続に。公式 https://polyhaven.com/a/tree_stump_01 / ライセンス https://polyhaven.com/en/license 。1K glTF、binおよび3枚のテクスチャを公式メタデータのMD5と照合し参照パス検査、ZIP化。Drive （非公開共有台帳の保管先参照） | 3795427 bytes | SHA256 ed8a54da342a45f291eb93c47dfeefc28984e37cb7b3658b15824bb27537ba05 | CC0 1.0。遠景に41K trisを大量配置しない。簡略LODを作る。

## B. CC0、公式に実在を確認した追加候補（まだ取得していない）
- Poly Haven Coastal Cliff 01 https://polyhaven.com/a/coastal_cliff_01 ：約92m・原版866K tris。海食崖の輪郭を遠景に使う場合はLODを先に。
- Dead Tree Trunk 02 https://polyhaven.com/a/dead_tree_trunk_02 ：公称156K tris。倒木、美しい森の足元。LODありと公式ページ表示。
- Rock Moss Set 01 https://polyhaven.com/a/rock_moss_set_01 ：複数の苔岩、配置のバリエーション。
- Fir Tree 01 https://polyhaven.com/a/fir_tree_01 、Pine Tree 01 https://polyhaven.com/a/pine_tree_01 ：生物形状の参考。幾何処理や重い元モデルを直接ブラウザ投入せず、LOD・葉群のカード化等の負荷対策。
- https://polyhaven.com/a/snow_01 、https://polyhaven.com/a/snow_02 、https://polyhaven.com/a/snow_03 ：雪テクスチャ候補。
- https://polyhaven.com/a/rock_face_02 、https://polyhaven.com/a/sandstone_cracks 、https://polyhaven.com/a/mossy_stone_wall ：崖・岩・石積み。
- https://ambientcg.com/view?id=Rock055 、https://ambientcg.com/view?id=Snow010A 、https://ambientcg.com/view?id=Ground106 ：淡い岩、均一な雪、川の足元。
- CC0供給元追加：TextureCan https://www.texturecan.com/terms/ 、cgbookcase https://www.dorianzgraggen.com/projects/cgbookcase/ 。各素材のページを再確認。Smithsonian はCC0マークの個別資料だけ https://www.si.edu/openaccess/faq 、https://3d.si.edu/collections/openaccesshighlights/ 。Sketchfab https://sketchfab.com/developers/download-api/guidelines と BlendKit https://www.blendkit.com/docs/licenses/ は個別CC0および来歴確実なものに限る。名称・商標・第三者権利の例外に留意。
- Poly HavenのWebページ画像・ロゴと素材本体は区別。公式API https://github.com/Poly-Haven/Public-API/blob/master/ToS.md は別条件。大量取得・常時API配信は不要。

## C. Fab / Unreal / Megascans（リンクと条件だけ、素材共有・取得なし）
Quixel公式告知 2026-11-05 https://quixel.com/news/update-megascans-are-going-free-again 。FabでMegascansライブラリを無料に戻す方針。個別の無料価格と取得時ライセンスは区別する。
Fab Standardの一般条項 https://www.fab.com/eula?lang=en ：対応エンジンに限定されない制作・商用利用、改変が可能だが、素材そのものを独立して第三者に再配布することは不可。旧Epicコンテンツ規約 https://www.unrealengine.com/eula/content のUE専用素材は別条件。価格無料・GLBありだけで採用不可。**実ファイルを共同制作用共有Driveや公開GitHubに置かない**。以下は個別ライセンス欄を確定できず、リンク紹介のみ。共同制作者が必要なら自分の取得条件を確認して取得。ブラウザに配信する実ファイルが抽出できる形式なら条件に適合するまで採用保留。
- Mossy Forest Boulder https://www.fab.com/listings/8cf6b5fa-fc74-4e00-aa37-8cb239bf9782?lang=en
- Forest European Broadleaf Rock L 06 https://www.fab.com/listings/153803ba-3ba2-4f26-8844-3eb4409948e5
- Forest Nordic Rock Mossy Stone Medium https://www.fab.com/listings/d3d33678-d9ed-47e9-a7ee-6702294ef48b
- Mediterranean branch https://www.fab.com/listings/0dc89c8c-5f3e-44ad-97da-30ed724afb67
- 雪・岩候補 https://www.fab.com/listings/6034e934-aa61-49a2-9c1c-82eef0b46d97 、 https://www.fab.com/listings/86cfbc5f-3ae2-4231-87b0-f10eb16c17ca?lang=en 、https://www.fab.com/listings/4f2be7b3-22de-418c-bd78-5b6dfe78e6a7

## D. 制作時の判断
1. 原画との形・構図・光を先に作る。素材で形の悪さを隠さない。
2. 素材有無を同視点で比較し、改善がなければ不採用。
3. 近景は実形状＋1K/2K PBR、中遠景はLOD/色・法線、重複配置はinstancing。公開データは必要箇所だけ。
4. 採用時に素材ID、公式URL、確認日、ライセンス、派生データ、公開可否、再配布可否を作品の台帳にも記録。
5. 未確認・単体再配布不可は共有ファイルから外し情報だけ。NC/NDや権利者不明・原作からの抜き出しには依存しない。


---

# キャンプの世界 高品質CC0素材台帳｜第2便 2026-12-22
画像・3D素材28種（PBR18種×1K/2K、glTFモデル10種）、46ZIP、585,240,120バイト。公式素材・取得URLとライセンスを確認し、全ZIP整合性、保管先のサイズ/SHA256・アクセス範囲を照合。ambientCGの18点の配布プレビューは目視比較済。モデルは公式の説明とglTF参照・各配布ファイルのMD5を照合済、キャンプ世界での表示・FPS・色合わせは未検証。既存素材との内容単位の完全照合は未実施。
## ライセンスと採用基準
- ambientCG全配布素材CC0 1.0: https://docs.ambientcg.com/license/ 。商用、加工、再配布可。
- Poly Havenの3D素材CC0 1.0: https://polyhaven.com/en/license 。サイト表示・ロゴと素材本体は区別。公式API条件 https://github.com/Poly-Haven/Public-API/blob/master/ToS.md 。
- 重い2K版は制作資料/近景用。ブラウザでは1Kから、モデル形状は距離別LOD、複数配置はInstancing。2Kは必要部分のみKTX2化、市松の繰返しと発光・法線向きを確認。Color sRGB、Normal/AO/Rough/ARMはlinear。石灰岩の形、光、水面との境界はテクスチャだけで解決しない。
- Fab等の素材単体再配布が禁止・不明なものは公式情報だけ。今回CC0確認済の素材しか実ファイルで共有していない。
- 水面法線候補（未取得）：TextureCan Others0020 波 https://www.texturecan.com/details/282/ 、Others0028 雨波紋 https://www.texturecan.com/details/531/ 。CC0表記はあるが公式説明の再配布記述は作品同梱を強調しているため、共有原本の扱いが明確になるまではリンクのみ。既存水面研究で法線を手続き生成する方法も利用できる。
## 個別データ
| 素材ID | 解像度/形式 | 用途 | 公式配布元 | ファイル | bytes | SHA256 |
|---|---|---|---|---|---:|---|
| Bark014 | 1K JPG | 針葉樹の樹皮／森林 | [公式](https://ambientcg.com/view?id=Bark014) | Bark014_1K-JPG.zip | 8700607 | c73728c32d6f0f3610f9db204448eff7e3acc74da0f8c1878920419772397670 |
| Bark014 | 2K JPG | 針葉樹の樹皮／森林 | [公式](https://ambientcg.com/view?id=Bark014) | Bark014_2K-JPG.zip | 29750598 | 2ae21b265b55512521b0c1f161ebaa5bbc9867d8e47327974027d38fb711d7eb |
| Bricks087 | 1K JPG | 明るい古い石壁／城・街・遺跡 | [公式](https://ambientcg.com/view?id=Bricks087) | Bricks087_1K-JPG.zip | 8234555 | b8492446d15fc3670bd8f5548a4bfaa40060bc3ea7f800379a4c7f75dfba7251 |
| Bricks087 | 2K JPG | 明るい古い石壁／城・街・遺跡 | [公式](https://ambientcg.com/view?id=Bricks087) | Bricks087_2K-JPG.zip | 26815679 | 4c2b3c644fb3da7d1c8338dae1953b681fd5c1dccdc752c05fa80847c9f7db9c |
| Bricks089 | 1K JPG | 灰色の石積み／橋・建物 | [公式](https://ambientcg.com/view?id=Bricks089) | Bricks089_1K-JPG.zip | 5317280 | 54b2d7bfcd51f36b638a86738b23cb65db7c44304bc1eec23dbbb2989088fd87 |
| Bricks089 | 2K JPG | 灰色の石積み／橋・建物 | [公式](https://ambientcg.com/view?id=Bricks089) | Bricks089_2K-JPG.zip | 16445459 | acc430a760c4dbc678a269f3de7656d20017ab2f426160bb4ebfcaf568bc4536 |
| Grass006 | 1K JPG | 密生草地／遠中景 | [公式](https://ambientcg.com/view?id=Grass006) | Grass006_1K-JPG.zip | 10402007 | 9b8e24193a3b646b79e02dbd8738d8abeb614432c29a1fa65cebe958a27b251f |
| Grass006 | 2K JPG | 密生草地／遠中景 | [公式](https://ambientcg.com/view?id=Grass006) | Grass006_2K-JPG.zip | 37859872 | 783f28616ed9043fcc0a9946f9bbfc48fee965f35ced7a5d50595fd18affbd5d |
| Ground061 | 1K JPG | 湿った砂・水際 | [公式](https://ambientcg.com/view?id=Ground061) | Ground061_1K-JPG.zip | 3735175 | 12cfdf98ec086fc6ed1242d9f3cedd7c4f82cd44721ed06cba13ece97ab1915c |
| Ground061 | 2K JPG | 湿った砂・水際 | [公式](https://ambientcg.com/view?id=Ground061) | Ground061_2K-JPG.zip | 12609570 | 641edb46d78f529c3a96092d23d4dce7a5508a00bd1c7d5ff0112c9ad876f44b |
| Ground094A | 1K JPG | 乾湿混在・層状地面 | [公式](https://ambientcg.com/view?id=Ground094A) | Ground094A_1K-JPG.zip | 5702568 | be22d43e2831397ecb60792ec260f5a9af8db3fd0ac1508483798c5975d762b5 |
| Ground094A | 2K JPG | 乾湿混在・層状地面 | [公式](https://ambientcg.com/view?id=Ground094A) | Ground094A_2K-JPG.zip | 19148378 | ce312cabd9c6af187d7912b56f7f84ec9c715f466a71548d7947489abc679f7c |
| Ground096A | 1K JPG | 風紋のある砂地 | [公式](https://ambientcg.com/view?id=Ground096A) | Ground096A_1K-JPG.zip | 6151689 | 980608cdaaeb186c1a5a143da9365d59ae93755ee22874e1f0427f77e94d5a32 |
| Ground096A | 2K JPG | 風紋のある砂地 | [公式](https://ambientcg.com/view?id=Ground096A) | Ground096A_2K-JPG.zip | 22281909 | f95215f9838c30bf637d0e1a4c815769ce8bf6591de1cdbcf219addae117623c |
| Ground106 | 1K JPG | 小石混じり地面／川辺 | [公式](https://ambientcg.com/view?id=Ground106) | Ground106_1K-JPG.zip | 9709840 | 0402076d64f7e8802ef9a84b88aa87a8cdc0633adcaa0911f6c9568e4bfeff12 |
| Ground106 | 2K JPG | 小石混じり地面／川辺 | [公式](https://ambientcg.com/view?id=Ground106) | Ground106_2K-JPG.zip | 34247201 | 97c4b62b7595516a5f1972ab7ea1bd814deb8aa76fa7f319e7fe52c9329e81e5 |
| PavingStones149 | 1K JPG | 不揃いな板石と目地／遺跡・小径 | [公式](https://ambientcg.com/view?id=PavingStones149) | PavingStones149_1K-JPG.zip | 5350183 | ac5155af5572a28ef51442a7ade0bfebee81dbd614d5f211e9ab99fd19f9b78b |
| PavingStones149 | 2K JPG | 不揃いな板石と目地／遺跡・小径 | [公式](https://ambientcg.com/view?id=PavingStones149) | PavingStones149_2K-JPG.zip | 16903788 | 2722ef33d32cc2ffe498962cb9ea023754cbe03f203264f1e7ca27684fcb14b3 |
| PavingStones151 | 1K JPG | 円弧模様の欧州風石畳 | [公式](https://ambientcg.com/view?id=PavingStones151) | PavingStones151_1K-JPG.zip | 8736158 | dcc3ce0f17ef6f94050d76bfbf64ece41487327f6de3e79d1eef349d4f6b0d7d |
| PavingStones151 | 2K JPG | 円弧模様の欧州風石畳 | [公式](https://ambientcg.com/view?id=PavingStones151) | PavingStones151_2K-JPG.zip | 28847309 | 41965f7604eda1de8866c68682815fa5c908bdc60e855a1ca3ec0991f0c00b7e |
| Planks001 | 1K JPG | 灰色の古材／桟橋・扉 | [公式](https://ambientcg.com/view?id=Planks001) | Planks001_1K-JPG.zip | 6582184 | a8dc6a068e231437a58fe5e3a139016ab7b0b144ab1f99f88b025a7ace51f94d |
| Planks001 | 2K JPG | 灰色の古材／桟橋・扉 | [公式](https://ambientcg.com/view?id=Planks001) | Planks001_2K-JPG.zip | 23285828 | faa9e85e199a3d2a733fe53528cc8bace6ca136a40e9e4162bbee9fdc4c1dc7b |
| Planks009 | 1K JPG | 淡い床板／宿 | [公式](https://ambientcg.com/view?id=Planks009) | Planks009_1K-JPG.zip | 6999694 | 373e3c850b48b43b2d6b3c45e74cea6305c6d637930c74d7c4a7f3c00210d199 |
| Planks009 | 2K JPG | 淡い床板／宿 | [公式](https://ambientcg.com/view?id=Planks009) | Planks009_2K-JPG.zip | 22279827 | 6cd05f6d7eeeda700d6c5cc1b203876a0f8b84795e6210feb7658d6e97dcd835 |
| Planks021 | 1K JPG | 木板／船・工房 | [公式](https://ambientcg.com/view?id=Planks021) | Planks021_1K-JPG.zip | 7052612 | 9a593ffe4194132bd8c881558b47107f2c3c739018bbdad12fca5d877c90746a |
| Planks021 | 2K JPG | 木板／船・工房 | [公式](https://ambientcg.com/view?id=Planks021) | Planks021_2K-JPG.zip | 24271542 | 1144764c2d14b55f7f65d21c50febeaf68ae873a7d6bfcaeffa62eaaf3552735 |
| Rock055 | 1K JPG | 黄褐色の層状崖 | [公式](https://ambientcg.com/view?id=Rock055) | Rock055_1K-JPG.zip | 4651651 | bd20bc16a50cc80d8344b91a16d712650f8c9843f607d08c0f2cd5dac78294ff |
| Rock055 | 2K JPG | 黄褐色の層状崖 | [公式](https://ambientcg.com/view?id=Rock055) | Rock055_2K-JPG.zip | 13489377 | e800ef20a02cf6be37eb0ee177296458f4d402ffc93a29299b526cc14c38b2fa |
| Rock060 | 1K JPG | 鋭い灰色岩肌／鍾乳洞候補 | [公式](https://ambientcg.com/view?id=Rock060) | Rock060_1K-JPG.zip | 8028835 | 8980f46548861525b17102ad38cbcd568eaf97faed4975ee48c7eb4cac718cc4 |
| Rock060 | 2K JPG | 鋭い灰色岩肌／鍾乳洞候補 | [公式](https://ambientcg.com/view?id=Rock060) | Rock060_2K-JPG.zip | 26060594 | d130529dd343fd12a6c1e8668a92f7b86367a6e9fefbcb4d827635a19bfff4b0 |
| Rock063 | 1K JPG | 風化・苔のある岩／森・渓谷 | [公式](https://ambientcg.com/view?id=Rock063) | Rock063_1K-JPG.zip | 4979523 | e2974a91631ea872cf0ecfc3755650c970ef0e6bf4fed5777847e63884319656 |
| Rock063 | 2K JPG | 風化・苔のある岩／森・渓谷 | [公式](https://ambientcg.com/view?id=Rock063) | Rock063_2K-JPG.zip | 14917993 | c510afdcf7ba0bddf8603ecebfd817d660e8ba5df2f2750e9e8faa884a5b88d2 |
| Rock064 | 1K JPG | 積層した苔岩／遺跡・崖 | [公式](https://ambientcg.com/view?id=Rock064) | Rock064_1K-JPG.zip | 8205462 | 560f23fdd24f4abe27f5c272b86e69fd026c3d111e22f60d7fb647306830367b |
| Rock064 | 2K JPG | 積層した苔岩／遺跡・崖 | [公式](https://ambientcg.com/view?id=Rock064) | Rock064_2K-JPG.zip | 28438777 | 225f88f2e8bfdac834027c497115f1f7bb82653a53e904987fa6b071fda94d9c |
| Snow010A | 1K JPG | 新雪／峠道 | [公式](https://ambientcg.com/view?id=Snow010A) | Snow010A_1K-JPG.zip | 6581401 | 06852017cc69c885b4ee375f4dc8cf16184456b7f6f02de821fb7d2f3cbe8768 |
| Snow010A | 2K JPG | 新雪／峠道 | [公式](https://ambientcg.com/view?id=Snow010A) | Snow010A_2K-JPG.zip | 24408577 | f1e90798f91d037c568032e08c513b89c3f4a5e3f5b925d80b742eb2dc13e782 |
| boulder_01 | 1K glTF | 大岩／景観の主形状 | [公式](https://polyhaven.com/a/boulder_01) | PolyHaven_boulder_01_1k_gltf.zip | 4494321 | 5b10a03eb6ccca1594e642f01371bbaeaebefd1db481acf65a2cd30e08fd4119 |
| coastal_cliff_01 | 1K glTF | 海岸崖／削減して遠中景 | [公式](https://polyhaven.com/a/coastal_cliff_01) | PolyHaven_coastal_cliff_01_1k_gltf.zip | 10544591 | faf626262b7a39ab31707bbe356ea56e030f698fd700d272101c5003190735fd |
| dead_tree_trunk_02 | 1K glTF | 倒木／森の足元 | [公式](https://polyhaven.com/a/dead_tree_trunk_02) | PolyHaven_dead_tree_trunk_02_1k_gltf.zip | 4521088 | cbf402c03f17225f1db2106790e4c6c85e163fcff05800fda3f0cd3c62704b68 |
| fern_02 | 1K glTF | シダ／下草 | [公式](https://polyhaven.com/a/fern_02) | PolyHaven_fern_02_1k_gltf.zip | 1076818 | 9d620fc46835f9fcd83735ab99bec96c2d43fb3c510af0e3839fc79fa538a697 |
| grass_medium_02 | 1K glTF | 草株／草地 | [公式](https://polyhaven.com/a/grass_medium_02) | PolyHaven_grass_medium_02_1k_gltf.zip | 691867 | eeeea6e7a79a1ea67bd398438459cddfca3a21901890f54b6c466d6ced1fcd76 |
| rock_moss_set_01 | 1K glTF | 苔岩6種／道と水辺 | [公式](https://polyhaven.com/a/rock_moss_set_01) | PolyHaven_rock_moss_set_01_1k_gltf.zip | 1650228 | 20e3a9845f0d5426fd195205737af323733a2379386af24149fd26085b4225fb |
| wooden_barrels_01 | 1K glTF | 木樽／宿・工房・船倉 | [公式](https://polyhaven.com/a/wooden_barrels_01) | PolyHaven_wooden_barrels_01_1k_gltf.zip | 7052806 | 150c647f7f2be487fac3ea1153fd7f2dbead663ea8de7c16c4757d19f3627807 |
| wooden_crate_01 | 1K glTF | 縄取っ手木箱／港・船 | [公式](https://polyhaven.com/a/wooden_crate_01) | PolyHaven_wooden_crate_01_1k_gltf.zip | 2184403 | e212fe4718d5afb8bc65057bfbc8af981bcd17c5ae544df528590068b1716932 |
| wooden_crate_02 | 1K glTF | 金具・木目の木箱 | [公式](https://polyhaven.com/a/wooden_crate_02) | PolyHaven_wooden_crate_02_1k_gltf.zip | 2174251 | 7c68f711d0f59fbe36836a4fe912d82c2b66fe5c10d8bf0e56322a52ad303c81 |
| wooden_lantern_01 | 1K glTF | ランタン／道・宿・船 | [公式](https://polyhaven.com/a/wooden_lantern_01) | PolyHaven_wooden_lantern_01_1k_gltf.zip | 3666045 | a26c46756257da9c4a6e68c58c5b3034d14cba7dc69448fb4f07595e8b9b1d6e |


## 効果音・自然環境（2026-12-22）
取得した作者直接CC0音源1,893点、22音源ZIP+台帳等6、1,060,112,353 bytes。全ZIP CRC、WAV構造、Drive SHA256、サイズ照合済。全音源の試聴は未実施、使用前にノイズ・音量・ループ接合の確認を行う。
- NOX Sound Design Essentials Series https://nox-sound-design.itch.io/essentials-series-sfx-nox-sound ：実WAV1644、足音689、自然・水55、声657、車両161、電磁音72、追加10。ほぼ24bit 48/96kHz。元ZIP SHA256 0df9a98cc8d0499787cb3c29f3e278fdacd75ca3e94106828ea8b5c115ae8d3d。足音は材質・動作ごとに候補を絞る。森・水・洞窟・焚火、環境ループの実例として使用可能。
- Luka Aleksic Various Sound Effects https://aleksicluka.itch.io/various-sound-effects ：WAV27、木戸/鍵/床/石・金属/硬貨/本のページ等。CC0。元ZIP SHA256 82c945e5f3c97e4d38dbf18fa27bcea78dbed73b4078c5bbafc04ad89b4096db。
- ObsydianX Interface SFX Pack 1 https://obsydianx.itch.io/interface-sfx-pack-1 ：WAV222、確認77・戻る70・エラー70・カーソル5、44.1kHz/16bit/stereo。CC0。元ZIP SHA256 71e700be84a43eca650fa868c7aff37e411445f5cddeb9fbbf2e419eaa7a8d7d。
素材本体は共有Driveの許可済みフォルダに保管しGitHubへは台帳のみ。Sonniss等単体再配布不可の配布元を混ぜない。全音を一度にランタイムへ読込まず、必要音のみ選び環境音ゾーン・足音マテリアル・短いUI効果音等に分離し、適切なフォーマットへ変換後に音響バランスを実聴で判断。音源ライセンスと採用時の加工経緯を各制作の台帳へ。

## 環境音・生活音 第2便（2026-12-22）
実音源26ファイル・22種類（NPS18録音、BROOT4種×2ch仕様）、2ZIP+18MP3、287,699,397B。全件SHA256、容量、ACL、デコードを照合済。主観試聴と本編でのループ・ゲインは未確認。
- BROOT [Gentle Sea Waves](https://brooto.itch.io/gentle-sea-waves) CC0、穏やかな波67.7秒、岩礁波151.9秒、各mono/stereoの48kHz16bit WAV、作者公称ループ。元ZIP SHA256 `3156104732120167e5a387bae2c49bf7a945d6b2941523629e9b1c611d863912`。
- BROOT [Tunnel Ambience](https://brooto.itch.io/tunnel-ambience) CC0、自然な通路気流と深い気流各7.48秒、mono/stereo、48kHz16bit WAV、公称ループ。元ZIP SHA256 `d25a534c2c48e28d20a792d9455d1cae3218e5421e28a85f0c29445142f93a05`。
- 米国国立公園局 [Rocky Mountain 実録8点](https://www.nps.gov/romo/learn/photosmultimedia/sounds-ambient-soundscapes.htm) 川、草地と湿地、鳥、林道、夕暮れ、風、雷雨。[公有・利用条件](https://www.nps.gov/romo/learn/photosmultimedia/soundlibrary.htm)
- 米国国立公園局 [Yellowstone 実録10点](https://www.nps.gov/yell/learn/photosmultimedia/sounds-soundscapes.htm) 河川/蒸気、鳥、湖風、薪割り、薪ストーブ、湖夜景、秋朝、小川。[公有・利用条件](https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm)。NPS計約149分45秒、44.1–48kHz MP3、192–298kbps、17 stereo/1 mono、非ループ。NPS表記推奨。細切り薪1点が最大0dBなので注意。

## 実装用の10MB未満素材便
NOXの元カタログとSHAの一致を確認した21種：5つの自然環境ループ（焚火、小川、川、森林鳥、風）と4材質の足音各4変奏。48kHz Opus 64kbpsおよびMP3 96–128kbps、42派生音源+mapping.json/README/LICENSE、配布用ZIP 2,682,414B SHA256 `b8436f22ccd174161d79ef776700fd2549b20912abf4e25d540c452636f4dd0a`。21種×元WAV/Opus/MP3全63音源のデコード後サンプル数が一致・クリッピングなし。風の端点差は圧縮後約0.23%FS、主観/実ブラウザループ未確認。ゲインはBGMとの実聴調整。原本は維持、素材実体は許可済み共有フォルダのみ。提供元公式CC0への帰属を保った派生物。