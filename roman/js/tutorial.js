// Rebuilt tutorial (TASK G41): Orbit Form course, Assault Form course, or Both.
// Keeps the existing pattern (ask line -> autopilot demo -> your turn -> check -> ok line),
// overlay, and public API (start, stop, override, update, event).
import * as THREE from 'three';
import { keysLabel } from './keys.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const OPEN = { pos: V(0, 520, 900), yaw: Math.PI };
const SIDE = { pos: V(378, 148, -10), yaw: 0 };
const TOP = { pos: V(-50, 330, -10), yaw: 0 };

const COURSE_ITEMS = [
  { id: 'of', label: 'Orbit Form course' },
  { id: 'af', label: 'Assault Form course' },
  { id: 'both', label: 'Both' },
];

// Device labels updated from input.js and touch.js.
const PAD = {
  cruise: {
    up: 'RTを引く',   // [2026-12-15] 巡航の速さは RT の引く量（右スティックは視点だけ）
    down: 'RTをゆるめる',
    left: '左スティック左',
    right: '左スティック右',
    mouse: '左スティック（機首）',   // [2026-12-15] LB・RB はヨーをやめ、横移動・ロールオーバー
    boost: 'RT',
    space: 'LT',
    dodge: 'RT短押し＋左スティック（またはLB・RBのロールオーバー）',   // [2026-12-15] A はニトロになった
    barrel: 'LB・RB（ロールオーバーで一つ横へ）',
    attack: 'X（ミサイル）',
    attack2: 'B（短押し＝細いレーザー）',
    attack2Hold: 'B（1秒長押し→離す＝極太）',
  },
  ms: {
    up: '左スティック上',
    down: '左スティック下',
    left: '左スティック左',
    right: '左スティック右',
    space: 'A（上昇）',
    sink: '下降（PCのみ）',
    dash: 'LT / RT',
    mouse: '右スティック（向き）',
    boost: '左スティックを前にいっぱい',   // [2026-12-15] 前＋A から変更
    boostHold: '左スティックを前にいっぱい倒し続ける',
    turn: '右スティック押し込み / 左スティック後＋A',
    attack: 'X（拡散ニードル・長押し）',
    attack2: 'B（ホーミングオーブ）',
    blade: 'X（近距離240m以内で自動斬撃）',
  },
  any: {
    xform: 'Y',
    attack: 'X',
    attack2: 'B',
    attack2Hold: 'B（長押し→離す）',
    mod: '十字キー下',
    turn: '右スティック押し込み',
    dodge: 'A＋左スティック',
    barrel: 'バレルロール（回避）',
    blade: 'X（近距離）',
  },
};

const TOUCH = {
  cruise: {
    up: '右側を上へ',
    down: '右側を下へ',
    left: '左スティック左',
    right: '左スティック右',
    mouse: '左スティック（旋回・機首）',
    boost: 'ブースト',
    space: 'ブレーキ',
    dodge: 'ブースト短押し＋左スティック',
    barrel: 'バレルロール（回避）',
    attack: 'ミサイル',
    attack2: '極太（短押し＝細いレーザー）',
    attack2Hold: '極太（1秒長押し→離す）',
  },
  ms: {
    up: '左スティック上',
    down: '左スティック下',
    left: '左スティック左',
    right: '左スティック右',
    space: '上昇（PC/パッド）',
    sink: '下降（PCのみ）',
    dash: '左噴射 / 右噴射',
    mouse: '右側（向き）',
    boost: 'QB',
    boostHold: 'QB（長押し）',
    turn: 'クイックターン（PC/パッド）',
    attack: '拡散（長押し連射）',
    attack2: 'ホーミング',
    blade: '拡散（近距離240m以内）',
  },
  any: {
    xform: '変形',
    attack: '攻撃①',
    attack2: '攻撃②',
    attack2Hold: '攻撃②（長押し→離す）',
    mod: '切替',
    turn: 'クイックターン（PC/パッド）',
    dodge: 'ブースト短押し＋左スティック',
    barrel: 'バレルロール（回避）',
    blade: '攻撃①（近距離）',
  },
};

const PCX = {
  mouse: 'マウス',
  barrel: 'バレルロール（回避）',
};

function killCount(T, byKey) {
  const tgt = T.g.tgt;
  if (!tgt || !tgt.counts) return 0;
  if (!byKey) return tgt.counts.dead;
  const specific = tgt.counts.by[byKey] || 0;
  // If kill attribution was unavailable, fall back to counting unattributed kills ('other')
  return specific + (tgt.counts.by.other || 0);
}

