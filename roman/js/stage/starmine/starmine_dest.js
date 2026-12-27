// starmine_dest.js — STARMINE の行き先。舞台（採掘環・岩の帯・塵・灯り・航空灯・溶接の火花）は millring_dest.js の build をそのまま呼ぶ。
// 変えるのは遊びの中身（game）だけ。millring のファイルは書き換えない。
import { build as buildMillring } from '../millring/millring_dest.js';
import { SM } from './starmine_config.js';
import { StarmineGame, makePath } from './starmine_game.js';

export async function build(THREE, opts = {}) {
  const b = await buildMillring(THREE, opts), base = b.dispose;
  clearRocks(b.belt, makePath(THREE));
  let game = null;
  return { ...b,
    game(ctx) { if (game) game.dispose(); game = new StarmineGame(ctx, b.plant, b.belt); return game; },
    dispose() { if (game) game.dispose(); base(); },
  };
}

/** 遊覧の道にかかる岩を、この行き先の岩の帯からだけ外す（配置の計算は millring と同じ） */
export function clearRocks(belt, path) {
  const rocks = belt && belt.rocks; if (!rocks || !rocks._rocks) return 0;
  const pts = path.getSpacedPoints(160); let n = 0;
  for (const rec of rocks._rocks) {
    if (!rec || !rec.alive) continue;
    const lim = SM.rockClear + rec.radius;
    if (pts.some(p => p.distanceToSquared(rec.pos) < lim * lim)) { rec.alive = false; rocks._aliveRocks--; n++; }
  }
  rocks._dirty = true; return n;
}
