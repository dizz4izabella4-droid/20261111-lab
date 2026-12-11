# 2026年末版：AI活用による超高コスパ3Dゲームアセット量産・統合パイプライン設計書

> Gemini Deep Researchの出力を資料として保存したものです。引用先・価格・性能・ライセンスは未検証です。キャンバスから取り出したテキスト版のため、表や埋め込み表示が一部含まれません。

2026年12月現在、3Dゲーム開発において最もコストパフォーマンスが高いAI制作手法は、「高額なローカルGPUを購入して全工程を内製する」ことでも、「単一の商用3D生成SaaSに課金し続ける」ことでもない。最適解は、（1）2D段階でのスタイル固定（Apache 2.0のFlux.1 schnell＋ControlNet／MV-Adapter）、（2）停止時課金ゼロまたはスポットのクラウドGPU上で稼働するComfyUIネイティブOSS（TRELLIS.2／Pixal3D）による量産、（3）ヒーローアセットのみ商用API（Seed3D 2.0／Tripo P2.0／Meshy N1）へルーティングするハイブリッド生成、（4）年商10万ドル未満無料のInstaLOD 2026-07やBlenderヘッドレス（bpy）＋PartUVによる後処理自動化、（5）Unreal Engine 5.8／Unity 6公式MCPによるレベル構築・検証の自律化を組み合わせた多段パイプラインである。

この構成が合理的である最大の根拠は、2026年末の国内ハードウェア市場とオープンソース3D基盤の劇的な構造変化にある。国内の観測価格（2026年11月末時点）ではNVIDIA RTX 5090が単体最安118万円、64GB RAM搭載BTO完成機で約198.5万円まで高騰しており、2026年12月時点のクラウド・API単価を基にした試算では、3D生成用途でのRTX 5090購入は商用API比でも約7,400～2.0万体の採用アセットを生み出さない限り元が取れない。一方、2026年9月にComfyUIコアへネイティブ統合されたTRELLIS.2およびPixal3Dは、従来商用利用の障壁となっていたNVIDIA製非商用依存ライブラリ（nvdiffrast／nvdiffrec）をPyTorchとSciPyで完全再実装して排除した。これをVast.aiや国内のGPUSOROBAN上でバッチ実行するモデル試算（採用1体あたり2.5回生成想定）では、採用アセット1体あたりの実効計算単価は約4.6～14.2円まで低下し、商用API（約67～241円/体）の数分の1から10分の1以下、かつローカルGPU償却費より圧倒的に低い総所有コスト（TCO）を実現できる。

ただし、実務上の重大な制約を前提に設計する必要がある。第1に、開発者向けガイドラインでも生成AIの「生メッシュ」の大半（約9割という経験則も挙げられている）は後処理なしではゲーム実装に耐えないとされ、特に表情や関節が変形するキャラクターでは、Epic Gamesコミュニティで共有されたAAA制作パイプラインの負荷テストが指摘する通り目・口周りのエッジフローが欠落しており、リギング前の手動リトポロジー（AIサルベージ）が不可欠である。第2に、オープンモデルの代表格であるHunyuan3D 2.1はライセンス上EU・英国・韓国での商用利用を除外しており、Steam等でグローバル配信するゲームには致命的な法務リスクとなる。第3に、Steamの2026年データではAI開示ラベルを付したタイトルほど高評価ヒット作の比率が急減する傾向が観測されており、開発ツールの自動化など「開示不要・不可視の工程」にAI投資を集中させる配分戦略が最終的な商業ROIを左右する。

インフラ経済学：2026年末の国内GPU高騰下における損益分岐点

2025年まで「大量生成するならローカルGPU一択」と語られてきた前提は、2026年後半の日本市場におけるGPU価格急騰によって大きく揺らいでいる。米Tom's Hardwareの日米実売価格調査によると、日本国内のRTX 5060 Ti（16GB）平均価格は約16万8,667円（米国税抜平均比+25.2%）、RTX 5080（16GB）は平均約33万514円まで上昇した。さらに国内価格調査（2026年11月28日観測）では、32GB VRAMを備えるRTX 5090は単体最安でも118万円、16GB RAM標準BTOで約173.3万円（BTOショップ最安帯は164万円～）、64GB RAM＋2TB SSD統一構成のBTOでは約198.5万円に達している。対照的に、クラウドGPUのオンデマンド単価は2026年12月7日時点（1ドル＝160.7円換算）の国内比較調査でVast.aiのRTX 4090中央値が約79円/時間（$0.491/hr）、RTX 5090中央値が約125円/時間（$0.777/hr）、国内事業者でもGPUSOROBANのA100（80GB）が398円/時間、さくらインターネット高火力DOKのH100（80GB）が1,008円/時間（秒単位課金）まで圧縮されている。

以下は、上記の2026年12月公表単価とTRELLIS.2の公式推論ベンチマーク（H100で1024³が17秒、RTX 4090は2～3倍）を基に、実務上の試行錯誤（採用アセット1体あたり平均2.5回の生成）およびエクスポート・起動オーバーヘッド込みの実効スループット（RTX 4090で43体/時、RTX 5090で58体/時、A100 80GBで70体/時、H100で76体/時）を想定して算出したモデル試算である。ローカルGPUは3年定額償却＋電力費（31円/kWh）で評価した。

インフラ選定では時間単価だけでなく、停止時ストレージ課金と償却ラインの構造を見誤るとコスパが劇的に悪化する。たとえばRunPodのRTX 4090は時間単価10（約1,607円、停止時$0.20/GB/月）が課金され続けるため、月間稼働が少ない個人開発では年間TCOの大半を保管料が占める。またConoHa VPS（L4 24GB、60.5円/時間）はインスタンスを停止してもサーバー削除しない限り月額上限36,300円まで課金が継続する仕様に注意が要る。これに対し、国内のGPUSOROBAN（A100 80GB・398円/時間）は停止時課金が完全0円でデータ保持（100GB込み）が可能であり、年間100体規模の個人開発なら試算上年間約1,421円で80GB VRAM環境をオンデマンド運用できる。一方、Vast.aiはピアツーピア型のためインスタンス中断リスクはあるものの、プロップ100体の参照画像を一括準備し、RTX 4090/5090インスタンスを数時間だけ起動してバッチ生成→結果をローカルへ退避→インスタンス破棄というエフェメラル運用を徹底すれば、年5,000体生成しても年間約2.7万円に抑えられる計算になる。



注：GPU価格は国内実売観測値（2026年11～12月）、為替1ドル＝160.7円、電力31円/kWh、採用1体あたり2.5回生成を前提としたモデル試算。

ローカルGPU投資が正当化されるのは、（1）UE5／Unity／Blenderの常時編集やリアルタイムシェーダー検証用マシンとしてすでに予算計上しているケース（現実解はRTX 5060 Ti 16GB～RTX 5070 Ti 16GB帯のBTOまたは増設）、あるいは（2）未発表IPの守秘義務により外部サーバーへのデータ送信が契約上禁止されているスタジオに限られる。なお、fal.aiや3D AI Studio等のマルチモデル・アグリゲータを経由すれば複数エンジンを単一APIで切り替えられるため、年間数百体未満の小規模プロトタイプ段階ではクラウドGPUの環境構築工数すら削減できる。

2026年12月時点の3D生成モデル勢力図とハイブリッド・ルーティング

2026年の3D生成市場における最大の教訓は「すべての評価軸で勝つ単一モデルは存在しない」という点にある。ジオメトリの造形精度、背面破綻の少なさ、PBRマップの完全性、ネイティブ低ポリゴン（クアッド）出力、そしてライセンスの商業的安全性はモデルごとに大きく分断されている。

まずオープンソース陣営では、2026年9月1日のComfyUI（v0.34.0以降）による「TRELLIS.2」および「Pixal3D」のコアネイティブ統合がゲーム開発の勢力図を大きく塗り替えた。Microsoft Researchが2025年12月にMITライセンスで公開したTRELLIS.2（4Bパラメータ）は、従来のSDF（符号付き距離場）やNeRFに代わり、疎な占有ボクセル構造「O-Voxel」と16倍空間圧縮VAE（SC-VAE）を採用することで、葉・檻・布といった薄い開いた面（オープンサーフェス）や非多様体構造、透過（Opacity）を含むPBRマテリアルを最大1536³解像度で生成する。さらに清華大学とTencent ARC LabがSIGGRAPH 2026で発表したPixal3Dは、TRELLIS.2のバックボーンを共有しつつ入力画像のピクセル特徴を3D特徴ボリュームへ明示的に逆投影する「ピクセル整合生成」を導入し、入力画への再現精度を一段引き上げた。

従来のカスタムノード版TRELLIS.2は、PyTorch 2.6.0／CUDA 12.4固定や複数CUDA拡張のビルド依存に加え、内部でNVIDIAの非商用ライブラリ（nvdiffrast／nvdiffrec）と非商用背景除去モデル（RMBG-2.0）を呼んでいたため、スタジオが商用利用できない法的グレーゾーンだった。ComfyUIネイティブ統合はこの後処理一式をPyTorchとSciPyでゼロから再実装し、背景除去もBiRefNet（カメラ画角推定にMoGe）へ置き換えたうえで、UV展開・ハイポリからのノーマル／AOベイク・Remesh・Decimate・穴埋めノードを標準搭載した。また公式推奨は24GB VRAMだが、ネイティブ統合テンプレートでは16GB VRAM環境での実用稼働が確認されており、Redditコミュニティの低VRAM最適化ビルドではRTX 3060（6～8GB VRAM）でも7～13分/体で1024²級ディテールを出力したとの報告もある。

