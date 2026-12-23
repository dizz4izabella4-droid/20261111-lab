// 2つのステージを1つの世界に置く決めごと。世界座標＝麦の巡礼路の座標（動かさない）
// 白石中庭は「太陽の方角が麦と同じになる向き」に回して置く（影の向きが道の途中で変わらない）
const SW = [-.55, -.40], SC = [.5, .65]; // それぞれの原本 mats.js の SUN（x, z）
export const YAW = Math.atan2(SC[1], SC[0]) - Math.atan2(SW[1], SW[0]); // 中庭→世界の回転（約 -163.6 度）
const c = Math.cos(YAW), s = Math.sin(YAW);
export const COURT = { x: 0, z: 0, y: -5.9 }; // 中庭の原点（原画の視点）の世界座標。口の位置から逆算して下で決める
const EXIT_W = [1, -382]; // 中庭の「街角の口」を置く世界の位置
export const PORT_W = { x: 27.4, y: 5.3, z: -146, yaw: .19, width: 2.3 }; // 麦の北口（原本 HANDOFF.md の値。y は実測）
export const PORT_C = { x: -6.95, y: 0, z: -44.5, yaw: -.12, width: 3.6 }; // 中庭の街角の口（原本の街路の中心線と家の並びから実測）
const rot = (x, z) => [x * c + z * s, -x * s + z * c];
{ const [x, z] = rot(PORT_C.x, PORT_C.z); COURT.x = EXIT_W[0] - x; COURT.z = EXIT_W[1] - z; }
export const c2w = (x, z) => { const [a, b] = rot(x, z); return [a + COURT.x, b + COURT.z]; };
export const w2c = (x, z) => { const a = x - COURT.x, b = z - COURT.z; return [a * c - b * s, a * s + b * c]; };
export const cx = (z) => { const t = Math.max(0, -z - 17), b = Math.max(0, t - 21); return -3.05 - .185 * t + .03 * b * b; }; // 原本 court.js の街路の中心線
// 中庭・街路・突き当たりの家並みが載る平場（中庭の座標の円の集まり）
export const PADS = [[-3, -8, 30], [-6, -36, 20], [-12, -58, 14], [-21, -86, 19], [-21, -106, 15]];
export const padD = (x, z) => { const [a, b] = w2c(x, z); let m = 1e9; for (const [p, q, r] of PADS) m = Math.min(m, Math.hypot(a - p, b - q) - r); return m; };