// Step definitions keyed by spec section 3.
const STEP_DEFS = {
  // ---------------- Orbit Form (OF) course
  tof_fly: {
    key: 'tof_fly',
    title: 'OF：スロットルと旋回',
    at: OPEN,
    form: 'cruise',
    rows: [
      ['up', 'スロットル上げ'],
      ['down', 'スロットル下げ'],
      ['left', 'ロール左'],
      ['right', 'ロール右'],
      ['mouse', '機首の向き（ピッチ・ヨー）'],
    ],
    tip: 'ロールで傾けてから機首を上げると曲がれます',
    demo(t, o) {
      if (t < 1.2) o.throttleDelta = 1;
      else if (t < 2.2) o.roll = -1;
      else if (t < 4.2) o.pitch = -0.8;
      else if (t < 5.0) o.roll = 1;
      else if (t < 6.0) o.throttleDelta = -1;
      return t > 6.6;
    },
    begin(T) {
      T.m.thr = T.g.player.throttle;
      T.m.fwd = T.fwd().clone();
    },
    check(T) {
      return Math.abs(T.g.player.throttle - T.m.thr) > 0.15 || T.fwd().angleTo(T.m.fwd) > 0.45;
    },
  },

  tof_boost: {
    key: 'tof_boost',
    title: 'OF：ブーストとエアブレーキ',
    at: OPEN,
    form: 'cruise',
    rows: [
      ['boost', 'ブースト（押している間）'],
      ['space', 'エアブレーキ'],
    ],
    tip: 'ブーストで加速、エアブレーキで減速・急旋回できます',
    demo(t, o) {
      if (t > 0.4 && t < 3.0) o.boost = true;
      else if (t > 3.4 && t < 4.4) o.brake = true;
      return t > 5.0;
    },
    begin(T) { T.m.b = 0; },
    check(T, dt) {
      if (T.g.player.boosting) T.m.b += dt;
      return T.m.b > 0.8;
    },
  },

  tof_evade: {
    key: 'tof_evade',
    title: 'OF：クイック回避とバレルロール',
    at: OPEN,
    form: 'cruise',
    rows: [
      ['dodge', 'クイック回避（短押し＋方向）'],
      ['barrel', 'バレルロール'],
    ],
    tip: '方向を入れながらブースト短押し（またはパッドA＋左スティック）で素早く横へ回避',
    demo(t, o) {
      if (t > 0.6 && t < 0.72) o.dodge = { x: 1, y: 0 };
      else if (t > 1.8 && t < 1.92) o.dodge = { x: -1, y: 0 };
      return t > 3.0;
    },
    check(T) {
      return !!(T.ev.dodge || T.g.player.cdodge || (T.g.player.roll && T.g.player.roll.on));
    },
  },

  tof_msl: {
    key: 'tof_msl',
    title: 'OF武器①：ミサイル一斉射',
    at: OPEN,
    form: 'cruise',
    weapons: true,
    rows: [
      ['attack', 'ミサイル発射（攻撃①）'],
      ['mouse', '前方40°円錐内の的を自動ロック'],
    ],
    tip: '前方の的8機をロックしてミサイルで4機以上撃破しよう',
    spawn(T) {
      if (!T.g.tgt) return 0;
      return T.g.tgt.spawn('static', T.g.player.pos, T.fwd(), {
        count: 8,
        minDist: 700,
        maxDist: 1300,
        layout: 'cone',
        coneDeg: 22,
      });
    },
    demo(t, o) {
      o.msl = t > 0.9 && t < 1.02;
      return t > 4.0;
    },
    check(T) {
      return killCount(T, 'msl') >= 4;
    },
  },

  tof_lz_thin: {
    key: 'tof_lz_thin',
    title: 'OF武器②：細いレーザー（短押し）',
    at: OPEN,
    form: 'cruise',
    weapons: true,
    rows: [
      ['attack2', '攻撃②を短く押す（1秒未満）＝細いレーザー'],
      ['mouse', '前方の列に照準を合わせる'],
    ],
    tip: '攻撃②を短押しすると溜めなしで細いレーザーを照射。1機撃破しよう',
    spawn(T) {
      if (!T.g.tgt) return 0;
      return T.g.tgt.spawn('static', T.g.player.pos, T.fwd(), {
        count: 3,
        minDist: 500,
        maxDist: 900,
        layout: 'line',
      });
    },
    demo(t, o) {
      o.laser = t > 0.6 && t < 1.1;
      return t > 2.8;
    },
    check(T) {
      const L = T.g.weapons && T.g.weapons.lz;
      const thinNow = !!(L && L.state === 'fire' && L.thin);
      if (thinNow) T.m.thinSeen = true;
      return killCount(T, 'lz') >= 1 || (thinNow && T.g.tgt && T.g.tgt.counts.dead >= 1);
    },
  },

  tof_lz_thick: {
    key: 'tof_lz_thick',
    title: 'OF武器②：極太レーザー（溜め撃ち）',
    at: OPEN,
    form: 'cruise',
    weapons: true,
    rows: [
      ['attack2Hold', '攻撃②を1秒以上押し続ける→溜め→「撃てます」で離す'],
      ['mouse', '密集した6機へ照準を合わせる'],
    ],
    tip: '極太レーザーを発射して密集した的を3機以上まとめて撃破しよう',
    spawn(T) {
      if (!T.g.tgt) return 0;
      return T.g.tgt.spawn('static', T.g.player.pos, T.fwd(), {
        count: 6,
        dist: 900,
        radius: 32,
        layout: 'cluster',
      });
    },
    demo(t, o, T) {
      const L = T.g.weapons.lz;
      if (t > 0.5 && L.state !== 'fire' && !T.m.demoFired) {
        o.laser = !L.full;
        if (L.full) T.m.demoFired = true;
      }
      if (L.state === 'fire' && !L.thin) T.m.demoFired = true;
      return (T.m.demoFired && L.state !== 'fire' && L.state !== 'charge') || t > 30;
    },
    begin(T) { T.m.thickFired = false; },
    check(T) {
      const L = T.g.weapons && T.g.weapons.lz;
      if (L && L.state === 'fire' && !L.thin) T.m.thickFired = true;
      const dead = T.g.tgt ? T.g.tgt.counts.dead : 0;
      return !!(T.m.thickFired && dead >= 3);
    },
  },

  tof_end: {
    key: 'tof_end',
    title: 'OFコース完了',
    at: OPEN,
    form: 'cruise',
    rows: [['xform', 'オービットフォーム基礎完了']],
    tip: 'オービットフォームの操縦と武器を習得しました',
    demo(t) { return t > 1.0; },
    check(T) { return T.t > 0.4; },
  },

  // ---------------- Shared transformation step
  tut_xform: {
    key: 'tut_xform',
    title: '変形（OF ⇄ AF）',
    at: OPEN,
    form: 'cruise',
    rows: [['xform', 'OF（戦闘機）⇄ AF（人型）']],
    tip: 'AFは静止して狙え、壁蹴りや近接武器が使えます。OFは高速巡航向け',
    demo(t, o) {
      o.xform = t > 0.6 && t < 0.72;
      return t > 2.2;
    },
    check(T) {
      return T.g.player.form === 'ms' && !T.g.player.xf;
    },
  },

  // ---------------- Assault Form (AF) course
  taf_move: {
    key: 'taf_move',
    title: 'AF：移動と照準',
    at: OPEN,
    form: 'ms',
    rows: [
      ['up', '前進'],
      ['down', '後退'],
      ['left', '左スライド'],
      ['right', '右スライド'],
      ['dash', '左右スラスター（高速横移動）'],
      ['space', '上昇'],
      ['sink', '下降'],
      ['mouse', '向き（照準）'],
    ],
    tip: '向きと移動は独立。向きを変えずに横や上下へ移動できます',
    demo(t, o) {
      if (t < 1.4) o.fwd = 1;
      else if (t < 2.6) o.slideX = 1;
      else if (t < 3.6) o.slideY = 1;
      else if (t < 4.8) o.slideX = -1;
      else if (t < 5.6) o.yaw = 0.6;
      return t > 6.2;
    },
    begin(T) { T.m.p = T.g.player.pos.clone(); },
    check(T) { return T.g.player.pos.distanceTo(T.m.p) > 40; },
  },

  taf_qb: {
    key: 'taf_qb',
    title: 'AF：クイックブーストとブースト',
    at: OPEN,
    form: 'ms',
    rows: [
      ['boost', 'クイックブースト（短く押す）'],
      ['right', '＋方向（押しながら）'],
      ['boostHold', 'ブースト（長押し）'],
    ],
    tip: '方向を入れながら短押しで瞬間ダッシュ、長押しで高速移動を継続します',
    demo(t, o) {
      if (t > 0.5 && t < 1.1) o.slideX = 1;
      if (t > 0.6 && t < 0.68) o.qb = true;
      if (t > 1.6 && t < 2.2) o.slideX = -1;
      if (t > 1.7 && t < 1.78) o.qb = true;
      if (t > 2.6 && t < 3.6) { o.fwd = 1; o.boost = true; }
      return t > 4.0;
    },
    check(T) { return !!T.ev.qb; },
  },

  taf_turn: {
    key: 'taf_turn',
    title: 'AF：クイックターン（180°反転）',
    at: OPEN,
    form: 'ms',
    rows: [['turn', 'クイックターン（後ろを向く）']],
    tip: '一瞬で180°反転して背後の敵に照準を向けられます',
    demo(t, o) {
      o.flip = t > 0.7 && t < 0.78;
      return t > 2.2;
    },
    check(T) { return !!T.ev.flip; },
  },

  taf_kick: {
    key: 'taf_kick',
    title: 'AF：壁蹴り',
    at: SIDE,
    form: 'ms',
    rows: [
      ['boost', '壁の近くでクイックブースト'],
      ['right', '＋離れる方向（なくても可）'],
    ],
    tip: '壁から40m以内で「KICK」表示が出たらクイックブーストで蹴って飛び出します',
    demo(t, o) {
      if (t > 0.9 && t < 1.5) o.slideX = 1;
      if (t > 1.0 && t < 1.08) o.qb = true;
      return t > 3.0;
    },
    check(T) { return !!T.ev.kick; },
  },

  taf_land: {
    key: 'taf_land',
    title: 'AF：着陸（吸い付く）',
    at: TOP,
    form: 'ms',
    land: true,
    rows: [
      ['sink', '着陸面へ降りる'],
      ['boost', '飛び立つ（クイックブースト）'],
    ],
    tip: '着陸面の上90mに入ると重力で吸着します。OFで降りても自動でAFへ変形',
    demo(t, o, T) {
      if (!T.g.S.stick) {
        o.slideY = -1;
        T.m.st = t;
        return t > 8.0;
      }
      if (t - T.m.st > 1.6 && t - T.m.st < 1.72) {
        o.slideY = 1;
        o.qb = true;
      }
      return t - T.m.st > 3.0;
    },
    check(T) { return !!T.g.S.stick; },
  },

  taf_needle: {
    key: 'taf_needle',
    title: 'AF武器①：拡散ニードル',
    at: OPEN,
    form: 'ms',
    weapons: true,
    rows: [
      ['attack', '拡散ニードル（攻撃①を押し続けて連射）'],
      ['mouse', '前方の群れに照準を合わせる'],
    ],
    tip: '近いほど高威力な散弾。ゆっくり漂う10機の群れから5機撃破しよう',
    spawn(T) {
      if (!T.g.tgt) return 0;
      return T.g.tgt.spawn('swarm', T.g.player.pos, T.fwd(), {
        count: 10,
        minDist: 250,
        maxDist: 450,
        r: 6,
        hp: 1,
      });
    },
    demo(t, o) {
      o.ndl = t > 0.5 && t < 3.2;
      return t > 3.8;
    },
    check(T) {
      return !!(T.g.tgt && T.g.tgt.counts.dead >= 5);
    },
  },

  taf_orb: {
    key: 'taf_orb',
    title: 'AF武器②：ホーミングオーブ',
    at: OPEN,
    form: 'ms',
    weapons: true,
    rows: [
      ['attack2', 'ホーミングオーブ発射（攻撃②）'],
      ['mouse', '周回する的を前方へ捉える'],
    ],
    tip: 'よく曲がり着弾時に爆発する追尾光弾。周回する的3機のうち1機を撃破しよう',
    spawn(T) {
      if (!T.g.tgt) return 0;
      return T.g.tgt.spawn('orbit', T.g.player.pos, T.fwd(), {
        count: 3,
        dist: 800,
        orbitR: 120,
        speed: 60,
      });
    },
    demo(t, o) {
      o.orb = t > 0.8 && t < 0.92;
      return t > 4.2;
    },
    check(T) {
      return killCount(T, 'orb') >= 1;
    },
  },

  taf_blade: {
    key: 'taf_blade',
    title: 'AF近接：光刃（ブレード）',
    at: OPEN,
    form: 'ms',
    weapons: true,
    rows: [
      ['blade', '前方240m以内の的へ攻撃①で自動踏み込み斬り'],
      ['mouse', '前方の的を視界中央へ'],
    ],
    tip: '敵が240m以内にいると攻撃①が自動で光刃に変化。踏み込んで斬りつけよう（撃破不要）',
    spawn(T) {
      if (!T.g.tgt) return 0;
      return T.g.tgt.spawn('tough', T.g.player.pos, T.fwd(), {
        count: 1,
        dist: 180,
        hp: 20,
      });
    },
    demo(t, o) {
      const hit = t > 0.8 && t < 0.92;
      o.atkHit = hit;
      o.ndl = hit;
      return t > 2.4;
    },
    check(T) {
      return !!(T.ev.blade || (T.g.arms && T.g.arms.bl) || killCount(T, 'blade') >= 1);
    },
  },

  taf_end: {
    key: 'taf_end',
    title: 'AFコース完了',
    at: OPEN,
    form: 'ms',
    rows: [['xform', 'アサルトフォーム基礎完了']],
    tip: 'アサルトフォームの機動と武器を習得しました',
    demo(t) { return t > 1.0; },
    check(T) { return T.t > 0.4; },
  },
};

