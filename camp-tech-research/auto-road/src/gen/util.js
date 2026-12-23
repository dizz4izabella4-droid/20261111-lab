// 乱数・雑音・小道具。three.js に依存しない（Node・Worker・画面で同じ結果になる）
export const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rngOf = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const hashStr = (s, h = 2166136261) => { for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const hash2 = (i, j, k = 0) => { let n = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 1440662683) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const vn = (x, z, k = 0) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash2(i, j, k) * (1 - u) + hash2(i + 1, j, k) * u) * (1 - v) + (hash2(i, j + 1, k) * (1 - u) + hash2(i + 1, j + 1, k) * u) * v; };
export const fbm = (x, z, k = 0) => vn(x, z, k) * .54 + vn(x * 2.07 + 5.3, z * 2.07 + 1.7, k + 1) * .28 + vn(x * 4.31 + 2.9, z * 4.31 + 8.1, k + 2) * .18;
export const segNear = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? clamp(((x - ax) * dx + (z - az) * dz) / l) : 0; return [Math.hypot(x - ax - dx * t, z - az - dz * t), t]; };
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// 向き：yaw=0 が -z、+で左へ回る（既存ステージの HANDOFF と同じ）
export const dirOf = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];
export const yawOf = (dx, dz) => Math.atan2(-dx, -dz);
export const r2 = (v) => Math.round(v * 100) / 100;
export const r3 = (v) => Math.round(v * 1000) / 1000;
