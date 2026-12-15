export const RLOG_PANEL = Object.freeze({
  playTimeoutSec: 30,
});

const STYLE_ID = 'rlog-style';
const STOP_EVENTS = ['click', 'mousedown', 'pointerdown', 'touchstart', 'keydown'];

const PANEL_CSS = `
.rlog-backdrop {
  position: fixed;
  inset: 0;
  z-index: 55;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding:
    max(12px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right))
    max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
  background: rgba(0, 4, 10, 0.62);
  color: var(--hud, #8dffd6);
  font-family: var(--mono, ui-monospace, monospace);
}
.rlog-backdrop[hidden] {
  display: none;
}
.rlog-dialog {
  display: flex;
  flex-direction: column;
  width: min(760px, 100%);
  max-height: 90vh;
  max-height: 90dvh;
  box-sizing: border-box;
  border: 1px solid rgba(141, 255, 214, 0.45);
  border-radius: 8px;
  background: rgba(6, 14, 22, 0.92);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.6);
  overflow: hidden;
}
.rlog-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-bottom: 1px solid rgba(141, 255, 214, 0.25);
  background: rgba(8, 20, 30, 0.95);
}
.rlog-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--hud, #8dffd6);
}
.rlog-close-btn,
.rlog-play-btn {
  flex: 0 0 auto;
  min-width: 44px;
  min-height: 44px;
  padding: 8px 14px;
  box-sizing: border-box;
  border: 1px solid rgba(141, 255, 214, 0.55);
  border-radius: 6px;
  background: rgba(141, 255, 214, 0.1);
  color: var(--hud, #8dffd6);
  font-family: inherit;
  font-size: 0.9rem;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
}
.rlog-close-btn:hover,
.rlog-play-btn:hover {
  background: rgba(141, 255, 214, 0.2);
}
.rlog-play-btn.rlog-playing {
  background: rgba(141, 255, 214, 0.28);
  border-color: var(--hud, #8dffd6);
}
.rlog-selected,
.rlog-close-btn:focus-visible,
.rlog-play-btn:focus-visible {
  outline: 2px solid var(--hud, #8dffd6);
  outline-offset: 2px;
  box-shadow: 0 0 0 4px rgba(141, 255, 214, 0.22);
}
.rlog-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  padding: 10px 14px;
}
.rlog-empty {
  margin: 24px 0;
  text-align: center;
  font-size: 0.95rem;
  opacity: 0.8;
}
.rlog-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid rgba(141, 255, 214, 0.16);
}
.rlog-row:last-child {
  border-bottom: none;
}
.rlog-body {
  flex: 1 1 auto;
  min-width: 0;
}
.rlog-meta {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 4px;
}
.rlog-who {
  font-size: 0.9rem;
  font-weight: 700;
}
.rlog-time {
  font-size: 0.78rem;
  opacity: 0.72;
}
.rlog-ja {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.45;
  color: #eef9f5;
  word-break: break-word;
}
.rlog-en {
  margin: 3px 0 0;
  font-size: 0.78rem;
  line-height: 1.4;
  color: rgba(215, 240, 232, 0.76);
  word-break: break-word;
}
.rlog-row-error {
  margin: 4px 0 0;
  font-size: 0.78rem;
  color: #ff9f9f;
}
.rlog-actions {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
}
.rlog-footer {
  flex: 0 0 auto;
  padding: 8px 14px;
  border-top: 1px solid rgba(141, 255, 214, 0.25);
  background: rgba(8, 20, 30, 0.95);
  font-size: 0.85rem;
  color: #ffd88d;
}
.rlog-footer[hidden] {
  display: none;
}
`;

function createNoopPanel() {
  return {
    show() {
      return false;
    },
    hide() {},
    get isOpen() {
      return false;
    },
    moveSelection() {},
    activate() {},
    dispose() {},
  };
}

function ensureStyle(doc) {
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = PANEL_CSS;
  const target = doc.head || doc.documentElement;
  if (target) {
    target.appendChild(style);
  }
}

