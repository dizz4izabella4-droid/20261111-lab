// [2026-12-16] ストーリーボードの開発者パネル（開発者モードで ?board= のときだけ出る）。
// 場面の一覧から飛ぶ・その場面を再生し直す・最初から・読み直し（ページはそのまま）・待ち時間とカメラの長さのつまみ・今の場面の数値・値のコピー。
// マウスで触るときは Esc で一時停止してから（一時停止中も前に出る）。
const CSS = `
.sb-panel{position:fixed;right:8px;top:8px;z-index:80;width:300px;max-height:80vh;overflow:auto;background:rgba(8,16,26,.92);color:#def;
 font:12px/1.4 system-ui,sans-serif;border:1px solid #3a5a74;border-radius:6px;padding:6px 8px}
.sb-panel.sb-min .sb-body{display:none}
.sb-panel button{background:#16324a;color:#def;border:1px solid #3a5a74;border-radius:4px;margin:2px;padding:2px 6px;font-size:12px}
.sb-panel .sb-cur{background:#2d6a96}
.sb-panel .sb-row{display:flex;align-items:center;gap:6px;margin:2px 0}
.sb-panel .sb-row label{flex:1}
.sb-panel input[type=number]{width:64px;background:#0b1622;color:#def;border:1px solid #3a5a74}
.sb-panel .sb-st{opacity:.8}
`;
export function createStoryPanel(runner, { reload = null, log = () => {} } = {}) {
  if (!document.getElementById('sbPanelCss')) { const st = document.createElement('style'); st.id = 'sbPanelCss'; st.textContent = CSS; document.head.appendChild(st); }
  const el = document.createElement('div'); el.className = 'sb-panel';
  el.addEventListener('click', (e) => e.stopPropagation()); el.addEventListener('mousedown', (e) => e.stopPropagation());
  document.body.appendChild(el);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function render() {
    const R = runner, b = R.board || {};
    let h = `<div class="sb-row"><b style="flex:1">${esc(b.title || b.name || 'ストーリーボード')}</b><button data-a="min">小さく</button></div><div class="sb-body">`;
    h += `<div class="sb-st" data-st></div><div>`;
    R.beats.forEach((bt, i) => { h += `<button data-j="${i}" class="${i === R.i && R.active ? 'sb-cur' : ''}" title="${esc(bt.note || '')}">${i + 1}. ${esc(bt.id || '')}</button>`; });
    h += `</div><div><button data-a="replay">この場面を再生し直す</button><button data-a="first">最初から</button><button data-a="reload">読み直し</button><button data-a="copy">値をコピー</button><button data-a="stop">止める</button></div>`;
    h += `<div class="sb-row"><label>待ち時間の倍率</label><input type="range" min="0.25" max="3" step="0.05" value="${R.tune.wait}" data-t="wait"><output>${R.tune.wait}</output></div>`;
    h += `<div class="sb-row"><label>カメラの長さの倍率</label><input type="range" min="0.25" max="3" step="0.05" value="${R.tune.shot}" data-t="shot"><output>${R.tune.shot}</output></div>`;
    const bt = R.beat;
    if (bt) {
      h += `<div style="margin-top:4px"><b>今の場面の数値</b>（${esc(bt.id || '')}）</div>`;
      if (bt.when && bt.when.time != null) h += num('きっかけ：秒', 'w:time', bt.when.time);
      if (bt.when && bt.when.dist != null) h += num('きっかけ：距離', 'w:dist', bt.when.dist);
      (bt.do || []).forEach((s, k) => {
        if (typeof s.wait === 'number') h += num(`${k + 1}. 待つ：秒`, `d:${k}:wait`, s.wait);
        if (s.fx && s.sec != null) h += num(`${k + 1}. ${s.fx}：秒`, `d:${k}:sec`, s.sec);
        if (s.fx === 'slow' && s.scale != null) h += num(`${k + 1}. slow：速さ`, `d:${k}:scale`, s.scale);
        if (s.shot) s.shot.forEach((sh, m) => { if (sh.dur != null) h += num(`${k + 1}. カメラ${m + 1}：秒`, `s:${k}:${m}:dur`, sh.dur); if (sh.fov != null) h += num(`${k + 1}. カメラ${m + 1}：画角`, `s:${k}:${m}:fov`, sh.fov); });
      });
    }
    el.innerHTML = h + '</div>';
    sync();
  }
  const num = (label, key, v) => `<div class="sb-row"><label>${esc(label)}</label><input type="number" step="0.1" value="${v}" data-n="${key}"></div>`;
  function sync() { const s = el.querySelector('[data-st]'); if (s) s.textContent = `${runner.active ? `場面 ${runner.i + 1}/${runner.beats.length}` : ''}　${runner.status()}`; }
  el.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.j != null) { runner.active = true; runner.enter(+t.dataset.j, true); return; }
    const a = t.dataset.a;
    if (a === 'min') el.classList.toggle('sb-min');
    else if (a === 'replay') { runner.active = true; runner.enter(Math.min(runner.i, runner.beats.length - 1), true); }
    else if (a === 'first') { runner.active = true; runner.enter(0, true); }
    else if (a === 'stop') runner.stop();
    else if (a === 'reload' && reload) reload();
    else if (a === 'copy') {
      const txt = JSON.stringify(runner.baked(), null, 1);
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => log('ストーリーボード：値をコピーしました（倍率は数字に入れてあります）', 'g'), () => { console.log(txt); log('ストーリーボード：コピーできなかったので、開発ツールのコンソールに出しました', 'w'); });
    }
  });
  el.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.t) { runner.tune[t.dataset.t] = parseFloat(t.value); t.nextElementSibling.textContent = t.value; return; }
    const k = t.dataset.n; if (!k) return; const v = parseFloat(t.value); if (!isFinite(v)) return;
    const p = k.split(':'), bt = runner.beat; if (!bt) return;
    if (p[0] === 'w') bt.when[p[1]] = v;
    else if (p[0] === 'd') bt.do[+p[1]][p[2]] = v;
    else if (p[0] === 's') bt.do[+p[1]].shot[+p[2]][p[3]] = v;
  });
  runner.onChange = render;
  render();
  let acc = 0;
  return { el, render, update(dt) { acc += dt; if (acc > 0.25) { acc = 0; sync(); } }, dispose() { el.remove(); runner.onChange = null; } };
}
