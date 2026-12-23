# 拠点間の街道を自動でつなぐ（auto-road）

拠点（ノード）の「口」どうしを、地形・川・気候に合わせた道でつなぐ研究です。`index.html` を開くだけで歩けます（1枚完結、外部通信なし）。結果と採否は `report.html`。

白地図は**制作側の台帳**です（C-010）。プレイヤー向けの探索表示や進捗の保存は入れていません。

## 開き方

- `index.html`：3拠点と3本の道を歩く。「白地図」で、つなぐ・動かす・差し替える。
- `?q=lite` / `?q=std`：画質。`?mode=A|B|C`：素朴な自動／自動／自動＋見せ場。`?at=E3:0.5`：道 E3 の半分の地点から始める。

## コードの分担

| 場所 | 役目 | ほかの作品で使えるか |
|---|---|---|
| `src/gen/` | 台帳・経路・地形・配置の計算。three.js も画面も使わない | そのまま使える |
| `src/view/` | 描画、操作、白地図の画面 | 見本。作品の描画に置き換えてよい |
| `examples/world.json` | 接続定義の実例（保存形式 `camp-auto-road.v1`） | 形式の見本 |

```js
import { Ledger } from './src/gen/ledger.js';
const L = new Ledger({ seed, relief, rivers, lakes });
L.addNode(node);                    // { ok, errors, warnings }
L.connect({ id: 'E1', from: 'wheat.north', to: 'S1.sw', kind: 'road' });
                                    // { ok, verdict:'良|注意|不可', notes, suggest, metrics, pts, bridges, marks }
L.replace('S1', newStage);          // 仮区画を新作に入れ替える。失敗したら元のまま
L.save();                           // JSON 文字列
```

## 拠点の書き方

位置は拠点の中心からの距離（m）。`yaw` は口から**外へ出る向き**（0 で -z、左回りが正）。

```json
{ "id": "lake", "name": "針葉樹の湖畔",
  "x": 268, "z": 142, "y": 25, "yaw": 0,
  "r": 30, "ring": 40,
  "climate": { "T": 0.47, "M": 0.70, "K": 0.10 },
  "ports": [ { "id": "west", "name": "西口", "x": -29.6, "y": -0.4, "z": -5, "yaw": 1.4, "width": 2.0 } ],
  "inner": [ [[8, -0.6, 6, 1], [-6, 0, 2, 1.05], [-29.6, -0.4, -5, 1]] ] }
```

- `r` 敷地の半径。自動生成は中に入らない。`ring` 敷地の外の余白。ここで地形と植生をなじませる。
- `climate` は 0〜1。`T` 寒い→暖かい、`M` 乾く→湿る、`K` 自然→人の手が入った土地。
- `inner` 拠点の中の道の中心線 `[x, y, z, 半幅]`。
- 口は敷地の縁から6m以内、向きは外向き、道幅は0.8m超。外れると登録を断り、理由を返す。

## 道の種類

| kind | 勾配の上限 | 標準の道幅 | 橋の上限 |
|---|---|---|---|
| `road` 街道 | 10% | 2.4m | 16m |
| `lane` 草の道 | 13% | 1.7m | 12m |
| `trail` 山道 | 16% | 1.5m | 10m |

## 新作への差し替え

1. 仮区画（`slot: true`）を置いて、先に道をつないでおく。
2. 新作は、**仮区画と同じ口の id** を持たせる。原点と向きは自由（自動で重ねる）。
3. `L.replace('S1', stage)`。口のずれが 位置1.6m・向き0.22rad（約13度）・高さ0.45m・道幅0.9m より小さければ、今の口に吸着して道は1本も変わらない。
4. それより大きい口は、その道だけ引き直す。つなげなければ何も変えずに理由を返す。

気候は枠のものを引き継ぐ。新作の気候が周りと違えば警告だけ出す。

## 人の手直し

白地図で道をドラッグすると経由点、見せ場をドラッグすると移動になる。どちらも道の `overrides` に残るので、作り直しても消えない。

```json
"overrides": { "via": [[-120, 180]], "avoid": [[40, 90, 25]],
  "removeMarks": ["E1#1"], "moveMarks": { "E1#0": [1.5, -2] },
  "addMarks": [ { "kind": "cairn", "s": 120, "side": 1 } ] }
```

`via` 通る点、`avoid` なるべく避ける円（通りにくくする重みで、禁止ではない） `[x, z, 半径]`、`s` 道の始まりからの距離、`side` は 1 / -1 で道の左右。

## 作り直しと試験

```
npm i three@0.180.0 esbuild playwright-core     # 任意の場所。NM にその node_modules を渡す
NM=<node_modules> node tools/build.mjs          # index.html を作る
node tests/gen.mjs                              # 計算だけの試験。examples/world.json も書き出す
NM=<node_modules> node tests/walk.mjs walk      # 全区間の往復（walk | input | swap、末尾に lite で軽量）
```

乱数は種と道の id から決まる。計算式を変えたら `ledger.js` の `GEN` の版を上げる。同じ版なら、同じ定義から同じ道ができる。

## 素材

`assets/` は `fantasy-wheat-pilgrimage` から複製した。three.js は MIT（`THREE-LICENSE.txt`）。元の作品のファイルは変えていない。
