import { PARTS } from './parts.js';

const runAllBtn = document.getElementById('run-all');
const copyBtn = document.getElementById('copy-result');
const statusEl = document.getElementById('status');
const listEl = document.getElementById('part-list');
const summaryEl = document.getElementById('summary');

let activePanel = null;
let lastSummaryText = '';
let running = false;

function memStorage(initial) {
  const map = new Map();
  if (initial && typeof initial === 'object') {
    for (const [k, v] of Object.entries(initial)) {
      if (v !== null && v !== undefined) {
        map.set(String(k), String(v));
      }
    }
  }
  return {
    getItem(key) {
      const k = String(key);
      return map.has(k) ? map.get(k) : null;
    },
    setItem(key, value) {
      map.set(String(key), String(value));
    },
    removeItem(key) {
      map.delete(String(key));
    },
  };
}

function brokenStorage() {
  return {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error('storage write failed');
    },
    removeItem() {},
  };
}

function fakeVoice({ fail = false } = {}) {
  let timer = null;
  let stopped = false;
  const voice = {
    onended: null,
    onerror: null,
    play() {
      stopped = false;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (fail) {
        return Promise.reject(new Error('fakeVoice play failed'));
      }
      timer = setTimeout(() => {
        timer = null;
        if (!stopped && typeof voice.onended === 'function') {
          voice.onended();
        }
      }, 300);
      return Promise.resolve();
    },
    pause() {
      stopped = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    },
  };
  return voice;
}

function formatDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

function closeActivePanel() {
  if (!activePanel) return;
  try {
    if (typeof activePanel.dispose === 'function') {
      activePanel.dispose();
    } else if (typeof activePanel.hide === 'function') {
      activePanel.hide();
    }
  } catch {
    // 前のパネルの終了時例外は無視する
  }
  activePanel = null;
}

async function runPart(part) {
  const checks = [];
  let panelAction = null;

  const t = {
    check(name, pass, reason) {
      checks.push({
        name: String(name),
        pass: Boolean(pass),
        reason: reason ? String(reason) : '',
      });
    },
    panel(label, openFn) {
      if (typeof openFn === 'function') {
        panelAction = {
          label: label ? String(label) : 'パネルを開く',
          openFn,
        };
      }
    },
    memStorage,
    brokenStorage,
    fakeVoice,
  };

  let checkMod;
  try {
    checkMod = await import(part.check);
  } catch (err) {
    return {
      part,
      status: 'error',
      reason: `${part.check} が読めない（${err?.message || String(err)}）`,
      checks,
      panelAction: null,
    };
  }

  if (!checkMod || typeof checkMod.run !== 'function') {
    return {
      part,
      status: 'error',
      reason: `${part.check} に run がない`,
      checks,
      panelAction: null,
    };
  }

  try {
    await checkMod.run(t);
  } catch (err) {
    if (err && err.code === 'UNPLACED') {
      return {
        part,
        status: 'unplaced',
        reason: err.message || '部品が読めない',
        checks,
        panelAction: null,
      };
    }
    return {
      part,
      status: 'error',
      reason: err?.message || String(err),
      checks,
      panelAction,
    };
  }

  return {
    part,
    status: 'done',
    reason: '',
    checks,
    panelAction,
  };
}

function formatPartLine(res) {
  const name = res.part.name;
  if (res.status === 'unplaced') {
    return `${name} 未配置（${res.reason}）`;
  }
  if (res.status === 'error') {
    return `${name} 読み込み失敗（${res.reason}）`;
  }
  const total = res.checks.length;
  const passed = res.checks.filter((c) => c.pass).length;
  if (total === 0) {
    return `${name} 0/0 不合格：確認項目なし`;
  }
  if (passed === total) {
    return `${name} ${passed}/${total} 合格`;
  }
  const failedText = res.checks
    .filter((c) => !c.pass)
    .map((c) => (c.reason ? `${c.name}（${c.reason}）` : c.name))
    .join(' / ');
  return `${name} ${passed}/${total} 不合格：${failedText}`;
}

function buildSummary(results, now) {
  const lines = [`試し台 ${formatDateTime(now)}`];
  for (const res of results) {
    lines.push(formatPartLine(res));
  }
  return lines.join('\n');
}

function renderList(results) {
  while (listEl.firstChild) {
    listEl.removeChild(listEl.firstChild);
  }

  for (const res of results) {
    const row = document.createElement('div');
    row.className = 'row';

    const nameEl = document.createElement('span');
    nameEl.className = 'part-name';
    nameEl.textContent = res.part.name;

    const resultEl = document.createElement('span');
    resultEl.className = 'part-result';

    if (res.status === 'unplaced') {
      resultEl.classList.add('is-unplaced');
      resultEl.textContent = `未配置（${res.reason}）`;
    } else if (res.status === 'error') {
      resultEl.classList.add('is-ng');
      resultEl.textContent = `読み込み失敗（${res.reason}）`;
    } else {
      const total = res.checks.length;
      const passed = res.checks.filter((c) => c.pass).length;
      if (total > 0 && passed === total) {
        resultEl.classList.add('is-ok');
        resultEl.textContent = `${passed}/${total} 合格`;
      } else {
        resultEl.classList.add('is-ng');
        const failedText = res.checks
          .filter((c) => !c.pass)
          .map((c) => (c.reason ? `${c.name}（${c.reason}）` : c.name))
          .join(' / ');
        resultEl.textContent = `${passed}/${total} 不合格${failedText ? `：${failedText}` : ''}`;
      }
    }

    const panelBtn = document.createElement('button');
    panelBtn.type = 'button';
    panelBtn.textContent = res.panelAction ? res.panelAction.label : 'パネルを開く';
    panelBtn.disabled = !res.panelAction;

    if (res.panelAction) {
      panelBtn.addEventListener('click', async () => {
        statusEl.textContent = '';
        closeActivePanel();
        try {
          const opened = await res.panelAction.openFn();
          if (opened && typeof opened === 'object') {
            activePanel = opened;
          }
        } catch (err) {
          statusEl.textContent = `${res.part.name}のパネルを開けません：${err?.message || String(err)}`;
        }
      });
    }

    row.appendChild(nameEl);
    row.appendChild(resultEl);
    row.appendChild(panelBtn);
    listEl.appendChild(row);
  }
}

async function runAll() {
  if (running) return;
  running = true;
  runAllBtn.disabled = true;
  statusEl.textContent = '確認中…';
  closeActivePanel();

  try {
    const results = [];
    for (const part of PARTS) {
      results.push(await runPart(part));
    }
    const text = buildSummary(results, new Date());
    lastSummaryText = text;
    summaryEl.value = text;
    renderList(results);
    statusEl.textContent = '完了';
  } finally {
    running = false;
    runAllBtn.disabled = false;
  }
}

async function copyResult() {
  const text = lastSummaryText || summaryEl.value;
  if (!text) return;

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      statusEl.textContent = '結果をコピーしました';
      return;
    } catch {
      // フォールバックへ
    }
  }

  summaryEl.focus();
  summaryEl.select();
  statusEl.textContent = 'コピーできない環境のため選択しました。手でコピーしてください';
}

runAllBtn.addEventListener('click', () => {
  runAll();
});

copyBtn.addEventListener('click', () => {
  copyResult();
});

runAll();
