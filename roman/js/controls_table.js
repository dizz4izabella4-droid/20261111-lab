// 操作表（2026-12-16）。操作の「案内の文字」はここだけ直す。
//   GUIDE … Xbox パッドのボタンごとの意味（形態ごと）。画面端のボタン案内（padmap.js）とタイトルのパッド説明が使う。
//           key：同じ操作をするキー。{行動名} は keys.js の割り当てに置き換わる（キーコンフィグを変えても表示が合う）。
//           chk：点検（tools/controls_check）が、そのボタンを押したときに input.js の出力で確かめる値。
//                'roll>0' のように書く。'—' のボタンは「何も起きない」ことを確かめる。'@left' は main.js が直接読むボタン。
//   TUTORIAL … チュートリアルの「どこを押すか」の言い方（パッド・スマホ）。行動ごと。
// 実際の操作の読み取りは input.js（スマホの画面ボタンは touch.js）。ここを直しても操作は変わらない。
export const GUIDE = {
  cruise: {
    lt: { b: 'LT', ja: 'エアブレーキ', en: 'air brake', key: '{space}', chk: 'brake' },
    lb: { b: 'LB', ja: '左へ（押す＝ロールオーバー・押し続け＝横滑り）', en: 'roll over / slide left', key: '', chk: 'barrel>0' },
    ls: { b: 'L', ja: 'ピッチ（引くと上）／ロール', en: 'pitch (pull back = nose up) and roll', key: 'マウス・{left} {right}', chk: 'pitch' },
    l3: { b: 'L3', ja: '—', en: '', key: '', chk: '—' },
    up: { b: '↑', ja: '自動着艦', en: 'auto landing', key: '{land}', chk: 'land' },
    down: { b: '↓', ja: '—', en: '', key: '', chk: '—' },
    left: { b: '←', ja: 'この表示', en: 'button guide on/off', key: 'B', chk: '@left' },
    right: { b: '→', ja: '—', en: '', key: '', chk: '—' },
    x: { b: 'X', ja: '攻撃①ミサイル（長押しでロック→離して発射）', en: 'missiles (hold to lock, release to fire)', key: 'マウス左／{attack}', chk: 'msl' },
    rt: { b: 'RT', ja: '推力（引く量で速さ・いっぱいで全開）', en: 'thrust (pull harder = faster, full = full power)', key: '{boost}', chk: 'boost' },
    rb: { b: 'RB', ja: '右へ（押す＝ロールオーバー・押し続け＝横滑り）', en: 'roll over / slide right', key: '', chk: 'barrel<0' },
    y: { b: 'Y', ja: '変形 → AF', en: 'transform', key: '{xform}', chk: 'xform' },
    a: { b: 'A', ja: 'ブースト（3秒の急加速・ゲージが溜まると使える。すれすれで避けると溜まる）', en: 'boost (3 s burst when the gauge is full; close passes refill it)', key: '', chk: 'nitro' },
    b: { b: 'B', ja: '攻撃②レーザー（1秒以上押すと極太）', en: 'laser (hold 1 s or more = heavy laser)', key: 'マウス中／{attack2}', chk: 'laser' },
    rs: { b: 'R', ja: '視点（見回す・機体は動かない）', en: 'look around (the craft does not turn)', key: '', chk: 'lookY' },
    r3: { b: 'R3', ja: 'クイックターン（テスト場ではやり直し）', en: 'quick turn (restart in the test range)', key: '{turn}／R', chk: 'flip' },
  },
  ms: {
    lt: { b: 'LT', ja: 'ミサイル（長押しでロック→離して発射）', en: 'missiles (hold to lock, release to fire)', key: '', chk: 'msl' },
    lb: { b: 'LB', ja: 'ロール左', en: 'roll left', key: '{q}', chk: 'roll>0' },
    ls: { b: 'L', ja: '前後・左右（前にいっぱい＝クイックブースト→ブースト）', en: 'move forward/back and sideways (full forward = quick boost, then boost)', key: '{up} {down} {left} {right}', chk: 'rev' },
    l3: { b: 'L3', ja: '—', en: '', key: '', chk: '—' },
    up: { b: '↑', ja: '自動着艦', en: 'auto landing', key: '{land}', chk: 'land' },
    down: { b: '↓', ja: '—', en: '', key: '', chk: '—' },
    left: { b: '←', ja: 'この表示', en: 'button guide on/off', key: 'B', chk: '@left' },
    right: { b: '→', ja: '—', en: '', key: '', chk: '—' },
    x: { b: 'X', ja: '攻撃①拡散レーザー（押し続けで絞る・熱7割以上で離すと一斉射）', en: 'spread laser (hold to focus, release when hot for a burst)', key: 'マウス左／{attack}', chk: 'ndl' },
    rt: { b: 'RT', ja: 'レーザー', en: 'laser', key: '', chk: 'laser' },
    rb: { b: 'RB', ja: 'ロール右', en: 'roll right', key: '{e}', chk: 'roll<0' },
    y: { b: 'Y', ja: '変形 → OF', en: 'transform', key: '{xform}', chk: 'xform' },
    a: { b: 'A', ja: '上へ（地上はジャンプ）　後ろ＋A＝後ろを向く', en: 'up (jump on the ground), back + A = turn around', key: '{space}', chk: 'mainThr' },
    b: { b: 'B', ja: '攻撃②ホーミング（長押しで最大3発・飛行中にもう一度押すと起爆）', en: 'homing laser (hold for up to 3, press again to detonate)', key: 'マウス中／{attack2}', chk: 'orb' },
    rs: { b: 'R', ja: '機体の向き', en: 'aim', key: 'マウス', chk: 'pitch' },
    r3: { b: 'R3', ja: 'クイックターン（テスト場ではやり直し）', en: 'quick turn (restart in the test range)', key: '{turn}／R', chk: 'flip' },
  },
};

