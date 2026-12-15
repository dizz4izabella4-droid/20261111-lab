/**
 * ORBITAL 不具合の控え（Trouble Log）記録・保存モジュール
 * 端末内（localStorage）のみで動作し、外部通信は一切行わない。
 */

export const TLOG = Object.freeze({
  maxErrors: 20,
  maxCrumbs: 30,
  maxMessage: 300,
  maxStack: 1200,
  stallMs: 2000,
  beatMs: 5000,
  flushMs: 2000,
});

const STORAGE_KEY = 'roman.troublelog';
const REPORT_VERSION = 1;
const MAX_TAG_LENGTH = 32;
const MAX_CONTEXT_KEYS = 20;

function truncate(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.length > maxLen ? value.slice(0, maxLen) : value;
}

function toSafeString(value, fallback = '') {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return fallback;
  try {
    const s = String(value);
    return s || fallback;
  } catch {
    return fallback;
  }
}

function stripUrlQueryAndHash(url) {
  if (typeof url !== 'string' || !url) return '';
  return url.replace(/[?#].*$/, '');
}

function sanitizeStack(stack) {
  if (typeof stack !== 'string' || !stack) return '';
  const cleaned = stack.replace(
    /((?:https?|file|blob):\/\/[^\s?#)]+)[?#][^\s)]*?((?::\d+(?::\d+)?)?(?=\)|\s|$))/g,
    '$1$2'
  );
  return truncate(cleaned, TLOG.maxStack);
}

function firstLine(str) {
  if (typeof str !== 'string' || !str) return '';
  const idx = str.indexOf('\n');
  return idx === -1 ? str : str.slice(0, idx);
}

function createEmptySession(at) {
  return {
    startedAt: at,
    lastAt: at,
    clean: false,
    wasHidden: false,
    uncleanEnd: false,
    context: {},
    errors: [],
    crumbs: [],
    dropped: 0,
  };
}

function sanitizeErrorEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    kind: toSafeString(raw.kind, ''),
    message: truncate(toSafeString(raw.message, ''), TLOG.maxMessage),
    stack: sanitizeStack(toSafeString(raw.stack, '')),
    where: toSafeString(raw.where, ''),
    count: typeof raw.count === 'number' && Number.isFinite(raw.count) && raw.count > 0 ? Math.floor(raw.count) : 1,
    firstAt: typeof raw.firstAt === 'number' && Number.isFinite(raw.firstAt) ? raw.firstAt : 0,
    lastAt: typeof raw.lastAt === 'number' && Number.isFinite(raw.lastAt) ? raw.lastAt : 0,
    ms: typeof raw.ms === 'number' && Number.isFinite(raw.ms) ? raw.ms : null,
  };
}

function sanitizeCrumbEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    at: typeof raw.at === 'number' && Number.isFinite(raw.at) ? raw.at : 0,
    tag: truncate(toSafeString(raw.tag, ''), MAX_TAG_LENGTH),
    message: truncate(toSafeString(raw.message, ''), TLOG.maxMessage),
  };
}

function sanitizeContext(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  const keys = Object.keys(raw);
  let count = 0;
  for (let i = 0; i < keys.length && count < MAX_CONTEXT_KEYS; i += 1) {
    const k = keys[i];
    const v = raw[k];
    if (
      v === null ||
      typeof v === 'string' ||
      typeof v === 'boolean' ||
      (typeof v === 'number' && Number.isFinite(v))
    ) {
      out[k] = v;
      count += 1;
    }
  }
  return out;
}