export const COURSE_KEYS = {
  of: ['tof_fly', 'tof_boost', 'tof_evade', 'tof_msl', 'tof_lz_thin', 'tof_lz_thick', 'tof_end', 'tut_xform'],
  af: ['tut_xform', 'taf_move', 'taf_qb', 'taf_turn', 'taf_kick', 'taf_land', 'taf_needle', 'taf_orb', 'taf_blade', 'taf_end'],
  both: [
    'tof_fly', 'tof_boost', 'tof_evade', 'tof_msl', 'tof_lz_thin', 'tof_lz_thick', 'tof_end',
    'tut_xform',
    'taf_move', 'taf_qb', 'taf_turn', 'taf_kick', 'taf_land', 'taf_needle', 'taf_orb', 'taf_blade', 'taf_end',
  ],
};

export const COURSES = {
  of: COURSE_KEYS.of.map((k) => STEP_DEFS[k]),
  af: COURSE_KEYS.af.map((k) => STEP_DEFS[k]),
  both: COURSE_KEYS.both.map((k) => STEP_DEFS[k]),
};

export const STEPS = COURSES.both;

export class Tutorial {
  /** g: { S, player, weapons, input, radio, audio, lines, range(), restartRange(), finish(), touch, tgt, arms } */
  constructor(g) {
    this.g = g;
    this.course = 'both';
    this.steps = COURSES.both;
    this.active = false;
    this.ev = {};
    this.m = {};
    this.ok = false;
    this.pickIdx = 2; // default: "Both"
    this._prevUnlimited = false;

    if (g && g.tgt) {
      g.tgt.resolveBy = () => this._inferKillBy();
    }

    const el = this.el = document.createElement('div');
    el.id = 'tut';
    el.className = 'hidden';
    el.innerHTML =
      '<div class="tt"></div>' +
      '<div class="tm"></div>' +
      '<div class="tc">' +
        COURSE_ITEMS.map((c, idx) => `<button type="button" data-c="${c.id}" data-ci="${idx}">${c.label}</button>`).join('') +
      '</div>' +
      '<div class="tk"></div>' +
      '<div class="tp"></div>' +
      '<div class="tn">' +
        '<button type="button" data-t="next">次へ</button>' +
        '<button type="button" data-t="demo">もう一度お手本</button>' +
        '<button type="button" data-t="quit">やめる</button>' +
      '</div>';
    (document.getElementById('hud') || document.body).appendChild(el);
    el.querySelectorAll('.tn button').forEach((b) => {
      b.addEventListener('click', (e) => { e.stopPropagation(); this.cmd(b.dataset.t); });
    });
    el.querySelectorAll('.tc button').forEach((b) => {
      b.addEventListener('click', (e) => { e.stopPropagation(); this.pickCourse(b.dataset.c); });
    });

    if (typeof fetch === 'function') {
      fetch('conversation/tutorial_lines.json')
        .then((r) => r.json())
        .then((ln) => {
          this.lines = ln;
          if (g && g.lines) Object.assign(g.lines, ln);
          this.ok = true;
        })
        .catch(() => {
          if (g && g.lines) {
            Object.assign(g.lines, {
              tut_you: [[{ s: 'L2', en: 'Now you try, Lead!', ja: 'じゃあ隊長もやってみて！' }]],
              tut_ok: [[{ s: 'L3', en: 'Perfect.', ja: '完璧。' }]],
            });
          }
        });
    }
  }

