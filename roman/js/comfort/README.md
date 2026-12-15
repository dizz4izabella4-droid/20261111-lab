# ORBITAL 演出の強さ（Comfort）モジュール

架空のブラウザゲーム ORBITAL 向けに、画面演出の強さを「標準／ひかえめ／最小」または項目ごとに調整・保存する独立モジュールです。  
※本モジュールは表示・操作の調整用であり、医療用の機能ではありません。

## ファイル構成

| パス | 役割 |
|---|---|
| `roman/js/comfort/comfort_settings.js` | 設定値の保持・プリセット判定・端末保存（ES module、DOM不使用） |
| `roman/js/comfort/comfort_css.js` | `calmBlink` に連動して点滅アニメーションを止める CSS の適用 |
| `roman/js/comfort/comfort_panel.js` | 設定パネル UI（PC・スマホ対応、選択移動 API 付き） |
| `roman/js/comfort/README.md` | 本書（使い方・将来の接続点・未確認事項） |

依存はこのフォルダー内のみで完結し、外部ライブラリは使用しません。

## 対象と対象外

- **対象**：設定の保持と保存、設定パネル、点滅を止める CSS、接続の説明書。
- **対象外**：既存ファイルの変更、敵の攻撃の予告（画面の縁の赤）・被弾の向き・損傷の色など遊びに必要な知らせを弱めること、爆発やビーム本体の光・ブルーム、G で視界が暗くなる演出、降下や帰還の映像演出、音量、画質設定、パッド入力の読み取り。

## 使い方

```js
import { createComfortSettings } from './comfort/comfort_settings.js';
import { applyComfortCss } from './comfort/comfort_css.js';
import { createComfortPanel } from './comfort/comfort_panel.js';

// 1. 設定の作成（保存がなければ prefers-reduced-motion に応じて soft / standard）
const settings = createComfortSettings();

// 2. 点滅停止 CSS の適用
const disposeCss = applyComfortCss(settings);

// 3. 設定パネルの作成
const panel = createComfortPanel({
  settings,
  parent: document.body,
  onClose: () => {
    // 閉じたときの処理
  },
});

// 表示・非表示
panel.show();
panel.hide();

// 毎フレーム参照する倍率（オブジェクト生成・ストレージ読み出しなし）
const shakeScale = settings.scale('shake');

// 終了時の後片付け
panel.dispose();
disposeCss();
```

### 保存と失敗時の挙動

- 保存キーは `roman.comfort`、形式は `{"v":1,"values":{...8項目}}` です。
- 初期起動時に保存がない場合、自動では保存しません。
- 読み出し時に例外が発生した場合や JSON 破損・バージョン不一致の場合は初期値で動作します。一部項目のみ不正または欠損している場合は、その項目のみ初期値で補完します。
- 書き込み時に例外が発生した場合（容量不足・プライベート閲覧など）は画面内の値のみ更新し、パネル下部に「この端末には保存できません」と表示します。

## 将来の接続点（今回は未実装）

`dizz4izabella4-droid/20261111-lab` の `main`（`bd3405b`）で確認された接続予定箇所です。行番号は目安、`k(x)`＝`settings.scale(x)`。  
**倍率は、なめらかに追従させる値（damp）の目標側か、使う瞬間に掛けます。追従中の状態そのものに毎フレーム掛けないでください。**

| キー | 場所（`js/main.js` は行のみ） | 掛け方 |
|---|---|---|
| `shake` | 約1893 `shake.update(dt)` の直後 | 戻り値に `multiplyScalar(k('shake'))` |
| `shake` | `js/cockpit.js` 約183 `vib` | `vib` に掛ける（値の渡し方は組み込み時に決める） |
| `zoom` | 約1912〜1915 | 目標 fov の boost・qb・launch の加算分と、`ace.fovKick` に掛ける。形態・視点の基本値には掛けない |
| `flash` | 約2214 | `u.flashC.value` にコピーした後で掛ける |
| `speedLines` | 約2214 | `ace.speedK * k` |
| `noise` | 約2196・2204 | `S.glitch` を使う所で掛ける |
| `noise` | 約2198 `cockpit.screenFx` | `S.scrHit` に `max(k, 0.25)` を掛ける（当たった向きの知らせを残す）。`scrDmg` はそのまま |
| `blur` | 約2217 | damp の目標値に掛ける |
| `vibration` | `js/input.js` 約72 `rumble` | `k` が 0 なら何もせず `return`。他は strong・weak に掛ける。スマホ側の式は最低10ms鳴るので、0 の `return` が必要 |
| `calmBlink` | 起動時 | `applyComfortCss(settings)` |
| `calmBlink` | `js/radio.js` の `dropout` | `true` なら明滅を省く（音は任意） |
| 開くボタン | 一時停止画面 `#pause` とタイトル | `panel.show()`。一時停止が解けたら `hide()` |

## 未確認・質問

### 発注書記載の未確認・未決定事項
- ブラウザ・実機での動作と見た目は確認していません。
- 倍率の値は仮です。「最小」で手応えがなくなりすぎないかは、遊んで調整する必要があります。
- 降下・帰還の映像演出は本体の後で画面の値を上書きするため、10章の接続だけでは弱まりません。
- ほかにも点滅や強い光が残っている可能性があります（全部は洗い出していません）。
- パッドでの操作の合わせ方（`padnav.js`）は、組み込み時に決める必要があります。
- 重複の確認は `main` の `roman/` までです。他の枝と、リポジトリ外の発注書は未確認です。

### 実装上の確認事項
- **保存失敗状態の受け渡し方法**：9章の「保存の書き込みが例外→パネル下部に『この端末には保存できません』」を実現するため、`createComfortSettings` の戻り値に読み取り専用プロパティ `saveError`（boolean）を設け、`comfort_panel.js` から参照しています。別の受け渡し形式（イベントや別メソッドなど）の希望があればお知らせください。
- **`adjust(±1)` で組の行を切り替える際の端の挙動**：現在は `standard` ↔ `soft` ↔ `minimal` の端で止まる仕様にしています（`custom` の状態から `adjust(+1)` で `standard`、`adjust(-1)` で `minimal` に移動）。端でループさせる挙動をご希望の場合は調整可能です。
- **パネル用 `<style>` の ID**：7章の `cmf-style` と干渉しないよう、`comfort_panel.js` では `cmf-panel-style` を使用しています。
