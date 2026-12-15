export const FLOG = Object.freeze({
  maxDt: 0.1,
  razorGap: 2.5,
  chainSec: 4,
  hitDebounceSec: 0.25,
  nearChainMin: 3,
  killChainMin: 2,
  cleanSec: 60,
  fastMps: 600,
  maxHighlights: 3,
});

const VALID_REASONS = new Set(['landed', 'down', 'friendly_fire', 'abort']);
const VALID_KILL_KINDS = new Set(['enemy', 'drone', 'swarm', 'warden', 'target']);
const VALID_HIT_SOURCES = new Set(['collision', 'enemy_fire', 'drone', 'stage', 'other']);
const VALID_MOVES = new Set(['xform', 'quickTurn', 'dodge']);

function formatMinSec(sec) {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function createInitialData() {
  return {
    episodeId: null,
    flightSec: 0,
    distanceM: 0,
    speedValidSec: 0,
    topSpeedMps: 0,
    boostSec: 0,
    formSec: { of: 0, af: 0 },
    xformCount: 0,
    quickTurnCount: 0,
    dodgeCount: 0,
    near: { count: 0, razorCount: 0, closestM: null, bestChain: 0 },
    kills: { total: 0, enemy: 0, drone: 0, swarm: 0, warden: 0, target: 0, bestChain: 0 },
    hits: { total: 0, collision: 0, enemy_fire: 0, drone: 0, stage: 0, other: 0 },
    rejected: 0,
    lastNearSec: null,
    nearChain: 0,
    lastKillSec: null,
    killChain: 0,
    lastCountedCollisionSec: null,
  };
}

function buildHighlights(data) {
  const list = [];
  const push = (id, label, value) => {
    if (list.length < FLOG.maxHighlights) {
      list.push({ id, label, value });
    }
  };

  if (data.near.closestM !== null && data.near.closestM < FLOG.razorGap) {
    push('razor', `かみそり通過 ${data.near.closestM.toFixed(1)} m`, data.near.closestM);
  }
  if (data.near.bestChain >= FLOG.nearChainMin) {
    push('near_chain', `かすめ抜け ${data.near.bestChain}連続`, data.near.bestChain);
  }
  if (data.kills.bestChain >= FLOG.killChainMin) {
    push('kill_chain', `連続撃墜 ×${data.kills.bestChain}`, data.kills.bestChain);
  }
  if (data.hits.total === 0 && data.flightSec >= FLOG.cleanSec) {
    push('clean', `無接触 ${formatMinSec(data.flightSec)}`, data.flightSec);
  }
  if (data.topSpeedMps >= FLOG.fastMps) {
    push('fast', `最高速 ${Math.round(data.topSpeedMps)} m/s`, data.topSpeedMps);
  }

  return list;
}

function buildReport(data, reason) {
  const avgSpeedMps = data.speedValidSec > 0 ? data.distanceM / data.speedValidSec : 0;
  return {
    version: 1,
    episodeId: data.episodeId,
    reason,
    flightSec: data.flightSec,
    distanceM: data.distanceM,
    topSpeedMps: data.topSpeedMps,
    avgSpeedMps,
    boostSec: data.boostSec,
    formSec: {
      of: data.formSec.of,
      af: data.formSec.af,
    },
    xformCount: data.xformCount,
    quickTurnCount: data.quickTurnCount,
    dodgeCount: data.dodgeCount,
    near: {
      count: data.near.count,
      razorCount: data.near.razorCount,
      closestM: data.near.closestM,
      bestChain: data.near.bestChain,
    },
    kills: {
      total: data.kills.total,
      enemy: data.kills.enemy,
      drone: data.kills.drone,
      swarm: data.kills.swarm,
      warden: data.kills.warden,
      target: data.kills.target,
      bestChain: data.kills.bestChain,
    },
    hits: {
      total: data.hits.total,
      collision: data.hits.collision,
      enemy_fire: data.hits.enemy_fire,
      drone: data.hits.drone,
      stage: data.hits.stage,
      other: data.hits.other,
    },
    highlights: buildHighlights(data),
    rejected: data.rejected,
  };
}

export function createFlightLog() {
  let state = 'idle';
  let data = createInitialData();
  let finishedReason = null;

  function start(options) {
    if (state === 'recording') {
      return false;
    }
    data = createInitialData();
    finishedReason = null;
    if (options && typeof options === 'object' && typeof options.episodeId === 'string') {
      data.episodeId = options.episodeId;
    } else {
      data.episodeId = null;
    }
    state = 'recording';
    return true;
  }

  function update(dt, sample) {
    if (state !== 'recording') {
      return false;
    }
    if (typeof dt !== 'number' || !Number.isFinite(dt) || dt <= 0) {
      return false;
    }
    const step = dt > FLOG.maxDt ? FLOG.maxDt : dt;
    data.flightSec += step;

    if (sample && typeof sample === 'object') {
      const { speed, form, boosting } = sample;
      if (typeof speed === 'number' && Number.isFinite(speed) && speed >= 0) {
        data.distanceM += speed * step;
        data.speedValidSec += step;
        if (speed > data.topSpeedMps) {
          data.topSpeedMps = speed;
        }
      }
      if (form === 'cruise') {
        data.formSec.of += step;
      } else if (form === 'ms') {
        data.formSec.af += step;
      }
      if (boosting === true) {
        data.boostSec += step;
      }
    }

    return true;
  }

  function event(ev) {
    if (state !== 'recording') {
      return false;
    }
    if (!ev || typeof ev !== 'object') {
      data.rejected += 1;
      return false;
    }

    const { type } = ev;
    if (type === 'near') {
      const { gap } = ev;
      if (typeof gap !== 'number' || !Number.isFinite(gap) || gap < 0) {
        data.rejected += 1;
        return false;
      }
      data.near.count += 1;
      if (gap < FLOG.razorGap) {
        data.near.razorCount += 1;
      }
      if (data.near.closestM === null || gap < data.near.closestM) {
        data.near.closestM = gap;
      }
      if (data.lastNearSec !== null && data.flightSec - data.lastNearSec < FLOG.chainSec) {
        data.nearChain += 1;
      } else {
        data.nearChain = 1;
      }
      data.lastNearSec = data.flightSec;
      if (data.nearChain > data.near.bestChain) {
        data.near.bestChain = data.nearChain;
      }
      return true;
    }

    if (type === 'kill') {
      const { kind } = ev;
      if (typeof kind !== 'string' || !VALID_KILL_KINDS.has(kind)) {
        data.rejected += 1;
        return false;
      }
      data.kills.total += 1;
      data.kills[kind] += 1;
      if (data.lastKillSec !== null && data.flightSec - data.lastKillSec < FLOG.chainSec) {
        data.killChain += 1;
      } else {
        data.killChain = 1;
      }
      data.lastKillSec = data.flightSec;
      if (data.killChain > data.kills.bestChain) {
        data.kills.bestChain = data.killChain;
      }
      return true;
    }

    if (type === 'hit') {
      const rawSource = ev.source;
      const source = typeof rawSource === 'string' && VALID_HIT_SOURCES.has(rawSource)
        ? rawSource
        : 'other';
      if (source === 'collision') {
        if (
          data.lastCountedCollisionSec !== null &&
          data.flightSec - data.lastCountedCollisionSec < FLOG.hitDebounceSec
        ) {
          return true;
        }
        data.lastCountedCollisionSec = data.flightSec;
      }
      data.hits.total += 1;
      data.hits[source] += 1;
      return true;
    }

    if (type === 'move') {
      const { name } = ev;
      if (typeof name !== 'string' || !VALID_MOVES.has(name)) {
        data.rejected += 1;
        return false;
      }
      if (name === 'xform') {
        data.xformCount += 1;
      } else if (name === 'quickTurn') {
        data.quickTurnCount += 1;
      } else if (name === 'dodge') {
        data.dodgeCount += 1;
      }
      return true;
    }

    data.rejected += 1;
    return false;
  }

  function finish(reason) {
    if (state === 'idle') {
      return null;
    }
    if (state === 'finished') {
      return buildReport(data, finishedReason);
    }
    finishedReason = typeof reason === 'string' && VALID_REASONS.has(reason) ? reason : 'abort';
    state = 'finished';
    return buildReport(data, finishedReason);
  }

  function snapshot() {
    if (state === 'idle') {
      return null;
    }
    return buildReport(data, state === 'finished' ? finishedReason : null);
  }

  function reset() {
    state = 'idle';
    data = createInitialData();
    finishedReason = null;
  }

  return {
    get state() {
      return state;
    },
    start,
    update,
    event,
    finish,
    snapshot,
    reset,
  };
}
