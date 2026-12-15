const STYLE_ID = 'cmf-style';
const BODY_CLASS = 'cmf-calm';

const CALM_SELECTORS = [
  '#warn.blink',
  '.mk.threat.close',
  '#modes #mFORM.xf',
  '#kick .d',
  '#prompt:not(:empty)',
  '#lzseq li.now',
  '#lzbig.ready b',
  '#lzframe.full i',
  '#over.ready small',
  '#subs .face img',
  '#subs .face.glitch img',
  '#subs .face .nz',
];

const CALM_CSS = `${CALM_SELECTORS.map((sel) => `body.${BODY_CLASS} ${sel}`).join(',\n')} {\n  animation: none !important;\n}\n`;

export function applyComfortCss(settings, { doc = globalThis.document } = {}) {
  if (!settings || !doc || !doc.body) {
    return () => {};
  }

  if (!doc.getElementById(STYLE_ID)) {
    const styleEl = doc.createElement('style');
    styleEl.id = STYLE_ID;
    styleEl.textContent = CALM_CSS;
    const container = doc.head || doc.body;
    container.appendChild(styleEl);
  }

  function sync(state) {
    if (!doc.body) {
      return;
    }
    const calm = Boolean(state && state.values && state.values.calmBlink);
    doc.body.classList.toggle(BODY_CLASS, calm);
  }

  sync(typeof settings.get === 'function' ? settings.get() : null);

  const unsubscribe =
    typeof settings.subscribe === 'function' ? settings.subscribe(sync) : () => {};

  let disposed = false;

  return function disposeComfortCss() {
    if (disposed) {
      return;
    }
    disposed = true;
    unsubscribe();
    if (doc.body) {
      doc.body.classList.remove(BODY_CLASS);
    }
    const styleEl = doc.getElementById(STYLE_ID);
    if (styleEl && styleEl.parentNode) {
      styleEl.parentNode.removeChild(styleEl);
    }
  };
}
