# コードの地図（6 ファイル、101 行）

## ファイル一覧

### js/

| ファイル | 行数 | 役割 | 公開する名前 | 読み込まれる数 |
|---|---|---|---|---|
| debug.js | 13 | — | isDevMode、checkSwitches | 0 |
| main.js | 17 | 全体の起動と毎フレームの進行。各話の入口もここ | FLIGHT_DEFAULT、boot | 0 |
| util.js | 23 | 数値の丸め ｜ 共通ヘルパー関数 | clamp、lerp、radToDeg、degToRad、readUrlParam、ほか1 | 5 |
| weapons.js | 23 | 武装の調整値と発射処理 | LASER、fireWeapon | 1 |

### js/stage/

| ファイル | 行数 | 役割 | 公開する名前 | 読み込まれる数 |
|---|---|---|---|---|
| stage_data.js | 8 | ステージの会話データと既定設定を読む | loadStageLines | 1 |
| stage_host.js | 17 | 各話ステージの進行と読み込みを受け持つ | StageHost | 1 |

## つながり

- js/util.js ← 5：js/debug.js、js/main.js、js/stage/stage_data.js、js/stage/stage_host.js、js/weapons.js
- js/stage/stage_data.js ← 1：js/stage/stage_host.js
- js/stage/stage_host.js ← 1：js/main.js
- js/weapons.js ← 1：js/main.js

## 調整値の表

| 名前 | 場所 |
|---|---|
| FLIGHT_DEFAULT | js/main.js:6 |
| LASER | js/weapons.js:4 |
| MISSILE | js/weapons.js:9 |

## 隠しスイッチ（URL）

| スイッチ | 場所 |
|---|---|
| god | js/debug.js:9 |
| mode | js/main.js:12 |
| stagephase | js/debug.js:11、js/stage/stage_host.js:13 |
| touch | js/debug.js:10 |

## 開発者モード

| 場所 | その行 |
|---|---|
| js/debug.js:4 | export function isDevMode(state) { |
| js/debug.js:5 | return Boolean(state && state.devMode); |
| js/main.js:14 | if (roman.devMode) { console.log('dev', mode, configPath); } |

## 読み込むデータ

| データ | 場所 |
|---|---|
| conversation/stage_${info.id}_lines.json | js/stage/stage_data.js:5 |
| data/default_stage.json | js/main.js:13、js/stage/stage_data.js:6 |

## 差し込み印

| 印 | 場所 |
|---|---|
| [STAGE G14] | js/stage/stage_host.js:9、14 |
| [CINE G21] | js/main.js:15 |
| TASK G41 | js/stage/stage_host.js:13 |

## 読めなかったファイル

なし
