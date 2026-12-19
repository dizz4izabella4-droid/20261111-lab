// [2026-12-16] 調整値の表：武器と敵の数値はここだけで直す。
// ・元は weapons.js・playerarms.js・enemies.js・hostiles.js の先頭にあった。値も書き方も移す前と同じ（元のファイルは、ここから読んで同じ名前で出し直している）。
// ・開発者モードの「武器・敵の調整」のスライダーは、下の TUNE_GROUPS から自動で出る。表を足したら TUNE_GROUPS にも足す。
// ・このファイルは何も読み込まない（数値だけ）。

// ---------------------------------------------------------------- 元は js/weapons.js
// [2026-12-11] 通常のレーザー：溜めなし・照射0.5秒・冷却0.5秒・見た目は細い（極太の1/4）・当たり幅は同じ・機体は止めない。
// 極太（今までのレーザー：溜め→読み上げ→照射）は lzThick=true のときだけ。初回任務の強化の一撃に使う。
// [2026-12-13] 本人「弾制限とりあえずなしに」：limit=false＝ミサイル一斉射・極太の回数制限なし（溜め時間・ロック数はそのまま）。
// true に戻すと従来どおり（極太3発・一斉射3回、母艦で補給）。初回任務の極太の解放条件はこの設定と無関係。
export const AMMO = { limit: false };
export const LASER_NORMAL = { fire: 0.5, cool: 0.5, vis: 0.25, holdThick: 1.0 };
// [2026-12-13] 本人の希望「レーザーは、もう少し持続がある感じ。遠くまで届く感じで」：照射 0.5→1.1秒、届く距離 3000→5000m。
//   耐久のある相手（番機・敵機）には一瞬では落ちず、当てている間だけ削る（dps）。耐久の無い的・群れは今までどおり一瞬で落ちる
Object.assign(LASER_NORMAL, { fire: 1.1, range: 5000, dps: 24 });
export const LASER = {
  // [2026-12-09 夜] 発射シークエンス：押し続けると機体AIが段階を読み上げ、言い終わるごとに次へ進む（ため時間は台詞の長さで決まる）。
  // 最後の「撃てます」で撃てる状態になり、離すと発射。それより前に離したら中止（最初からやり直し）。
  // 段階と出力の数字は main.js（seqStep / setReady）が台詞に合わせて進める。台詞が無いときだけ chargeFull 秒で進む。
  // 照射体制（チャージ中・照射中）は機体がその場に止まる（向きだけ変えられる。main.js の pilot）
  chargeFull: 8.0,
  fireTime: 2.4,    // 照射時間（満タン時。チャージ量で 0.7〜1.0倍）[倍に: 1.2→2.4]
  cool: 6.0,        // 照射後の冷却 [倍に: 3.0→6.0]
  range: 3000,      // 届く距離(m)（ミサイルのロックなど。極太のビームは thickRange まで手前で止まらず届く）
  thickRange: 8000, // [2026-12-11] 極太のビームの長さ。見えているビームの太さ（visR）と長さで、射線上の物をまとめて壊す
  radius: 30,       // 的への当たり幅(m) [5倍に: 6→30]
  width: 45,        // 見た目の太さ（外側の半径, 満タン時, 先端側）(m) [5倍に: 9→45]
  shots: 3,         // [2026-12-11 試遊の手直し] 兵装はミサイルと極太レーザーだけ。極太の単独発射は初回任務のクリア後に解放、上限3発（母艦で補給）。初回任務のリンとの接続の一撃は数えない         // [2026-12-10] 撃てる回数。母艦に戻ると補給（reset）。テスト場は無制限（unlimited）
  visScale: 2,      // [2026-12-10] 見た目の太さの倍率（利用者の希望：倍）。当たり幅(radius)・AIの回避距離は width のまま変えない。僚機の退避は見えている太さ（width×visScale）で測る [2026-12-17]
  tipRatio: 0.036,  // 銃口での太さ ＝ width×この比（約1.6m。以前の根元の太さのまま）
  taperLen: 100,    // 銃口から、この距離(m)かけて全幅へ広がる
  recoil: 0,        // 撃ち始めの反動（m/s を後ろへ）。[2026-12-16] 本人「極太レーザーうつとき固定されるはず」：止まった所から撃つと反動で約9m後ろへ流れていたので 0 に（揺れ・振動はそのまま。旧 45）
  // 一撃必殺 [2026-12-09]：的・敵機は耐久力を無視して1発で落とす。構造物（箱）・デブリも当たれば壊れる。
  // 母艦・僚機に当てたらゲームオーバー（判定は main.js の laserDestroy）。敵機を作るときもこの値を使う。
  kill: Infinity,
  narrowScale: 0.12, // [EMBER G3]
  narrowPower: 0.6, // [EMBER G3]
};
export const MISSILE = {
  // [2026-12-09] 8→24発の一斉射。ロックは最大8つ（1つの的に3発ずつ）。
  salvos: 3,       // [2026-12-12 試遊] 20→3回。[2026-12-10] 一斉射の回数。母艦に戻ると補給（reset）。テスト場は無制限（unlimited）
  count: 24, lockMax: 8, interval: 0.022, cone: 30 * Math.PI / 180, range: 3000, reload: 4.0,
  dmg: 99,
  life: 7.0, eject: 0.3, speed: 950, accel: 1500, turn: 7.0, fuse: 6,
  // 曲げて放出（マクロスプラス風）：外へ大きく散ってから、1発ずつ違う弧とねじれで的へ集まる
  ejectSpeed: 190, curveTime: 1.5, curve: 1.3, spiral: 0.45,
};
// [2026-12-13] 本人の希望「ミサイルは、とにかく多くの的に対応できる」：ロック 8→16、一斉射 24→32発、ロックの円すい 30→40度、届く距離 3000→3500m。
//   1発の威力は 8（耐久30の番機には4発。敵機・群れ・的は1発）。ロックの無い弾は前方へ散る（従来どおり）
Object.assign(MISSILE, { count: 32, lockMax: 16, cone: 40 * Math.PI / 180, range: 3500, dmg: 8 });
// [2026-12-14] 本人「狭いところで撃つ時は、あまり広がらないよう調整」：まわりの空きで散り方・弧・ねじれ・行き先のずれを絞る（_mslWide）
Object.assign(MISSILE, { wideProbe: 160, wideMin: 0.12 });