function sanitizeSession(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (typeof raw.startedAt !== 'number' || !Number.isFinite(raw.startedAt)) return null;
  const errors = [];
  if (Array.isArray(raw.errors)) {
    for (let i = 0; i < raw.errors.length && errors.length < TLOG.maxErrors; i += 1) {
      const e = sanitizeErrorEntry(raw.errors[i]);
      if (e) errors.push(e);
    }
  }
  const crumbs = [];
  if (Array.isArray(raw.crumbs)) {
    const start = Math.max(0, raw.crumbs.length - TLOG.maxCrumbs);
    for (let i = start; i < raw.crumbs.length; i += 1) {
      const c = sanitizeCrumbEntry(raw.crumbs[i]);
      if (c) crumbs.push(c);
    }
  }
  return {
    startedAt: raw.startedAt,
    lastAt: typeof raw.lastAt === 'number' && Number.isFinite(raw.lastAt) ? raw.lastAt : raw.startedAt,
    clean: Boolean(raw.clean),
    wasHidden: Boolean(raw.wasHidden),
    uncleanEnd: Boolean(raw.uncleanEnd),
    context: sanitizeContext(raw.context),
    errors,
    crumbs,
    dropped: typeof raw.dropped === 'number' && Number.isFinite(raw.dropped) && raw.dropped >= 0
      ? Math.floor(raw.dropped)
      : 0,
  };
}

function cloneSession(s) {
  if (!s) return null;
  return {
    startedAt: s.startedAt,
    lastAt: s.lastAt,
    clean: s.clean,
    wasHidden: s.wasHidden,
    uncleanEnd: s.uncleanEnd,
    context: { ...s.context },
    errors: s.errors.map((e) => ({
      kind: e.kind,
      message: e.message,
      stack: e.stack,
      where: e.where,
      count: e.count,
      firstAt: e.firstAt,
      lastAt: e.lastAt,
      ms: e.ms,
    })),
    crumbs: s.crumbs.map((c) => ({
      at: c.at,
      tag: c.tag,
      message: c.message,
    })),
    dropped: s.dropped,
  };
}

function formatSeconds(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return '0';
  const sec = Math.max(0, ms) / 1000;
  return sec >= 10 ? String(Math.round(sec)) : sec.toFixed(1);
}

function formatSessionSection(title, s, isPrevious) {
  const lines = [`[${title}]`];
  if (!s) {
    lines.push('なし');
    return lines.join('\n');
  }

  if (isPrevious && s.uncleanEnd) {
    if (s.wasHidden) {
      lines.push('前回は画面が裏にある間に終わりました（端末が自動で閉じた可能性もあります）');
    } else {
      lines.push('前回は画面を開いたまま、正常に閉じられずに終わりました');
    }
  }

  lines.push(`開始からの秒数: ${formatSeconds(s.lastAt - s.startedAt)}秒`);

  const ctxKeys = Object.keys(s.context);
  if (ctxKeys.length === 0) {
    lines.push('状況: なし');
  } else {
    const parts = [];
    for (let i = 0; i < ctxKeys.length; i += 1) {
      const k = ctxKeys[i];
      parts.push(`${k}=${String(s.context[k])}`);
    }
    lines.push(`状況: ${parts.join(', ')}`);
  }

  const sortedErrors = s.errors.slice().sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.firstAt - b.firstAt;
  });

  if (sortedErrors.length === 0) {
    lines.push(`エラー: なし${s.dropped > 0 ? `（省略 ${s.dropped}件）` : ''}`);
  } else {
    lines.push(`エラー: ${sortedErrors.length}種${s.dropped > 0 ? `（省略 ${s.dropped}件）` : ''}`);
    for (let i = 0; i < sortedErrors.length; i += 1) {
      const e = sortedErrors[i];
      const meta = [];
      if (e.where) meta.push(e.where);
      if (e.ms !== null) meta.push(`最大${Math.round(e.ms)}ms`);
      const suffix = meta.length > 0 ? ` (${meta.join(', ')})` : '';
      lines.push(`- [${e.kind}] x${e.count} ${e.message}${suffix}`);
      if (e.stack) {
        lines.push(`  ${e.stack.replace(/\n/g, '\n  ')}`);
      }
    }
  }

  const recentCrumbs = s.crumbs.slice(-10);
  if (recentCrumbs.length === 0) {
    lines.push('足あと: なし');
  } else {
    lines.push(`足あと（新しい${recentCrumbs.length}件）:`);
    for (let i = 0; i < recentCrumbs.length; i += 1) {
      const c = recentCrumbs[i];
      const rel = formatSeconds(c.at - s.startedAt);
      const tagPart = c.tag ? `[${c.tag}] ` : '';
      lines.push(`- +${rel}s ${tagPart}${c.message}`);
    }
  }

  return lines.join('\n');
}

