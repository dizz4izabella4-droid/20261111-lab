(() => {
  'use strict';
  const script = document.currentScript;
  const stage = location.pathname.match(/\/fantasy-(cartography)(?:\/index\.html|\/?)$/)?.[1];
  const titles = {
    'cartography': 'The Tide Swept Map', lake: 'First Light on Stone',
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
    #camp-bgm-status{position:fixed;z-index:12000;right:calc(12px + env(safe-area-inset-right));top:calc(120px + env(safe-area-inset-top));color:#fff;background:#1a2028;padding:5px;border-radius:4px;font:12px system-ui;pointer-events:none}
    #camp-bgm-status:empty{display:none}
    @media(max-width:700px){#camp-bgm-toggle{top:calc(110px + env(safe-area-inset-top))}#camp-bgm-status{top:calc(170px + env(safe-area-inset-top))}}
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
  document.body.append(toggle,status);
  style.textContent += `#camp-bgm-toggle{top:calc(10px + env(safe-area-inset-top));right:calc(12px + env(safe-area-inset-right));min-height:44px}body.touch.play #camp-bgm-toggle{top:calc(70px + env(safe-area-inset-top))}#camp-bgm-status{top:calc(125px + env(safe-area-inset-top))}@media(max-width:700px){#camp-bgm-toggle{top:calc(10px + env(safe-area-inset-top))}}`;

  const key = 'camp-world.bgm.choice-v1';
  const explicitOff = () => {
    try { return localStorage.getItem(key) === 'off'; } catch { return false; }
  };
  let wanted = !explicitOff();
  let track, pending, playing = false;
  let triedInput = false, triedStart = false;
  const render = () => {
    toggle.textContent = !wanted ? 'BGM：オフ' : playing ? 'BGM：オン' : 'BGM：開始待ち';
    toggle.setAttribute('aria-pressed', String(wanted));
  };
  function stop() {
    pending = undefined;
    track?.pause();
    playing = false;
    render();
  }
  function tryPlay() {
    if (!wanted || document.hidden || playing || pending) return;
    if (!track) {
      track = document.createElement('audio');
      track.hidden = true; track.loop = true; track.preload = 'none';
      track.src = new URL('./bgm.mp3', script.src).href;
      track.addEventListener('playing', () => {
        if (!wanted || document.hidden) {stop(); return;}
        playing = true;
        status.textContent = '';
        render();
      });
      document.body.append(track);
    }
    const request = track.play();
    pending = request;
    request.then(() => {
      if (pending === request) pending = undefined;
    }).catch(error => {
      if (pending !== request) return;
      pending = undefined;
      if (!wanted || error.name === 'AbortError') return;
      if (error.name !== 'NotAllowedError') {
        status.textContent = 'BGMを再生できませんでした';
        track.remove(); track = undefined;
      }
      playing = false;
      render();
    });
  }
  function activate() {
    wanted = !wanted;
    try { localStorage.setItem(key, wanted ? 'on' : 'off'); } catch {}
    status.textContent = '';
    if (wanted) {render();tryPlay();}
    else stop();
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
  function normalInteraction(e) {
    if (!wanted || playing || triedInput || !e.isTrusted || e.defaultPrevented ||
        e.target?.closest?.('#camp-bgm-toggle, #back, #leave, a[href], input, textarea, select, [contenteditable]')) return;
    if (e.type === 'keydown' && (e.repeat || e.ctrlKey || e.altKey || e.metaKey ||
        ['Escape','Tab','Shift','Control','Alt','Meta','KeyB'].includes(e.code))) return;
    // Use the first genuine activated control, not an inert gamepad polling frame.
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    triedInput = true;
    if (!playing) { if (pending) stop(); tryPlay(); }
  }
  document.addEventListener('pointerup', normalInteraction, true);
  document.addEventListener('click', normalInteraction, true);
  document.addEventListener('keydown', e => {
    if (!e.defaultPrevented && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey &&
        e.code === 'KeyB' && !e.target?.closest?.('input, textarea, select, [contenteditable]')) {
      e.preventDefault(); activate();
    } else normalInteraction(e);
  }, true);

  // If the existing start screen closes from controller input, attempt once.
  // Browsers that don't grant activation to gamepads still need a touch/key.
  const panel = document.getElementById('start') || document.getElementById('overlay');
  const onSceneStart = () => {
    if (triedStart || !(document.body.hasAttribute('data-fc-started') ||
        document.body.classList.contains('play') || document.body.hasAttribute('data-started') || panel?.hidden ||
        panel?.style.display === 'none' || panel?.classList.contains('hidden'))) return;
    triedStart = true;
    observer.disconnect();
    if (!triedInput && wanted && !playing) tryPlay();
  };
  const observer = new MutationObserver(onSceneStart);
  const attrs = {attributes:true,attributeFilter:['hidden','class','style','data-started','data-fc-started']};
  observer.observe(document.body, attrs);
  if (panel) observer.observe(panel, attrs);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    wanted = !explicitOff(); render();
    if (wanted) tryPlay();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (wanted && (playing || !triedInput || navigator.userActivation?.hasBeenActive)) tryPlay();
  });
  window.addEventListener('storage', e => {
    if (e.key !== key) return;
    wanted = !explicitOff(); render();
    if (!wanted) stop();
    else if (!document.hidden) tryPlay();
  });
  render();
  tryPlay();
})();
