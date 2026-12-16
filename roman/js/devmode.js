// 開発者モードのオン・オフ（2026-12-16）。読むのも書くのもここだけ。保存名 roman.devMode（'1'＝オン）
// タイトル画面右下の ⚙ で切り替える（main.js）。オンの間だけ、一時停止画面に「開発者」の欄が出る。
const KEY = 'roman.devMode';
export function isDevMode() {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
}
export function setDevMode(on) {
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* 保存できない環境 */ }
}
