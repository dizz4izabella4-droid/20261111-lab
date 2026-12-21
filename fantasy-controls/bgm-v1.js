(() => {
  'use strict';
  const script = document.currentScript;
  const stage = location.pathname.match(/\/fantasy-(inn|lake|station|arcade|dock|greenhouse)(?:\/index\.html|\/?)$/)?.[1];
  const titles = {
    inn: 'Lanterns in the Canopy', lake: 'First Light on Stone',
    station: 'Where Airships Sleep', arcade: 'Lanterns on the Cobblestone',
    dock: 'Mending Skyward Sails', greenhouse: 'Midday in the Glass House'
  };
  const title = titles[stage];
  if (!title || document.getElementById('camp-bgm-toggle')) return;

  const style = document.createElement('style');
  style.textContent = `
    #camp-bgm-toggle {
      position:fixed; z-index:12000; right:calc(12px + env(safe-area-inset-right));
      top:calc(62px + env(safe-area-inset-top)); min-height:44px; padding:0 12px;
      background:#1a2028ed; color:#f6efdc; border:1px solid #f6efdc71;
      border-radius:999px; font:600 12px/1.2 system-ui,sans-serif; cursor:pointer;
      touch-action:manipulation; pointer-events:auto;
    }
    #camp-bgm-toggle[aria-pressed=true]{background:#e9d5ab;color:#211e1a}
    #camp-bgm-toggle:focus-visible{outline:2px solid #fff;outline-offset:3px}
    #camp-bgm-status{position:fixed;z-index:12000;right:calc(12px + env(safe-area-inset-right));top:calc(110px + env(safe-area-inset-top));color:#fff;background:#1a2028;padding:5px;border-radius:4px;font:12px system-ui;pointer-events:none}
    #camp-bgm-status:empty{display:none}
    @media(max-width:700px){#camp-bgm-toggle{top:calc(82px + env(safe-area-inset-top))}#camp-bgm-status{top:calc(130px + env(safe-area-inset-top))}}
  `;
  const toggle = document.createElement('button');
  toggle.id = 'camp-bgm-toggle';
  toggle.type = 'button';
  toggle.title = title + ' (B)';
  toggle.setAttribute('aria-keyshortcuts', 'B');
  toggle.setAttribute('aria-label', 'BGM：' + title);
  toggle.dataset.track = stage;
  const status = document.createElement('div');
  status.id = 'camp-bgm-status'; status.setAttribute('role', 'status');
  document.head.append(style);
  document.body.append(toggle, status);

  let track, enabled = false;
  const render = () => {
    toggle.textContent = enabled ? 'BGM：オン' : 'BGM：オフ';
    toggle.setAttribute('aria-pressed', String(enabled));
  };
  const stop = () => {
    enabled = false;
    track?.pause();
    render();
  };
  const fail = () => {
    if (!enabled) return;
    stop();
    status.textContent = 'BGMを再生できませんでした';
    track.removeAttribute('src'); track.load(); track.remove(); track = undefined;
  };
  function activate() {
    status.textContent = '';
    if (enabled) { stop(); return; }
    if (!track) {
      track = document.createElement('audio');
      track.hidden = true; track.loop = true; track.preload = 'none';
      track.src = new URL('bgm/' + stage + '.mp3', script.src).href;
      track.addEventListener('error', fail);
      document.body.append(track);
    }
    enabled = true;
    render();
    const pending = track;
    track.play().catch(err => { if (err.name !== 'AbortError' && track === pending) fail(); });
  }
  let firstTouch, handlingTouch = -Infinity;
  toggle.addEventListener('pointerdown', e => {
    e.stopPropagation();
    if (e.pointerType === 'touch' && e.isPrimary) firstTouch = [e.pointerId, e.clientX, e.clientY];
  });
  toggle.addEventListener('pointercancel', () => {firstTouch = undefined;});
  toggle.addEventListener('pointerup', e => {
    e.stopPropagation();
    const start = firstTouch; firstTouch = undefined;
    if (!start || start[0] !== e.pointerId || Math.hypot(e.clientX - start[1], e.clientY - start[2]) > 9) return;
    if (performance.now() - handlingTouch >= 325) activate();
    handlingTouch = performance.now();
  });
  toggle.addEventListener('click', e => {
    e.stopPropagation();
    if (e.detail === 0 || performance.now() - handlingTouch >= 450) activate();
  });
  document.addEventListener('keydown', e => {
    if (!e.defaultPrevented && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey &&
        e.code === 'KeyB' && !e.target?.closest?.('input, textarea, select, [contenteditable]')) {
      e.preventDefault(); activate();
    }
  });
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  render();
})();
