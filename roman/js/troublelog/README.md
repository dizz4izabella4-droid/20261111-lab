# ORBITAL「不具合の控え」（Trouble Log）

遊んでいる間のエラー・描画の長い停止・前回の異常終了を端末内（`localStorage`、鍵 `roman.troublelog`）に控え、文章としてコピーして開発担当へ渡せるようにする独立モジュールです。外部通信や既存本体の変更は行いません。

## ファイル構成

- `roman/js/troublelog/trouble_log.js` — 記録と端末内保存（ES module、import なし）
- `roman/js/troublelog/trouble_panel.js` — 表示とコピー用パネル（ES module、CSS を 1 回だけ自動挿入）
- `roman/js/troublelog/README.md` — 本説明書

## 使い方（単体での呼び出し例）

```js
import { createTroubleLog } from './troublelog/trouble_log.js';
import { createTroublePanel } from './troublelog/trouble_panel.js';

const tlog = createTroubleLog();
tlog.install();

// Canvas の WebGL コンテキスト喪失・復帰を監視（戻り値で解除）
const unwatchCanvas = tlog.watchCanvas(document.querySelector('#c'));

// 状況の記録（string / 有限の number / boolean / null のみ、最大20キー）
tlog.setContext({ mode: 'play', quality: 'high', fps: 60 });

// 足あとの記録（tag 最大32文字、message 最大300文字）
tlog.note('launch', '出撃準備完了');

// 毎フレーム呼び出し（停止検出と生存の印）
// tlog.frame(now);

// パネルの作成・表示
const panel = createTroublePanel({
  log: tlog,
  onClose: () => {
    // 閉じたときの後処理
  },
});
panel.show();

// 終了時
// unwatchCanvas();
// panel.dispose();
// tlog.dispose();
```

### 主な仕様

- **外部送信なし**：記録はすべて端末内のみ。コピー失敗時は `textarea` を全選択して手動コピーを案内します。
- **保存失敗時の継続**：`localStorage` が使えない・容量超過などの場合は以後の書き込みを止め、メモリ上で記録を続けます。パネルには「この端末には保存できません」を表示します。
- **消去の誤操作防止**：「消す」を 1 回押すと「もう一度押すと消す」に変わり、3 秒以内に 2 回目を押すと消去します。閉じると元に戻ります。
- **既存イベントへの非干渉**：`error` / `unhandledrejection` / `webglcontextlost` で `preventDefault()` は呼びません。パネル内の入力イベントのみ `stopPropagation()` で止め、`window` のキー監視は行いません。

## 将来の接続点（未実装）

`dizz4izabella4-droid/20261111-lab` の `main`（`bd3405b`）で確認された場所（行番号は目安）。今回の納品では既存本体へ組み込んでいません。

| すること | 場所 |
|---|---|
| `createTroubleLog().install()` | できるだけ早く。`js/main.js` の起動の先頭。読み込みより前のエラーは拾えないため、必要なら `index.html` で `main.js` より先に別の module を読む |
| `frame(now)` | `main.js` の `frame(now)` の先頭（約2009行） |
| `watchCanvas` | 画面の canvas `#c` |
| `setContext` | 画質（`quality.level`）、`S.mode`、行き先、`S.perf.fps` を、変わったとき・数秒ごと |
| `note` | 出撃準備（`setupLaunch`）、ワープや行き先への移動、ステージの開始、画質の切り替え、声の再生失敗 |
| 開くボタン | 一時停止画面 `#pause` とタイトル |
| パッド操作 | `js/padnav.js` の `PadNav` は、開いている画面の `button` を十字キーで選べ、Ⓑは「閉じる」を押す。`padMenus`（`main.js`）の対象にパネルの根を足す |

## 未確認・質問

### 発注書記載の未確認・未決定事項
- ブラウザ・実機での動作は確認していません。
- 端末が強制的に落ちる場合、直前の数秒の記録は残らないことがあります。同じゲームを 2 つのタブで開くと、控えが混ざります。
- 別ドメインから読む three.js の中の例外は、詳しい内容が取れないことがあります。
- 本体が `try` で握っている例外は、`note` を接続しない限り残りません。
- 開くボタンを一般の画面に出すか、開発者モードだけにするかは未決定です。
- 重複の確認は `main` の `roman/` までで、他の枝とリポジトリ外の発注書は未確認です。

### 実装にあたっての未確認・質問
1. **保存失敗フラグの受け渡し**：8章の「保存の読み書きが失敗した場合、パネルに『この端末には保存できません』を出す」を満たすため、`createTroubleLog()` の戻り値に読み取り専用プロパティ `storageFailed`（boolean）を設け、`trouble_panel.js` から参照しています。6章の API 表には明記がなかったため、このプロパティ名・受け渡し方法で問題ないか確認をお願いします。
2. **`storage: null` 指定時の扱い**：`createTroubleLog({ storage: null })` と明示的に保存なしを指定した場合は「保存失敗」ではなく意図的な無効化として `storageFailed = false` としています。`storage` 省略時に `localStorage` 自体が存在しない・例外が出る場合のみ `storageFailed = true` としていますが、意図どおりでしょうか。
3. **`padnav.js` との連携確認**：パネルの根要素には閉じている間 `hidden` クラスを付与し、ボタンはすべて `<button type="button">` としていますが、`padnav.js` 側の Ⓑ ボタン押下時にどのボタンを「閉じる」と判定するか（テキスト一致／クラス／末尾要素など）は実コード未参照のため未確認です。
4. **ブラウザ・スマホ実機での表示確認**：844×390 横向き表示、iOS Safari / Android Chrome での `textarea` 選択・スクロール、および `navigator.clipboard.writeText` 失敗時のフォールバック動作は未検証です。
