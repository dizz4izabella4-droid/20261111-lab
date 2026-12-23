// 調整する項目と、満額から1段落とすごとの「見た目の損」の累計（tests/knobs.json の実測から転記）
export const KNOBS = {
  res:  { label: '解像度', snap: true, v: [1, .92, .84, .76, .68, .60, .50], err: [0, .918, .988, 1.085, 1.214, 1.390, 1.698] },
  veg:  { label: '草と麦の本数', v: [1, .80, .62, .48, .36],      err: [0, .370, .475, .566, .655] },
  near: { label: '細かい株の範囲', v: [1, .80, .62, .45, .30],    err: [0, .623, 1.159, 1.850, 2.130] },
  far:  { label: '遠い木の細かさ', v: [1, .75, .50, .25],         err: [0, .022, .042, .116] },
  soft: { label: '影のぼかし',   v: [1, .40, .15],                  err: [0, .012, .030] },
};
export const FULL = Object.fromEntries(Object.entries(KNOBS).map(([k, o]) => [k, o.v[0]]));
export const LOW = Object.fromEntries(Object.entries(KNOBS).map(([k, o]) => [k, o.v[o.v.length - 1]]));
// 画素側の仕事量：解像度の2乗。影のぼかしを切ると画素1つの手間が少し減る（割合は実測）
export const SOFT_COST = .10;
export const pixOf = (v) => v.res * v.res * (1 - SOFT_COST * (1 - v.soft));