  _inferKillBy() {
    const { weapons, arms, player } = this.g || {};
    if (arms && arms.bl) return 'blade';
    if (weapons && weapons.lz && weapons.lz.state === 'fire') {
      return weapons.lz.thin ? 'lz' : 'lzThick';
    }
    if (player && player.form === 'cruise') {
      if (weapons && (weapons.mslCool > 0 || (weapons.ms && weapons.ms.some((m) => m.on)))) return 'msl';
    }
    if (player && player.form === 'ms') {
      if (arms && arms.orbs && arms.orbs.some((b) => b.on || (b.trail && b.trail.intensity > 0.92))) return 'orb';
      if (arms && arms.nd && arms.nd.some((n) => n.on)) return 'ndl';
    }
    return 'other';
  }

  fwd() {
    return (this._f || (this._f = V(0, 0, 0))).set(0, 0, -1).applyQuaternion(this.g.player.quat);
  }

  start() {
    if (this.lines && this.g.lines) Object.assign(this.g.lines, this.lines);
    this._prevUnlimited = !!(this.g.weapons && this.g.weapons.unlimited);
    this.active = true;
    this.i = -1;
    this.ph = 'intro';
    this.t = 0;
    this.pickIdx = 2;
    this.course = 'both';
    this.steps = COURSES.both;
    if (this.g.tgt) this.g.tgt.clear();
    if (this.g.radio) this.g.radio.clear();
    this.place({ at: OPEN, form: 'cruise' });
    this.say('tut_intro'); this.say('tut_pick');   // [G41 組み込み] 無線は順に流れるので、導入の掛け合い→コース選択の順に両方鳴らす
    this.el.classList.remove('hidden');
    this.render();
  }