// ---------------------------------------------------------------- 元は js/playerarms.js
// [2026-12-12] 自機の追加武器（Claude Duet のテッサ担当）。役割と手触りだけをサイファー（バーチャロン）から借り、名前・見た目・音はオリジナル。
//   拡散ニードル（NEEDLE）: 細い光の針を円すい状に一斉に撃つ。押しっぱなしで撃ち続ける
//   追尾光弾（ORB）      : よく曲がる光の玉。ブースト中・クイックブースト中は2発
//   光刃（BLADE）        : MS形態だけ。前方の近くに敵がいるとき攻撃ボタンで踏み込んで斬る（選んでいる武器より優先。極太レーザー選択中は出ない）
// どれも機体を止めない。当たり判定は標的と同じ { pos, r, alive }（hp があれば削り、0で撃墜）
// [2026-12-12 試遊] 拡散レーザー（ニードル）はもっと連射：冷却 1.2→0.2秒、1回 15→10本。ホーミングレーザー（光弾）は約2倍の大きさ（見た目・当たり）
export const NEEDLE = { count: 10, cone: 0.04, speed: 1400, life: 1.0, cool: 0.2, dmg: 2, hitR: 6, len: 14, assist: 0.96, assistRange: 1700 };   // assist：前方この内積以内の標的へ、先回りして中心を向ける
// [2026-12-13] 本人の希望で役割を分けた。
//   拡散（NEEDLE）：散弾。近いほど強く（1本 4）、遠いほど弱い（1本 1）。遠いほど当たりの幅が広がる（6→22m）。耐久1の群れは遠くからでも落とせ、硬い番機は近くで当てる
//   ホーミング（ORB）：威力が高く、当たると爆発する（半径 110m の相手と浮遊物を巻き込む。巻き込みの威力 14）
Object.assign(NEEDLE, { cone: 0.065, life: 1.2, dmgNear: 4, dmgFar: 1, near: 200, far: 1400, hitRFar: 22 });
export const ORB = { speed0: 520, speedMax: 950, accel: 900, turn: 3.6, life: 6, cool: 4, range: 3200, aim: 0.55, hitR: 12, twinGap: 12, size: 18, trailW: 2.8 };
Object.assign(ORB, { blast: 110, splash: 14 });
// [2026-12-19] 武器の役割分け（本人「全部行きましょう」）：ミサイル＝遠く多数、細いレーザー＝遠く正確に貫く、極太＝とどめ、拡散＝近距離、ホーミング＝中距離で自分で起爆。
//   ?weapons=old で前の作り（細いレーザーの威力一定・極太の溜め8秒・拡散の熱なし・ホーミング1発）に戻る
export const WEAPONS_OLD = typeof location !== 'undefined' && /[?&]weapons=old(&|$)/.test(location.search || '');
//   細いレーザー：近い 24/秒 → 遠い 48/秒（near〜far m の間で増える）。1本で2体以上貫くと LINE ×n とブーストのゲージ（(n-1)×lineGain）。
//   極太：台詞なしの溜め chargeFull 秒。溜めの間に当たる敵へ印（最大 markMax）、撃ったあと撃破数。押して ringAt 秒から溜めの輪をうっすら出す
export const LASER_V2 = { dpsNear: 24, dpsFar: 48, near: 800, far: 2500, lineGain: 0.15, chargeFull: 5.0, ringAt: 0.4, markMax: 16 };
//   拡散：押し続けで広がりが coneWide→coneTight へ focusT 秒で絞れる。照準の補正は assist（内積）以内の相手へ assistPull だけ寄せる。
//   熱：heatFull 秒撃ち続けで満タン→overheat 秒撃てない。ventAt 以上で離すと ventCount 本・ventMul 倍の一斉射。離している間 coolRate/秒で冷える。
//   当てた敵は tag 秒の間、次にミサイルを長押ししたとき自動で1つロック
export const NEEDLE_V2 = { coneWide: 0.14, coneTight: 0.026, focusT: 0.6, assist: 0.99, assistPull: 0.5, heatFull: 2.5, ventAt: 0.7, ventCount: 20, ventMul: 2, overheat: 1.0, coolRate: 0.6, tag: 4, tickGap: 0.05 };
//   ホーミング：押す長さで 1発 / lv2 秒で2発 / lv3 秒で3発（別々の敵へ）。冷却は coolMin〜coolMax（撃った数で）。飛んでいる間（detArm 秒後から）もう一度押すと起爆（巻き込み detSplash）
export const ORB_V2 = { lv2: 0.8, lv3: 1.3, coolMin: 1.5, coolMax: 4, detArm: 0.15, detSplash: 28 };
export const BLADE = { reach: 240, cone: 0.55, lunge: 900, swing: 0.32, cool: 0.9, cutR: 45 };   // reach＝踏み込める距離。踏み込みの間は標的へ寄せ続け、cutR まで寄れば斬る

