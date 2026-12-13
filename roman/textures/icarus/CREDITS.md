# イカロスステージの質感のクレジット

`textures/icarus/` の画像は、オービタル用イカロスステージ（`js/dest/icarus_stage.js`）が、単体イカロスの質感 7 種と差し替えて使う。
すべて CC0（パブリックドメイン相当、表示義務なし）。ユーザーが各サイトから Color 画像（2048×2048）を取得し、Google ドライブ（My Drive/orbital-icarus-textures）経由で受け取った。

| ファイル | 使う場所（シェーダの名前） | サイト | 素材 | ライセンス |
|---|---|---|---|---|
| ivy.webp | 壁のツタ（uIvy） | Poly Haven | Leafy Grass（leafy_grass）https://polyhaven.com/a/leafy_grass | CC0 |
| moss.webp | 屋上・壁のコケ（uMoss） | ambientCG | Moss 002（Moss002）https://ambientcg.com/view?id=Moss002 | CC0 |
| stone.webp | 浮島・岩・遺構の石（uStone） | Poly Haven | Cracked Concrete（cracked_concrete）https://polyhaven.com/a/cracked_concrete | CC0 |
| facade.webp | 建物の外壁（uFacade） | ambientCG | Facade 018 A（Facade018A）https://ambientcg.com/view?id=Facade018A | CC0 |
| roof.webp | 屋上（uRoof） | Poly Haven | Roof 07（roof_07）https://polyhaven.com/a/roof_07 | CC0 |
| soil.webp | 浮島の土（uSoil） | ambientCG | Ground 109（Ground109）https://ambientcg.com/view?id=Ground109 | CC0 |
| soil2.webp | 浮島の土・濃い方（uSoil2） | Poly Haven | Mud Forest（mud_forest）https://polyhaven.com/a/mud_forest | CC0 |

## 手を加えたところ
- 色：各画像の明るさと色味の平均・ばらつきを、単体イカロスの元の質感（256 画素前後）に合わせた（Lab 色空間で合わせ、ばらつきの倍率は 0.35〜2.0 に制限）。
- facade：元の画像には明るい（灯りが点いたように見える）窓が 10 か所あり、廃墟に合わないので、同じ列の暗い窓の区画で置き換えた。
- ivy と facade は代用品。ツタと廃墟の外壁にぴったりの素材が両サイトになかったため、ivy は落ち葉まじりの草地、facade は窓が並ぶ古いれんがの外壁を使っている。
- 大きさ：`pc/` は 2048 画素（webp 品質 80）、`sp/` はスマホ用に 512 画素（同 82）。PC の画質「高」だけが `pc/` を読む。
- 凹凸（法線）画像は使っていない（シェーダの変更が要るため見送り）。