  stop() {
    this.active = false;
    this.el.classList.add('hidden');
    if (this.g.tgt) this.g.tgt.clear();
    if (this.g.weapons) this.g.weapons.unlimited = this._prevUnlimited;
    if (this.g.radio) this.g.radio.clear();
  }

  say(key) {
    const r = this.g && this.g.radio;
    if (!r || !key) return false;
    if (this.g.lines && !this.g.lines[key]) return false;
    if (r.cool) r.cool[key] = 0;
    return r.say(key, 2, true);
  }

  talking() {
    return !!(this.g && this.g.radio && this.g.radio.busy && this.g.radio.busy());
  }

  pickCourse(id) {
    if (!this.active || this.ph !== 'intro') return;
    const key = COURSES[id] ? id : 'both';
    this.course = key;
    this.steps = COURSES[key];
    this.pickIdx = Math.max(0, COURSE_ITEMS.findIndex((c) => c.id === key));
    if (this.g.radio) this.g.radio.clear();
    this.goStep(0);
  }

  /** Place craft at the step's start position/form and spawn any practice targets. */
  place(st) {
    const { player, S, weapons, arms, tgt } = this.g;
    if (tgt) tgt.clear();
    player.reset();
    player.form = st.form;
    player.throttle = 0.65;
    player.pos.copy(st.at.pos);
    player.quat.setFromAxisAngle(V(0, 1, 0), st.at.yaw);
    if (st.form === 'cruise') player.vel.set(0, 0, -250).applyQuaternion(player.quat);
    else player.vel.set(0, 0, 0);
    player.prevVel.copy(player.vel);
    if (S.pPrev) S.pPrev.copy(player.pos);
    if (S.rangeLast) S.rangeLast.copy(player.pos);
    S.stick = null;
    S.stickCd = st.land ? 0 : 1;
    if (weapons) {
      weapons.reset();
      weapons.unlimited = true;
      weapons.lzLock = false;
      weapons.lzThinOnly = false;
    }
    if (arms && arms.reset) arms.reset();
    const rg = this.g.range && this.g.range();
    if (rg && rg.restoreAll) rg.restoreAll();
    this.ev = {};
    this.m = {};
    this.t = 0;
    if (st.spawn) st.spawn(this);
    if (st.begin) st.begin(this);
  }

