export const RLOG = Object.freeze({
  capacity: 50,
  dupSec: 1.0,
  maxText: 300,
});

function toValidCapacity(value) {
  return Number.isInteger(value) && value >= 1 ? value : RLOG.capacity;
}

function clampText(value) {
  if (typeof value !== 'string') return '';
  return value.length > RLOG.maxText ? value.slice(0, RLOG.maxText) : value;
}

function copyEntry(entry) {
  return {
    id: entry.id,
    atSec: entry.atSec,
    speaker: entry.speaker,
    who: entry.who,
    color: entry.color,
    ja: entry.ja,
    en: entry.en,
    voiceUrl: entry.voiceUrl,
  };
}

export function createRadioLog(options = {}) {
  const rawCapacity = options && typeof options === 'object' ? options.capacity : undefined;
  const capacity = toValidCapacity(rawCapacity);

  const items = [];
  let nextId = 1;

  function add(line, atSec) {
    try {
      if (!line || typeof line !== 'object') return null;
      if (typeof atSec !== 'number' || !Number.isFinite(atSec) || atSec < 0) return null;

      const speaker = typeof line.speaker === 'string' ? line.speaker : '';
      const who = typeof line.who === 'string' && line.who.length > 0 ? line.who : speaker;
      const color =
        typeof line.color === 'string' && line.color.trim().length > 0
          ? line.color
          : '#8dffd6';
      const ja = clampText(line.ja);
      const en = clampText(line.en);

      if (ja.trim() === '' && en.trim() === '') return null;

      const voiceUrl =
        typeof line.voiceUrl === 'string' && line.voiceUrl.length > 0 ? line.voiceUrl : null;

      const normalizedSec = atSec === 0 ? 0 : atSec;
      const prev = items.length > 0 ? items[items.length - 1] : null;
      if (
        prev &&
        prev.speaker === speaker &&
        prev.ja === ja &&
        prev.en === en &&
        Math.abs(normalizedSec - prev.atSec) < RLOG.dupSec
      ) {
        return null;
      }

      const entry = {
        id: nextId++,
        atSec: normalizedSec,
        speaker,
        who,
        color,
        ja,
        en,
        voiceUrl,
      };

      items.push(entry);
      if (items.length > capacity) {
        items.splice(0, items.length - capacity);
      }

      return copyEntry(entry);
    } catch {
      return null;
    }
  }

  function entries() {
    return items.map(copyEntry);
  }

  function clear() {
    items.length = 0;
  }

  return {
    add,
    entries,
    get size() {
      return items.length;
    },
    clear,
  };
}