export function createTroubleLog(options) {
  const opts = options && typeof options === 'object' ? options : {};

  let activeStorage = null;
  let storageFailed = false;

  if (opts.storage === undefined) {
    try {
      if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
        activeStorage = globalThis.localStorage;
      } else {
        storageFailed = true;
      }
    } catch {
      activeStorage = null;
      storageFailed = true;
    }
  } else if (opts.storage === null) {
    activeStorage = null;
    storageFailed = false;
  } else {
    activeStorage = opts.storage;
  }

  const nowFn = typeof opts.now === 'function' ? opts.now : () => Date.now();
  const target = opts.target !== undefined
    ? opts.target
    : (typeof globalThis !== 'undefined' ? globalThis.window : null);
  const doc = opts.doc !== undefined
    ? opts.doc
    : (typeof globalThis !== 'undefined' ? globalThis.document : null);

  let installed = false;
  let disposed = false;
  let inGuard = false;

  let session = null;
  let previous = null;

  let dirty = false;
  let lastSaveAt = 0;
  let lastFrameMs = -1;
  let lastBeatFrameMs = -1;
  let lastFlushFrameMs = -1;

  const canvasCleanups = [];

  function safeNow() {
    try {
      const v = nowFn();
      if (typeof v === 'number' && Number.isFinite(v)) return v;
    } catch {
      // ignore
    }
    try {
      return Date.now();
    } catch {
      return 0;
    }
  }

  function disableStorage() {
    activeStorage = null;
    storageFailed = true;
  }

  function loadFromStorage() {
    if (!activeStorage) return null;
    try {
      const raw = activeStorage.getItem(STORAGE_KEY);
      if (typeof raw !== 'string' || !raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || parsed.version !== REPORT_VERSION) {
        return null;
      }
      return parsed;
    } catch (err) {
      // getItem 例外は保存不可として以後の書き込みを止める。JSON 破損は保存なし扱い。
      if (err && err.name !== 'SyntaxError') {
        disableStorage();
      }
      return null;
    }
  }

  function saveNow(at) {
    dirty = false;
    lastSaveAt = at;
    if (lastFrameMs >= 0) {
      lastFlushFrameMs = lastFrameMs;
    }
    if (!activeStorage || !session) return;
    try {
      const payload = JSON.stringify({
        version: REPORT_VERSION,
        session,
        previous,
      });
      activeStorage.setItem(STORAGE_KEY, payload);
    } catch {
      disableStorage();
    }
  }

  function saveDeferredOrNow(at) {
    if (at - lastSaveAt >= TLOG.flushMs) {
      saveNow(at);
    } else {
      dirty = true;
    }
  }

  function recordError(kind, message, stack, where, ms) {
    if (!installed || !session) return;
    const at = safeNow();
    const k = toSafeString(kind, 'error');
    const msg = truncate(toSafeString(message, ''), TLOG.maxMessage);
    const stk = sanitizeStack(toSafeString(stack, ''));
    const loc = toSafeString(where, '');
    const stkLine1 = firstLine(stk);
    const numMs = typeof ms === 'number' && Number.isFinite(ms) ? ms : null;

    session.lastAt = at;

    for (let i = 0; i < session.errors.length; i += 1) {
      const existing = session.errors[i];
      if (
        existing.kind === k &&
        existing.message === msg &&
        firstLine(existing.stack) === stkLine1
      ) {
        existing.count += 1;
        existing.lastAt = at;
        if (numMs !== null && (existing.ms === null || numMs > existing.ms)) {
          existing.ms = numMs;
        }
        saveDeferredOrNow(at);
        return;
      }
    }

    if (session.errors.length >= TLOG.maxErrors) {
      session.dropped += 1;
      saveDeferredOrNow(at);
      return;
    }

    session.errors.push({
      kind: k,
      message: msg,
      stack: stk,
      where: loc,
      count: 1,
      firstAt: at,
      lastAt: at,
      ms: numMs,
    });
    saveNow(at);
  }

  function addCrumb(tag, message) {
    if (!installed || !session) return false;
    const at = safeNow();
    const t = truncate(toSafeString(tag, ''), MAX_TAG_LENGTH);
    const m = truncate(toSafeString(message, ''), TLOG.maxMessage);
    session.crumbs.push({ at, tag: t, message: m });
    if (session.crumbs.length > TLOG.maxCrumbs) {
      session.crumbs.splice(0, session.crumbs.length - TLOG.maxCrumbs);
    }
    session.lastAt = at;
    saveDeferredOrNow(at);
    return true;
  }

  function guarded(fn, fallback) {
    if (inGuard) return fallback;
    inGuard = true;
    try {
      return fn();
    } catch {
      return fallback;
    } finally {
      inGuard = false;
    }
  }

  function onError(e) {
    guarded(() => {
      if (!installed) return;
      const errObj = e && e.error ? e.error : null;
      const msg = (e && typeof e.message === 'string' && e.message)
        || (errObj && typeof errObj.message === 'string' && errObj.message)
        || '';
      const stk = errObj && typeof errObj.stack === 'string' ? errObj.stack : '';
      const file = stripUrlQueryAndHash(e && typeof e.filename === 'string' ? e.filename : '');
      const line = e && typeof e.lineno === 'number' && e.lineno > 0 ? e.lineno : 0;
      const where = file ? (line ? `${file}:${line}` : file) : (line ? `:${line}` : '');
      recordError('error', msg, stk, where, null);
    });
  }

  function onUnhandledRejection(e) {
    guarded(() => {
      if (!installed) return;
      const reason = e && 'reason' in e ? e.reason : undefined;
      let msg = '';
      let stk = '';
      if (reason instanceof Error) {
        msg = toSafeString(reason.message, toSafeString(reason, '(不明)'));
        stk = typeof reason.stack === 'string' ? reason.stack : '';
      } else if (reason && typeof reason === 'object' && (typeof reason.message === 'string' || typeof reason.stack === 'string')) {
        msg = toSafeString(reason.message, '(不明)');
        stk = typeof reason.stack === 'string' ? reason.stack : '';
      } else {
        msg = toSafeString(reason, '(不明)');
      }
      recordError('rejection', msg, stk, '', null);
    });
  }

  function onVisibilityChange() {
    guarded(() => {
      if (!installed || !session || !doc) return;
      const hidden = doc.visibilityState === 'hidden';
      lastFrameMs = -1;
      if (hidden) {
        if (!session.wasHidden) {
          session.wasHidden = true;
          const at = safeNow();
          session.lastAt = at;
          saveNow(at);
        }
      } else if (session.wasHidden) {
        session.wasHidden = false;
        const at = safeNow();
        session.lastAt = at;
        saveNow(at);
      }
    });
  }

  function onPageHide() {
    guarded(() => {
      if (!installed || !session) return;
      session.clean = true;
      const at = safeNow();
      session.lastAt = at;
      saveNow(at);
    });
  }

  function onPageShow(e) {
    guarded(() => {
      if (!installed || !session) return;
      if (e && e.persisted) {
        session.clean = false;
        lastFrameMs = -1;
        const at = safeNow();
        session.lastAt = at;
        saveNow(at);
      }
    });
  }

  function getDeviceLines() {
    let ua = '不明';
    try {
      const nav = (target && target.navigator) || (typeof globalThis !== 'undefined' ? globalThis.navigator : null);
      if (nav && typeof nav.userAgent === 'string' && nav.userAgent) {
        ua = nav.userAgent;
      }
    } catch {
      ua = '不明';
    }

    let size = '不明';
    try {
      const w = target && typeof target.innerWidth === 'number' && target.innerWidth > 0
        ? target.innerWidth
        : (typeof globalThis !== 'undefined' && globalThis.screen && globalThis.screen.width ? globalThis.screen.width : null);
      const h = target && typeof target.innerHeight === 'number' && target.innerHeight > 0
        ? target.innerHeight
        : (typeof globalThis !== 'undefined' && globalThis.screen && globalThis.screen.height ? globalThis.screen.height : null);
      if (w !== null && h !== null) {
        size = `${w}×${h}`;
      }
    } catch {
      size = '不明';
    }

    let dpr = '不明';
    try {
      const ratio = target && typeof target.devicePixelRatio === 'number' && Number.isFinite(target.devicePixelRatio)
        ? target.devicePixelRatio
        : (typeof globalThis !== 'undefined' && typeof globalThis.devicePixelRatio === 'number' && Number.isFinite(globalThis.devicePixelRatio)
          ? globalThis.devicePixelRatio
          : null);
      if (ratio !== null) {
        dpr = String(ratio);
      }
    } catch {
      dpr = '不明';
    }

    return `端末: ${ua}\n画面: ${size} / devicePixelRatio: ${dpr}`;
  }

  return {
    get storageFailed() {
      return storageFailed;
    },

    install() {
      return guarded(() => {
        if (installed || disposed) return false;
        const parsed = loadFromStorage();
        if (parsed) {
          const prevSession = sanitizeSession(parsed.session);
          const savedPrevious = sanitizeSession(parsed.previous);
          if (prevSession && prevSession.clean === false) {
            previous = { ...prevSession, uncleanEnd: true };
          } else if (prevSession && prevSession.clean === true && prevSession.errors.length > 0) {
            previous = { ...prevSession, uncleanEnd: false };
          } else {
            previous = savedPrevious;
          }
        } else {
          previous = null;
        }

        const at = safeNow();
        session = createEmptySession(at);
        installed = true;
        lastFrameMs = -1;
        lastBeatFrameMs = -1;
        lastFlushFrameMs = -1;
        dirty = false;

        if (target && typeof target.addEventListener === 'function') {
          target.addEventListener('error', onError);
          target.addEventListener('unhandledrejection', onUnhandledRejection);
          target.addEventListener('pagehide', onPageHide);
          target.addEventListener('pageshow', onPageShow);
        }
        if (doc && typeof doc.addEventListener === 'function') {
          doc.addEventListener('visibilitychange', onVisibilityChange);
        }

        saveNow(at);
        return true;
      }, false);
    },

    dispose() {
      guarded(() => {
        if (!installed || disposed) return;
        if (target && typeof target.removeEventListener === 'function') {
          target.removeEventListener('error', onError);
          target.removeEventListener('unhandledrejection', onUnhandledRejection);
          target.removeEventListener('pagehide', onPageHide);
          target.removeEventListener('pageshow', onPageShow);
        }
        if (doc && typeof doc.removeEventListener === 'function') {
          doc.removeEventListener('visibilitychange', onVisibilityChange);
        }
        while (canvasCleanups.length > 0) {
          const cleanup = canvasCleanups.pop();
          try {
            cleanup();
          } catch {
            // ignore
          }
        }
        if (session) {
          session.clean = true;
          const at = safeNow();
          session.lastAt = at;
          saveNow(at);
        }
        installed = false;
        disposed = true;
      });
    },

    note(tag, message) {
      return guarded(() => addCrumb(tag, message), false);
    },

    setContext(obj) {
      return guarded(() => {
        if (!installed || !session) return false;
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;

        const keys = Object.keys(obj);
        let currentCount = Object.keys(session.context).length;
        let updated = false;

        for (let i = 0; i < keys.length; i += 1) {
          const k = keys[i];
          const v = obj[k];
          const valid =
            v === null ||
            typeof v === 'string' ||
            typeof v === 'boolean' ||
            (typeof v === 'number' && Number.isFinite(v));
          if (!valid) continue;

          const exists = Object.prototype.hasOwnProperty.call(session.context, k);
          if (!exists && currentCount >= MAX_CONTEXT_KEYS) continue;

          session.context[k] = v;
          if (!exists) currentCount += 1;
          updated = true;
        }

        if (updated) {
          const at = safeNow();
          session.lastAt = at;
          saveDeferredOrNow(at);
        }
        return updated;
      }, false);
    },

    frame(nowMs) {
      if (!installed || !session || inGuard) return;
      if (session.wasHidden) {
        lastFrameMs = -1;
        return;
      }

      const t = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : safeNow();

      if (lastFrameMs >= 0) {
        const dt = t - lastFrameMs;
        if (dt < 0) {
          lastFrameMs = t;
          lastBeatFrameMs = t;
          lastFlushFrameMs = t;
          return;
        }
        if (dt > TLOG.stallMs) {
          guarded(() => {
            recordError('stall', '描画の停止', '', '', dt);
          });
        }
      }

      lastFrameMs = t;

      if (dirty) {
        if (lastFlushFrameMs < 0 || t - lastFlushFrameMs >= TLOG.flushMs) {
          guarded(() => {
            const at = safeNow();
            if (at - lastSaveAt >= TLOG.flushMs) {
              session.lastAt = at;
              saveNow(at);
              lastFlushFrameMs = t;
              lastBeatFrameMs = t;
            }
          });
          return;
        }
      }

      if (lastBeatFrameMs < 0) {
        lastBeatFrameMs = t;
      } else if (t - lastBeatFrameMs >= TLOG.beatMs) {
        lastBeatFrameMs = t;
        guarded(() => {
          const at = safeNow();
          session.lastAt = at;
          saveNow(at);
        });
      }
    },

    watchCanvas(canvas) {
      return guarded(() => {
        if (!canvas || typeof canvas.addEventListener !== 'function') {
          return () => {};
        }

        let active = true;

        function onContextLost() {
          guarded(() => {
            if (!installed) return;
            recordError('gl_lost', 'webglcontextlost', '', '', null);
          });
        }

        function onContextRestored() {
          guarded(() => {
            if (!installed) return;
            addCrumb('gl', 'gl restored');
          });
        }

        canvas.addEventListener('webglcontextlost', onContextLost);
        canvas.addEventListener('webglcontextrestored', onContextRestored);

        function unwatch() {
          guarded(() => {
            if (!active) return;
            active = false;
            if (typeof canvas.removeEventListener === 'function') {
              canvas.removeEventListener('webglcontextlost', onContextLost);
              canvas.removeEventListener('webglcontextrestored', onContextRestored);
            }
            const idx = canvasCleanups.indexOf(unwatch);
            if (idx !== -1) canvasCleanups.splice(idx, 1);
          });
        }

        canvasCleanups.push(unwatch);
        return unwatch;
      }, () => {});
    },

    report() {
      return guarded(() => ({
        version: REPORT_VERSION,
        session: cloneSession(session),
        previous: cloneSession(previous),
      }), {
        version: REPORT_VERSION,
        session: null,
        previous: null,
      });
    },

    text() {
      return guarded(() => {
        const lines = [
          'ORBITAL 不具合の控え v1',
          getDeviceLines(),
          '',
          formatSessionSection('今回', session, false),
          '',
          formatSessionSection('前回', previous, true),
        ];
        return lines.join('\n');
      }, 'ORBITAL 不具合の控え v1');
    },

    clear() {
      guarded(() => {
        previous = null;
        if (session) {
          const at = safeNow();
          const hidden = Boolean(doc && doc.visibilityState === 'hidden');
          session = createEmptySession(at);
          session.wasHidden = hidden;
          lastFrameMs = -1;
          lastBeatFrameMs = -1;
          lastFlushFrameMs = -1;
          saveNow(at);
        } else if (activeStorage) {
          try {
            activeStorage.removeItem(STORAGE_KEY);
          } catch {
            disableStorage();
          }
        }
      });
    },
  };
}
