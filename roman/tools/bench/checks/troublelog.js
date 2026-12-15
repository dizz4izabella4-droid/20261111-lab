function createUncleanSeed() {
  return JSON.stringify({
    version: 1,
    session: {
      startedAt: 1000,
      lastAt: 2000,
      clean: false,
      wasHidden: false,
      uncleanEnd: false,
      context: {},
      errors: [],
      crumbs: [],
      dropped: 0,
    },
    previous: null,
  });
}

function dispatchSampleErrors(target) {
  const err = new Error('bench sample error');
  for (let i = 0; i < 3; i += 1) {
    target.dispatchEvent(
      new ErrorEvent('error', {
        message: 'bench sample error',
        filename: 'https://example.invalid/roman/js/main.js?v=1',
        lineno: 42,
        error: err,
      }),
    );
  }
}

export async function run(t) {
  let mod;
  try {
    mod = await import('../../../js/troublelog/trouble_log.js');
  } catch (err) {
    const e = new Error('js/troublelog/trouble_log.js が読めない');
    e.code = 'UNPLACED';
    e.cause = err;
    throw e;
  }

  let netCalls = 0;
  const origFetch = globalThis.fetch;
  const hasFetch = typeof origFetch === 'function';
  const nav = globalThis.navigator;
  const origSendBeacon = nav && typeof nav.sendBeacon === 'function' ? nav.sendBeacon : null;
  const hasOwnBeacon = Boolean(nav && Object.prototype.hasOwnProperty.call(nav, 'sendBeacon'));
  const origXhrSend =
    typeof globalThis.XMLHttpRequest === 'function' &&
    globalThis.XMLHttpRequest.prototype &&
    typeof globalThis.XMLHttpRequest.prototype.send === 'function'
      ? globalThis.XMLHttpRequest.prototype.send
      : null;

  let beaconPatched = false;

  try {
    if (hasFetch) {
      globalThis.fetch = () => {
        netCalls += 1;
        return Promise.reject(new Error('network blocked in bench'));
      };
    }
    if (origSendBeacon) {
      try {
        Object.defineProperty(nav, 'sendBeacon', {
          configurable: true,
          writable: true,
          value: () => {
            netCalls += 1;
            return false;
          },
        });
        beaconPatched = true;
      } catch {
        // 差し替え不可の環境はスキップ
      }
    }
    if (origXhrSend) {
      globalThis.XMLHttpRequest.prototype.send = function blockedSend() {
        netCalls += 1;
      };
    }

    try {
      const target = new EventTarget();
      const log = mod.createTroubleLog({
        storage: t.memStorage(),
        now: () => 5000,
        target,
        doc: null,
      });
      log.install();
      dispatchSampleErrors(target);
      const rep = log.report();
      log.dispose();

      const errors = rep?.session?.errors;
      const ok = Array.isArray(errors) && errors.length === 1 && errors[0]?.count === 3;
      t.check(
        'ErrorEvent3回の集約',
        ok,
        ok ? '' : `len=${errors?.length}, count=${errors?.[0]?.count}`,
      );
    } catch (err) {
      t.check('ErrorEvent3回の集約', false, err?.message || String(err));
    }

    try {
      const target = new EventTarget();
      const log = mod.createTroubleLog({
        storage: t.memStorage({ 'roman.troublelog': createUncleanSeed() }),
        now: () => 5000,
        target,
        doc: null,
      });
      log.install();
      const rep = log.report();
      log.dispose();

      const ok = rep?.previous?.uncleanEnd === true;
      t.check(
        '前回clean=falseの検出',
        ok,
        ok ? '' : `uncleanEnd=${rep?.previous?.uncleanEnd}`,
      );
    } catch (err) {
      t.check('前回clean=falseの検出', false, err?.message || String(err));
    }

    t.check('外部通信0回', netCalls === 0, netCalls === 0 ? '' : `通信回数=${netCalls}`);
  } finally {
    if (hasFetch) {
      globalThis.fetch = origFetch;
    }
    if (beaconPatched && nav) {
      if (hasOwnBeacon) {
        Object.defineProperty(nav, 'sendBeacon', {
          configurable: true,
          writable: true,
          value: origSendBeacon,
        });
      } else {
        delete nav.sendBeacon;
      }
    }
    if (origXhrSend) {
      globalThis.XMLHttpRequest.prototype.send = origXhrSend;
    }
  }

  t.panel('パネルを開く', async () => {
    let panelMod;
    try {
      panelMod = await import('../../../js/troublelog/trouble_panel.js');
    } catch (err) {
      throw new Error('js/troublelog/trouble_panel.js が読めない', { cause: err });
    }
    const target = new EventTarget();
    const log = mod.createTroubleLog({
      storage: t.memStorage({ 'roman.troublelog': createUncleanSeed() }),
      now: () => 5000,
      target,
      doc: null,
    });
    log.install();
    dispatchSampleErrors(target);

    const panel = panelMod.createTroublePanel({
      log,
      onClose: () => {
        panel.dispose();
        log.dispose();
      },
    });
    panel.show();
    return {
      dispose() {
        panel.dispose();
        log.dispose();
      },
      hide() {
        panel.hide();
        log.dispose();
      },
    };
  });
}
