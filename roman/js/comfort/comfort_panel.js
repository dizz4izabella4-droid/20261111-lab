import { COMFORT } from './comfort_settings.js';

const PANEL_STYLE_ID = 'cmf-panel-style';

const PANEL_CSS = `
.cmf-overlay {
  position: fixed;
  inset: 0;
  z-index: 56;
  display: flex;
  align-items: center;
  justify-content: center;
  padding:
    max(12px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right))
    max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
  background: rgba(4, 8, 14, 0.72);
  box-sizing: border-box;
  font-family: var(--mono, ui-monospace, monospace);
  color: var(--hud, #8dffd6);
}

.cmf-panel {
  width: min(760px, 100%);
  max-height: 90vh;
  max-height: 90dvh;
  display: flex;
  flex-direction: column;
  background: rgba(8, 14, 22, 0.92);
  border: 1px solid var(--hud, #8dffd6);
  border-radius: 8px;
  box-sizing: border-box;
  overflow: hidden;
  color: var(--hud, #8dffd6);
}

.cmf-scroll {
  overflow-y: auto;
  touch-action: pan-y;
  overscroll-behavior: contain;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cmf-title {
  margin: 0;
  font-size: 18px;
  line-height: 1.3;
  letter-spacing: 0.06em;
}

.cmf-row {
  border: 1px solid rgba(141, 255, 214, 0.25);
  border-radius: 6px;
  padding: 8px 10px;
  background: rgba(141, 255, 214, 0.04);
  box-sizing: border-box;
}

.cmf-row.cmf-selected {
  border-color: var(--hud, #8dffd6);
  background: rgba(141, 255, 214, 0.14);
}

.cmf-preset-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.cmf-preset-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  flex: 1 1 auto;
}

.cmf-custom-label {
  font-size: 13px;
  padding: 4px 8px;
  border: 1px dashed var(--hud, #8dffd6);
  border-radius: 4px;
  white-space: nowrap;
}

.cmf-custom-label[hidden] {
  display: none;
}

.cmf-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
}

@media (min-width: 600px) {
  .cmf-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.cmf-item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cmf-label {
  font-size: 14px;
  line-height: 1.3;
}

.cmf-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.cmf-value {
  min-width: 44px;
  text-align: center;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.cmf-btn {
  min-width: 44px;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid rgba(141, 255, 214, 0.55);
  border-radius: 6px;
  background: rgba(8, 18, 28, 0.85);
  color: var(--hud, #8dffd6);
  font-family: inherit;
  font-size: 14px;
  cursor: pointer;
  box-sizing: border-box;
}

.cmf-btn:focus-visible {
  outline: 2px solid var(--hud, #8dffd6);
  outline-offset: 2px;
}

.cmf-btn.cmf-active {
  background: var(--hud, #8dffd6);
  color: #061018;
  border-color: var(--hud, #8dffd6);
  font-weight: 700;
}

.cmf-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.cmf-note {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
  opacity: 0.88;
}

.cmf-error {
  margin: 0;
  font-size: 13px;
  line-height: 1.4;
  padding: 6px 10px;
  border: 1px solid var(--hud, #8dffd6);
  border-radius: 4px;
}

.cmf-error[hidden] {
  display: none;
}

.cmf-close-row {
  display: flex;
  justify-content: flex-end;
}
`;

const STOP_EVENTS = ['click', 'mousedown', 'pointerdown', 'touchstart', 'keydown'];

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
    adjust() {},
    activate() {},
    dispose() {},
  };
}

