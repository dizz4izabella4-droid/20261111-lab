# ORBITAL 無線ログ（Radio Log）モジュール

飛行中に流れた無線字幕と音声を新しい順に保持し、一時停止中などに一覧で読み返し・聞き返しするための独立モジュールです。

## 構成ファイル

| ファイル | 役割 |
|---|---|
| `roman/js/radiolog/radio_log.js` | 履歴バッファ（ES module。DOM・音声・保存に依存しない） |
| `roman/js/radiolog/radio_log_panel.js` | 一覧表示と聞き返し UI（ES module。初回のみ CSS を自動挿入、`radio_log.js` は import しない） |
| `roman/js/radiolog/README.md` | 本ドキュメント（使い方、将来の接続点、未確認・質問） |

外部ライブラリは使用しません。

## 使い方

### 1. 履歴の保持（`radio_log.js`）

```js
import { createRadioLog, RLOG } from './radiolog/radio_log.js';

const radioLog = createRadioLog({ capacity: RLOG.capacity });

radioLog.add(
  {
    speaker: 'L2',
    who: 'L2',
    color: '#8dffd6',
    ja: '目標を視認。',
    en: 'Target visual.',
    voiceUrl: './audio/L2/line01.mp3',
  },
  125.4
);

const list = radioLog.entries(); // 古い順のコピー
const count = radioLog.size;
radioLog.clear(); // id 連番はリセットされない
```

定数 `RLOG`（仮値）：
- `capacity`: `50`（1以上の整数でない場合は既定値）
- `dupSec`: `1.0`（直前と `speaker`・`ja`・`en` が同じで時刻差の絶対値が未満なら二重登録しない）
- `maxText`: `300`（`ja`・`en` の最大文字数。超過分を切り捨て）

### 2. パネル表示と聞き返し（`radio_log_panel.js`）

```js
import { createRadioLogPanel, RLOG_PANEL } from './radiolog/radio_log_panel.js';

const panel = createRadioLogPanel({
  parent: document.body,
  createVoice: (url) => audio.voice(url),
  isVoiceEnabled: () => radio.voiceOn,
  onOpen: () => {},
  onClose: () => {},
});

// 一覧を開く（最新行へスクロール）
panel.show(radioLog.entries(), { nowSec: currentTimeSec });

// 外部（パッド等）からの操作
panel.moveSelection(1);
panel.moveSelection(-1);
panel.activate();

// プログラム側から閉じる（onClose は呼ばれない）
panel.hide();

// 破棄（要素・リスナーを解除、以後 show は false）
panel.dispose();
```

定数 `RLOG_PANEL`（仮値）：
- `playTimeoutSec`: `30`（再生終了通知が来ない場合の打ち切り秒数）

## 将来の接続点（10章）

`dizz4izabella4-droid/20261111-lab` の `main`（`bd3405b`）で確認した箇所（行番号は目安。今回の納品では既存ファイルへ未組み込み）。

| すること | 場所と内容 |
|---|---|
| 無線の台詞を add | `js/radio.js` の `update()` で字幕に出した直後（約325行）。`speaker=line.s`、`who`/`color` は字幕と同じ |
| 機体AIの台詞を add | 同 `external()`（約211行）。僚機カットの `return` と「今は出せない」`return` より後 |
| voiceUrl（追加無線） | `line.ep && line.epVoice` のとき `epVoice` |
| voiceUrl（収録済みの台詞） | `line.id && line.voiced` のとき `line.file`、無ければ `${base}audio/${line.s}/${line.id}.mp3` |
| voiceUrl（字幕だけの行・合成音声の行） | `null` |
| voiceUrl（機体AI） | `main.js` の `seqPlay`（約951行）は `line.file` を渡せる。`external` の呼び出し側から情報を足す必要がある。約914行の断片クリップは `null` |
| createVoice | `(url) => audio.voice(url)`（`js/audio.js`）。機体AIの声の加工は URL で自動に決まる |
| isVoiceEnabled | `() => radio.voiceOn` |
| 開くボタン | 一時停止画面 `#pause`。`show(log.entries(), { nowSec: S.time })` |
| 閉じる連動 | Esc やパッドのメニューで一時停止が解けたら `hide()` |

## 未確認・質問

- ブラウザ・実機での動作、見た目、音声再生は一切確認していません。
- 一時停止中に、再生途中の無線の声が鳴り続けるかは未確認です（聞き返しと重なる可能性があります）。
- 一覧のスワイプが、ゲーム側のタッチ制御に止められないかは未確認です。
- パッドの既存メニュー操作（`padnav.js`）との合わせ方は、組み込み時に決める必要があります。
- `moveSelection(±1)` の選択順は「閉じる」（先頭・初期選択）→「聞く」ボタンを持つ各行（表示の上から順＝古い順）としています。最新行を先頭にしたいなど逆順の希望があれば組み込み時に調整が必要です。
- 出撃ごとに `clear()` で履歴を消すかは未決定です（現設計では消さず、古い順にあふれます）。
- `RLOG` / `RLOG_PANEL` の各定数値は仮です。
