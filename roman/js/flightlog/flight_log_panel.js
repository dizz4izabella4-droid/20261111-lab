const STYLE_ID = 'flog-style';

const REASON_LABELS = Object.freeze({
  landed: '帰艦',
  down: '撃墜された',
  friendly_fire: '味方への誤射',
  abort: '中断',
});

const KILL_KINDS = ['enemy', 'drone', 'swarm', 'warden', 'target'];

const PANEL_CSS = `
.flog-overlay {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(3, 10, 8, 0.72);
  color: var(--hud, #8dffd6);
  font-family: var(--mono, ui-monospace, monospace);
  box-sizing: border-box;
  padding:
    max(12px, env(safe-area-inset-top))
    max(12px, env(safe-area-inset-right))
    max(12px, env(safe-area-inset-bottom))
    max(12px, env(safe-area-inset-left));
}
.flog-overlay[hidden] {
  display: none;
}
.flog-panel {
  width: min(760px, 100%);
  max-height: 90vh;
  max-height: 90dvh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  background: rgba(6, 18, 15, 0.94);
  border: 1px solid var(--hud-dim, rgba(141, 255, 214, .45));
  border-radius: 6px;
  padding: 12px 16px;
  box-sizing: border-box;
  box-shadow: 0 0 24px rgba(0, 0, 0, 0.65);
}
.flog-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--hud-dim, rgba(141, 255, 214, .45));
  padding-bottom: 8px;
  margin-bottom: 10px;
}
.flog-title {
  margin: 0;
  font-size: 16px;
  letter-spacing: 0.08em;
  color: var(--hud, #8dffd6);
}
.flog-reason {
  font-size: 12px;
  padding: 2px 8px;
  border: 1px solid var(--hud-dim, rgba(141, 255, 214, .45));
  border-radius: 3px;
  color: var(--hud, #8dffd6);
}
.flog-section {
  border: 1px solid var(--hud-dim, rgba(141, 255, 214, .45));
  border-radius: 4px;
  padding: 8px 10px;
  background: rgba(10, 28, 23, 0.45);
}
.flog-section-title {
  margin: 0 0 6px 0;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--hud-dim, rgba(141, 255, 214, .45));
}
.flog-highlights {
  margin-bottom: 10px;
}
.flog-highlight-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 6px 10px;
}
.flog-highlight-item {
  font-size: 13px;
  padding: 3px 8px;
  border: 1px solid var(--hud-dim, rgba(141, 255, 214, .45));
  border-radius: 3px;
  background: rgba(141, 255, 214, 0.08);
}
.flog-highlight-empty {
  margin: 0;
  font-size: 12px;
  color: var(--hud-dim, rgba(141, 255, 214, .45));
}
.flog-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
  margin-bottom: 10px;
}
.flog-dl {
  margin: 0;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 10px;
  font-size: 12px;
  line-height: 1.35;
}
.flog-dt {
  color: var(--hud-dim, rgba(141, 255, 214, .45));
  white-space: nowrap;
}
.flog-dd {
  margin: 0;
  text-align: right;
  color: var(--hud, #8dffd6);
  word-break: break-word;
}
.flog-footer {
  display: flex;
  justify-content: flex-end;
}
.flog-close {
  min-width: 44px;
  min-height: 44px;
  padding: 10px 24px;
  border: 1px solid var(--hud, #8dffd6);
  border-radius: 4px;
  background: rgba(141, 255, 214, 0.12);
  color: var(--hud, #8dffd6);
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 13px;
  letter-spacing: 0.08em;
  cursor: pointer;
}
.flog-close:hover,
.flog-close:focus-visible {
  background: rgba(141, 255, 214, 0.24);
  outline: 1px solid var(--hud, #8dffd6);
}
@media (max-width: 599px) {
  .flog-grid {
    grid-template-columns: 1fr;
  }
}
`;

function injectStyles() {
  if (document.getElementById(STYLE_ID)) {
    return;
  }
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = PANEL_CSS;
  const target = document.head || document.documentElement;
  if (target) {
    target.appendChild(style);
  }
}

