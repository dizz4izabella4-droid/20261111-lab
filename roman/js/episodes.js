// [2026-12-13] 各話の一覧。本人「数字つけるとずらしにくくなるから　別のコードがいいか　まかせるのでかっこいいのつけて」
// ・各話は番号ではなくコード名で持つ。内部の識別子（id）もコード名。
// ・並び順はこの配列の順だけで決まる。話を入れ替える・足すときは、ここだけを書き換える。
// ・start：始め方（main.js の各話の入口）。tut＝岩のコース、m1＝初回任務、descent＝宇宙から街へ降りる、icarus＝イカロスの街へ直接、free＝自由飛行
export const EPISODES = [
  { id: 'first-feather', code: 'FIRST FEATHER', kana: 'ファースト・フェザー', desc: 'チュートリアル。岩のコースで操作の練習、終わると的のある飛行場へ', start: 'tut' },
  { id: 'spearpoint', code: 'SPEARPOINT', kana: 'スピアポイント', desc: '初回任務', start: 'm1' },
  { id: 'ember-line', code: 'EMBER LINE', kana: 'エンバー・ライン', desc: '救難信号を追って、宇宙から無人の街へ降りる', start: 'descent' },
  { id: 'steel-garden', code: 'STEEL GARDEN', kana: 'スチール・ガーデン', desc: 'イカロスの街の空から始まる（話はこれから）', start: 'icarus' },
  { id: 'white-vein', code: 'WHITE VEIN', kana: 'ホワイト・ヴェイン', desc: '氷の峡谷を飛ぶ地上ステージ', start: 'canyon' }, // [STAGE G14]
  { id: 'iron-tide', code: 'IRON TIDE', kana: 'アイアン・タイド', desc: '砂漠の巨大陸上艦を攻略する地上ステージ', start: 'landship' }, // [STAGE G14]
  { id: 'azure-span', code: 'AZURE SPAN', kana: 'アズール・スパン', desc: '明るい洋上の空で、巨大な空中母艦と戦う', start: 'ocean' }, // [STAGE G17]
  { id: 'no-orders', code: 'NO ORDERS', kana: 'ノー・オーダーズ', desc: 'フリーフライト。母艦から発進して自由に飛ぶ', start: 'free' },
];
export const epById = (id) => EPISODES.find(e => e.id === id) || null;
export const epByStart = (start) => EPISODES.find(e => e.start === start) || null;