一方、ComfyUI公式ブログ自身も率直に認めている通り、単発の最高造形品質では商用クローズドモデル（ByteDance Seed3D 2.0、Tripo、Meshy、Hunyuan3D 3.x、Rodin）が依然として先行している。2026年12月9日に国内開発者がZenn上で公開した商用Image-to-3Dモデル12種の同一画像ベンチマーク（生.glb実測値）を見ると、各エンジンの設計思想とゲーム適性の差が鮮明に浮かび上がる。

各モデルの特性と料金体系（2026年12月時点）を統合すると、単一サービスにロックインせず用途別に生成エンジンをルーティングする設計が最も合理的である。



注：Meshy社公式ブログのワークフロー比較（Meshy $0.60–0.80 vs Tripo $1.13–1.85 vs Rodin $2.25–4.50）はベンダー自社計測であり、第三者レビューで報告されているTripo API単価（$0.20–0.30/生成）とは対象工程・クレジット算定条件が異なる点に留意されたい。

実戦パイプライン設計：2Dスタイル統制からヘッドレス後処理・自動リギングまで

AI生成アセットをゲームに組み込む際に現場が最も苦しむのは「モデル単体の出来」ではなく、（1）アセット間で画風・ライティング・テクセル密度がバラバラになる「AI寄せ集め感」と、（2）生成後のクリーンアップ（リトポ・UV・ベイク・リギング）に手作業が逆流してコスト削減効果が消滅する問題である。2026年の最先端個人・インディー開発者は、3D生成を「一発ガチャ」として使わず、以下の多段自動パイプラインへ組み込んでいる。

2D-Firstによるスタイル統制とディライティング

テキストから直接3Dモデルを生成する手法は、2026年の実務ではすでに主戦場から外れつつある。シルエット・プロポーション・アートディレクションを低コストで厳密に制御するには、2D画像段階で品質と一貫性を確定させてからImage-to-3Dへ渡す「2D-First設計」が鉄則である。具体的には、Blenderで数分で組んだプリミティブなブロックアウト（寸法とグリッド規格を担保する下絵）をレンダリングし、その深度マップをControlNet Depth（推奨ウェイト0.6～0.8）またはCannyエッジ検出へ入力して、商用利用が完全自由なFlux.1 schnell（Apache 2.0）＋自作または権利確認済みLoRAでアートスタイルを統一する。さらに、単一画像からの3D生成で必ず発生する「背面の幻覚」を防ぐため、ICCV 2025発表のプラグイン型多視点生成アダプタMV-Adapter（ComfyUI対応、SDXL等で768解像度の多視点整合画像を生成）を用いて正面・背面・左右の一貫したターンアラウンド画像を作成してから3Dモデルへ投入することで、無駄な3Dリトライ回数を大幅に圧縮できる。