  goStep(i) {
    this.i = i;
    this.t = 0;
    if (this.g.tgt) this.g.tgt.clear();
    if (i >= this.steps.length) {
      this.ph = 'end';
      this.say('tut_end');
      this.render();
      return;
    }
    this.ph = 'ask';
    this.say(this.steps[i].key);
    this.place(this.steps[i]);
    this.render();
  }

  cmd(c) {
    if (!this.active) return;
    if (c === 'quit') {
      this.stop();
      this.g.finish();
      return;
    }
    if (this.ph === 'intro') {
      if (c === 'next') this.pickCourse(COURSE_ITEMS[this.pickIdx].id);
      return;
    }
    if (this.ph === 'end') {
      if (c === 'next') {
        if (this.g.radio) this.g.radio.clear();
        this.stop();
        this.g.finish();
      }
      return;
    }
    const st = this.steps[this.i];
    if (c === 'next') {
      if (this.g.radio) this.g.radio.clear();
      this.goStep(this.i + 1);
    }
    if (c === 'demo') {
      if (this.g.radio) this.g.radio.clear();
      this.ph = 'demo';
      this.place(st);
      this.render();
    }
  }

  event(r) {
    if (this.active && r) this.ev[r] = true;
  }

  /** Called right after input.poll. Substitutes autopilot input during demo. */
  override(o) {
    if (!this.active) return;
    const live = this.ph === 'you' || this.ph === 'done';
    this.lit = live ? this.litOf(o) : {};
    if (live) return;
    for (const k in o) {
      if (typeof o[k] === 'boolean') o[k] = false;
      else if (typeof o[k] === 'number') o[k] = 0;
      else o[k] = null;
    }
    if (this.ph === 'demo') {
      const st = this.steps[this.i];
      this.demoDone = st.demo(this.t, o, this);
      this.lit = this.litOf(o);
      if (st.key === 'tof_lz_thick' && !o.laser && this.g.weapons && this.g.weapons.lz.full) {
        this.lit.release = true;
      }
    }
  }

