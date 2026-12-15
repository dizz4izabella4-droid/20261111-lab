/**
 * ORBITAL 不具合の控え（Trouble Log）表示・コピーパネル
 * 端末内のみで動作し、CSS は 1 回だけ自動で差し込む。
 */

const STYLE_ID = 'tlog-panel-style';
const CLEAR_CONFIRM_MS = 3000;

const PANEL_CSS = `
.tlog-root {
  position: fixed;
  inset: 0;
  z-index: 57;
  display: flex;
  align-items: center;
  justify-content: center;
  padding:
    max(12px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right))
    max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
  background: rgba(4, 8, 14, 0.72);
  color: var(--hud, #8dffd6);
  font-family: var(--mono, ui-monospace, monospace);
  box-sizing: border-box;
}

.tlog-root.hidden {
  display: none;
}

.tlog-card {
  width: min(760px, 100%);
  max-height: 90vh;
  max-height: 90dvh;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  background: rgba(8, 16, 24, 0.94);
  border: 1px solid rgba(141, 255, 214, 0.38);
  border-radius: 8px;
  box-sizing: border-box;
  overflow: hidden;
}

.tlog-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.tlog-title {
  margin: 0;
  font-size: 16px;
  line-height: 1.3;
  color: var(--hud, #8dffd6);
}

.tlog-summary {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  opacity: 0.9;
}

.tlog-warn {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: #ffd080;
}

.tlog-warn.hidden {
  display: none;
}

.tlog-text {
  width: 100%;
  flex: 1 1 auto;
  min-height: 110px;
  padding: 8px 10px;
  background: rgba(2, 6, 10, 0.85);
  color: var(--hud, #8dffd6);
  border: 1px solid rgba(141, 255, 214, 0.28);
  border-radius: 4px;
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 12px;
  line-height: 1.45;
  resize: none;
  box-sizing: border-box;
  user-select: text;
  -webkit-user-select: text;
  touch-action: pan-y;
}

.tlog-note {
  margin: 0;
  font-size: 11px;
  line-height: 1.4;
  opacity: 0.82;
}

.tlog-status {
  margin: 0;
  min-height: 1.3em;
  font-size: 12px;
  line-height: 1.3;
  color: #c8ffe9;
}

.tlog-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.tlog-btn {
  min-height: 44px;
  min-width: 88px;
  padding: 8px 14px;
  background: rgba(16, 34, 44, 0.92);
  color: var(--hud, #8dffd6);
  border: 1px solid rgba(141, 255, 214, 0.45);
  border-radius: 6px;
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 13px;
  cursor: pointer;
  box-sizing: border-box;
}

.tlog-btn:hover,
.tlog-btn:focus-visible {
  background: rgba(28, 60, 74, 0.96);
  outline: 2px solid var(--hud, #8dffd6);
  outline-offset: 1px;
}

.tlog-btn-danger {
  border-color: rgba(255, 160, 140, 0.65);
  color: #ffc2b4;
}
`;

const NOOP_PANEL = Object.freeze({
  show() {
    return false;
  },
  hide() {},
  get isOpen() {
    return false;
  },
  dispose() {},
});

function injectStyleOnce(doc) {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = PANEL_CSS;
  const host = doc.head || doc.documentElement;
  if (host) {
    host.appendChild(style);
  }
}

function defaultCopy(text) {
  const nav = typeof globalThis !== 'undefined' ? globalThis.navigator : null;
  if (!nav || !nav.clipboard || typeof nav.clipboard.writeText !== 'function') {
    return Promise.reject(new Error('Clipboard API unavailable'));
  }
  return nav.clipboard.writeText(text);
}

function stopEvent(e) {
  e.stopPropagation();
}