テクスチャ面でゲームエンジン実装時の品質を決定づけるのがディライティング（陰影除去）である。入力画像や生成アルベドに指向性シャドウやスペキュラハイライトが焼き付いていると、UE5のLumenやUnityの動的ライティング下で「二重の影」が発生して即座に破綻する。入力画像の段階でフラットライティングを徹底するのに加え、ComfyUI上のStableDelightノードや、Meshy（Meshy-6以降）のRemove Lightingトグルによるディライティング＋PBR出力（既存メッシュへの多視点適用にはMeshy N1を併用）、あるいは既存UVを維持したまま5種の決定論的PBRマップをUSDへ書き出す`Marsoを使い分けるのが実用的である。なお、Ubisoft La ForgeがSIGGRAPH Asia 2025で公開したPBR推定モデルCHORD（ComfyUIノードあり）は高精度だが学術研究・非商用限定ライセンスであるため、商用ゲームパイプラインには組み込んではならない。タイリング可能な地形・建築マテリアルについてはAI生成に固執せず、CC0（パブリックドメイン）で最大8KのフォトスキャンPBRを無償提供するPolyHavenやAmbientCG（SBSAR対応）をBlenderアドオン経由で併用する方が法的にも品質的にもコスパが高い。

トリアージ型リトポロジー＆UV自動化と「AIサルベージ」の境界線

Meshy社の技術検証記事でも明言されている通り、現行のAI自動リトポロジーは「数秒・低コストで汚い三角ポリゴンを規定面数へクリーンアップする」のは得意だが、「肩・肘・目・口の変形に合わせたエッジループを設計する」ことはできない。実際、Epic Gamesコミュニティで共有されたAAA制作スタジオのストレステストでも、Tripo・Meshy・Hunyuan・Hi3Dの生出力はいずれも目や口周りの構造的エッジフローが欠落しており、大規模な手動クリーンアップなしにはUE5マネキンやMetaHumanスケルトンへリギング不能であると結論づけられている。

したがって、最もコスパの高い運用はアセットの役割に応じて後処理コストをゼロ～手動へ厳密に振り分ける「3段階トリアージ」である。



ここで個人・小規模スタジオが押さえるべき隠れた超高コスパツールが2つある。第1に、2026年7月リリースのInstaLOD 2026-07である。高密度な三角メッシュから自動でオールクアッドを再構築する新機能「Adaptive Quad Remesher」に加え、フォルダ単位で大量アセットを一括結合・最適化・UV展開・ベイクできるCLIパイプラインコマンド（convertFolderMerge等）を備えるが、年間売上または総資金が10万ドル未満（約1,600万円未満）の個人・企業はクレジット表記のみでフルアクセス版が完全無料（商用利用可）となっている。第2に、SIGGRAPH Asia 2025でオープンソース公開されたPartUVである。従来のxatlasやBlenderの自動UV展開はAI生成メッシュ（TRELLIS出力など）に対してUVアイランドが数百片に粉砕されがちだったが、PartUVは学習済みパーツ特徴場（PartField）と幾何的展開を再帰的に統合し、意味的なパーツ単位で断片化の少ないクリーンなUVチャートを生成する（論文のH100＋Xeon評価環境では1メッシュ数秒～数十秒）。Python API（bpyまたはUVPackmaster連携）でヘッドレス実行できるため、ComfyUI→InstaLOD／Blender→PartUV→Cyclesベイクを全自動化できる。

非人型対応オートリギングと低コスト・モーション生成

キャラクター実装の最大ボトルネックであったリギングとモーションも、2025～2026年のOSS群により劇的に低コスト化した。VAST（Tripo開発元）と清華大学がSIGGRAPH 2025で発表しMITライセンスで公開したUniRigは、ポイントクラウドから自己回帰Transformerでスケルトン階層を予測し、Bone-Point Cross Attentionで頂点スキンウェイトを算出する統合フレームワークである。従来のMixamo系自動リガーが人型（二足歩行）に限定されていたのに対し、UniRigは8GB以上のCUDA GPUで人型・四足動物・鳥類・異形モンスター・無機物まで自動リギングでき、さらにVRoidデータセット由来のスプリングボーン（髪や布の揺れもの）への最適化も行われている。また、VAST公開のOSSパーツ分割モデルHoloPart（見えない内部面まで補完するアモーダル分割）と組み合わせれば、メカや装甲パーツを分離した状態でのクリーンなリグ構築が可能になる。ただしUniRigが出力するのはあくまで「デフォームボーン（変形用骨格）」でありアニメーター向けのIK/FKコントロールリグではないため、ヒーローキャラではBlenderでのウェイト修正とリグ制御追加を前提に組み込む必要がある。

モーション制作では、240～600）を導入しなくても実戦水準のワークフローが組める。プロトタイプや大量のNPCモーションには、Tencentが2025年12月末にオープンソース公開した10億パラメータのテキスト→3DモーションモデルHY-Motion 1.0（DiT＋Flow Matching、SMPL-H骨格出力→Blender/Unity向けFBX変換可）が有力な選択肢となる。なお、HY-Motion 1.0の具体的な商用条件・地域制限の有無については今回参照した公開技術記事からは詳細が確認できなかったため、Tencent系モデル特有のコミュニティライセンス条項（地域除外やMAU上限等）がないか導入前に公式リポジトリのライセンス全文を必ず確認されたい。より繊細な演技が必要な場合や法的リスクを避けたい場合は、無料～月額$9～10の単眼動画AIモーキャプ（Rokoko Vision、DeepMotion、QuickMagic）でスマートフォン映像からベース動作を抽出し、物理ベースAIアシストツールCascadeur（2026.1～2026.3、無償デスクトップ版あり）へ読み込むパイプラインが極めて高いコスパを発揮する。CascadeurのAutoPosing・AutoPhysicsおよび2026.1版で追加されたUnreal Engine Live Link・ルートモーション機能で重心・慣性・接地を物理補正すれば、AIモーキャプ特有の「足滑り・フワフワ感」を抑え、アクションゲームに耐える手触りへ短時間で仕上げられる。

2026年最先端の生産性ブースト：MCPによるエディタ自動化と3DGSハイブリッド背景

3Dゲーム開発の総工数において、単体アセットのモデリング以上に時間を奪うのが「レベルへの配置、コリジョン・マテリアル設定、UI組み込み、動作確認」という反復的な統合工程である。2026年、この領域で最大のブレイクスルーとなったのがMCP（Model Context Protocol）によるゲームエンジンおよびDCCツールのエージェント操作と、実写空間を瞬時に背景化する3D Gaussian Splatting（3DGS）の実用化である。

LLM×MCPの「実務で効く領域」と明確な限界・セキュリティ対策

2026年6月にリリースされたUnreal Engine 5.8ではEpic Games公式のUnreal MCPが組み込まれ、同時に公開されたPCG Primitives対応の新「Cityサンプル」において、LLM（Claude等）がPCG（Procedural Content Generation）グラフを「空間言語」として操作し、道路・建築・森林を完全に編集可能なプロシージャル都市として生成するワークフローが実証された。さらに2026年8月の「ゲームメーカーズスクランブル2026」におけるEpic Games Japan・湊和久氏の技術講演（4Gamer報道）では、MCPとUE内Python APIを組み合わせた実践例として、（1）モックアップからの本番レベルUMG（UI）自動構築と画面クリックによる自律動作確認、（2）アニメーションの足接地フレームをPythonでボーン座標解析してサウンド通知（AnimNotify）を自動埋め込みする処理、（3）Niagara VFXシステムのバッチ構築と外部パラメータ公開、（4）Automation Testを用いた自動プレイテストが実戦レベルに達していることが報告された。一方で、UMGアニメーション構築や最新軽量エミッタの直接操作など未対応領域も明確に存在するため、プロジェクト固有のC++/Pythonラッパー（ツールセット）と「スキルアセット（エディタの正しい操作指針）」を資産として整備する設計が鍵となる。

UnityおよびBlender側でもエコシステムが成熟している。Unity Technologiesは旧エディタ内蔵MCPを非推奨とし、2026年に無料のUnity CLI内蔵MCPモード（Unity 6.0 LTS以降）へ移行したほか、コミュニティ標準としてCoplayDev製unity-mcp（MIT、15,618スター）がUnity 2021.3～6系で広く稼働している。Blenderでも2026年4月にBlender Lab公式MCPコネクタ（v1.0.0、GPL-3.0）が公開され、コミュニティ版mcp-for-blender（32,987スター）と並びBlender Python API全体を自然言語からバッチ操作可能となった。

ここで陥ってはならない罠は、「MCPに3Dアートを作らせようとする」ことである。Unity MCPやBlender MCPはカプセルの組み合わせによる仮組みは作れても、有機的な造形やテクスチャペイント・UV展開は行えない。正しい分業ループは、「（1）ComfyUI／外部3D生成APIでアセットを生産 → （2）プロジェクトのAssets/へ格納 → （3）MCPエージェントに配置・LOD／コリジョン設定・C#／Blueprint記述・コンソールエラー自動修正・自動プレイテストのスクリーンショット検証を任せる」という3ステップである。また運用上の重要注意点として、2026年初頭にOX Securityが実施した実証実験（タイポスクワッティング攻撃テスト）で主要MCPレジストリ11件中9件が認証情報窃取ペイロードを無審査公開した事例や、2026年7月時点で未解決とされたツール記述経由のプロンプトインジェクション脆弱性に対するNSA／CISAの公式ガイダンス発出が報告されている。加えてツール群を無制限に有効化するとLLMのコンテキストウィンドウを浪費して精度が落ちるため、公式・監査済みリポジトリのみを導入し、不要なツールグループを無効化する最小権限運用を徹底しなければならない。

3D Gaussian Splatting（3DGS）のハイブリッド背景実装とメッシュ変換

屋外背景・廃墟・森林・動物など、ポリゴンで再現すると膨大な制作費がかかる（あるいは「ブロッコリー化」して破綻する）フォトリアルな環境アセットにおいて、スマートフォン動画から100FPS超のリアルタイム描画を実現し得る3DGSは強力なコスパ手段となる。2026年にはKhronos GroupによるglTF拡張KHR_gaussian_splattingおよびOpenUSD 26.03でのスキーマ対応が正式承認されたが、2026年9月時点でUnityおよびUE 5.8のエンジン本体にはネイティブ描画機能がなく、プラグイン導入が前提となる。

3DGSをゲームに組み込む際の構造的障壁は「当たり判定（コリジョン）が存在しない」「撮影時の照明が焼き付いており動的ライト・影が効かない」「半透明粒子の毎フレームソート負荷」の3点である。2026年の実戦では以下の2つのアプローチでこれを突破している。

1. プロキシメッシュ併用（ハイブリッド3DGS）：UE5向けのLCC Plugin（UE 5.4～5.8対応）や国内・空き家総合研究所の買い切り型3D Gaussians Plugin（Fab販売、UE 5.3～5.7対応、2026年5月v2.0でマスク描画・影対応。ただし日本語パス不可・マスク時はディザ発生）、Volinga Pro版などを用い、スプラットと形状を合わせた無テクスチャの軽量プロキシメッシュ（Hidden in Game＋Cast Hidden Shadow＋簡易コリジョン設定）を重ねる手法である。LCC Pluginではプロキシメッシュの法線を参照して3DGSを動的リライティングでき、カメラ周囲のチャンク単位コリジョン読み込み（AIナビメッシュ使用時はレベル全体ロード設定）でキャラクター歩行と遮蔽を両立する。UnityではMIT無料のUnityGaussianSplatting（RTX 3080 Tiで約610万粒子を6.8ms描画、1粒あたり約48バイトの追加GPUメモリ消費、動的照明・MSAA非対応）または半透明メッシュ前後関係・VR／MSAAに強いgsplat-unity（Gamma色空間前提のためHDRP非対応）が主力となる。

2. 3DGS-to-Mesh抽出（メッシュ変換）：物理破壊やアニメーション、通常シェーダー統合が必要なプロップは3DGSからメッシュへ変換する。ローカルOSSではMILo（Mesh-In-the-Loop、学習済みSDFからのメッシュ抽出＋Blenderアドオン連携でスプラットとメッシュを連動アニメーション可能）や2DGS＋SuGaRパイプラインが有力であり、商用ツールではKIRI Engine 4.2（2026年4月変換強化）や、国内IZUTSUYAが2026年8月にベータ公開したGPU不要のブラウザ完結型3DGS Mesh Converter（形状忠実な「計算変換」と4方向レンダリングから細部補完する「高精細AI変換」を選択可能、上限500MB・GLB/STL/OBJ出力・無料枠あり）が実用域に入っている。

商用ゲームの法務地雷原とSteam市場ROI：コスパを最大化する開示・権利戦略

どれほど生成単価を数円まで下げても、リリース直前にライセンス違反で差し替えを強いられたり、ストアの開示ラベルによる売上機会の損失を招いてはトータルの投資対効果はマイナスに転落する。2026年のゲーム業界では「技術的に作れるか」よりも「法務・市場リスクを踏まえてどこに使うか」が勝敗を分けている。

商用ゲーム開発で絶対踏んではいけないライセンス地雷マトリクス

オープンソースや無料プランの多くには、見落としやすい商用利用制限が埋め込まれている。特にグローバル配信（Steam／コンソール等）を行う場合の権利チェックリストを以下に示す。



Steam AI開示ルール改定（2026年1月）と「AIペナルティ」の定量分析

プラットフォーム側のルールと開発者・プレイヤー感情の乖離は2026年に一段と鮮明になった。2026年3月のGDC「State of the Game Industry」調査（プロ開発者2,300名超）では、業務で生成AIを使う回答者が36%（ゲームスタジオ所属は30%、パブリッシャー・マーケ等は58%）に上る一方、生成AIが業界に「悪影響を与えている」と答えた割合は2024年の18%→2025年の30%→2026年の52%へと急増し、特にビジュアル・テクニカルアート職では64%が否定的な見解を示した。

一方、Valveは2026年1月16～17日にSteamのAI開示ポリシーを大幅に明確化し、「開発の裏側で使うツール（コード補完、デバッグ、手描きで描き直すアイデア出し用コンセプトアート等）」は開示不要とする一方、「プレイヤーが実際に目・耳・テキストとして消費する事前生成／ライブ生成コンテンツ（ゲーム内アート・3D・テクスチャ・音声・翻訳・AI生成の実装コード、さらにストアページやプロモーション用カプセルアートを含む）」は引き続き開示必須と線引きした。Epic GamesのTim Sweeney CEOがSteamのAIラベルを批判しEpic Games Storeではラベルを課さない方針を貫く中、SteamDBの2026年実測データは開示ラベルを取り巻く厳しい市場分布を映し出している。

もっとも、この分布の解釈には因果の切り分けが必要である。レビュー0件層でAI開示率が56%に達している背景には、BCGのゲーム業界レポートが「gameslop（低品質AI量産作）」の氾濫として警鐘を鳴らした通り、そもそも企画力や完成度の低いタイトルがAIを使って大量投入されているという自己選択バイアスも強く働いている。一方で、別の開発者向け分析メディアの推計（集計時期により2026年新作の開示率は30.8%～40.75%と幅がある）でも、AI開示タイトルは新作全体の約3分の1を占めながら売上シェアは10～27%に留まり、レビューや売上の悪化はプレイヤーが最も厳しく視線を向けるビジュアルアセット（特にカプセルアートや主要キャラクター）に集中すると分析されている。さらに法的側面でも、米国著作権局（USCO）の2025年3月ガイダンスは「純粋なAI生成物は著作権登録の対象外であり、保護を受けるには人間の創作的寄与が必須」という基準を確定させている。

したがって、3Dゲーム開発で真のコスパ（投入コストに対する売上・資産価値の最大化）を叩き出すための資源配分ルールは次の3点に集約される。

1. 開示不要・無リスク層へAIを100%投入する：MCPによるレベルアセンブリ・PCG・UI実装・自動テスト、ヘッドレスリトポ／UV／LOD生成、手作業で再構築するための3Dブロックアウト・下絵、Cascadeurによる物理モーション補正など、Valveの2026年1月改定で開示対象外（あるいはプレイヤー不可視のツール処理）となる工程で最大の工数削減を稼ぐ。

2. 「見えるAI」は背景プロップ＋人間による統一シェーダー仕上げに限定する：AI生成した環境小物も、そのまま並べるのではなく統一カラーパレット・カスタムトゥーン／PBRシェーダー・人間によるウェザリング調整を通すことで「AI量産品臭」を消し、ストアのカプセルアートと主人公・看板モンスターだけは必ず人間の手で仕上げる。

3. 改変履歴の監査証跡（プロヴェナンス）を必ず保存する：ゲーム内アセットにAIを使用した場合、オリジナルのAI出力ファイル・使用ツール・Blender等での人間によるリトポ／ペイント改変履歴をリポジトリに並置して保管し、開示文面には「どの工程にAIを使い、どこを人間が編集・審査したか」を誠実かつ具体的に明記する。これにより著作権保護の立証根拠と炎上耐性の双方を確保できる。

規模別・推奨スタック構成ブループリント

最後に、開発体制・予算・セキュリティ要件の異なる3つのフェーズ別に、2026年12月時点で最も投資対効果の高い実践スタックを整理する。



2026年末の3Dゲーム制作におけるコスト競争力は、もはや「どの単体生成AIが優れているか」を追うことではなく、商業的にクリーンなネイティブ3D基盤・停止時コストを抑えたクラウドGPU・無料枠を含むヘッドレス最適化ツール・そしてエディタMCPを1本の再現可能なパイプラインへ接続する技術アーキテクチャ設計力によって決まる。浮いた数百～数千時間のアセット制作工数を、AIが決して代替できない「独自のゲームメカニクス、操作の手触り、一貫したアートディレクション」へ再投資することこそが、AI時代における最もリターンの高い3Dゲーム開発戦略である。




レポートに使用されているソース
  Best AI 3D Model Generators for Games — Tripo, Meshy, Rodin

  AI 3Dエージェント比較2026：Meshy vs Tripo vs Rodin vs Hi3D

  Trellis 2 vs Hunyuan 3D: Complete Comparison (2026 Benchmarks)

  AI 3D Models: Hunyuan3D, TRELLIS 2, Tripo, Meshy | SupaVoxel

  Hunyuan3D 2.1 vs TRELLIS.2 vs TripoSR (2026)

  State of AI 3D Generation 2026 - Market, Models, Open Source

  The Best AI Auto-Rigging and Animation Tools for Game Characters

  AI 3Dジェネレーターの自動リトポロジーはどれほど優秀か？修正

  2026年の3Dゲームアセット向けベストAIツール比較 - Meshy

  UE5統合のためのAI生成3Dメッシュ修正（Tripo/Meshy/Hunyuan

  AI Generated PBR Textures: Complete Guide to Neural 3D Materials

  How to Make PBR Textures with AI (2026 Guide) | Meshy

  AI PBR texture generator for 3D models | Marso Studio

  7 Best PBR Texture Generators in 2026 (Free, AI & Pro) - Tripo AI

  【3D AI】スケッチ1枚からゲーム用3Dキャラを作ってみた

  ゲーミングPCはゲーム以外に何ができる？AI・MCPでBlender・UE

  Unreal Engine Gaussian Splatting Game Built in Under 2 Hours

  3DGSをUnity・UE5で使う方法｜プラグイン比較とメッシュ化

  今こそ知りたい3D Gaussian Splatting ―― 基礎解説からUnity

  3D Gaussian Splatting in Blender & Unreal Engine 5 (2026)

  Gaussian splatting: a complete student guide to 3D capture in 2026

  VAST-AI-Research/UniRig: [SIGGRAPH 2025] One Model to Rig

  「Tripo」のVastが自動リギング技術「UniRig」をオープンソースで

  リギングを自動化できるAIツール「UniRig」がオープンソース化

  UniRig: open-source AI auto-rigging explained - Vi3W

  AIポーズ補助や物理演算に特化した3Dアニメーションツール

  PartUV: Part-Based UV Unwrapping of 3D Meshes - arXiv

  [SIGGRAPH ASIA 2025] Code for PartUV: Part-Based UV ... - GitHub

  GDC 2026 ゲーム業界の現状レポート、レイオフや生成AIなどの

  GDC 2026 AI Takeaways: What Indie Developers Need to Know

  RunPod vs Vast.ai 2026｜料金比較と選び方 - PromptQuorum

  Steam AI Disclosure 2026: What to Declare and What It Costs

  Steam AI Policy: What Every Game Developer Needs to Know

  Generative AI in Game Development 2026: Data, Steam Rules, Risks

  I tested the Trellis.2 8GB 1-click installer. 1024^2 voxel detail on an

  TRELLIS.2: Production-Ready 3D Assets in 3 Seconds | CodeSOTA

  3D 生成モデルの新時代：TRELLIS.2 ｜daka | Microsoft | AI - note

  I optimized Trellis.2 for 8GB GPUs at 1024^2 detail. 1-click A1111

  TRELLIS.2 is out — what's new (O-Voxel, better geometry, PBR

  shulkyn-dev/3d-model-remesher: Automated LOD generator and

  Quad Remesher for Blender: Automated Retopology Guide

  InstaLOD 2026-07リリース！自動クアッドリメッシュ機能と大規模

  Blender Retopology with AI: Reduce Polygons, Keep the Detail

  [Explanation] LLM Agents Evolve with MCP in UE5.8｜Yoshi_it - note

  AI エージェントでワールドを構築する：Unreal Engine

  City サンプルが PCG および Unreal MCP ワークフローを活用して

  UE5.8のMCPをフル活用！LLMでUnreal Engineのゲーム開発を加速

  MCP対応前からUnreal Engineを自力で操れていたLLMエージェントは

  3DGSデータをブラウザだけでメッシュ化できるWebサービス

  GitHub - Anttwo/MILo: [SIGGRAPH Asia 2025 - GitHub

  What you can deliver from a Gaussian splat - ARGO

  3Dガウシアン・スプラッティングをメッシュ化するWebサービスの

  [Eurographics 2026] 2D-SuGaR: Surface-Aware Gaussian Splatting

  Ubisoft、画像からPBRマテリアルを生成するAIモデル「CHORD」を

  テンセント、オープンソースのモーション生成モデル「HY-Motion

  【HY-Motion 1.0】Tencentのテキストだけで3Dモーション生成が

  GitHub - Tencent-Hunyuan/HY-Motion-1.0: HY-Motion model for 3D

  HY-Motion（Hunyuan）で3DアニメーションAI生成：FBX出力

  AI 3D Model Tools for Game Assets: Animation Workflows 2026

  AI Generated Assets for Games: A Practical Guide - Nilo

  Updates & Changelog - 3D AI Studio

  Stable Diffusion商用利用とライセンス｜法人活用ガイド【2026】

  ComfyUI-StableDelight-weiweiliang - Floyo

  Game Assets: Consistency with ControlNet Canny — FLUX.1 [dev] API

  Stable Diffusion vs Leonardo AI for Game Art (2026) - N-hance School

  Anti-Patterns Reference - GitHub

  RTX 5090が値下がり、世界価格4％下落｜日本の価格とBTOの買い

  ローカルAI画像生成のおすすめBTO構成2026｜VRAM 16GBを基準

  prices up to 41% higher than Amazon US — RTX 5060 Ti sees the

  EpicのCEO「AI使用はゲーム制作の基本工程になる。明示ラベルは

  Video Gaming Report 2026: The Next Era of Growth | BCG

  Over 40% of 2026 releases reveal the use of AI - WN Hub

  Still mad at Valve for Steam's AI disclosures, Epic Games boss

  MV-Adapter: Multi-view Consistent Image Generation Made Easy

  MV-Adapter: Multi-view Consistent Image Generation Made Easy

  Using A Single Image Generate Multi-View Better Than Some 3D AI?

  Game Dev MCP Guide - Happy Manic

  Unity MCP: Official vs Community Servers and Setup (2026)

  AI Game Development Workflow (2026): Unity Production Guide

  Best MCP Servers for Game Development in 2026 (Godot, Unity

  6 Critical Challenges Facing the MCP in 2026 | by Matt Mochalkin

  Best Motion Capture Software 2026 - mimem.ai

  Free AI Motion Capture & Free Mocap Tools (2026, Tested)

  Motion Capture Suit Price vs AI Mocap for Solo Devs (2026) - Viggle AI

  SimFoundry/THIRD_PARTY_NOTICES.md at main - GitHub

  【Claude Code × TRELLIS.2】画像→3D生成のローカル起動をAIに

  Trellis.2 and Pixal3D Are Now Native in ComfyUI

  Pixal3D + TRELLIS.2 in ComfyUI

  オープン3D生成AIモデル「Trellis.2」と「Pixal3D」をネイティブ統合

  Trellis.2 and Pixal3D Are Now Native in ComfyUI - Reddit

  1行のプロンプトから3Dモデルを生成 ～Maker Faire Tokyoで動い




参照されたものの使用されなかったソース
  Best AI 3D Model Generators (2026): Tested vs $6.99 Pay-Per-Model

  Tripo vs Meshy vs Rodin Pricing (2026): AI 3D Generator Costs

  AI 3D Generator Pricing: Meshy vs Tripo vs Hitem3D vs Rodin (2026)

  Best AI 3D Model Generators in 2026: What a Credit Really Buys

  【2026年10月最新】3Dモデル生成AIおすすめ5選｜Tripo・Meshy

  2026年版、私たちがテスト・比較した最高のAI 3Dモデル生成ツール

  2026年向けゲーム開発のための最適なAIモデル生成ツール

  Rodin・Meshy・Tripo・Trellisの精度と特徴とは？｜One More Vision

  Best Open Source 3D Model Generation APIs in 2026 - Pixazo

  Hunyuan 3D 2.0: Tencent's Open-Source 3D Model - SupaVoxel

  Best Free Image-to-3D Model in 2026: TripoSR vs Hunyuan3D vs

  ModelTC/Hunyuan3D-2.1-platform: From Images to High-Fidelity 3D

  Strips as Tokens: Artist Mesh Generation with Native UV Segmentation

  Meshy T2: Fast Native Mesh Generation with Flow Matching - arXiv

  Automatic Retopology Using the Quad Remesher in CC5.2 - YouTube

  Meshy vs Hunyuan3D: Best AI 3D Model Generator in 2026

  【サクッと解説 #11】Tripo / Meshy：画像1枚から一瞬で3Dモデル

  3Dモデル生成AI「Hunyuan3D 3.0」リリース！ 精度3倍、36億

  AI Retopology: Clean Quad Meshes in About a Minute

  【2026年版】3Dモデラー必見！AIで高速自動生成する3Dモデル

  AI 3Dモデル生成｜Meshy・Tripo・Hunyuan3D - CGメソッド

  Generate Textures for 3D Models - Triverse AI

  AI PBR texture and material generator - Atlas Studio

  UltraTex: Aligning Physical Knowledge for High-Fidelity PBR

  AI Texture Generators for Three.js: Tools, PBR Maps and Export

  Cascadeur | 物理法則 リアルな動き 3Dアニメーション - ユニポス

  Hunyuan3D 2.0 and 2.1 in ComfyUI: Image to 3D Mesh Workflows

  Hunyuan3D 2.1 ComfyUI Workflow | Professional 3D Asset Creation

  【3D生成AI】ComfyUI+Trellisを使ってみた【RTX5060Ti 16GB】

  ComfyUI 3D Model Generator (Microsoft TRELLIS 2)

  HY 3D 2.1 Workflow - Comfy

  Is TRELLIS2 Sharp and Hunyuan3D 2.1 Smooth? Verifying ... - note

  TRELLIS2 Tends to Show Lines, Hunyuan3D 2.1 Blends Surfaces

  Trellis2 vs Hunyuan 3D: Best AI 3D Mesh Generator in ... - YouTube

  Official ComfyUI Cloud API Integration for Trellis 2 & Hunyuan3D 2.0

  UE5-MCP: AI-Powered Game Level Creation in Unreal Engine

  Is it possible to create a game with this level of graphical quality

  Top 8 Claude Skills for 3D Modeling, Game Dev, and Shader ... - Snyk

  MCP経由で３Dデザインの作成方法をおしえて - note

  Ureanl-Blender-MCP by tahooki - Glama

  UE5-MCP：AIによるゲーム開発革命 - BlenderとUnreal Engine 5の

  Blender、Unreal Engine、Unity、Godot、Robloxとローカルモデル

  MCP-First Development: Building AI-Ready Applications in 2025

  Built A Playable 3D Platformer In 72 Hours With UE 5.8 MCP And 3D

  3DGaussianSplatting Unreal Engineを使って動画から3DGSの生成

  Unreal Engine 5 plugin for 3D Gaussian Splatting (3DGS ... - GitHub

  3D Gaussian Splatting Release Timeline｜npaka - note

  3D Gaussian Splatting Guide (2026): Tools, Viewers & Costs - Utsubo

  3D Gaussian Splats in Unreal Engine 5 Is Insane — and It's Free

  One Model to Rig Them All: Diverse Skeleton Rigging with Unirig

  VAST-AI/UniRig - Hugging Face

  小ネタ：Tripo 開発企業の自動リギング AI・UniRig を試してみる

  Modly extension for UniRig workspace processing, automatic

  UniRig — Modly extension | Process for AI 3D generation

  多様な3Dリギングを自動化する「UniRig」発表

  AI支援によるキーフレームアニメーションソフトウェアで - Cascadeur

  Best AI Animation Generators for 3D Characters in 2026 ... - Cinevva

  Cascadeur - the easiest way to animate AI-assisted keyframe

  QuickMagic vs Rokoko vs Cascadeur (2026): Best Free Video Mocap

  アニメキャラクター向けAIアニメーションツールおすすめ(2026年版)

  2026年に試したい無料・有料のAI 3Dアニメーション生成ツール10選

  Best AI Motion Capture Tools for Character Animation - Neolemon

  Best AI Animation Software for 3D Character Work (2026)

  25 AI Animation Tools Ranked for Game Studios in 2026 - GamineAI

  GDC 2026 State of the Game Industry Reveals Impact of Layoffs

  GDC 2026に合わせ、Adobe、Autodesk、SideFXが制作事例や

  GDC 2026: From Prompt to Game-Ready 3D Assets with Autodesk

  I analyzed 3 years of GDC reports on generative AI in game dev

  Google unveils new AI game dev tool called Pillowfort

  GDC2026で実感したAI時代のゲーム開発と現地参加でしか得られ

  Game companies harness power of AI - Chinadaily.com.cn

  GDCの調査によれば一部を除くゲーム業界全体での生成AIの印象は

  RunPod vs Vast.AI: GPU Cloud Price and Reliability Comparison

  Runpod vs Vast.ai GPU & LLM API Pricing 2026 - ComputePrices

  RunPod vs Vast.ai: GPU Cloud Pricing Compared - Flopper.io

  米国で広がる「個人向けGPU従量課金レンタル」市場の全体像と

  GPU Cloud Comparison: Vast.ai vs. Runpod vs. Modal (2026)

  Runpod vs Vast.ai - GPU Cloud Pricing Comparison - GPUs.io

  GPU Cloud Pricing Comparison: Runpod vs Vast.ai (2026) | Spheron

  Self-Hosted AI Costs: GPU Rates & API Break-Even - AI Pricing Guru

  GPU Cloud Pricing | Per-Second H100, A100, RTX | Runpod

  Valve has 'significantly' rewritten Steam's rules for how developers

  Why Are Games Hiding Their Blatant AI Usage If They Think It's

  Steam AI Disclosure Gets Clarification for AI in Dev Tools

  A Letter from the Game Director | Suzerain Stories: The Neutral Lens

  One Image In, 3D Out Free Open Source: I Ran TRELLIS.2 - Medium

  最新(2025年12月時点)の3D生成技術 TRELLIS.2 をちょっとだけ調べた

  camenduru/TRELLIS.2-4B - Hugging Face

  TRELLIS.2: Native and Compact Structured Latents for 3D Generation

  MeshAnything V2: Artist-Created Mesh Generation with ... - 3D人

  アーティストが手でモデリングしたかのように3Dメッシュを再構築

  GitHub - LiBinZyu/remesher-daemon: Automatic retopology perfectly

  How to Retopologies Any 3D Model in Blender - YouTube

  The BEST Blender Auto-Retopology (Quad-Remesher) - YouTube

  Blender Re_topology with One Click now | Quad Remesher 1.2

  The BEST Blender Auto-Retopology (Quad-Remesher) - YouTube

  Ep.2 Mesh Optimization (Retopology) - From AI to Game-ready

  Unreal Engine 生成AI | ChatGPT 等 | UE5攻略リンク

  Unreal Engine向けベストAI PCGプラグイン（2026年） - Ludus AI

  Agentic PCG: Procedural Content Generation via Tool-using LLMs

  ゲーム開発のためのローカルLLM：2026年に実際に機能するもの

  AutoUE: Automated Generation of 3D Games in Unreal Engine via

  MILo: Mesh-In-the-Loop Gaussian Splatting for Detailed and

  GS-2M: Material-aware Gaussian Splatting for High-fidelity Mesh

  High-Fidelity Mesh Reconstruction and Texturing from 3D ... - WSCG

  2D-SuGaR: Surface-Aware Gaussian Splatting for Geometrically

  MeshSplatting: Differentiable Rendering with Opaque Meshes

  クラウドGPU料金比較【2026年】6社を月30時間で計算 - CGメソッド

  【2026年版】画像から3Dモデル生成AI 5種を徹底比較：Idol Max

  TensorFare ブログ | GPU クラウド料金分析

  Chord: Chain of Rendering Decomposition for PBR Material ... - 3D人

  HY-Motion 1.0 - Tencentがテキストから人体骨格ベースの3D ... - 3D人

  テンセントが大注目！10億パラメータのテキストから3Dアクション

  Tencent HY-Motion 1.0が登場！スモールビジネスの商品紹介動画を

  HY-Motionに関する記事一覧 - 3D人

  HY-Motion 1.0: Scaling Flow Matching Models for Text-To-Motion

  Tencent Released Tencent HY-Motion 1.0: A Billion-Parameter Text

  AI 3D workflows for game studios - Atlas Studio

  The Complete AI 3D Workflow for Indie Game Devs (2026) - YouTube

  High-Fidelity and Efficient Industry-Grade 3D Head Generation - arXiv

  NeurIPS 2026 Papers

  CVPR 2026 Highlighted Papers

  Awesome AI for 3D modeling & Robotics - Zhiyang (Frank) Dou

  AI-Driven Image Generation: Algorithms, Architectures, Quality

  ComfyUI Nodes Info

  awesome-comfyui/README.md at main - GitHub

  Flux model anime game character multi-view - RunningHub AI

  生成AIをGoogle Colabで簡単に 【FLUX.1-dev + ControlNet + LoRA

  パッケージカタログ — AI Game DevアプリとCLI

  ゲーム開発者のための3Dモデル生成AI・キャプチャ大全

  AI model directory — run any model in a NodeTool workflow (2026)

  VideoFrom3D: 3D Scene Video Generation via Complementary

  As someone who is already able to do 3d modelling, texturing

  Daily Papers - Hugging Face

  Nanite 対 伝統的なLOD: UE5向け詳細パフォーマンス・ブレイク

  【UE5.5】Nanite、Lumen、VSMの概要についてまとめる

  Testing Nanite Performance on Mid-Range Hardware

  Nanite and AI-generated models: what works - Vi3W

  Game-Ready 3D Models: Requirements, Creation, and Export

  What Makes an AI-Generated 3D Model Game-Ready? - Meshy AI

  ゲームで使える3Dモデルを作る」時代へ｜Novaludia - note

  TOPIC 10｜Unreal Engineで活用する[2/2]｜3D都市モデル内を

  Seed3D 2.0 — AI 3D Model Generator from Any Image

  【2026年最新】12種類の画像→3D生成AIを同条件比較（Seed3D

  Seed3D 2.0 API Pricing: From $0.40/model | Yir

  Seed3D 2.0: Advancing High-Fidelity Simulation-Ready 3D Content

  Seed3D 2.0 Released: Higher Precision and Greater Usability

  Seed3D 2.0 - ByteDance Seed

  Will there be a black-friday this year? NVIDIA RTX 5060 Ti 16 GB

  ローカルAI向けGPU購入ガイド：616ドル（約9.8万円）のRTX 3060

  RTX4060～5090・5060Ti【Stable Diffusion・ComfyUI・LoRA対応】

  日本のNvidia GPU価格が41%上昇、ただし比較には限界も - remio AI

  NVIDIA RTX 5060 Ti 16 GB Price Hikes Put Entry-Level GPU Above

  AIハードウェアはいつ買うべきか｜クラウドAIとローカルLLMの天秤

  【2026年12月】グラボの価格推移で値下がり時期をチェック！

  Epic Games Shifts to AI-First Game Development Model - Emergent

  Epic's Pivot to AI-Driven Game Development Is Somehow Much

  Tim Sweeney says Epic Games Store is open to devs using

  Labeling Games That Were Made With AI 'Makes No Sense' - PCMag

  Epic Games CEO Says AI Disclosure 'Makes No Sense for Game

  MV-Adapter: Multi-View Consistent Image Generation Made Easy

  Awesome ComfyUI Custom Nodes - GitHub

  Best ComfyUI Extensions and Nodes Directory - RunComfy

  What Unity MCP 1.5.0 Changed for AI Game Dev - 2026 - GamineAI

  2026 Unity Game Development Report: Dev Insights and Trends

  [Now is the Time in the AI Era to Re-challenge Game Development

  How I Use AI in My Solo Game Dev Workflow - YouTube

  Stop Building AI Features Like This — MCP Changes the Game

  QuickMagic料金 — クリエイター向けAI Mocapプラン

  AIモーションキャプチャのチュートリアルと制作ワークフロー

  Best AI Motion Capture Tools: 2026 Comparison - QuickMagic

  AI Motion Capture Tools That Let You Animate Characters Without

  2026: What is the State of AI Utilization in the Gaming Industry? - note

  Nintendo clarifies its stance on generative AI, says it has not had any

  任天堂「生成AIに関連して日本政府に働きかけをしている事実はない

  Nintendo president says generative AI can be used in 'creative ways'

  Nintendo Denies Lobbying Japanese Government Over AI, Will

  Nintendo wants Japanese government to limit generative AI use in

  Nintendo refutes claims it had "any contact" with the Japanese

  Nintendo president shuts down use of AI for future video games

  Nintendo Denies Reports Of Lobbying Japanese Government About

  ローカル3D生成の覇権交代？Hunyuan3Dを諦めてMicrosoftの ... - Qiita

  Hunyuan3D-2.1 vs TRELLIS.2 (2026) - Image to 3D Model Generator

  Hunyuan 3D vs TRELLIS 2: Which Image-to-3D Model Wins?

  Trellis 2 is already getting dethroned by other open source 3D

  hunyuan-3d/v3.1/part vs TRELLIS.2-4B — comparison, examples

  microsoft/TRELLIS-image-large · non-commercial?? - Hugging Face

  The Real Cost Savings of AI in Indie Game Production in 2026

  TRELLIS.2 in ComfyUI: Image to 3D Models With PBR Textures

  Testing Native ComfyUI Support for Trellis.2 and Pixel3D - YouTube

  Measuring TRELLIS.2 on ComfyUI 0.35 — Image to 3D via Colab

  TRELLIS.2 в ComfyUI: 3D-модели из изображения с PBR

  Testing Native ComfyUI Support for Trellis.2 and Pixel3D - YouTube

  visualbruno/ComfyUI-Trellis2: ComfyUI Wrapper for Microsoft Trellis.2

  Issue #22 · microsoft/TRELLIS.2 - GitHub

  Trellis 2は2026年に他のオープンソース3Dジェネレーターにすでに

  AI - Trellis.2｜oputo.com - note

  Roughly 60h of work six months ago vs a one-shot today - Reddit

  料金とクレジット - Tripo AI




処理

## エクスポートに含まれていたリンク（重複除去）

- <https://ai-game.dev/blog/best-ai-3d-model-generators-for-games>
- <https://www.meshy.ai/ja/blog/best-ai-3d-agent>
- <https://trellis2.app/blog/trellis-2-vs-hunyuan-3d>
- <https://supavoxel.com/models>
- <https://triposr.org/blog/hunyuan3d-vs-trellis>
- <https://www.3daistudio.com/state-of-ai-3d-generation-2026>
- <https://ludo.ai/compare/best-ai-auto-rigging-tools>
- <https://www.meshy.ai/ja/topics/ai-3d-basics/how-good-is-ai-automatic-retopology>
- <https://www.meshy.ai/ja/blog/best-ai-tools-for-3d-game-assets>
- <https://dev.epicgames.com/community/learning/tutorials/YD1mO/unreal-engine-fortnite-ue5-ai-3d-tripo-meshy-hunyuan-hitem-midjourney-nanobanana-maya-blender-ue5>
- <https://normalmap.ai/learn/ai-generated-pbr-textures/>
- <https://www.meshy.ai/tutorials/pbr-texturing-with-meshy>
- <https://marso.app/features/generate-pbr-textures>
- <https://www.tripo3d.ai/blog/7-best-pbr-texture-generators-in-2026-free-ai-pro>
- <https://hibari-ai.com/techblog/sketch_to_3D>
- <https://corespec-pc.com/column_gaming_pc_beyond_gaming_ai_mcp.html>
- <https://www.xgrids.com/jp/blogs/tech-insights/gaussian-splatting-unreal-engine-game>
- <https://aipicasso.co.jp/posts/3dgs-unity-unreal>
- <https://cgworld.jp/special-feature/2509-3d-gaussian-splatting.html>
- <https://triposplat.com/blog/3d-gaussian-splatting-unreal-engine-5-blender-2026>
- <https://medium.com/@Jamesroha/gaussian-splatting-a-complete-student-guide-to-3d-capture-in-2026-1195a6265870>
- <https://github.com/VAST-AI-Research/UniRig>
- <https://cgworld.jp/flashnews/01-202505-UniRig.html>
- <https://gamemakers.jp/article/2025_04_22_100056/>
- <https://vi3w.in/guides/unirig-ai-rigging>
- <https://gamemakers.jp/article/2026_11_28_152184/>
- <https://arxiv.org/html/2511.16659v2>
- <https://github.com/EricWang12/PartUV>
- <https://igda.jp/2026/03/21/16481/>
- <https://www.strayspark.studio/blog/gdc-2026-ai-takeaways-indie-developers>
- <https://www.promptquorum.com/ja/prompt-bites/runpod-vs-vastai-pricing>
- <https://gamedevaihub.com/steam-ai-disclosure-guide/>
- <https://legalmoveslawfirm.com/steam-ai-policy/>
- <https://wallawallastudio.com/article/generative-ai-in-game-development-2026/>
- <https://www.reddit.com/r/LocalLLM/comments/1su7mdv/i_tested_the_trellis2_8gb_1click_installer_10242/>
- <https://www.codesota.com/news/trellis-2-3d-generation>
- <https://note.com/daka1/n/n08e7fccac9e2>
- <https://www.reddit.com/r/LocalLLM/comments/1st4xsp/i_optimized_trellis2_for_8gb_gpus_at_10242_detail/>
- <https://www.reddit.com/r/TopologyAI/comments/1ppcp96/trellis2_is_out_whats_new_ovoxel_better_geometry/>
- <https://github.com/shulkyn-dev/3d-model-remesher>
- <https://superrendersfarm.com/article/quad-remesher-blender-retopology>
- <https://modelinghappy.com/archives/69385>
- <https://3d-agent.com/blender-ai/retopology>
- <https://note.com/natty_toucan386/n/nc7097bb94e34?hl=en>
- <https://dev.epicgames.com/community/learning/tutorials/RewMB/ai-unreal-engine>
- <https://www.unrealengine.com/learning/city-sample-gets-a-major-update-with-pcg-and-unreal-mcp-workflows?lang=ja>
- <https://www.docswell.com/s/gamemakers/KJWV23-GameMakersScramble2026_ArchivesC2>
- <https://www.4gamer.net/games/210/G021013/20260907003/>
- <https://prtimes.jp/main/html/rd/p/000000041.000138121.html>
- <https://github.com/Anttwo/MILo>
- <https://ar-go.co/blog/gaussian-splatting-deliverables/>
- <https://www.moguravr.com/3dgs-mesh-converter-beta/>
- <https://github.com/Divyam10/2D-SuGaR>
- <https://gamemakers.jp/article/2025_12_12_126125/>
- <https://cgworld.jp/flashnews/01-202601-HY-Motion.html>
- <https://weel.co.jp/media/tech/hy-motion-1-0/>
- <https://github.com/Tencent-Hunyuan/HY-Motion-1.0>
- <https://it-araiguma.com/hy-motion-3d-character-animation-ai-generation-guide/>
- <https://v2fun.ai/blog/ai-3d-model-tools-game-assets-animation-workflows-2026>
- <https://nilo.io/articles/ai-generated-assets-for-games>
- <https://www.3daistudio.com/Updates>
- <https://uravation.com/media/stable-diffusion-business-guide-2026/>
- <https://www.floyo.ai/all-comfyui-nodes/comfyui-stabledelight-weiweiliang-wtechartist>
- <https://runware.ai/docs/models/flux-1-dev/guides/game-assets-canny>
- <https://nhance-school.com/tools/compare/stable-diffusion-vs-leonardo-ai>
- <https://github.com/seaworld008/Commonly-used-high-value-skills/blob/main/openclaw-skills/clay/references/anti-patterns.md>
- <https://corespec-pc.com/column_rtx5090_price_decline_202612.html>
- <https://techotakulab.com/local-ai-image-bto-pc-2026/>
- <https://www.tomshardware.com/pc-components/gpus/nvidia-gpu-prices-spike-in-japan-prices-up-to-41-percent-higher-than-amazon-us-rtx-5060-ti-sees-the-biggest-increase-among-the-rtx-50-series-stack>
- <https://ledge.ai/articles/epic_ceo_ai_tag_unnecessary_steam_disclosure_debate>
- <https://www.bcg.com/publications/2025/video-gaming-report-2026-next-era-of-growth>
- <https://wnhub.io/news/Generative_AI/item-52747>
- <https://www.gamesradar.com/games/still-mad-at-valve-for-steams-ai-disclosures-epic-games-boss-criticizes-forcing-developers-to-write-a-political-statement-to-be-used-against-them-by-the-hate-mob/>
- <https://huanngzh.github.io/MV-Adapter-Page/>
- <https://arxiv.org/html/2412.03632v1>
- <https://www.youtube.com/watch?v=gd6r4DvBQBw>
- <https://happymanic.com/gamedev/mcp/>
- <https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/unity-mcp>
- <https://www.eshannaithani.com/blogs/unity-ai-dev-workflow-guide>
- <https://sprixen.com/blog/best-mcp-servers-for-game-development-2026>
- <https://medium.com/@MattLeads/6-critical-challenges-facing-the-mcp-in-2026-06258e914402>
- <https://www.mimem.ai/guides/best-mocap-software>
- <https://aimocapfree.com/>
- <https://viggle.ai/blog/motion-capture-suit-price-vs-ai-mocap>
- <https://github.com/NVlabs/SimFoundry/blob/main/THIRD_PARTY_NOTICES.md>
- <https://note.com/yasu_shiina/n/n48ecf236c173>
- <https://blog.comfy.org/p/trellis2-and-pixal3d-are-now-native>
- <https://comfy.org/pixal3d-trellis2/>
- <https://cginterest.com/2026/09/02/comfyui%E3%80%81%E3%82%AA%E3%83%BC%E3%83%97%E3%83%B33d%E7%94%9F%E6%88%90ai%E3%83%A2%E3%83%87%E3%83%AB%E3%80%8Ctrellis-2%E3%80%8D%E3%81%A8%E3%80%8Cpixal3d%E3%80%8D%E3%82%92%E3%83%8D%E3%82%A4%E3%83%86/>
- <https://www.reddit.com/r/comfyui/comments/1w3zl8w/trellis2_and_pixal3d_are_now_native_in_comfyui/>
- <https://forest.watch.impress.co.jp/docs/serial/aistream/2142308.html>
- <https://image3d.io/best-ai-3d-model-generators/>
- <https://picoberry.ai/ai-3d-generator-pricing-comparison>
- <https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/ai-3d-generator-pricing-compared>
- <https://hokai.io/guides/best-ai-3d-model-generators-2026>
- <https://grape-piyo.com/3d-model-ai-generator-2026/>
- <https://www.rapiddirect.com/ja/blog/best-8-ai-3d-model-generators/>
- <https://triverse.ai/ja/blog/best-ai-3d-model-generators-for-game-dev>
- <https://note.com/onemorevision/n/n9db79f5cc0aa>
- <https://www.pixazo.ai/blog/best-open-source-3d-model-generation-apis>
- <https://supavoxel.com/models/hunyuan-3d-2-0>
- <https://triposr.org/blog/free-image-to-3d>
- <https://github.com/ModelTC/Hunyuan3D-2.1-platform>
- <https://arxiv.org/html/2604.09132v1>
- <https://arxiv.org/html/2607.28675v1>
- <https://www.youtube.com/watch?v=zYKX8AvYCOs>
- <https://www.meshy.ai/compare/meshy-vs-hunyuan3d>
- <https://note.com/papatomo50/n/n441152c62d80>
- <https://cgworld.jp/flashnews/01-202509-Hunyuan3D-30.html>
- <https://www.meshy.ai/features/ai-retopology>
- <https://ai-best-search.com/articles/ai-3d-modeling-tools-comparison>
- <https://cg-method.com/ai/ai-3d-model-generator-comparison/>
- <https://triverse.ai/features/ai-texturing>
- <https://atlas.design/workflows/ai-pbr-material-generator>
- <https://huggingface.co/papers/2611.24941>
- <https://threejsresources.com/blog/ai-texture-generators-for-three-js>
- <https://www.unipos.net/products/cascadeur/>
- <https://docs.comfy.org/tutorials/3d/hunyuan3D-2>
- <https://www.runcomfy.com/comfyui-workflows/hunyuan3d-2-1-comfyui-workflow-professional-3d-asset-creation>
- <https://klala-lab.net/localai-comfyui-trellis1/>
- <https://trellis2.app/blog/comfyui-3d-model-generator-microsoft>
- <https://comfy.org/hub/workflows/hy-3d-2-1-bf82f1e42e83/>
- <https://note.com/snapreplica/n/nd05e15c5c779?hl=en>
- <https://note.com/snapreplica/n/nb5908deb2449?hl=en>
- <https://www.youtube.com/watch?v=kmM47ANn6VU>
- <https://github.com/Comfy-Org/ComfyUI/discussions/12869>
- <https://mcpmarket.com/server/ue5>
- <https://www.reddit.com/r/aigamedev/comments/1yh3c9q/is_it_possible_to_create_a_game_with_this_level/>
- <https://snyk.io/articles/top-claude-skills-3d-modeling-game-dev-shader-programming/>
- <https://note.com/legit_wasp1988/n/n858255327865>
- <https://glama.ai/mcp/servers/tahooki/unreal-blender-mcp>
- <https://zenn.dev/yuichi_ai/articles/3a36c26b4a153c>
- <https://unsloth.ai/docs/jp/ji-chu/mcp/mcp-engines>
- <https://medium.com/@vrknetha/the-mcp-first-revolution-why-your-next-application-should-start-with-a-model-context-protocol-9b3d1e973e42>
- <https://www.reddit.com/r/TopologyAI/comments/1untdhp/built_a_playable_3d_platformer_in_72_hours_with/>
- <https://www.cadcenter.co.jp/article/cclab/cclabno23/>
- <https://github.com/xgrids/LCC-3DGS-Unreal-Plugin>
- <https://note.com/npaka/n/n6ea0d74245c5?hl=en>
- <https://www.utsubo.com/blog/gaussian-splatting-guide>
- <https://www.youtube.com/watch?v=cjfsxL-s31Y>
- <https://zjp-shadow.github.io/works/UniRig/>
- <https://huggingface.co/VAST-AI/UniRig>
- <https://zenn.dev/vlntr_telco_rd/articles/6ac4810ad35647>
- <https://github.com/DrHepa/UniRig-workspace_extension_modly>
- <https://modly3d.app/extensions/unirig>
- <https://polygonote.com/2025_0422_26400/>
- <https://cascadeur.com/jp/>
- <https://app.cinevva.com/guides/ai-animation-generators-3d>
- <https://cascadeur.com/>
- <https://www.youtube.com/watch?v=XbBB-MyhNI4>
- <https://creatify.ai/ja/blog/best-ai-animation-tools-for-fictional-characters>
- <https://www.kimi.ai/ja/resources/free-ai-3d-animation-tools>
- <https://www.neolemon.com/blog/best-ai-motion-capture-tools-for-character-animation/>
- <https://viggle.ai/blog/best-ai-animation-software-3d-character-work>
- <https://gamineai.com/blog/25-ai-animation-tools-ranked-game-studios-2026>
- <https://gdconf.com/article/gdc-2026-state-of-the-game-industry-reveals-impact-of-layoffs-generative-ai-and-more/>
- <https://cgworld.jp/flashnews/2603-gdc.html>
- <https://blogs.autodesk.com/media-and-entertainment/2026/02/23/gdc-2026-autodesk-flow-studio-for-games-workshop/>
- <https://www.reddit.com/r/gamedev/comments/1rpeeta/i_analyzed_3_years_of_gdc_reports_on_generative/>
- <https://www.gamedeveloper.com/pc/google-unveils-another-experimental-ai-game-dev-tool-called-pillowfort>
- <https://engineering.dena.com/blog/2026/06/gdc-report/>
- <https://global.chinadaily.com.cn/a/202603/16/WS69b77955a310d6866eb3e0a4.html>
- <https://morikatron.ai/2026/02/gdc2026_report/>
- <https://deploybase.ai/articles/runpod-vs-vastai>
- <https://computeprices.com/compare/runpod-vs-vast>
- <https://flopper.io/providers/compare/runpod-vs-vast-ai>
- <https://zenn.dev/kakuremi/articles/gpu-rental-market-us-japan-2026>
- <https://vast.ai/article/gpu-cloud-comparison-vast-ai-vs-runpod-vs-modal>
- <https://gpus.io/en/providers/compare/runpod-vs-vast-ai>
- <https://www.spheron.network/blog/gpu-cloud-pricing-comparison-runpod-vs-vastai-2026/>
- <https://www.aipricing.guru/self-hosted-ai-model-costs/>
- <https://www.runpod.io/pricing>
- <https://store.steampowered.com/news/group/42342144/view/207861706114730529>
- <https://aftermath.site/ai-disclosure-policy-steam-pc-games/>
- <https://www.techpowerup.com/345302/steam-ai-disclosure-gets-clarification-for-ai-in-dev-tools>
- <https://store.steampowered.com/news/app/1207650/view/699909037811042629>
- <https://medium.com/@ammanakhtar8/one-image-in-3d-out-free-open-source-i-ran-trellis-2-3f7f5ed8e96c>
- <https://qiita.com/matumu20/items/f2230f97788a07e0c9b8>
- <https://huggingface.co/camenduru/TRELLIS.2-4B>
- <https://microsoft.github.io/TRELLIS.2/>
- <https://3dnchu.com/archives/meshanything-v2/>
- <https://3dnchu.com/archives/meshanything/>
- <https://github.com/LiBinZyu/remesher-daemon>
- <https://www.youtube.com/watch?v=cyOa_3hL9-8>
- <https://www.youtube.com/watch?v=D1XiJCfO9qg&vl=ja>
- <https://www.youtube.com/watch?v=RIrQBNnOxWU>
- <https://www.youtube.com/watch?v=D1XiJCfO9qg>
- <https://www.youtube.com/watch?v=-5zAPGdYjts&vl=ja>
- <https://ue5study.com/unrealengine-generative-ai-chatgpt/>
- <https://ludusengine.com/ja/blog/best-ai-pcg-plugin-unreal-engine>
- <https://zehua-jiang.github.io/AgenticPCG/>
- <https://ai-game.dev/ja/blog/local-llm-for-game-development>
- <https://arxiv.org/html/2603.07106v2>
- <https://www.researchgate.net/publication/398336481_MILo_Mesh-In-the-Loop_Gaussian_Splatting_for_Detailed_and_Efficient_Surface_Reconstruction>
- <https://arxiv.org/html/2509.22276v2>
- <https://arxiv.org/html/2605.00569v1>
- <https://openaccess.thecvf.com/content/CVPR2026/papers/Held_MeshSplatting_Differentiable_Rendering_with_Opaque_Meshes_CVPR_2026_paper.pdf>
- <https://cg-method.com/ai/cloud-gpu-price-comparison/>
- <https://qiita.com/czmilo/items/c3da0648aeb973651b05>
- <https://tensorfare.com/blog?lang=ja>
- <https://3dnchu.com/archives/chord-ubisoft/>
- <https://3dnchu.com/archives/tencent-hy-motion-1-0/>
- <https://news.aibase.com/ja/news/24167>
- <https://ai-wave.jp/2025/12/31/hy-motion-1-0-3d-animation-guide/>
- <https://3dnchu.com/archives/tag/hy-motion/>
- <https://yuxinwen.info/publication/2025-12-hymotion-1.0/>
- <https://www.marktechpost.com/2025/12/31/tencent-released-tencent-hy-motion-1-0-a-billion-parameter-text-to-motion-model-built-on-the-diffusion-transformer-dit-architecture-and-flow-matching/>
- <https://atlas.design/workflows>
- <https://www.youtube.com/watch?v=mmpLXA-xzrQ>
- <https://arxiv.org/html/2605.14594v1>
- <https://neurips.cc/virtual/2026/papers.html>
- <https://cvpr.thecvf.com/virtual/2026/events/Highlights2026>
- <https://frank-zy-dou.github.io/awesome-ai-3d-modeling-robotics/>
- <https://www.mdpi.com/2079-9292/15/13/2891>
- <https://ltdrdata.github.io/>
- <https://github.com/ComfyUI-Workflow/awesome-comfyui/blob/main/README.md>
- <https://www.runninghub.ai/post/1846137936013049857>
- <https://zenn.dev/asap/articles/e4c199cecf1836>
- <https://ai-game.dev/ja/docs/wiki/app/packages-catalog>
- <https://goodlucknetlife.com/3d-model-ai-encyclopedia/>
- <https://nodetool.ai/models>
- <https://arxiv.org/html/2509.17985v1>
- <https://www.reddit.com/r/StableDiffusion/comments/1l8n1p3/as_someone_who_is_already_able_to_do_3d_modelling/>
- <https://huggingface.co/papers?q=Live2D%20models>
- <https://dev.epicgames.com/community/learning/tutorials/9Y3B/unreal-engine-nanite-lod-ue5>
- <https://elekibear.com/post/20250504_01_ue_nanite_optimize>
- <https://crdg.jp/studio-tech-1/en/2025/05/29/3438/>
- <https://vi3w.in/guides/nanite-ai-generated-models>
- <https://threedium.io/3d-model/game-ready>
- <https://www.meshy.ai/topics/ai-3d-basics/what-makes-an-ai-model-game-ready>
- <https://note.com/novaludia/n/n276f54845be9>
- <https://www.mlit.go.jp/plateau/learning/tpc10-2/>
- <https://www.seed3dai.com/seed3d-2>
- <https://zenn.dev/keyroad/articles/a1ce741b737d71>
- <https://yir.ai/models/seed3d-2>
- <https://seed.bytedance.com/zh/public_papers/seed3d-2-0-advancing-high-fidelity-simulation-ready-3d-content-generation>
- <https://seed.bytedance.com/en/blog/seed3d-2-0-released-higher-precision-and-greater-usability>
- <https://seed.bytedance.com/seed3d_2_0>
- <https://www.reddit.com/r/LocalLLaMA/comments/1x6gf0y/will_there_be_a_blackfriday_this_year_nvidia_rtx/>
- <https://finance.biggo.jp/news/7f18c344-e6ee-4ed8-b6d0-616146b74f1b>
- <https://sakasaai.com/nvidiagpu-abo/>
- <https://www.remio.ai/ja/post/nvidia-gpu-prices-in-japan-spike-41-but-the-comparison-has-limits-ja>
- <https://www.techpowerup.com/353735/nvidia-rtx-5060-ti-16-gb-price-hikes-put-entry-level-gpu-above-usd-1-200-in-japan>
- <https://ai-hardware-zukan.com/ai-gpu-pc-when-to-buy-2026/>
- <https://macha795.com/gpu-price-list/>
- <https://emergent.sh/news/epic-games-shifts-ai-first-game-development>
- <https://www.pushsquare.com/news/2026/10/epics-pivot-to-ai-driven-game-development-is-somehow-much-worse-than-you-may-realise>
- <https://www.gamedeveloper.com/business/tim-sweeney-says-epic-games-store-is-open-to-devs-using-generative-ai>
- <https://www.pcmag.com/news/epic-games-ceo-game-stores-tagging-titles-for-ai-use-is-pointless>
- <https://insider-gaming.com/epic-games-ceo-says-ai-disclosure-makes-no-sense-for-game-stores/>
- <https://www.openaccess.thecvf.com/content/ICCV2025/papers/Huang_MV-Adapter_Multi-View_Consistent_Image_Generation_Made_Easy_ICCV_2025_paper.pdf>
- <https://github.com/ComfyUI-Workflow/awesome-comfyui>
- <https://www.runcomfy.com/comfyui-nodes>
- <https://gamineai.com/blog/what-unity-mcp-1-5-0-changed-for-ai-game-dev-2026>
- <https://unity.com/resources/gaming-report>
- <https://note.com/gentle_hawk873/n/n97f0e303d17c?hl=en>
- <https://www.youtube.com/watch?v=Yr7k6QQJvcc>
- <https://dev.to/mridudixit15/stop-building-ai-features-like-this-mcp-changes-the-game-4j9e>
- <https://www.quickmagic.ai/jp/Pricing>
- <https://www.quickmagic.ai/jp/Learning/>
- <https://www.quickmagic.ai/jp/Learning/getting-started/Best-AI-Motion-Capture-Tools-Comparison>
- <https://gachoki.com/ai-powered-motion-capture/>
- <https://note.com/commodvs/n/n057a4277578a?hl=en>
- <https://nintendowire.com/news/2025/10/06/nintendo-clarifies-its-stance-on-generative-ai-says-it-has-not-had-any-contact-with-japanese-government-over-its-usage/>
- <https://www.famitsu.com/article/202510/54512>
- <https://www.gamedeveloper.com/business/nintendo-president-says-generative-ai-can-be-used-in-creative-ways->
- <https://www.nintendolife.com/news/2025/10/nintendo-denies-lobbying-japanese-government-over-ai-will-take-necessary-actions-over-ip-rights>
- <https://www.notebookcheck.net/Nintendo-wants-Japanese-government-to-limit-generative-AI-use-in-game-development.1131796.0.html>
- <https://www.gamesindustry.biz/nintendo-refutes-claims-it-had-any-contact-with-the-japanese-government-to-lobby-against-genai>
- <https://www.arabnews.jp/en/features/nintendo-president-shuts-down-use-of-ai-for-future-video-games-125974>
- <https://nintendosoup.com/nintendo-denies-reports-of-lobbying-japanese-government-about-generative-ai/>
- <https://qiita.com/roripika/items/85c6e71fe1d0b7ccda1e>
- <https://image3d.io/compare/hunyuan3d-2-1-vs-trellis-2-2026/>
- <https://supavoxel.com/compare/hunyuan3d-vs-trellis-2>
- <https://www.reddit.com/r/StableDiffusion/comments/1q3ijwo/trellis_2_is_already_getting_dethroned_by_other/>
- <https://www.aimodels.fyi/models/compare/hunyuan-3d-v31-part-fal-ai-vs-trellis.2-4b-microsoft>
- <https://huggingface.co/microsoft/TRELLIS-image-large/discussions/20>
- <https://chuangyouweilai.games/news/real-cost-savings-ai-indie-game-x6g28>
- <https://docs.comfy.org/tutorials/3d/trellis2>
- <https://www.youtube.com/watch?v=FVv-KeQYcKI&vl=ja>
- <https://yosuke4061.com/new_toppage/briefings/brief149_en/>
- <https://docs.comfy.org/ru/tutorials/3d/trellis2>
- <https://www.youtube.com/watch?v=FVv-KeQYcKI>
- <https://github.com/visualbruno/ComfyUI-Trellis2>
- <https://github.com/microsoft/TRELLIS.2/issues/22>
- <https://www.reddit.com/r/StableDiffusion/comments/1q3ijwo/trellis_2_is_already_getting_dethroned_by_other/?tl=ja>
- <https://note.com/oputocom/n/n87b29c7142a0>
- <https://www.reddit.com/r/aigamedev/comments/1xg7mny/roughly_60h_of_work_six_months_ago_vs_a_oneshot/>
- <https://www.tripo3d.ai/ja/product-doc/studio/getting-started/pricing-credits>
