# 素材と使用条件

**外部の画像・写真・3Dモデルは使っていません。** 石・目地・漆喰・空・建物は、すべてこの制作で書いた計算式から作った自作です。写真素材は候補にも入れていないため、CC0素材の混入もありません。
生成元：`tools/layout.py`（石の割り付け、乱数の種 7 と 21）、`tools/bake.c`（マップ）、`src/rig.js`（試験台）。

| ソフト | 版 | 使用条件 | 原典 |
|---|---|---|---|
| three.js（HTMLに同梱） | 0.187.0 | MIT。著作権表示を残す | https://registry.npmjs.org/three/-/three-0.187.0.tgz （integrity は package-lock.json） |
| esbuild（組み立てだけ） | 0.28.2 | MIT | https://registry.npmjs.org/esbuild/-/esbuild-0.28.2.tgz |
| playwright-core（検証だけ） | package-lock.json 参照 | Apache-2.0 | https://www.npmjs.com/package/playwright-core |

材質は three.js の標準シェーダーに差し込む形で、反射計算の本体は three.js のものです。

## three.js の使用許諾（原文）
```
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## SHA-256
```
91f62ace54a4051bb75d5d2b48b3761df01aa5189a0cfe406622569c0501ba4d  assets/detail.webp
e3e0ad5cd6b658a683909efa91a53bea1717425e44706062cc64e669f98332f2  assets/flags.layout.json
1ac9e0368093ec25bf5cb03ef8a5b034de2bf9dbb88d4f93253aaf11d82426d0  assets/flags_alb.webp
255ca21ae6689380451ff33e0b514964819d5ee7c426b5042d9e3e42d0aba072  assets/flags_h.webp
d97e6e5fe87f7b9bd678a23e06aea67f3c5be4dd4f6d3950093bf9a29e689ee5  assets/flags_nx.webp
c164610ad9a815e8faaf3bf52bec4873da8c46aefb162bd34138dfb7b488624e  assets/flags_nz.webp
c69bf04aa7d57bb17226c7765fabb56f3b4d53fdcf9f4210291afc3c89af4b31  assets/flags_r.webp
3041ec4488ad45e7069e47704bf188504eb8f7ee57a9891b669f3ff0301a6403  assets/plaster.webp
a30ac90b1b1a6d7acfef08ad78e209d4aeb5e26e9c3f9a420eb7b2d17a7281ad  assets/setts.layout.json
39c9287b144a22d55fe1053ca3462775741023ec58cea5e0b3a867a0ad5c75e1  assets/setts_alb.webp
c09665e1012f7158bb63b73e8f8002fe456653e160340c771c805d581b1418b4  assets/setts_h.webp
4aa2807bb30c77167b4c732603aed53bcba9be15787d5ccec35040e2e7483669  assets/setts_nx.webp
4c8ac82ff261067f3590c9f5b415c0df7e2c1842356d86500074c5fdafbc1b90  assets/setts_nz.webp
14af60662ef77a3a2e0f5d74465f30ffc21310c69a3ee01eafa29ea5072ed505  assets/setts_r.webp
1136247db1caf83c82c9e0e9ebf3eb1275ec7db3db0f8068a3a808c8ced0211b  out/wetstone.html
104f56145899722094556490d787aae0617cc2fc3382f31df02d724ea1aee341  node_modules/three/build/three.module.js
613e370f76638fdef83926642bf256dc9615684922de1ce1f63a8583e5d78578  node_modules/three/build/three.core.js
```
