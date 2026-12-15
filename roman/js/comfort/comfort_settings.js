export const COMFORT = Object.freeze({
  STORAGE_KEY: 'roman.comfort',
  VERSION: 1,
  STEPS: Object.freeze([0, 0.25, 0.5, 0.75, 1]),
  SCALE_KEYS: Object.freeze([
    'shake',
    'zoom',
    'flash',
    'speedLines',
    'noise',
    'blur',
    'vibration',
  ]),
  KEYS: Object.freeze([
    'shake',
    'zoom',
    'flash',
    'speedLines',
    'noise',
    'blur',
    'vibration',
    'calmBlink',
  ]),
  LABELS: Object.freeze({
    shake: '画面のゆれ',
    zoom: '視野の広がり',
    flash: '閃光',
    speedLines: '速さの線',
    noise: '画面の乱れ',
    blur: '加速のにじみ',
    vibration: '振動',
    calmBlink: '点滅を止める',
  }),
  PRESET_ORDER: Object.freeze(['standard', 'soft', 'minimal']),
  PRESET_LABELS: Object.freeze({
    standard: '標準',
    soft: 'ひかえめ',
    minimal: '最小',
  }),
  PRESETS: Object.freeze({
    standard: Object.freeze({
      shake: 1,
      zoom: 1,
      flash: 1,
      speedLines: 1,
      noise: 1,
      blur: 1,
      vibration: 1,
      calmBlink: false,
    }),
    soft: Object.freeze({
      shake: 0.5,
      zoom: 0.5,
      flash: 0.25,
      speedLines: 0.5,
      noise: 0.5,
      blur: 0.5,
      vibration: 0.5,
      calmBlink: true,
    }),
    minimal: Object.freeze({
      shake: 0,
      zoom: 0,
      flash: 0,
      speedLines: 0,
      noise: 0,
      blur: 0,
      vibration: 0,
      calmBlink: true,
    }),
  }),
});

function isScaleKey(key) {
  return (
    key === 'shake' ||
    key === 'zoom' ||
    key === 'flash' ||
    key === 'speedLines' ||
    key === 'noise' ||
    key === 'blur' ||
    key === 'vibration'
  );
}

function normalizeScale(value) {
  const clamped = Math.min(1, Math.max(0, value));
  return Math.round(clamped * 4) / 4;
}