function formatElapsed(nowSec, atSec) {
  if (typeof nowSec !== 'number' || !Number.isFinite(nowSec)) return null;
  if (typeof atSec !== 'number' || !Number.isFinite(atSec)) return null;
  const diff = nowSec - atSec;
  if (diff < 0) return null;
  const totalSec = Math.floor(diff);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')} 前`;
}

function isValidEntry(item) {
  if (!item || typeof item !== 'object') return false;
  const ja = typeof item.ja === 'string' ? item.ja : '';
  const en = typeof item.en === 'string' ? item.en : '';
  return ja.trim() !== '' || en.trim() !== '';
}

function safeNotify(fn, label) {
  if (typeof fn !== 'function') return;
  try {
    fn();
  } catch (err) {
    console.warn(`[radiolog] ${label} threw an error:`, err);
  }
}

export function createRadioLogPanel(options = {}) {
  if (typeof document === 'undefined' || !document) {
    return createNoopPanel();
  }

  const opts = options && typeof options === 'object' ? options : {};
  const voiceFactory = typeof opts.createVoice === 'function' ? opts.createVoice : null;
  const checkVoiceEnabled =
    typeof opts.isVoiceEnabled === 'function' ? opts.isVoiceEnabled : () => true;
  const onOpen = typeof opts.onOpen === 'function' ? opts.onOpen : null;
  const onClose = typeof opts.onClose === 'function' ? opts.onClose : null;

  const mountTarget =
    opts.parent && typeof opts.parent.appendChild === 'function'
      ? opts.parent
      : document.body || document.documentElement;

  if (!mountTarget) {
    return createNoopPanel();
  }

  ensureStyle(document);

  let panelState = 'closed';
  let activeVoice = null;
  let playingRow = null;
  let playToken = 0;
  let playTimer = null;
  let selectables = [];
  let selectedIndex = 0;

  const root = document.createElement('div');
  root.className = 'rlog-backdrop';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', '無線ログ');

  const dialog = document.createElement('div');
  dialog.className = 'rlog-dialog';

  const header = document.createElement('div');
  header.className = 'rlog-header';

  const titleEl = document.createElement('h2');
  titleEl.className = 'rlog-title';
  titleEl.textContent = '無線ログ';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'rlog-close-btn';
  closeBtn.textContent = '閉じる';

  header.appendChild(titleEl);
  header.appendChild(closeBtn);

  const listEl = document.createElement('div');
  listEl.className = 'rlog-list';

  const footerEl = document.createElement('div');
  footerEl.className = 'rlog-footer';
  footerEl.hidden = true;

  dialog.appendChild(header);
  dialog.appendChild(listEl);
  dialog.appendChild(footerEl);
  root.appendChild(dialog);
  mountTarget.appendChild(root);

  const stopPropHandler = (e) => {
    e.stopPropagation();
  };
  for (const evName of STOP_EVENTS) {
    root.addEventListener(evName, stopPropHandler);
  }

  function clearPlayTimer() {
    if (playTimer !== null) {
      clearTimeout(playTimer);
      playTimer = null;
    }
  }

  function setFooterNotice(text) {
    if (text) {
      footerEl.textContent = text;
      footerEl.hidden = false;
    } else {
      footerEl.textContent = '';
      footerEl.hidden = true;
    }
  }

  function stopPlayback() {
    playToken += 1;
    clearPlayTimer();
    const voice = activeVoice;
    const row = playingRow;
    activeVoice = null;
    playingRow = null;

    if (voice) {
      try {
        voice.onended = null;
        voice.onerror = null;
      } catch {
        // Ignore non-writable handler cleanup failures.
      }
      try {
        if (typeof voice.pause === 'function') {
          voice.pause();
        }
      } catch {
        // Swallow pause errors and return to idle.
      }
    }

    if (row) {
      row.btn.textContent = '聞く';
      row.btn.classList.remove('rlog-playing');
    }
  }

  function updateSelectionHighlight() {
    for (let i = 0; i < selectables.length; i += 1) {
      const isSelected = i === selectedIndex;
      selectables[i].el.classList.toggle('rlog-selected', isSelected);
      if (isSelected && typeof selectables[i].el.scrollIntoView === 'function') {
        try {
          selectables[i].el.scrollIntoView({ block: 'nearest' });
        } catch {
          // Ignore scrollIntoView errors in limited environments.
        }
      }
    }
  }

  function handleUserClose() {
    if (panelState !== 'open') return;
    stopPlayback();
    panelState = 'closed';
    root.hidden = true;
    safeNotify(onClose, 'onClose');
  }

  closeBtn.addEventListener('click', handleUserClose);

  function handlePlayClick(row) {
    if (panelState !== 'open') return;

    if (playingRow === row) {
      stopPlayback();
      return;
    }

    stopPlayback();
    setFooterNotice('');
    row.errorEl.textContent = '';
    row.errorEl.hidden = true;

    let enabled = false;
    try {
      enabled = Boolean(checkVoiceEnabled());
    } catch {
      enabled = false;
    }

    if (!enabled) {
      setFooterNotice('声はオフです');
      return;
    }

    const token = playToken + 1;
    playToken = token;

    let voice;
    try {
      voice = voiceFactory ? voiceFactory(row.voiceUrl) : null;
    } catch {
      row.errorEl.textContent = '再生できません';
      row.errorEl.hidden = false;
      return;
    }

    if (!voice || typeof voice.play !== 'function') {
      row.errorEl.textContent = '再生できません';
      row.errorEl.hidden = false;
      return;
    }

    activeVoice = voice;
    playingRow = row;
    row.btn.textContent = '停止';
    row.btn.classList.add('rlog-playing');

    let handled = false;
    const finish = (isError) => {
      if (handled || token !== playToken) return;
      handled = true;
      clearPlayTimer();
      const targetRow = playingRow;
      activeVoice = null;
      playingRow = null;
      if (targetRow) {
        targetRow.btn.textContent = '聞く';
        targetRow.btn.classList.remove('rlog-playing');
        if (isError) {
          targetRow.errorEl.textContent = '再生できません';
          targetRow.errorEl.hidden = false;
        }
      }
    };

    try {
      voice.onended = () => finish(false);
      voice.onerror = () => finish(true);
    } catch {
      finish(true);
      return;
    }

    playTimer = setTimeout(() => {
      if (token !== playToken) return;
      stopPlayback();
    }, RLOG_PANEL.playTimeoutSec * 1000);

    let playResult;
    try {
      playResult = voice.play();
    } catch {
      finish(true);
      return;
    }

    if (playResult && typeof playResult.then === 'function') {
      playResult.then(undefined, () => {
        finish(true);
      });
    }
  }

  function renderEntries(entries, nowSec) {
    while (listEl.firstChild) {
      listEl.removeChild(listEl.firstChild);
    }

    selectables = [{ el: closeBtn, action: handleUserClose }];
    selectedIndex = 0;

    let renderedCount = 0;
    for (let i = 0; i < entries.length; i += 1) {
      const item = entries[i];
      if (!isValidEntry(item)) continue;
      renderedCount += 1;

      const rowEl = document.createElement('div');
      rowEl.className = 'rlog-row';

      const bodyEl = document.createElement('div');
      bodyEl.className = 'rlog-body';

      const metaEl = document.createElement('div');
      metaEl.className = 'rlog-meta';

      const speaker = typeof item.speaker === 'string' ? item.speaker : '';
      const whoText = typeof item.who === 'string' && item.who.length > 0 ? item.who : speaker;
      const color =
        typeof item.color === 'string' && item.color.trim().length > 0
          ? item.color
          : '#8dffd6';

      const whoEl = document.createElement('span');
      whoEl.className = 'rlog-who';
      whoEl.style.color = color;
      whoEl.textContent = whoText;
      metaEl.appendChild(whoEl);

      const elapsedText = formatElapsed(nowSec, item.atSec);
      if (elapsedText !== null) {
        const timeEl = document.createElement('span');
        timeEl.className = 'rlog-time';
        timeEl.textContent = elapsedText;
        metaEl.appendChild(timeEl);
      }

      bodyEl.appendChild(metaEl);

      const jaText = typeof item.ja === 'string' ? item.ja : '';
      if (jaText.trim() !== '') {
        const jaEl = document.createElement('p');
        jaEl.className = 'rlog-ja';
        jaEl.textContent = jaText;
        bodyEl.appendChild(jaEl);
      }

      const enText = typeof item.en === 'string' ? item.en : '';
      if (enText.trim() !== '') {
        const enEl = document.createElement('p');
        enEl.className = 'rlog-en';
        enEl.textContent = enText;
        bodyEl.appendChild(enEl);
      }

      const errorEl = document.createElement('p');
      errorEl.className = 'rlog-row-error';
      errorEl.hidden = true;
      bodyEl.appendChild(errorEl);

      rowEl.appendChild(bodyEl);

      const voiceUrl =
        typeof item.voiceUrl === 'string' && item.voiceUrl.length > 0 ? item.voiceUrl : null;
      if (voiceFactory && voiceUrl) {
        const actionsEl = document.createElement('div');
        actionsEl.className = 'rlog-actions';

        const playBtn = document.createElement('button');
        playBtn.type = 'button';
        playBtn.className = 'rlog-play-btn';
        playBtn.textContent = '聞く';

        const rowRecord = {
          btn: playBtn,
          errorEl,
          voiceUrl,
        };
        const onClick = () => handlePlayClick(rowRecord);
        playBtn.addEventListener('click', onClick);

        actionsEl.appendChild(playBtn);
        rowEl.appendChild(actionsEl);
        selectables.push({ el: playBtn, action: onClick });
      }

      listEl.appendChild(rowEl);
    }

    if (renderedCount === 0) {
      const emptyEl = document.createElement('p');
      emptyEl.className = 'rlog-empty';
      emptyEl.textContent = 'まだ無線はありません。';
      listEl.appendChild(emptyEl);
    }

    updateSelectionHighlight();
  }

  function show(entries, showOptions = {}) {
    if (panelState === 'disposed') return false;
    if (!Array.isArray(entries)) return false;

    const nowSec =
      showOptions && typeof showOptions === 'object' ? showOptions.nowSec : undefined;

    stopPlayback();
    setFooterNotice('');
    renderEntries(entries, nowSec);

    const wasClosed = panelState === 'closed';
    panelState = 'open';
    root.hidden = false;
    listEl.scrollTop = listEl.scrollHeight;

    if (wasClosed) {
      safeNotify(onOpen, 'onOpen');
    }

    return true;
  }

  function hide() {
    if (panelState !== 'open') return;
    stopPlayback();
    panelState = 'closed';
    root.hidden = true;
  }

  function moveSelection(delta) {
    if (panelState !== 'open') return;
    if (typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) return;
    if (selectables.length === 0) return;

    const step = delta > 0 ? 1 : -1;
    const nextIndex = Math.max(0, Math.min(selectables.length - 1, selectedIndex + step));
    if (nextIndex !== selectedIndex) {
      selectedIndex = nextIndex;
      updateSelectionHighlight();
    }
  }

  function activate() {
    if (panelState !== 'open') return;
    const current = selectables[selectedIndex];
    if (current && typeof current.action === 'function') {
      current.action();
    }
  }

  function dispose() {
    if (panelState === 'disposed') return;
    stopPlayback();
    panelState = 'disposed';

    for (const evName of STOP_EVENTS) {
      root.removeEventListener(evName, stopPropHandler);
    }
    closeBtn.removeEventListener('click', handleUserClose);

    while (listEl.firstChild) {
      listEl.removeChild(listEl.firstChild);
    }
    if (root.parentNode) {
      root.parentNode.removeChild(root);
    }
    selectables = [];
    selectedIndex = 0;
  }

  return {
    show,
    hide,
    get isOpen() {
      return panelState === 'open';
    },
    moveSelection,
    activate,
    dispose,
  };
}
