// [2026-12-17] Gemini G47 の code/nav_lights.js（航空灯・ストロボ・ビーコンの明るさ）。
//   納品のままだと、ストロボの境目を浮動小数の割り算で比べていたため、t=0.16 秒が消灯・0.22 秒が点灯になることがあった（Dots の検品メモ）。
//   → ストロボは 1 ミリ秒単位の整数に直してから比べる（1e-6 秒の誤差は吸収）。周期 1.2 秒：0〜0.06 点灯、0.06〜0.16 消灯、0.16〜0.22 点灯、その後は消灯。
//   ビーコンは周期 2.0 秒、最初の 0.5 秒だけ山なり（sin）。左右灯・尾灯は常に 1。phase は秒で足す。負の t でも同じ周期で動く。
export function navLightIntensity(kind, t, phase = 0) {
  if (kind === 'port' || kind === 'starboard' || kind === 'tail') return 1;
  const shifted = t + phase;
  if (!Number.isFinite(shifted)) return 0;
  if (kind === 'strobe') {
    const ms = Math.floor(shifted * 1000 + 1e-6);   // 0.16 が 159.99999… になっても 160 に
    const u = ((ms % 1200) + 1200) % 1200;
    return (u < 60 || (u >= 160 && u < 220)) ? 1 : 0;
  }
  if (kind === 'beacon') {
    const period = 2.0;
    const u = ((shifted % period) + period) % period;
    return u < 0.5 ? Math.sin((Math.PI * u) / 0.5) : 0;
  }
  return 0;
}