export function createComfortPanel({ settings, parent, onClose } = {}) {
  const doc = (parent && parent.ownerDocument) || globalThis.document;
  const mountParent = parent || (doc && doc.body);

  if (!settings || !doc || !mountParent) {
    return createNoopPanel();
  }

  if (!doc.getElementById(PANEL_STYLE_ID)) {
    const styleEl = doc.createElement('style');
    styleEl.id = PANEL_STYLE_ID;
    styleEl.textContent = PANEL_CSS;
    const styleContainer = doc.head || doc.body || mountParent;
    styleContainer.appendChild(styleEl);
  }

  let state = 'closed';
  let selectedIndex = 0;

  const overlay = doc.createElement('div');
  overlay.className = 'cmf-overlay';

  const panel = doc.createElement('div');
  panel.className = 'cmf-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', '演出の強さ');

  const scrollBox = doc.createElement('div');
  scrollBox.className = 'cmf-scroll';

  const title = doc.createElement('h2');
  title.className = 'cmf-title';
  title.textContent = '演出の強さ';
  scrollBox.appendChild(title);

  const rows = [];

  // 行0: 組の行
  const presetRow = doc.createElement('div');
  presetRow.className = 'cmf-row cmf-preset-row';

  const presetButtonsWrap = doc.createElement('div');
  presetButtonsWrap.className = 'cmf-preset-buttons';

  const presetButtons = {};
  for (let i = 0; i < COMFORT.PRESET_ORDER.length; i += 1) {
    const presetName = COMFORT.PRESET_ORDER[i];
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'cmf-btn cmf-preset-btn';
    btn.textContent = COMFORT.PRESET_LABELS[presetName];
    btn.addEventListener('click', () => {
      selectedIndex = 0;
      settings.setPreset(presetName);
      render();
    });
    presetButtons[presetName] = btn;
    presetButtonsWrap.appendChild(btn);
  }

  const customLabel = doc.createElement('span');
  customLabel.className = 'cmf-custom-label';
  customLabel.textContent = '自分で調整';
  customLabel.hidden = true;

  presetRow.appendChild(presetButtonsWrap);
  presetRow.appendChild(customLabel);
  scrollBox.appendChild(presetRow);
  rows.push({ type: 'preset', el: presetRow });

  // 行1〜7: 倍率7項目
  const grid = doc.createElement('div');
  grid.className = 'cmf-grid';

  const itemRefs = {};
  for (let i = 0; i < COMFORT.SCALE_KEYS.length; i += 1) {
    const key = COMFORT.SCALE_KEYS[i];
    const rowIndex = rows.length;

    const rowEl = doc.createElement('div');
    rowEl.className = 'cmf-row cmf-item-row';

    const labelEl = doc.createElement('span');
    labelEl.className = 'cmf-label';
    labelEl.textContent = COMFORT.LABELS[key];

    const controlsEl = doc.createElement('div');
    controlsEl.className = 'cmf-controls';

    const decBtn = doc.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'cmf-btn cmf-step-btn';
    decBtn.textContent = '−';
    decBtn.setAttribute('aria-label', `${COMFORT.LABELS[key]}を下げる`);
    decBtn.addEventListener('click', () => {
      selectedIndex = rowIndex;
      const cur = settings.scale(key);
      settings.setValue(key, cur - 0.25);
      render();
    });

    const valEl = doc.createElement('span');
    valEl.className = 'cmf-value';

    const incBtn = doc.createElement('button');
    incBtn.type = 'button';
    incBtn.className = 'cmf-btn cmf-step-btn';
    incBtn.textContent = '＋';
    incBtn.setAttribute('aria-label', `${COMFORT.LABELS[key]}を上げる`);
    incBtn.addEventListener('click', () => {
      selectedIndex = rowIndex;
      const cur = settings.scale(key);
      settings.setValue(key, cur + 0.25);
      render();
    });

    controlsEl.appendChild(decBtn);
    controlsEl.appendChild(valEl);
    controlsEl.appendChild(incBtn);
    rowEl.appendChild(labelEl);
    rowEl.appendChild(controlsEl);
    grid.appendChild(rowEl);

    itemRefs[key] = { decBtn, valEl, incBtn };
    rows.push({ type: 'scale', key, el: rowEl });
  }
  scrollBox.appendChild(grid);

  // 行8: 点滅を止める
  const blinkRowIndex = rows.length;
  const blinkRow = doc.createElement('div');
  blinkRow.className = 'cmf-row cmf-item-row';

  const blinkLabel = doc.createElement('span');
  blinkLabel.className = 'cmf-label';
  blinkLabel.textContent = COMFORT.LABELS.calmBlink;

  const blinkBtn = doc.createElement('button');
  blinkBtn.type = 'button';
  blinkBtn.className = 'cmf-btn cmf-toggle-btn';
  blinkBtn.addEventListener('click', () => {
    selectedIndex = blinkRowIndex;
    const cur = Boolean(settings.get().values.calmBlink);
    settings.setValue('calmBlink', !cur);
    render();
  });

  blinkRow.appendChild(blinkLabel);
  blinkRow.appendChild(blinkBtn);
  scrollBox.appendChild(blinkRow);
  rows.push({ type: 'blink', el: blinkRow });

  // 補足文
  const noteEl = doc.createElement('p');
  noteEl.className = 'cmf-note';
  noteEl.textContent = '敵の攻撃の予告や被弾の知らせは弱まりません。';
  scrollBox.appendChild(noteEl);

  // 保存エラー表示
  const errorEl = doc.createElement('p');
  errorEl.className = 'cmf-error';
  errorEl.textContent = 'この端末には保存できません';
  errorEl.hidden = true;
  scrollBox.appendChild(errorEl);

  // 行9: 閉じる
  const closeRowIndex = rows.length;
  const closeRow = doc.createElement('div');
  closeRow.className = 'cmf-row cmf-close-row';

  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'cmf-btn cmf-close-btn';
  closeBtn.textContent = '閉じる';
  closeBtn.addEventListener('click', () => {
    selectedIndex = closeRowIndex;
    closeWithCallback();
  });

  closeRow.appendChild(closeBtn);
  scrollBox.appendChild(closeRow);
  rows.push({ type: 'close', el: closeRow });

  panel.appendChild(scrollBox);
  overlay.appendChild(panel);

  function stopEvent(ev) {
    ev.stopPropagation();
  }

  for (let i = 0; i < STOP_EVENTS.length; i += 1) {
    overlay.addEventListener(STOP_EVENTS[i], stopEvent);
  }

  function updateSelectionHighlight() {
    for (let i = 0; i < rows.length; i += 1) {
      rows[i].el.classList.toggle('cmf-selected', i === selectedIndex);
    }
  }

  function render() {
    if (state === 'disposed') {
      return;
    }
    const current = settings.get();
    const { preset, values } = current;

    for (let i = 0; i < COMFORT.PRESET_ORDER.length; i += 1) {
      const name = COMFORT.PRESET_ORDER[i];
      const active = preset === name;
      presetButtons[name].classList.toggle('cmf-active', active);
      presetButtons[name].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    customLabel.hidden = preset !== 'custom';

    for (let i = 0; i < COMFORT.SCALE_KEYS.length; i += 1) {
      const key = COMFORT.SCALE_KEYS[i];
      const val = values[key];
      const refs = itemRefs[key];
      refs.valEl.textContent = `${Math.round(val * 100)}%`;
      refs.decBtn.disabled = val <= 0;
      refs.incBtn.disabled = val >= 1;
    }

    const calm = Boolean(values.calmBlink);
    blinkBtn.textContent = calm ? 'する' : 'しない';
    blinkBtn.classList.toggle('cmf-active', calm);
    blinkBtn.setAttribute('aria-pressed', calm ? 'true' : 'false');

    errorEl.hidden = !Boolean(settings.saveError);

    updateSelectionHighlight();
  }

  function closeWithCallback() {
    if (state !== 'open') {
      return;
    }
    hide();
    if (typeof onClose === 'function') {
      try {
        onClose();
      } catch (err) {
        console.warn(err);
      }
    }
  }

  const unsubscribe =
    typeof settings.subscribe === 'function'
      ? settings.subscribe(() => {
          if (state === 'open') {
            render();
          }
        })
      : () => {};

  function show() {
    if (state === 'disposed') {
      return false;
    }
    if (state === 'open') {
      return true;
    }
    state = 'open';
    selectedIndex = 0;
    render();
    if (!overlay.parentNode) {
      mountParent.appendChild(overlay);
    }
    return true;
  }

  function hide() {
    if (state !== 'open') {
      return;
    }
    state = 'closed';
    if (overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
    }
  }

  function moveSelection(delta) {
    if (state !== 'open' || typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) {
      return;
    }
    const step = delta > 0 ? 1 : -1;
    const next = Math.min(rows.length - 1, Math.max(0, selectedIndex + step));
    if (next !== selectedIndex) {
      selectedIndex = next;
      updateSelectionHighlight();
      if (typeof rows[selectedIndex].el.scrollIntoView === 'function') {
        try {
          rows[selectedIndex].el.scrollIntoView({ block: 'nearest' });
        } catch {
          // scrollIntoView 非対応環境は無視する
        }
      }
    }
  }

  function adjust(delta) {
    if (state !== 'open' || typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) {
      return;
    }
    const dir = delta > 0 ? 1 : -1;
    const row = rows[selectedIndex];
    if (!row) {
      return;
    }
    if (row.type === 'preset') {
      const currentPreset = settings.get().preset;
      const idx = COMFORT.PRESET_ORDER.indexOf(currentPreset);
      if (idx === -1) {
        settings.setPreset(dir > 0 ? COMFORT.PRESET_ORDER[0] : COMFORT.PRESET_ORDER[COMFORT.PRESET_ORDER.length - 1]);
      } else {
        const nextIdx = Math.min(COMFORT.PRESET_ORDER.length - 1, Math.max(0, idx + dir));
        settings.setPreset(COMFORT.PRESET_ORDER[nextIdx]);
      }
      render();
      return;
    }
    if (row.type === 'scale') {
      const cur = settings.scale(row.key);
      settings.setValue(row.key, cur + dir * 0.25);
      render();
      return;
    }
    if (row.type === 'blink') {
      const cur = Boolean(settings.get().values.calmBlink);
      settings.setValue('calmBlink', !cur);
      render();
    }
  }

  function activate() {
    if (state !== 'open') {
      return;
    }
    const row = rows[selectedIndex];
    if (!row) {
      return;
    }
    if (row.type === 'blink') {
      const cur = Boolean(settings.get().values.calmBlink);
      settings.setValue('calmBlink', !cur);
      render();
      return;
    }
    if (row.type === 'close') {
      closeWithCallback();
    }
  }

  function dispose() {
    if (state === 'disposed') {
      return;
    }
    state = 'disposed';
    unsubscribe();
    for (let i = 0; i < STOP_EVENTS.length; i += 1) {
      overlay.removeEventListener(STOP_EVENTS[i], stopEvent);
    }
    if (overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
    }
    if (!doc.querySelector('.cmf-overlay')) {
      const styleEl = doc.getElementById(PANEL_STYLE_ID);
      if (styleEl && styleEl.parentNode) {
        styleEl.parentNode.removeChild(styleEl);
      }
    }
  }

  return {
    show,
    hide,
    get isOpen() {
      return state === 'open';
    },
    moveSelection,
    adjust,
    activate,
    dispose,
  };
}
