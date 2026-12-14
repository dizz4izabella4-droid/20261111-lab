// キーボードの割り当て（キーコンフィグ）[2026-12-09]
// 行動ごとに、押すキー（KeyboardEvent.code）を1〜2個。保存名 roman.keys（変えた行動だけを保存）。
// 巡航と MS で同じキーの意味が変わる所は、1つの行動に両方の意味を書いている（表示名の「巡航／MS」）。
export const ACTIONS = [
  // id, 表示名, 既定のキー
  ['up',     'スロットル上げ／前進',        ['KeyW']],
  ['down',   'スロットル下げ／逆噴射',      ['KeyS']],
  ['left',   'ロール左／左スライド',        ['KeyA']],
  ['right',  'ロール右／右スライド',        ['KeyD']],
  ['space',  'エアブレーキ／上昇',      ['Space']],
  ['sink',   '—／下降',                    ['KeyC']],
  ['q',      '—／ロール左',    ['KeyQ']],   // [2026-12-12] 巡航のバレルロールは廃止
  ['e',      '—／ロール右',    ['KeyE']],
  ['thl',    '—／左スラスター（高速横移動）', ['Digit1']],   // [2026-12-11] パッドの LT と同じ
  ['thr',    '—／右スラスター（高速横移動）', ['Digit3']],   // [2026-12-11] パッドの RT と同じ
  ['boost',  'ブースト・発進／クイックブースト（壁蹴り）', ['ShiftLeft', 'ShiftRight']],
  ['xform',  '変形（OF⇄AF）',               ['KeyX']],
  ['drift',  '慣性ドリフト',                   ['KeyF']],
  ['land',   '自動着艦',                       ['KeyL']],
  ['turn',   'クイックターン（180°振り向き）', ['KeyY']],   // [2026-12-12] パッドは右スティック押し込み
  ['attack', '攻撃①（拡散レーザー／ミサイル）※マウス左も',    ['KeyJ', 'KeyG']],
  ['attack2','攻撃②（ホーミング／極太レーザー）※マウス中も', ['KeyU', 'KeyZ']],   // [2026-12-12] AMBAC反転（Z）の跡に
  ['mod',    '武装セットの切替（A⇄B）※マウス右も', ['KeyV', 'KeyK']],
];
const KEY = 'roman.keys';
export function loadKeys() {
  const m = {}; for (const [id, , def] of ACTIONS) m[id] = def.slice();
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) for (const id in o) if (m[id] && Array.isArray(o[id])) m[id] = o[id].slice(0, 2); } catch (e) { /* */ }
  return m;
}
export function saveKeys(m) {
  const o = {}; for (const [id, , def] of ACTIONS) if (JSON.stringify(m[id]) !== JSON.stringify(def)) o[id] = m[id];
  try { if (Object.keys(o).length) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch (e) { /* */ }
}
export function resetKeys(m) { for (const [id, , def] of ACTIONS) m[id] = def.slice(); saveKeys(m); }
/** 画面に出すキーの名前（KeyW → W、ShiftLeft → Shift など） */
export function keyName(code) {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return { ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' }[code];
  return ({ ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Space: 'Space', Tab: 'Tab', CapsLock: 'Caps' })[code] || code;
}
export function keysLabel(m, id) { return [...new Set((m[id] || []).map(keyName))].join(' / ') || '—'; }
