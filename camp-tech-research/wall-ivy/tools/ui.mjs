import { open } from './lib.mjs'; const { b, p, err } = await open('?split&v=mid&b=B', 844, 390, { hasTouch: true, isMobile: true }); const ok = (n, c) => console.log(c ? 'OK' : 'NG', n);
await p.waitForTimeout(3000); await p.screenshot({ path: 'shots/ui_phone.png' });
const c = await p.context().newCDPSession(p), yp = () => p.evaluate(() => [__t.eye.yaw, __t.eye.pitch]);
const sw = async (dx, dy) => { const a = await yp(); await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 600, y: 150 }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 600 + dx, y: 150 + dy }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.waitForFunction(() => 1); const z = await yp(); return [z[0] - a[0], z[1] - a[1]]; };
ok('右へなぞると右を向く', (await sw(60, 0))[0] < 0); ok('左へなぞると左を向く', (await sw(-60, 0))[0] > 0); ok('上へなぞると上を向く', (await sw(0, -40))[1] > 0); ok('下へなぞると下を向く', (await sw(0, 40))[1] < 0);
for (const m of 'NBCADEF') { await p.evaluate(m => document.querySelector(`[data-m="${m}"]`).click(), m); ok('方式 ' + m, await p.evaluate(m => __t.S.a === m, m)); }
await p.evaluate(() => document.querySelector('[data-v=near]').click()); const z0 = await p.evaluate(() => __t.eye.p.z); await p.keyboard.down('KeyS'); await p.waitForTimeout(2500); await p.keyboard.up('KeyS'); ok('Sで下がる', await p.evaluate(() => __t.eye.p.z) > z0);
ok('一覧へ戻る', await p.getAttribute('#top a', 'href') === '../'); ok('エラーと外部通信なし', !err.length); if (err.length) console.log(err); await b.close();
