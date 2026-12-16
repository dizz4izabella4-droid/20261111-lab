// [2026-12-16] ストーリーボードで使える言葉の一覧（ゲームの部品 story_runner.js と、点検機 tools/storyboard/check_board.mjs が同じものを使う）。
// ここに無い言葉は点検で「知らない言葉」になる。言葉を足すときは、ここと story_runner.js の両方に足す。
// 説明は docs/storyboard_guide.md。何も読み込まない（node からも読める）。

/** 場面のきっかけ（when）。書いたものが全部そろったら場面が始まる。何も書かなければ、前の場面が終わってすぐ */
export const WHEN = {
  time: '前の場面が終わってから何秒たったか（秒）',
  near: '点（points の名前）に近づいたか',
  dist: 'near の距離（m。書かなければ 500）',
  foesLeft: 'ストーリーボードが出した敵の残りが何機以下か',
  lineDone: 'true なら、台詞が全部終わったか',
  press: 'プレイヤーの操作（laser・msl・boost のどれか）を押したか',
};

/** 場面ですること（do）。上から順にする。wait 以外はすぐ次へ進む */
export const DO = {
  say: '台詞を出す（台詞ファイルの trigger の名前）',
  shot: 'カメラ（Cine と同じショットの並び）',
  bgm: '曲を替える（bgm.js の場面の名前か曲の名前）',
  fx: '演出（slow・letterbox・duck・shake）',
  spawn: '敵を出す（名前を付けた組。count は 1〜3、at は点の名前）',
  wait: '待つ（秒、"lineDone"＝台詞が終わるまで、"shotDone"＝カメラが終わるまで、{"foesLeft":n}）',
};

/** 演出の種類と、一緒に書く値 */
export const FX = {
  slow: ['scale', 'sec'],        // スロー：scale（0.05〜1）、sec（保つ秒）
  letterbox: ['on'],             // 黒帯：on（true / false）
  duck: ['level', 'sec'],        // 曲と効果音を小さく：level（0〜1）、sec（保つ秒）
  shake: ['amount'],             // 揺れ：amount（0〜1）
};

export const PRESS = ['laser', 'msl', 'boost'];
export const CUTS = ['hard', 'white', 'black', 'blend'];
export const ANCHORS = ['player', 'wing0', 'wing1', 'world'];
/** ショットに書ける項目（Cine と同じ） */
export const SHOT_KEYS = ['anchor', 'from', 'to', 'look', 'lookTo', 'fov', 'fovTo', 'dur', 'cut', 'ease', 'handheld', 'up', 'cockpit', 'note'];
/** 場面に書ける項目 */
export const BEAT_KEYS = ['id', 'note', 'when', 'do', 'setup'];
/** ボード全体に書ける項目 */
export const BOARD_KEYS = ['name', 'title', 'note', 'start', 'lines', 'points', 'beats', 'draft'];
