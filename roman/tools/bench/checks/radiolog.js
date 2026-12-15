export async function run(t) {
  let mod;
  try {
    mod = await import('../../../js/radiolog/radio_log.js');
  } catch (err) {
    const e = new Error('js/radiolog/radio_log.js が読めない');
    e.code = 'UNPLACED';
    e.cause = err;
    throw e;
  }

  try {
    const log = mod.createRadioLog();
    for (let i = 1; i <= 60; i += 1) {
      log.add(
        {
          speaker: 'L2',
          who: 'ハル',
          color: '#8dffd6',
          ja: `見本台詞 ${i}`,
          en: `Sample line ${i}`,
          voiceUrl: null,
        },
        i,
      );
    }
    const entries = log.entries();
    const oldestId = entries[0]?.id;
    const ok = log.size === 50 && oldestId === 11;
    t.check(
      '60件追加の上限と最古id',
      ok,
      ok ? '' : `size=${log.size}, oldestId=${oldestId}`,
    );
  } catch (err) {
    t.check('60件追加の上限と最古id', false, err?.message || String(err));
  }

  try {
    const log = mod.createRadioLog();
    const line = {
      speaker: 'L2',
      who: 'ハル',
      color: '#8dffd6',
      ja: '同じ台詞の確認',
      en: 'Duplicate check',
      voiceUrl: null,
    };
    const first = log.add(line, 10);
    const second = log.add(line, 10.5);
    const ok = first !== null && second === null;
    t.check(
      '同じ台詞の二重登録',
      ok,
      ok ? '' : first === null ? '1回目が null' : 'null でない',
    );
  } catch (err) {
    t.check('同じ台詞の二重登録', false, err?.message || String(err));
  }

  t.panel('パネルを開く', async () => {
    let panelMod;
    try {
      panelMod = await import('../../../js/radiolog/radio_log_panel.js');
    } catch (err) {
      throw new Error('js/radiolog/radio_log_panel.js が読めない', { cause: err });
    }
    const sampleEntries = [
      {
        id: 1,
        atSec: 90,
        speaker: 'L2',
        who: 'ハル',
        color: '#8dffd6',
        ja: 'こちらハル、問題なし。',
        en: 'Haru here, all clear.',
        voiceUrl: 'sample-ok',
      },
      {
        id: 2,
        atSec: 105,
        speaker: 'L3',
        who: 'リン',
        color: '#ffd88d',
        ja: '再生失敗の見本です。',
        en: 'Voice failure sample.',
        voiceUrl: 'sample-fail',
      },
      {
        id: 3,
        atSec: 115,
        speaker: 'CTRL',
        who: '管制',
        color: '#9fd3ff',
        ja: 'そのまま進行を継続せよ。',
        en: 'Continue on course.',
        voiceUrl: null,
      },
    ];
    const panel = panelMod.createRadioLogPanel({
      createVoice: (url) => t.fakeVoice({ fail: url === 'sample-fail' }),
      onClose: () => panel.dispose(),
    });
    panel.show(sampleEntries, { nowSec: 120 });
    return panel;
  });
}