  litOf(o) {
    const ms = this.g.player.form === 'ms';
    return {
      up: o.throttleDelta > 0 || o.fwd > 0,
      down: o.throttleDelta < 0 || o.rev > 0,
      left: ms ? o.slideX < 0 : o.roll > 0,
      right: ms ? o.slideX > 0 : o.roll < 0,
      space: !!(o.brake || o.slideY > 0),
      sink: o.slideY < 0,
      dash: !!o.dash,
      mouse: !!(o.pitch || o.yaw),
      boost: !!(o.boost || o.qb),
      boostHold: !!(ms && this.g.player.boosting),
      dodge: !!o.dodge,
      barrel: !!o.barrel,
      turn: !!o.flip,
      xform: !!o.xform,
      attack: !!(o.msl || o.ndl),
      attack2: !!(o.laser || o.orb),
      attack2Hold: !!o.laser,
      blade: !!(ms && (o.atkHit || o.ndl)),
      mod: !!o.mod,
      release: false,
    };
  }

  /** Called every frame in updateGame. */
  update(dt) {
    if (!this.active) return '';
    const { S, player, arms } = this.g;
    this.t += dt;

    // Capture events produced inside player.update / arms.update
    if (player && Array.isArray(player.events)) {
      for (let k = 0; k < player.events.length; k++) {
        const ev = player.events[k];
        if (ev === 'dodge' || ev === 'flip') this.ev[ev] = true;
      }
    }
    if (arms && arms.bl) this.ev.blade = true;

    if (this.i >= 0 && this.i < this.steps.length && !this.steps[this.i].land && !S.stick) {
      S.stickCd = Math.max(S.stickCd || 0, 0.5);
    }

    const inp = this.g.input;
    if (this.ph === 'intro') {
      if (inp.hit('Digit1')) { this.pickCourse('of'); return ''; }
      if (inp.hit('Digit2')) { this.pickCourse('af'); return ''; }
      if (inp.hit('Digit3')) { this.pickCourse('both'); return ''; }
      if (inp.hit('ArrowLeft') || (inp.gpHit && inp.gpHit.left)) {
        this.pickIdx = (this.pickIdx + COURSE_ITEMS.length - 1) % COURSE_ITEMS.length;
        this.renderPick();
      }
      if (inp.hit('ArrowRight') || (inp.gpHit && inp.gpHit.right)) {
        this.pickIdx = (this.pickIdx + 1) % COURSE_ITEMS.length;
        this.renderPick();
      }
      if (inp.hit('Enter') || (inp.gpHit && inp.gpHit.a)) {
        this.pickCourse(COURSE_ITEMS[this.pickIdx].id);
        return '';
      }
      if (this.t >= 8.0) {
        this.pickCourse('both');
        return '';
      }
      this.paint();
      return '';
    }

    if (inp.hit('Enter') || (inp.gpHit && inp.gpHit.right)) this.cmd('next');
    if (inp.hit('Backspace')) this.cmd('demo');

    const st = this.steps[this.i];
    switch (this.ph) {
      case 'ask':
        if (this.t > 0.6 && !this.talking()) {
          this.ph = 'demo';
          this.place(st);
          this.render();
        }
        break;
      case 'demo':
        if (this.demoDone) {
          this.demoDone = false;
          this.ph = 'you';
          this.say('tut_you');
          this.place(st);
          this.render();
        }
        break;
      case 'you':
        if (st && st.check(this, dt)) {
          this.ph = 'done';
          this.t = 0;
          this.say('tut_ok');
          if (this.g.audio && this.g.audio.beep) this.g.audio.beep(1500, 0.12);
          this.render();
        }
        break;
      case 'done':
        if (this.t > 1.2 && !this.talking()) this.goStep(this.i + 1);
        break;
      case 'end':
        if (this.t > 1.0 && !this.talking()) {
          this.stop();
          this.g.finish();
        }
        break;
    }
    this.paint();
    return '';
  }

