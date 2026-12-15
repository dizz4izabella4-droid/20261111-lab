# ORBITAL 出撃記録（反省会ボード）モジュール

1回の出撃の飛び方を集計し、帰艦などの後に1枚の画面で表示する独立モジュールです。得点の計算や勝敗、既存ファイルには影響しません。

## ファイル構成

- `roman/js/flightlog/flight_log.js` — 集計ロジック（ES module。DOM・three.js・保存を使わない）
- `roman/js/flightlog/flight_log_panel.js` — 表示パネル（ES module。CSSを初回のみ自動注入。`flight_log.js` への依存なし）
- `roman/js/flightlog/README.md` — 使い方、接続点、未確認・質問

## 使い方

```js
import { createFlightLog } from './flightlog/flight_log.js';
import { createFlightLogPanel } from './flightlog/flight_log_panel.js';

const flog = createFlightLog();
const flogPanel = createFlightLogPanel({
  parent: document.body,
  onClose: () => {
    // 閉じるボタンまたは Enter で閉じたときの後処理
  },
});

// 出撃開始
flog.start({ episodeId: 'ep1' });

// 毎フレーム（飛行中のみ）
flog.update(dt, {
  speed: player.speed,
  form: player.form,        // 'cruise' (OF) | 'ms' (AF)
  boosting: player.boosting,
});

// イベント発生時
flog.event({ type: 'near', gap: 1.8 });
flog.event({ type: 'kill', kind: 'enemy' });
flog.event({ type: 'hit', source: 'collision' });
flog.event({ type: 'move', name: 'xform' });

// 帰艦・撃墜・誤射・中断などで終了し、表示
const report = flog.finish('landed');
if (report) {
  flogPanel.show(report);
}
```

### 補足

- **定数**：`flight_log.js` の `FLOG` に閾値（`maxDt`, `razorGap`, `chainSec`, `hitDebounceSec`, `nearChainMin`, `killChainMin`, `cleanSec`, `fastMps`, `maxHighlights`）をまとめています（すべて調整前の仮値）。
- **コピー返却**：`finish()` と `snapshot()` は毎回新しいオブジェクトを返します。外で書き換えても内部状態には影響しません。
- **閉じる操作**：
  - PC は「閉じる」ボタンのクリックまたは `Enter` キー（`Esc` / `Space` はゲーム側の一時停止・ブレーキと競合するため使用しません）。
  - Xbox パッドの読み取りは本モジュールでは行いません。組み込み側から `flogPanel.hide()` を呼んでください（`hide()` は `onClose` を呼ばないため、後処理も組み込み側で行います）。
- **後片付け**：パネルが不要になったら `flogPanel.dispose()` で要素とリスナーを解放できます。

## 将来の接続点

`dizz4izabella4-droid/20261111-lab` の `main`（`bd3405b`）の `roman/js/main.js` における接続予定箇所です（行番号は目安）。

| 呼ぶもの | 場所 |
|---|---|
| `start` | 発艦して `S.mode='flight'` になる所（約1766行）、`startDest` |
| `update` | `updateGame` の flight 中。`{speed: player.speed, form: player.form, boosting: player.boosting}` |
| near | `nearMiss(minGap, …)` の中（約828行） |
| kill | `weapons` の `onKill(t)`（約448行）。kind は swarm→warden→enemy→drone の順に `t` の旗を見て、無ければ target |
| hit | `hitPlayer(dmg, point, src)`（約842行）の、無効化の return より後。source=src |
| move（xform・quickTurn） | `player.events` の処理（約1660行）。`xformEnd`→xform、`flip`→quickTurn |
| move（dodge） | `player.dodge()` が true を返した所（約1610行）。`dodge` は events からは取らない（`player.update` が先頭で events を空にするため） |
| `finish('landed')` | 着艦で `S.returned = true`（約1712行） |
| `finish('down')` | `S.mode='down'`（約1848行） |
| `finish('friendly_fire')` | `gameOver()`（約1247行）。kind が `'late'` のときは `'abort'` |
| `finish('abort')` | `setupLaunch()` の時点でまだ recording の場合（表示しない） |

- 演出で自動操縦している間は `update` と `event` を呼ばない想定です。

## 未確認・質問

- ブラウザおよび実機（PC・スマホ横向き 844×390 を含む）での実行・表示確認は行っていません。
- 撃墜内訳の表示ラベルは仕様に日本語表記の指定がなかったため、キー名そのまま（`enemy` / `drone` / `swarm` / `warden` / `target`）で表示しています。日本語ラベルにしたい場合は表記の指定をお願いします。
- `event` の `hit` の `source` は、地上ステージや救助イベントから一覧以外の値が来る可能性があります（その場合は仕様どおり `'other'` として集計されます）。
- どの話で表示するか、各話の終わりの演出との順番、表示中にゲームを止めるか、テスト場を記録するかは未決定です（組み込み時に決定してください）。
- `FLOG` の各数値と「格好よかった」欄の条件は仮値のため、実機プレイ後に調整が必要です。
