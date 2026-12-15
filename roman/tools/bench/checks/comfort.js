export async function run(t) {
  let mod;
  try {
    mod = await import('../../../js/comfort/comfort_settings.js');
  } catch (err) {
    const e = new Error('js/comfort/comfort_settings.js が読めない');
    e.code = 'UNPLACED';
    e.cause = err;
    throw e;
  }

  try {
    const settings = mod.createComfortSettings({
      storage: t.memStorage(),
      prefersReducedMotion: () => false,
    });
    settings.setValue('shake', 0.3);
    const val = settings.scale('shake');
    const ok = val === 0.25;
    t.check('setValueの丸め', ok, ok ? '' : `scale=${val}`);
  } catch (err) {
    t.check('setValueの丸め', false, err?.message || String(err));
  }

  try {
    const settings = mod.createComfortSettings({
      storage: t.memStorage({ 'roman.comfort': '{broken json' }),
      prefersReducedMotion: () => false,
    });
    const preset = settings.get()?.preset;
    const ok = preset === 'standard';
    t.check('壊れたJSONの初期値', ok, ok ? '' : `preset=${preset}`);
  } catch (err) {
    t.check('壊れたJSONの初期値', false, err?.message || String(err));
  }

  try {
    const settings = mod.createComfortSettings({
      storage: t.brokenStorage(),
      prefersReducedMotion: () => false,
    });
    settings.setPreset('soft');
    t.check('brokenStorageでsetPreset', true);
  } catch (err) {
    t.check('brokenStorageでsetPreset', false, err?.message || String(err));
  }

  t.panel('パネルを開く', async () => {
    let panelMod;
    try {
      panelMod = await import('../../../js/comfort/comfort_panel.js');
    } catch (err) {
      throw new Error('js/comfort/comfort_panel.js が読めない', { cause: err });
    }
    const settings = mod.createComfortSettings({
      storage: t.memStorage(),
      prefersReducedMotion: () => false,
    });
    const panel = panelMod.createComfortPanel({
      settings,
      onClose: () => panel.dispose(),
    });
    panel.show();
    return panel;
  });
}
