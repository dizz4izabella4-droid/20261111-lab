// [2026-12-16] 極太は基本一発（本人「他のミッションも極太は基本一発。バリアー持ちでかい艦は耐久力ありでいい」）。
// 極太が1フレーム当たっただけで壊れるか（威力 >= 耐久）を各ステージの設定で確かめる。盾・開閉などバリアーの仕組みは別。
// node roman/tests/t_thick_oneshot.mjs
import { CONFIG as TE } from '../js/stage/tether/tether_config.js';
import { CONFIG as CO } from '../js/stage/comet/comet_config.js';
import { CONFIG as DD } from '../js/stage/drydock/drydock_config.js';
import { CONFIG as MR } from '../js/stage/millring/millring_config.js';
import { readFileSync } from 'node:fs';
let ok = true; const t = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) ok = false; };
t('LONG LINE bolt', TE.car.boltThickDmg >= TE.car.boltHp);
t('LONG LINE cutter', TE.cutters.thickDmg >= TE.cutters.hp);
t('LONG LINE clamp', TE.drill.clampThickDmg >= TE.drill.clampHp);
t('LONG LINE turret', TE.drill.turretThickDmg >= TE.drill.turretHp);
t('COLD WAKE cable', CO.rig.thickBeamCableDmg >= CO.rig.cableHp);
t('COLD WAKE turret', CO.rig.thickBeamTurretDmg >= CO.rig.turretHp);
t('MILLSTONE drive', MR.combat.driveDmgThick >= MR.drives.maxHp);
t('MILLSTONE turret/flak', MR.combat.foeDmgThick >= Math.max(MR.combat.turretHp, MR.combat.flakHp));
const dd = readFileSync(new URL('../js/stage/drydock/drydock_game.js', import.meta.url), 'utf8');
t('DRYDOCK actuator', /thin \? 2 : CONFIG\.arms\.actuatorHp/.test(dd));
const fd = +(dd.match(/const dmg = thin \? 1 : (\d+);/) || [])[1];
t('DRYDOCK foes', fd >= Math.max(DD.arms.workerHp, DD.hostiles.turretHp, DD.hostiles.flakHp));
console.log('ALL_PASSED=' + ok);