function detectReducedMotion(prefersReducedMotion) {
  try {
    if (typeof prefersReducedMotion === 'function') {
      return Boolean(prefersReducedMotion());
    }
    if (typeof globalThis.matchMedia === 'function') {
      return Boolean(globalThis.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
  } catch {
    return false;
  }
  return false;
}

function resolvePreset(values) {
  const order = COMFORT.PRESET_ORDER;
  const keys = COMFORT.KEYS;
  for (let i = 0; i < order.length; i += 1) {
    const name = order[i];
    const presetValues = COMFORT.PRESETS[name];
    let matched = true;
    for (let j = 0; j < keys.length; j += 1) {
      const k = keys[j];
      if (values[k] !== presetValues[k]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return name;
    }
  }
  return 'custom';
}

function cloneValues(src) {
  return {
    shake: src.shake,
    zoom: src.zoom,
    flash: src.flash,
    speedLines: src.speedLines,
    noise: src.noise,
    blur: src.blur,
    vibration: src.vibration,
    calmBlink: src.calmBlink,
  };
}

export function createComfortSettings({ storage, prefersReducedMotion } = {}) {
  const storageDisabled = storage === null;
  const useDefaultStorage = storage === undefined;

  function getStorage() {
    if (storageDisabled) {
      return null;
    }
    if (useDefaultStorage) {
      return globalThis.localStorage;
    }
    return storage;
  }

  const basePreset = detectReducedMotion(prefersReducedMotion) ? 'soft' : 'standard';
  const defaults = COMFORT.PRESETS[basePreset];
  const values = cloneValues(defaults);

  if (!storageDisabled) {
    try {
      const store = getStorage();
      if (store && typeof store.getItem === 'function') {
        const raw = store.getItem(COMFORT.STORAGE_KEY);
        if (typeof raw === 'string') {
          const parsed = JSON.parse(raw);
          if (
            parsed !== null &&
            typeof parsed === 'object' &&
            !Array.isArray(parsed) &&
            parsed.v === COMFORT.VERSION &&
            parsed.values !== null &&
            typeof parsed.values === 'object' &&
            !Array.isArray(parsed.values)
          ) {
            const saved = parsed.values;
            for (let i = 0; i < COMFORT.SCALE_KEYS.length; i += 1) {
              const key = COMFORT.SCALE_KEYS[i];
              const v = saved[key];
              if (typeof v === 'number' && Number.isFinite(v)) {
                values[key] = normalizeScale(v);
              }
            }
            if (typeof saved.calmBlink === 'boolean') {
              values.calmBlink = saved.calmBlink;
            }
          }
        }
      }
    } catch {
      // 読み出し・解析に失敗した場合は初期値のまま動作する
    }
  }

  let currentPreset = resolvePreset(values);
  let saveError = false;
  const listeners = new Set();

  function save() {
    if (storageDisabled) {
      return;
    }
    try {
      const store = getStorage();
      if (!store || typeof store.setItem !== 'function') {
        return;
      }
      const payload = JSON.stringify({
        v: COMFORT.VERSION,
        values: cloneValues(values),
      });
      store.setItem(COMFORT.STORAGE_KEY, payload);
      saveError = false;
    } catch {
      saveError = true;
    }
  }

  function get() {
    return {
      preset: currentPreset,
      values: cloneValues(values),
    };
  }

  function notify() {
    const snapshot = Array.from(listeners);
    for (let i = 0; i < snapshot.length; i += 1) {
      try {
        snapshot[i](get());
      } catch (err) {
        console.warn(err);
      }
    }
  }

  function scale(key) {
    if (isScaleKey(key)) {
      return values[key];
    }
    return 1;
  }

  function setPreset(name) {
    if (name !== 'standard' && name !== 'soft' && name !== 'minimal') {
      return false;
    }
    const target = COMFORT.PRESETS[name];
    let changed = false;
    for (let i = 0; i < COMFORT.KEYS.length; i += 1) {
      const k = COMFORT.KEYS[i];
      if (values[k] !== target[k]) {
        changed = true;
        break;
      }
    }
    if (!changed) {
      return true;
    }
    for (let i = 0; i < COMFORT.KEYS.length; i += 1) {
      const k = COMFORT.KEYS[i];
      values[k] = target[k];
    }
    currentPreset = name;
    save();
    notify();
    return true;
  }

  function setValue(key, value) {
    if (key === 'calmBlink') {
      if (typeof value !== 'boolean') {
        return false;
      }
      if (values.calmBlink === value) {
        return true;
      }
      values.calmBlink = value;
      currentPreset = resolvePreset(values);
      save();
      notify();
      return true;
    }
    if (isScaleKey(key)) {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return false;
      }
      const next = normalizeScale(value);
      if (values[key] === next) {
        return true;
      }
      values[key] = next;
      currentPreset = resolvePreset(values);
      save();
      notify();
      return true;
    }
    return false;
  }

  function reset() {
    const target = COMFORT.PRESETS.standard;
    let changed = false;
    for (let i = 0; i < COMFORT.KEYS.length; i += 1) {
      const k = COMFORT.KEYS[i];
      if (values[k] !== target[k]) {
        values[k] = target[k];
        changed = true;
      }
    }
    currentPreset = 'standard';
    save();
    if (changed) {
      notify();
    }
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') {
      return () => {};
    }
    listeners.add(fn);
    let active = true;
    return () => {
      if (!active) {
        return;
      }
      active = false;
      listeners.delete(fn);
    };
  }

  return {
    get,
    scale,
    setPreset,
    setValue,
    reset,
    subscribe,
    get saveError() {
      return saveError;
    },
  };
}