export function createTroublePanel(options) {
  const opts = options && typeof options === 'object' ? options : {};
  const log = opts.log;
  const doc = typeof globalThis !== 'undefined' ? globalThis.document : null;

  if (!log || !doc) {
    return NOOP_PANEL;
  }

  const parent = opts.parent || doc.body;
  if (!parent || typeof parent.appendChild !== 'function') {
    return NOOP_PANEL;
  }

  const copyFn = typeof opts.copy === 'function' ? opts.copy : defaultCopy;
  const onClose = typeof opts.onClose === 'function' ? opts.onClose : null;

  injectStyleOnce(doc);

  let state = 'closed'; // 'closed' | 'open' | 'disposed'
  let openToken = 0;
  let clearConfirmPending = false;
  let clearTimer = null;

  const root = doc.createElement('div');
  root.className = 'tlog-root hidden';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', '不具合の控え');

  const card = doc.createElement('div');
  card.className = 'tlog-card';

  const header = doc.createElement('div');
  header.className = 'tlog-header';

  const title = doc.createElement('h2');
  title.className = 'tlog-title';
  title.textContent = '不具合の控え';

  const summary = doc.createElement('p');
  summary.className = 'tlog-summary';

  header.appendChild(title);
  header.appendChild(summary);

  const storageWarn = doc.createElement('p');
  storageWarn.className = 'tlog-warn hidden';
  storageWarn.textContent = 'この端末には保存できません';

  const textarea = doc.createElement('textarea');
  textarea.className = 'tlog-text';
  textarea.readOnly = true;
  textarea.setAttribute('aria-label', '不具合の控え本文');

  const note = doc.createElement('p');
  note.className = 'tlog-note';
  note.textContent = 'この内容は、この端末の中にだけ保存されます。送信はしません。';

  const status = doc.createElement('p');
  status.className = 'tlog-status';
  status.setAttribute('aria-live', 'polite');

  const actions = doc.createElement('div');
  actions.className = 'tlog-actions';

  const copyBtn = doc.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'tlog-btn';
  copyBtn.textContent = 'コピー';

  const clearBtn = doc.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'tlog-btn';
  clearBtn.textContent = '消す';

  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'tlog-btn';
  closeBtn.textContent = '閉じる';

  actions.appendChild(copyBtn);
  actions.appendChild(clearBtn);
  actions.appendChild(closeBtn);

  card.appendChild(header);
  card.appendChild(storageWarn);
  card.appendChild(textarea);
  card.appendChild(note);
  card.appendChild(status);
  card.appendChild(actions);
  root.appendChild(card);

  const stopEvents = ['click', 'mousedown', 'pointerdown', 'touchstart', 'keydown'];
  for (let i = 0; i < stopEvents.length; i += 1) {
    root.addEventListener(stopEvents[i], stopEvent);
  }

  function resetClearConfirm() {
    clearConfirmPending = false;
    if (clearTimer !== null) {
      clearTimeout(clearTimer);
      clearTimer = null;
    }
    clearBtn.textContent = '消す';
    clearBtn.classList.remove('tlog-btn-danger');
  }

  function refreshContent() {
    let rep = null;
    try {
      rep = typeof log.report === 'function' ? log.report() : null;
    } catch {
      rep = null;
    }

    const errors = rep && rep.session && Array.isArray(rep.session.errors) ? rep.session.errors : [];
    let totalCount = 0;
    for (let i = 0; i < errors.length; i += 1) {
      totalCount += errors[i].count || 1;
    }
    const prevUnclean = Boolean(rep && rep.previous && rep.previous.uncleanEnd);
    summary.textContent = `今回のエラー: ${errors.length}種（計${totalCount}回） ／ 前回の異常終了: ${prevUnclean ? 'あり' : 'なし'}`;

    if (log.storageFailed) {
      storageWarn.classList.remove('hidden');
    } else {
      storageWarn.classList.add('hidden');
    }

    try {
      textarea.value = typeof log.text === 'function' ? log.text() : '';
    } catch {
      textarea.value = '';
    }
  }

  function selectAllFallback() {
    try {
      textarea.focus();
      textarea.select();
      if (typeof textarea.setSelectionRange === 'function') {
        textarea.setSelectionRange(0, textarea.value.length);
      }
    } catch {
      // ignore
    }
    status.textContent = '選んである文章を手でコピーしてください';
  }

  function onCopyClick() {
    if (state !== 'open') return;
    const token = openToken;
    const text = textarea.value;
    let result;
    try {
      result = copyFn(text);
    } catch {
      if (state === 'open' && openToken === token) {
        selectAllFallback();
      }
      return;
    }

    Promise.resolve(result).then(
      () => {
        if (state !== 'open' || openToken !== token) return;
        status.textContent = 'コピーしました';
      },
      () => {
        if (state !== 'open' || openToken !== token) return;
        selectAllFallback();
      }
    );
  }

  function onClearClick() {
    if (state !== 'open') return;
    if (!clearConfirmPending) {
      clearConfirmPending = true;
      clearBtn.textContent = 'もう一度押すと消す';
      clearBtn.classList.add('tlog-btn-danger');
      clearTimer = setTimeout(() => {
        clearTimer = null;
        if (state === 'disposed') return;
        resetClearConfirm();
      }, CLEAR_CONFIRM_MS);
      return;
    }

    resetClearConfirm();
    try {
      if (typeof log.clear === 'function') {
        log.clear();
      }
    } catch {
      // ignore
    }
    refreshContent();
    status.textContent = '控えを消しました';
  }

  function hideInternal() {
    if (state !== 'open') return;
    openToken += 1;
    resetClearConfirm();
    root.classList.add('hidden');
    state = 'closed';
  }

  function onCloseClick() {
    if (state !== 'open') return;
    hideInternal();
    if (onClose) {
      try {
        onClose();
      } catch (err) {
        if (typeof console !== 'undefined' && typeof console.warn === 'function') {
          console.warn(err);
        }
      }
    }
  }

  copyBtn.addEventListener('click', onCopyClick);
  clearBtn.addEventListener('click', onClearClick);
  closeBtn.addEventListener('click', onCloseClick);

  parent.appendChild(root);

  return {
    show() {
      if (state === 'disposed') return false;
      openToken += 1;
      resetClearConfirm();
      status.textContent = '';
      refreshContent();
      root.classList.remove('hidden');
      state = 'open';
      return true;
    },

    hide() {
      hideInternal();
    },

    get isOpen() {
      return state === 'open';
    },

    dispose() {
      if (state === 'disposed') return;
      openToken += 1;
      resetClearConfirm();
      state = 'disposed';
      root.classList.add('hidden');

      copyBtn.removeEventListener('click', onCopyClick);
      clearBtn.removeEventListener('click', onClearClick);
      closeBtn.removeEventListener('click', onCloseClick);
      for (let i = 0; i < stopEvents.length; i += 1) {
        root.removeEventListener(stopEvents[i], stopEvent);
      }

      if (root.parentNode) {
        root.parentNode.removeChild(root);
      }
    },
  };
}