// 画面の左右の列に出す順
export const GUIDE_LEFT = ['lt', 'lb', 'ls', 'l3', 'up', 'down', 'left', 'right'];
export const GUIDE_RIGHT = ['rt', 'rb', 'y', 'x', 'a', 'b', 'rs', 'r3'];

// チュートリアルの言い方（tutorial.js から移した。2026-12-16）
export const TUTORIAL = {
  pad: {
    cruise: {
      up: 'RTを引く',   // [2026-12-15] 巡航の速さは RT の引く量（右スティックは視点だけ）
      down: 'RTをゆるめる',
      left: '左スティック左',
      right: '左スティック右',
      mouse: '左スティック（機首）',   // [2026-12-15] LB・RB はヨーをやめ、横移動・ロールオーバー
      boost: 'RT',
      space: 'LT',
      dodge: 'RT短押し＋左スティック（またはLB・RBのロールオーバー）',   // [2026-12-15] A はブースト（急加速）になった
      barrel: 'LB・RB（ロールオーバーで一つ横へ）',
      attack: 'X（長押しでロック→離してミサイル）',
      attack2: 'B（短押し＝細いレーザー）',
      attack2Hold: 'B（1秒長押し→離す＝極太）',
    },
    ms: {
      up: '左スティック上',
      down: '左スティック下',
      left: '左スティック左',
      right: '左スティック右',
      space: 'A（上昇）',
      sink: '下降（PCのみ）',
      dash: 'パッドにはなし（LT＝ミサイル・RT＝レーザー）',   // [2026-12-16] 12-15 に LT・RT は武器になった
      mouse: '右スティック（向き）',
      boost: '左スティックを前にいっぱい',   // [2026-12-15] 前＋A から変更
      boostHold: '左スティックを前にいっぱい倒し続ける',
      turn: '右スティック押し込み / 左スティック後＋A',
      attack: 'X（拡散・押し続けで絞る）',
      attack2: 'B（ホーミング・長押しで最大3発／もう一度で起爆）',
      blade: 'X（近距離240m以内で自動斬撃）',
    },
    any: {
      xform: 'Y',
      attack: 'X',
      attack2: 'B',
      attack2Hold: 'B（長押し→離す）',
      mod: '十字キー下',
      turn: '右スティック押し込み',
      dodge: 'RT短押し＋左スティック',   // [2026-12-16] A はブースト（急加速）になった
      barrel: 'バレルロール（回避）',
      blade: 'X（近距離）',
    },
  },
  touch: {   // [2026-12-17] 画面ボタンを今のパッドの操作に合わせて見直した（touch.js）
    cruise: {
      up: '右側を上へ',
      down: '右側を下へ',
      left: '左スティック左',
      right: '左スティック右',
      mouse: '左スティック（倒した方へ曲がる）',
      boost: 'ブースト',
      space: 'ブレーキ',
      dodge: 'ブースト短押し＋左スティック（または横へ）',
      barrel: '横へ（押す＝ロールオーバー）',
      attack: 'ミサイル（長押しでロック→離して発射）',
      attack2: 'レーザー（短押し＝細いレーザー）',
      attack2Hold: 'レーザー（1秒長押し→離す＝極太）',
    },
    ms: {
      up: '左スティック上',
      down: '左スティック下',
      left: '左スティック左',
      right: '左スティック右',
      space: '上昇',
      sink: '下降（PCのみ）',
      dash: 'なし（左右の移動は左スティック。ミサイル・レーザーはボタン）',
      mouse: '右側（向き）',
      boost: '左スティックを前にいっぱい',
      boostHold: '左スティックを前にいっぱい倒し続ける',
      turn: '左スティックを後ろへ倒して上昇',
      attack: '拡散（押し続けで絞る）',
      attack2: 'ホーミング（長押しで溜め）',
      blade: '拡散（近距離240m以内）',
    },
    any: {
      xform: '変形',
      attack: '攻撃①',
      attack2: '攻撃②',
      attack2Hold: '攻撃②（長押し→離す）',
      mod: '切替',
      turn: 'クイックターン（PC/パッド）',
      dodge: 'ブースト短押し＋左スティック',
      barrel: '横へ（ロールオーバー）',
      blade: '攻撃①（近距離）',
    },
  },
};

/** key の {行動名} を、今のキー割り当ての最初のキー名に置き換える（km＝keys.js の loadKeys()、keyName＝keys.js の keyName） */
export function guideKeyText(tpl, km, keyName) {
  return (tpl || '').replace(/\{(\w+)\}/g, (_, id) => keyName(((km && km[id]) || [])[0]));
}

/** タイトル画面のパッド説明（英語）を表から作る */
export function padNoteHtml() {
  const line = (form, title) => title + ': ' + [...GUIDE_LEFT, ...GUIDE_RIGHT]
    .map((id) => GUIDE[form][id]).filter((r) => r.en).map((r) => `${r.b} = ${r.en}`).join(', ');
  return line('cruise', 'OF') + '<br>' + line('ms', 'AF');
}
