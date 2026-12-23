// 調整する項目と、満額から1段落とすごとの「見た目の損」の累計
// 解像度・草と麦・細かい株・遠い木は tests/knobs.json の4地点の平均ΔE。影のぼかしだけは記録と一致しない（下の注）
export const KNOBS = {
  res:  { label: '解像度', snap: true, v: [1, .92, .84, .76, .68, .60, .50], err: [0, .918, .988, 1.085, 1.214, 1.390, 1.698] },
  veg:  { label: '草と麦の本数', v: [1, .80, .62, .48, .36],      err: [0, .370, .475, .566, .655] },
  near: { label: '細かい株の範囲', v: [1, .80, .62, .45, .30],    err: [0, .623, 1.159, 1.850, 2.130] },
  far:  { label: '遠い木の細かさ', v: [1, .75, .50, .25],         err: [0, .022, .042, .116] },
  // 影のぼかし：記録の平均は .40→.0095、.15→.018（soft1・soft2）。ここの .012／.030 は大きめの値で、出どころの記録が残っていない。
  // 損を大きめに見る向きなので据え置き、影響は tests/soft-sensitivity.json で確かめた。0 まで切ると .38 に跳ねるので .15 で止める
  soft: { label: '影のぼかし',   v: [1, .40, .15],                  err: [0, .012, .030] },
};
export const FULL = Object.fromEntries(Object.entries(KNOBS).map(([k, o]) => [k, o.v[0]]));
export const LOW = Object.fromEntries(Object.entries(KNOBS).map(([k, o]) => [k, o.v[o.v.length - 1]]));
// 画素側の仕事量：解像度の2乗。影のぼかしを切ると画素1つの手間が少し減る。.10 は仮の値：時間の揺れが大きく、
// 元の記録（tests/time.json）からは確定できない。測り直し（tests/soft.json）でも
// 中央値で0〜3%の短縮にとどまり、揺れの範囲。変えた時の影響は tests/soft-sensitivity.json
export const SOFT_COST = .10;
export const pixOf = (v, cost = SOFT_COST) => v.res * v.res * (1 - cost * (1 - v.soft));
