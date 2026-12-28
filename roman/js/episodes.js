// [2026-12-13] 各話の一覧。本人「数字つけるとずらしにくくなるから　別のコードがいいか　まかせるのでかっこいいのつけて」
// ・各話は番号ではなくコード名で持つ。内部の識別子（id）もコード名。
// ・並び順はこの配列の順だけで決まる。話を入れ替える・足すときは、ここだけを書き換える。
// ・start：始め方（main.js の各話の入口）。tut＝岩のコース、m1＝初回任務、descent＝宇宙から街へ降りる、icarus＝イカロスの街へ直接、free＝自由飛行
// [2026-12-14] 本人「全てそのまま決定でいいよ」（relay 95）：並び・名前・全話選べるまま・極太は各話ごと。
// 新しい話を足す位置（できたら入れる）：STEEL GARDEN のあとに MILLSTONE（採掘環）、WHITE VEIN のあとに COLD WAKE（彗星）、AZURE SPAN のあとに LONG LINE（軌道エレベーター）。
// thick：極太レーザーの扱い。'story'＝話が決める（SPEARPOINT はリンとの接続、EMBER LINE は壁の場面から）、'open'＝最初から撃てる、'cleared'＝初回任務のクリア後。
// main.js の THICK_OPEN が true の間は、どの話でも撃てる（各話がそろって制限をかける日に false にする）。
export const EPISODES = [
  { id: 'first-feather', code: 'FIRST FEATHER', kana: 'ファースト・フェザー', desc: 'チュートリアル。岩のコースで操作の練習、終わると的のある飛行場へ', start: 'tut', thick: 'cleared' },
  { id: 'spearpoint', code: 'SPEARPOINT', kana: 'スピアポイント', desc: '初回任務', start: 'm1', thick: 'story' },
  { id: 'ember-line', code: 'EMBER LINE', kana: 'エンバー・ライン', desc: '救難信号を追って、宇宙から無人の街へ降りる', start: 'descent', thick: 'story' },
  { id: 'steel-garden', code: 'STEEL GARDEN', kana: 'スチール・ガーデン', desc: 'イカロスの街の空から始まる（話はこれから）', start: 'icarus', thick: 'open', hidden: true },   // [2026-12-14] 本人「後半出しましょう　スチールガーデン」「一旦裏へ」：各話選択に出さない（コード・舞台・?dest=icarus は残す）
  { id: 'millstone', code: 'MILLSTONE', kana: 'ミルストーン', desc: '回る採掘環の駆動部を止める宇宙ステージ', start: 'millring', thick: 'open', dev: true }, // [STAGE G19]
  { id: 'white-vein', code: 'WHITE VEIN', kana: 'ホワイト・ヴェイン', desc: '氷の峡谷を飛ぶ地上ステージ', start: 'canyon', thick: 'open', dev: true }, // [STAGE G14]
  { id: 'cold-wake', code: 'COLD WAKE', kana: 'コールド・ウェイク', desc: '彗星の尾の霧の中で、核に打ち込まれた装置を止める宇宙ステージ', start: 'comet', thick: 'open', dev: true },
  { id: 'iron-tide', code: 'IRON TIDE', kana: 'アイアン・タイド', desc: '砂漠の巨大陸上艦を攻略する地上ステージ', start: 'landship', thick: 'open', dev: true }, // [STAGE G14]
  { id: 'azure-span', code: 'AZURE SPAN', kana: 'アズール・スパン', desc: '明るい洋上の空で、巨大な空中母艦と戦う', start: 'ocean', thick: 'open', dev: true }, // [STAGE G17]
  { id: 'long-line', code: 'LONG LINE', kana: 'ロング・ライン', desc: '軌道エレベーターのリボンを守りながら地球へ下る宇宙ステージ', start: 'tether', thick: 'open', dev: true }, // [STAGE G20]
  { id: 'drydock', code: 'DRYDOCK', kana: 'ドライドック', desc: '月を背にした建造ドックで、乗っ取られた建造中の巨大艦を止める宇宙ステージ', start: 'drydock', thick: 'open', dev: true },
  { id: 'starmine', code: 'STARMINE', kana: 'スターマイン', desc: '採掘環のお祭り。火の輪をくぐり、花火玉を撃って夜空に咲かせる遊覧ステージ', start: 'starmine', thick: 'open', mini: true },   // [2026-12-27]
  { id: 'perihelion', code: 'PERIHELION', kana: 'ペリヘリオン', desc: '眠る彗星の地表すれすれを飛んで氷の光を目覚めさせ、虹色の尾を咲かせる遊覧ステージ', start: 'perihelion', thick: 'open', mini: true },   // [2026-12-27]
  { id: 'fullsail', code: 'FULL SAIL', kana: 'フル・セイル', desc: '全長4kmの帆船のまわりを飛んで、直径12kmの帆を張り、月へ送り出す遊覧ステージ', start: 'fullsail', thick: 'open', mini: true },   // [2026-12-28]
  { id: 'no-orders', code: 'NO ORDERS', kana: 'ノー・オーダーズ', desc: 'フリーフライト。母艦から発進して自由に飛ぶ', start: 'free', thick: 'cleared' },
];
// [2026-12-14] 本人「まだ人に見せられる完成度ではなかったから、ファーストフェザー　スピアポイント　スチールガーデン　ノーオーダーズ以外は開発者モードのときだけ見えるようにして。」（スチールガーデン＝エンバーラインの言い間違い、本人確認済み）：dev: true の話は開発者モードのときだけ各話選択に出す
// [2026-12-27] 本人「本編をストーリーモードとして、ミニゲームは別枠で選べるように」：mini: true の話は「ミニゲーム」の枠に出す（ふつうの人にも見える）。
// ミニゲームの間は僚機・機体AIの普段の会話と字幕の窓を出さない（main.js の S.mini）。本編の「次の話」にも入らない
/** 各話選択に並べる話（hidden の話は出さない。dev の話は main.js が開発者モードのときだけ見せる） */
export const EPISODES_SHOWN = EPISODES.filter(e => !e.hidden);
export const epById = (id) => EPISODES.find(e => e.id === id) || null;
export const epByStart = (start) => EPISODES.find(e => e.start === start) || null;

/** [2026-12-14] 極太だけ止めるか（true＝細いレーザーだけ）。初回任務の中（SPEARPOINT）は任務が決めるので、ここは呼ばれない */
export function thickLocked(ep, { open = false, range = false, m1Cleared = false, emberOk = false } = {}) {
  if (open || range) return false;
  const t = ep && ep.thick ? ep.thick : 'cleared';
  if (t === 'open') return false;
  if (t === 'story') return !emberOk;   // EMBER LINE：壁の場面から撃てる
  return !m1Cleared;
}
