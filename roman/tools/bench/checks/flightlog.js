export async function run(t) {
  let mod;
  try {
    mod = await import('../../../js/flightlog/flight_log.js');
  } catch (err) {
    const e = new Error('js/flightlog/flight_log.js が読めない');
    e.code = 'UNPLACED';
    e.cause = err;
    throw e;
  }

  let sampleReport = null;

  try {
    const log = mod.createFlightLog();
    log.start();
    for (let i = 0; i < 100; i += 1) {
      log.update(0.1, { speed: 200, form: 'cruise', boosting: false });
    }
    log.event({ type: 'near', gap: 1.8 });
    sampleReport = log.finish('landed');

    const reasons = [];
    if (!sampleReport || typeof sampleReport !== 'object') {
      reasons.push('finish が結果オブジェクトを返さない');
    } else {
      if (!(sampleReport.flightSec >= 9.99 && sampleReport.flightSec <= 10.01)) {
        reasons.push(`flightSec=${sampleReport.flightSec}`);
      }
      if (!(sampleReport.distanceM >= 1999 && sampleReport.distanceM <= 2001)) {
        reasons.push(`distanceM=${sampleReport.distanceM}`);
      }
      if (sampleReport.near?.razorCount !== 1) {
        reasons.push(`razorCount=${sampleReport.near?.razorCount}`);
      }
      const hl = sampleReport.highlights;
      if (!Array.isArray(hl) || hl.length !== 1 || hl[0]?.id !== 'razor') {
        reasons.push(`highlights=${JSON.stringify(hl)}`);
      }
    }
    t.check('基本集計とhighlights', reasons.length === 0, reasons.join(', '));
  } catch (err) {
    t.check('基本集計とhighlights', false, err?.message || String(err));
  }

  try {
    const idleLog = mod.createFlightLog();
    const u = idleLog.update(0.1, { speed: 200, form: 'cruise', boosting: false });
    const e = idleLog.event({ type: 'near', gap: 1.8 });
    const ok = u === false && e === false;
    t.check('idle時のupdate・event', ok, ok ? '' : `update=${u}, event=${e}`);
  } catch (err) {
    t.check('idle時のupdate・event', false, err?.message || String(err));
  }

  t.panel('パネルを開く', async () => {
    let panelMod;
    try {
      panelMod = await import('../../../js/flightlog/flight_log_panel.js');
    } catch (err) {
      throw new Error('js/flightlog/flight_log_panel.js が読めない', { cause: err });
    }
    const panel = panelMod.createFlightLogPanel({
      onClose: () => panel.dispose(),
    });
    panel.show(sampleReport);
    return panel;
  });
}
