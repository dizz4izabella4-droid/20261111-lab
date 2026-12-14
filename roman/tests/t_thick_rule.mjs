// [2026-12-14] 極太の扱い（episodes.js thickLocked）の試験。node roman/tests/t_thick_rule.mjs
import { EPISODES, epById, thickLocked } from '../js/episodes.js';
let ok = true; const t = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) ok = false; };
t('every episode has thick', EPISODES.every(e => ['story', 'open', 'cleared'].includes(e.thick)));
t('open switch opens all', EPISODES.every(e => !thickLocked(e, { open: true })));
t('range opens', !thickLocked(epById('no-orders'), { range: true }));
t('stage episode open', !thickLocked(epById('azure-span'), {}));
t('free locked before m1', thickLocked(epById('no-orders'), { m1Cleared: false }) && !thickLocked(epById('no-orders'), { m1Cleared: true }));
t('ember waits for wall', thickLocked(epById('ember-line'), { m1Cleared: true }) && !thickLocked(epById('ember-line'), { emberOk: true }));
t('no episode = cleared rule', thickLocked(null, {}) && !thickLocked(null, { m1Cleared: true }));
console.log('ALL_PASSED=' + ok);