// ---------------------------------------------------------------- 元は js/enemies.js
// ---------------------------------------------------------------- 編隊の動きと射撃（2026-12-12）
// 動き：発艦 → 三角隊形で自機へ向かう（隊長が先頭、2機が斜め後ろ）→ 約1400mで散開し、自機のまわりを回り込みながら撃つ。
// 弾：目で見て避けられる速さ（自機の巡航約250m/s・ブースト800m/s に対して 700m/s、狙いは自機の動きを半分だけ先読み）。
// 当たると onHit が呼ばれる（main 側は hitPlayer＝揺れと画面の乱れだけ。損傷・撃墜はなし：2026-12-12 決定）。
export const ENEMY_R = 10;                 // 当たり判定の半径(m)。ミサイル・レーザーからは { pos, r, alive } に見える
export const E = {
  approach: 420, engage: 520, accel: 650,  // 速さ(m/s)・加速の上限
  breakDist: 1400,                          // ここまで近づいたら散開
  orbitR: [450, 800],                       // 回り込む半径
  hp: 4,                                    // 僚機の弾なら4発で落ちる（自機のミサイル・レーザーは1発）
  fireRange: 1600, burst: 3, burstGap: 0.18, reload: [2.6, 4.2],
  boltSpeed: 700, boltLife: 3.2, lead: 0.5, boltHitR: 6, passR: 70, spread: 0.03,   // spread：狙いのぶれ(rad)。止まっていても毎回は当たらない
  slots: [[0, 0, 0], [-45, -6, 40], [45, -6, 40]],
};
// [2026-12-12] ロックオンなしで戦いを楽しくする仕掛けの数値（ここだけ直せば調整できる）
export const CB = {
  warn: 0.7,                 // 1. 攻撃の予告：連射の1発目より何秒前から赤く光って射線を出すか
  warnLineLen: 1800,         //    射線の長さの上限(m)
  arrowNear: 900, arrowFar: 2600,   // 2. 画面端の矢印：近い(赤)／中(橙)／遠い(水色)の境目(m)
  arrowMax: 8,               //    同時に出す矢印の数
  runEvery: [7, 12],         // 3. すれ違い攻撃：編隊から1機が突っ込む間隔(秒)
  runSpeed: 950, runPast: 700, runSide: [45, 90], runMax: 5,   //    速さ(m/s)・自機の何m先まで抜けるか・横へずらす幅(m)・最長時間(秒)
  runFire: 0.9,              //    突っ込み始めてから最初の予告までの秒数
  dodgeChance: 0.35,         // 4. 回避：こちらの弾（追尾しないもの）が迫ったときに避ける確率
  dodgeLook: 0.5, dodgeMiss: 40,   //    何秒後に何m以内を通る弾に反応するか
  dodgeDelay: 0.15, dodgeDist: 35, dodgeTime: 0.3, dodgeCool: 2.5,   //    反応の遅れ・横へ滑る距離・かかる時間・次に避けられるまで(秒)
};