  dev() {
    const inp = this.g && this.g.input;
    if (inp && inp.pad && inp.padActive) return inp.pad.virtual ? 'touch' : 'pad';
    return 'pc';
  }

  keyText(a, devOverride, formOverride) {
    const d = devOverride || this.dev();
    const form = formOverride || (this.g && this.g.player ? this.g.player.form : 'cruise');
    if (a === 'release') return d === 'pc' ? '攻撃キーを離す' : '攻撃を離す';
    if (d === 'pc') {
      const km = this.g && this.g.input ? this.g.input.km : {};
      if (a === 'boostHold') return keysLabel(km, 'boost') + '（長押し）';
      if (a === 'dodge') return keysLabel(km, 'boost') + '短押し＋' + keysLabel(km, 'left') + '/' + keysLabel(km, 'right');
      if (a === 'attack') return keysLabel(km, 'attack') + ' / マウス左';
      if (a === 'attack2') return keysLabel(km, 'attack2') + ' / マウス中';
      if (a === 'attack2Hold') return keysLabel(km, 'attack2') + ' / マウス中（1秒長押し→離す）';
      if (a === 'blade') return keysLabel(km, 'attack') + ' / マウス左（近距離240m以内）';
      if (a === 'mod') return keysLabel(km, 'mod') + ' / マウス右';
      if (a === 'dash') return keysLabel(km, 'thl') + ' / ' + keysLabel(km, 'thr');
      return PCX[a] || keysLabel(km, a) || a;
    }
    const T = d === 'touch' ? TOUCH : PAD;
    return (T[form] && T[form][a]) || T.any[a] || (T[form === 'ms' ? 'cruise' : 'ms'] && T[form === 'ms' ? 'cruise' : 'ms'][a]) || a;
  }

  renderPick() {
    const btns = this.el.querySelectorAll('.tc button');
    btns.forEach((b, idx) => b.classList.toggle('sel', idx === this.pickIdx));
  }

  render() {
    const n = this.steps.length;
    const st = this.steps[this.i];
    const q = (s) => this.el.querySelector(s);
    this.el.dataset.ph = this.ph;
    const d = this.dev();
    const skip = d === 'pc'
      ? '［Enter］次へ　［Backspace］もう一度お手本'
      : d === 'pad' ? '［十字右］次へ' : '';
    const tc = q('.tc');
    if (tc) tc.style.display = this.ph === 'intro' ? 'flex' : 'none';

    if (this.ph === 'intro') {
      q('.tt').textContent = 'チュートリアル：コース選択';
      q('.tm').textContent = 'コースを選んでください（8秒で「Both」を開始）';
      q('.tk').innerHTML = '';
      q('.tp').textContent = d === 'pc'
        ? '［1/2/3］または［←→＋Enter］で決定'
        : d === 'pad' ? '［十字左右］選ぶ　［A］決定' : 'ボタンをタップして開始';
      this.rowsEl = [];
      this.renderPick();
      return;
    }

    if (this.ph === 'end') {
      q('.tt').textContent = 'チュートリアル完了';
      q('.tm').textContent = 'このあとテスト場へ移動します';
      q('.tk').innerHTML = '';
      q('.tp').textContent = skip;
      this.rowsEl = [];
      return;
    }

    q('.tt').textContent = `チュートリアル ${this.i + 1}/${n}　${st.title}`;
    q('.tm').textContent = {
      ask: '',
      demo: 'お手本中（自動操縦）…',
      you: 'あなたの番：やってみよう',
      done: 'できました！',
    }[this.ph] || '';
    q('.tk').innerHTML = st.rows
      .map(([a, label]) => `<div class="tr" data-a="${a}"><b></b><span>${label}</span></div>`)
      .join('');
    this.rowsEl = [...this.el.querySelectorAll('.tr')];
    q('.tp').textContent = st.tip + (skip ? '　' + skip : '');
    this.paint(true);
  }

  paint(force) {
    if (!this.rowsEl) return;
    const d = this.dev() + (this.g.player ? this.g.player.form : 'cruise');
    for (const r of this.rowsEl) {
      const a = r.dataset.a;
      if (force || d !== this._d) r.firstChild.textContent = this.keyText(a);
      r.classList.toggle('on', !!(this.lit && this.lit[a]));
    }
    this._d = d;
  }
}