function isFiniteNonNeg(v) {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

function formatTime(sec) {
  if (!isFiniteNonNeg(sec)) {
    return '—';
  }
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatDistance(m) {
  if (!isFiniteNonNeg(m)) {
    return '—';
  }
  if (m < 1000) {
    const rounded = Math.round(m);
    return rounded >= 1000 ? '1.0 km' : `${rounded} m`;
  }
  return `${(m / 1000).toFixed(1)} km`;
}

function formatSpeed(mps) {
  if (!isFiniteNonNeg(mps)) {
    return '—';
  }
  return `${Math.round(mps)} m/s`;
}

function formatClosest(m) {
  if (!isFiniteNonNeg(m)) {
    return '—';
  }
  return `${m.toFixed(1)} m`;
}

function formatCount(n) {
  if (!isFiniteNonNeg(n)) {
    return '—';
  }
  return String(Math.floor(n));
}

function formatReason(reason) {
  if (reason === null) {
    return '飛行中';
  }
  if (typeof reason === 'string' && Object.prototype.hasOwnProperty.call(REASON_LABELS, reason)) {
    return REASON_LABELS[reason];
  }
  return '—';
}

function formatKillBreakdown(kills) {
  if (!kills || typeof kills !== 'object') {
    return '';
  }
  const parts = [];
  for (const kind of KILL_KINDS) {
    const val = kills[kind];
    if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
      parts.push(`${kind} ${Math.floor(val)}`);
    }
  }
  return parts.join(' / ');
}

function createNoopPanel() {
  return {
    show() {
      return false;
    },
    hide() {},
    get isOpen() {
      return false;
    },
    dispose() {},
  };
}

function appendRow(dl, label, value) {
  const dt = document.createElement('dt');
  dt.className = 'flog-dt';
  dt.textContent = label;
  const dd = document.createElement('dd');
  dd.className = 'flog-dd';
  dd.textContent = value;
  dl.appendChild(dt);
  dl.appendChild(dd);
}

export function createFlightLogPanel(options) {
  if (typeof document === 'undefined' || !document || typeof document.createElement !== 'function') {
    return createNoopPanel();
  }

  const opts = options && typeof options === 'object' ? options : {};
  const onClose = typeof opts.onClose === 'function' ? opts.onClose : null;
  const explicitParent =
    opts.parent && typeof opts.parent.appendChild === 'function' ? opts.parent : null;

  injectStyles();

  const overlay = document.createElement('div');
  overlay.className = 'flog-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.hidden = true;

  const panel = document.createElement('div');
  panel.className = 'flog-panel';
  overlay.appendChild(panel);

  const header = document.createElement('div');
  header.className = 'flog-header';
  const titleEl = document.createElement('h2');
  titleEl.className = 'flog-title';
  titleEl.textContent = '出撃記録';
  const reasonEl = document.createElement('span');
  reasonEl.className = 'flog-reason';
  header.appendChild(titleEl);
  header.appendChild(reasonEl);
  panel.appendChild(header);

  const highlightsSec = document.createElement('section');
  highlightsSec.className = 'flog-section flog-highlights';
  const highlightsTitle = document.createElement('h3');
  highlightsTitle.className = 'flog-section-title';
  highlightsTitle.textContent = '格好よかった';
  const highlightsBody = document.createElement('div');
  highlightsSec.appendChild(highlightsTitle);
  highlightsSec.appendChild(highlightsBody);
  panel.appendChild(highlightsSec);

  const grid = document.createElement('div');
  grid.className = 'flog-grid';

  const flightSec = document.createElement('section');
  flightSec.className = 'flog-section';
  const flightTitle = document.createElement('h3');
  flightTitle.className = 'flog-section-title';
  flightTitle.textContent = '飛行データ';
  const flightDl = document.createElement('dl');
  flightDl.className = 'flog-dl';
  flightSec.appendChild(flightTitle);
  flightSec.appendChild(flightDl);

  const nearSec = document.createElement('section');
  nearSec.className = 'flog-section';
  const nearTitle = document.createElement('h3');
  nearTitle.className = 'flog-section-title';
  nearTitle.textContent = 'かすめ';
  const nearDl = document.createElement('dl');
  nearDl.className = 'flog-dl';
  nearSec.appendChild(nearTitle);
  nearSec.appendChild(nearDl);

  const combatSec = document.createElement('section');
  combatSec.className = 'flog-section';
  const combatTitle = document.createElement('h3');
  combatTitle.className = 'flog-section-title';
  combatTitle.textContent = '撃墜・被弾';
  const combatDl = document.createElement('dl');
  combatDl.className = 'flog-dl';
  combatSec.appendChild(combatTitle);
  combatSec.appendChild(combatDl);

  const moveSec = document.createElement('section');
  moveSec.className = 'flog-section';
  const moveTitle = document.createElement('h3');
  moveTitle.className = 'flog-section-title';
  moveTitle.textContent = '機動';
  const moveDl = document.createElement('dl');
  moveDl.className = 'flog-dl';
  moveSec.appendChild(moveTitle);
  moveSec.appendChild(moveDl);

  grid.appendChild(flightSec);
  grid.appendChild(nearSec);
  grid.appendChild(combatSec);
  grid.appendChild(moveSec);
  panel.appendChild(grid);

  const footer = document.createElement('div');
  footer.className = 'flog-footer';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'flog-close';
  closeBtn.textContent = '閉じる';
  footer.appendChild(closeBtn);
  panel.appendChild(footer);

  let open = false;
  let disposed = false;
  let mounted = false;

  const stopProp = (e) => {
    e.stopPropagation();
  };

  const stopEvents = ['mousedown', 'click', 'touchstart', 'pointerdown'];
  for (const evName of stopEvents) {
    overlay.addEventListener(evName, stopProp);
  }

  function detachKeyListener() {
    if (typeof window !== 'undefined' && window && typeof window.removeEventListener === 'function') {
      window.removeEventListener('keydown', onKeyDown);
    }
  }

  function attachKeyListener() {
    if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', onKeyDown);
    }
  }

  function closeByUser() {
    if (!open || disposed) {
      return;
    }
    open = false;
    overlay.hidden = true;
    detachKeyListener();
    if (onClose) {
      try {
        onClose();
      } catch (err) {
        console.warn('[flog] onClose error:', err);
      }
    }
  }

  function onKeyDown(e) {
    if (!open || disposed || e.repeat) {
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      closeByUser();
    }
  }

  const onCloseClick = (e) => {
    e.stopPropagation();
    closeByUser();
  };
  closeBtn.addEventListener('click', onCloseClick);

  function render(report) {
    reasonEl.textContent = formatReason(report.reason);

    highlightsBody.textContent = '';
    if (!Array.isArray(report.highlights)) {
      const p = document.createElement('p');
      p.className = 'flog-highlight-empty';
      p.textContent = '—';
      highlightsBody.appendChild(p);
    } else if (report.highlights.length === 0) {
      const p = document.createElement('p');
      p.className = 'flog-highlight-empty';
      p.textContent = '今回はなし。次の出撃で。';
      highlightsBody.appendChild(p);
    } else {
      const ul = document.createElement('ul');
      ul.className = 'flog-highlight-list';
      for (const item of report.highlights) {
        const li = document.createElement('li');
        li.className = 'flog-highlight-item';
        li.textContent = item && typeof item.label === 'string' ? item.label : '—';
        ul.appendChild(li);
      }
      highlightsBody.appendChild(ul);
    }

    const formSec = report.formSec && typeof report.formSec === 'object' ? report.formSec : null;
    const ofText = formSec ? formatTime(formSec.of) : '—';
    const afText = formSec ? formatTime(formSec.af) : '—';

    flightDl.textContent = '';
    appendRow(flightDl, '飛行時間', formatTime(report.flightSec));
    appendRow(flightDl, '飛行距離', formatDistance(report.distanceM));
    appendRow(flightDl, '最高速', formatSpeed(report.topSpeedMps));
    appendRow(flightDl, '平均速', formatSpeed(report.avgSpeedMps));
    appendRow(flightDl, 'ブースト時間', formatTime(report.boostSec));
    appendRow(flightDl, 'OF / AF 時間', `${ofText} / ${afText}`);

    const near = report.near && typeof report.near === 'object' ? report.near : null;
    nearDl.textContent = '';
    appendRow(nearDl, '回数', near ? formatCount(near.count) : '—');
    appendRow(nearDl, 'かみそり', near ? formatCount(near.razorCount) : '—');
    appendRow(nearDl, '最接近', near ? formatClosest(near.closestM) : '—');
    appendRow(nearDl, '最大連続', near ? formatCount(near.bestChain) : '—');

    const kills = report.kills && typeof report.kills === 'object' ? report.kills : null;
    const hits = report.hits && typeof report.hits === 'object' ? report.hits : null;
    const killTotalText = kills ? formatCount(kills.total) : '—';
    const breakdown = formatKillBreakdown(kills);
    const killDisplay = breakdown ? `${killTotalText}（${breakdown}）` : killTotalText;

    combatDl.textContent = '';
    appendRow(combatDl, '撃墜', killDisplay);
    appendRow(combatDl, '被弾・接触', hits ? formatCount(hits.total) : '—');

    moveDl.textContent = '';
    appendRow(moveDl, '変形', formatCount(report.xformCount));
    appendRow(moveDl, 'クイックターン', formatCount(report.quickTurnCount));
    appendRow(moveDl, '回避', formatCount(report.dodgeCount));
  }

  function show(report) {
    if (disposed) {
      return false;
    }
    if (report === null || typeof report !== 'object' || Array.isArray(report)) {
      return false;
    }
    if (!mounted) {
      const targetParent = explicitParent || document.body;
      if (!targetParent || typeof targetParent.appendChild !== 'function') {
        return false;
      }
      targetParent.appendChild(overlay);
      mounted = true;
    }
    render(report);
    if (!open) {
      open = true;
      overlay.hidden = false;
      attachKeyListener();
    }
    return true;
  }

  function hide() {
    if (!open || disposed) {
      return;
    }
    open = false;
    overlay.hidden = true;
    detachKeyListener();
  }

  function dispose() {
    if (disposed) {
      return;
    }
    disposed = true;
    open = false;
    detachKeyListener();
    closeBtn.removeEventListener('click', onCloseClick);
    for (const evName of stopEvents) {
      overlay.removeEventListener(evName, stopProp);
    }
    if (overlay.parentNode) {
      overlay.parentNode.removeChild(overlay);
    }
    mounted = false;
  }

  return {
    show,
    hide,
    get isOpen() {
      return open;
    },
    dispose,
  };
}