// ---------------------------------------------------------------- 元は js/hostiles.js
export const HOSTILE = {
  swarm: { r: 5, hp: 1, sight: 1800, speed: 380, turn: 2.2, respawn: 40, ram: 10 },
  warden: { r: 16, hp: 30, sight: 1400, drift: 90, respawn: 60, fireEvery: 1.6, boltSpeed: 520, boltLife: 4, bolt: 10, hitR: 6 },
  prop: { crate: { r: 8, hp: 2 }, tank: { r: 7, hp: 1, blast: 130, dmg: 12 } },
  safeR: 1500,
};

/** 開発者メニュー（js/devtools/dev_menu.js）のスライダーに並べる表。[見出し, 表] */
export const TUNE_GROUPS = [
  ['自機：ミサイル（MISSILE）', MISSILE], ['自機：レーザー（LASER）', LASER], ['自機：細いレーザー（LASER_NORMAL）', LASER_NORMAL],
  ['自機：拡散レーザー（NEEDLE）', NEEDLE], ['自機：ホーミング（ORB）', ORB], ['自機：レーザーの改良（LASER_V2）', LASER_V2], ['自機：拡散の改良（NEEDLE_V2）', NEEDLE_V2], ['自機：ホーミングの改良（ORB_V2）', ORB_V2], ['自機：光刃（BLADE）', BLADE],
  ['敵の編隊（E）', E], ['敵の戦い方（CB）', CB], ['群れ・番機（HOSTILE）', HOSTILE],
];
