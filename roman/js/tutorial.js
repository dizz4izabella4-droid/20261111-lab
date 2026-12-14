// チュートリアル [2026-12-09]
// 僚機が「お手本見せてよ」と頼み、機体AI（ミオ）が自動操縦で実演 → 「隊長もやってみて」→ 利用者が同じ操作をする、を9項目くり返す。
// 場所は巨大隕石「平たい巨岩」のコース（rock_slab）。操作表示は使っている機器（キーボード・パッド・スマホ）に合わせ、
// キーボードはキーコンフィグの割り当て（keys.js）をそのまま出す。押している操作は光る。
// つなぎ目（main.js）：start() / override(input.out)（input.poll の直後）/ update(dt)（コースの updateGame 内。表示文を返す）/ event('qb'|'kick')
import * as THREE from 'three';
import { keysLabel } from './keys.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const OPEN = { pos: V(0, 520, 900), yaw: Math.PI };   // 岩から離れた広い所（岩に背を向ける）
const SIDE = { pos: V(378, 148, -10), yaw: 0 };        // 岩の東の壁から 20m ほど（壁は左手。この項目では吸い付かない）
const TOP = { pos: V(-50, 330, -10), yaw: 0 };         // 上の着陸面の 80m 上

// 操作の表示名（機器ごと）。mouse は「向き」
const PAD = {
  cruise: { up: '右スティック上', down: '右スティック下', left: '左スティック左', right: '左スティック右', mouse: '左スティック（機首）', boost: 'RT', space: 'LT' },
  ms: { up: '左スティック上', down: '左スティック下', left: '左スティック左', right: '左スティック右', space: 'A', sink: '—（キーボードのみ）', dash: 'LT / RT', mouse: '右スティック（向き）', boost: '左スティック前＋A（短く）', boostHold: '左スティック前＋A（長押し）' },
  any: { xform: 'Y', attack: 'X', attack2: 'B', mod: '十字キー下（押してセット切替）' },
};
const TOUCH = {
  cruise: { up: '右側を上へ', down: '右側を下へ', left: '左スティック左', right: '左スティック右', mouse: '左スティック（機首）', boost: 'ブースト', space: 'ブレーキ' },
  ms: { up: '左スティック上', down: '左スティック下', left: '左スティック左', right: '左スティック右', space: '—', sink: '—', dash: '左右スラスター', mouse: '右側（向き）', boost: 'QB', boostHold: 'QB（長押し）' },
  any: { xform: '変形', attack: '攻撃①', attack2: '攻撃②', mod: '切替' },
};
const PCX = { mouse: 'マウス', boostHold: null };   // PC：boostHold はブーストのキーを長押し

// rows：[操作, 説明]。demo(t, o, T)：お手本の入力（終わったら true）。check(T, dt)：できたら true
const STEPS = [
  { key: 'tut_cruise', title: 'OF：スロットルと旋回', at: OPEN, form: 'cruise',
    rows: [['up', 'スロットル上げ'], ['down', 'スロットル下げ'], ['left', 'ロール左'], ['right', 'ロール右'], ['mouse', '機首の向き（ピッチ・ヨー）']],
    tip: 'ロールで傾けてから機首を上げると曲がれます',
    demo(t, o) {
      if (t < 1.2) o.throttleDelta = 1;
      else if (t < 2.2) o.roll = -1;
      else if (t < 4.2) o.pitch = -0.8;
      else if (t < 5) o.roll = 1;
      else if (t < 6) o.throttleDelta = -1;
      return t > 6.6;
    },
    begin(T) { T.m.thr = T.g.player.throttle; T.m.fwd = T.fwd().clone(); },
    check(T) { return Math.abs(T.g.player.throttle - T.m.thr) > 0.15 || T.fwd().angleTo(T.m.fwd) > 0.45; } },
  { key: 'tut_boost', title: 'OF：ブースト', at: OPEN, form: 'cruise',
    rows: [['boost', 'ブースト（押している間）'], ['space', 'エアブレーキ']],
    tip: 'ゲージが減ったら離して回復',
    demo(t, o) { if (t > 0.4 && t < 3) o.boost = true; else if (t > 3.4 && t < 4.4) o.brake = true; return t > 5; },
    begin(T) { T.m.b = 0; },
    check(T, dt) { if (T.g.player.boosting) T.m.b += dt; return T.m.b > 0.8; } },
  { key: 'tut_xform', title: '変形', at: OPEN, form: 'cruise',
    rows: [['xform', 'OF（戦闘機）⇄ AF（人型）']],
    tip: 'AF は止まって狙える・壁を蹴れる。OFは速い',
    demo(t, o) { o.xform = t > 0.6 && t < 0.7; return t > 2.4; },
    check(T) { return T.g.player.form === 'ms' && !T.g.player.xf; } },
  { key: 'tut_ms', title: 'AF：移動', at: OPEN, form: 'ms',
    rows: [['up', '前進'], ['down', '後退'], ['left', '左へ'], ['right', '右へ'], ['dash', '左右スラスター（速い横移動）'], ['space', '上昇'], ['sink', '下降'], ['mouse', '向き']],
    tip: '向きと移動は別々。向きを変えずに横や上へ動けます',
    demo(t, o) {
      if (t < 1.4) o.fwd = 1; else if (t < 2.6) o.slideX = 1; else if (t < 3.6) o.slideY = 1; else if (t < 4.8) o.slideX = -1; else if (t < 5.6) o.yaw = 0.6;
      return t > 6.2;
    },
    begin(T) { T.m.p = T.g.player.pos.clone(); },
    check(T) { return T.g.player.pos.distanceTo(T.m.p) > 40; } },
  { key: 'tut_qb', title: 'AF：クイックブースト', at: OPEN, form: 'ms',
    rows: [['boost', 'クイックブースト（短く押す）'], ['right', '＋方向（押しながら）'], ['boostHold', 'ブースト（長押し）']],
    tip: '方向を入れながら短く押すと、その向きへ一瞬で跳ぶ',
    demo(t, o) {
      if (t > 0.5 && t < 1.1) o.slideX = 1; if (t > 0.6 && t < 0.68) o.qb = true;
      if (t > 1.6 && t < 2.2) o.slideX = -1; if (t > 1.7 && t < 1.78) o.qb = true;
      if (t > 2.7 && t < 3.3) o.slideY = 1; if (t > 2.8 && t < 2.88) o.qb = true;
      return t > 4;
    },
    check(T) { return T.ev.qb; } },
  { key: 'tut_kick', title: 'AF：壁蹴り', at: SIDE, form: 'ms',
    rows: [['boost', '壁の近くでクイックブースト'], ['right', '＋離れる方向（なくても可）']],
    tip: '壁から 40m 以内で、画面の「KICK」の印が出たら押す。向きは自動で補正',
    demo(t, o) { if (t > 0.9 && t < 1.5) o.slideX = 1; if (t > 1 && t < 1.08) o.qb = true; return t > 3; },
    check(T) { return T.ev.kick; } },
  { key: 'tut_land', title: '着陸（吸い付く）', at: TOP, form: 'ms', land: true,
    rows: [['sink', '着陸面へ降りる'], ['boost', '飛び立つ（クイックブースト）']],
    tip: '着陸面の上 90m に入ると、謎の重力で吸い付く。OFで降りても自動で AF に変形',
    demo(t, o, T) {
      if (!T.g.S.stick) { o.slideY = -1; T.m.st = t; return t > 8; }
      if (t - T.m.st > 1.6 && t - T.m.st < 1.7) { o.slideY = 1; o.qb = true; }
      return t - T.m.st > 3;
    },
    check(T) { return !!T.g.S.stick; } },
  { key: 'tut_msl', title: '攻撃：ミサイル', at: OPEN, form: 'cruise', weapons: true,
    rows: [['attack', 'ミサイル（攻撃①を押す）'], ['mouse', '前方の的を自動で狙う']],
    tip: 'オービットフォームの攻撃①。前方の円の中の的をロックして一斉に撃つ（1出撃3回、母艦で補給）',
    demo(t, o) { o.msl = t > 0.8 && t < 0.9; return t > 3.5; },
    check(T) { return T.g.weapons.mslCool > 0; } },
  { key: 'tut_laser', title: '攻撃：レーザー', at: OPEN, form: 'cruise', weapons: true,
    rows: [['attack2', '攻撃②を短く押す＝細いレーザー'], ['attack2', '1秒以上押し続ける→溜め→「撃てます」で離す＝極太']],
    tip: 'オービットフォームの攻撃②がレーザー。1秒未満は細いレーザー、1秒以上押し続けると極太の溜めに入る。アサルトフォームの武器は拡散とホーミング',
    demo(t, o, T) {
      const L = T.g.weapons.lz;
      if (t > 0.6 && L.state !== 'fire' && !T.m.fired) { o.mod = true; o.laser = !L.full; if (L.full) T.m.fired = true; }
      if (L.state === 'fire') T.m.fired = true;
      return (T.m.fired && L.state !== 'fire' && L.state !== 'charge') || t > 40;
    },
    check(T) { return T.g.weapons.lz.state === 'fire'; } },
];

export class Tutorial {
  /** g：{ S, player, weapons, input, radio, audio, lines（無線の台詞表）, range()（今のコース）, restartRange(), finish(), touch } */
  constructor(g) {
    this.g = g; this.steps = STEPS; this.active = false; this.ev = {}; this.m = {}; this.ok = false;
    const el = this.el = document.createElement('div'); el.id = 'tut'; el.className = 'hidden';
    el.innerHTML = '<div class="tt"></div><div class="tm"></div><div class="tk"></div><div class="tp"></div><div class="tn"><button data-t="next">次へ</button><button data-t="demo">もう一度お手本</button><button data-t="quit">やめる</button></div>';
    (document.getElementById('hud') || document.body).appendChild(el);
    el.querySelectorAll('button').forEach(b => b.addEventListener('click', (e) => { e.stopPropagation(); this.cmd(b.dataset.t); }));
    fetch('conversation/tutorial_lines.json').then(r => r.json()).then(ln => { this.lines = ln; Object.assign(g.lines, ln); this.ok = true; }).catch(() => {
      // 台詞の表が読めなくても動くように（字幕だけ）
      Object.assign(g.lines, { tut_you: [[{ s: 'L2', en: 'Now you try, Lead!', ja: 'じゃあ隊長もやってみて！' }]], tut_ok: [[{ s: 'L3', en: 'Perfect.', ja: '完璧。' }]] });
    });
  }
  fwd() { return (this._f || (this._f = V(0, 0, 0))).set(0, 0, -1).applyQuaternion(this.g.player.quat); }

  start() {
    if (this.lines) Object.assign(this.g.lines, this.lines);   // 会話モジュールの読み込みで表が置き換わっていても入れ直す
    this.active = true; this.i = -1; this.ph = 'intro'; this.t = 0;
    this.g.radio.clear(); this.place({ at: OPEN, form: 'cruise' }); this.say('tut_intro');
    this.el.classList.remove('hidden'); this.render();
  }
  stop() { this.active = false; this.el.classList.add('hidden'); this.g.radio.clear(); }
  say(key) { const r = this.g.radio; r.cool[key] = 0; return r.say(key, 2, true); }
  talking() { return this.g.radio.busy(); }

  /** 機体を、その項目の始めの場所・形態に置く */
  place(st) {
    const { player, S, weapons } = this.g;
    player.reset(); player.form = st.form; player.throttle = 0.65;
    player.pos.copy(st.at.pos); player.quat.setFromAxisAngle(V(0, 1, 0), st.at.yaw);
    if (st.form === 'cruise') player.vel.set(0, 0, -250).applyQuaternion(player.quat); else player.vel.set(0, 0, 0);
    player.prevVel.copy(player.vel); S.pPrev.copy(player.pos); S.rangeLast.copy(player.pos);
    S.stick = null; S.stickCd = st.land ? 0 : 1;
    weapons.reset();
    const rg = this.g.range(); if (rg && rg.restoreAll) rg.restoreAll();
    this.ev = {}; this.m = {}; this.t = 0;
    if (st.begin) st.begin(this);
  }
  goStep(i) {
    this.i = i; this.t = 0;
    if (i >= STEPS.length) { this.ph = 'end'; this.say('tut_end'); this.render(); return; }
    this.ph = 'ask'; this.say(STEPS[i].key); this.place(STEPS[i]); this.render();
  }
  cmd(c) {
    if (!this.active) return;
    if (c === 'quit') { this.stop(); this.g.finish(); return; }
    if (this.ph === 'intro' || this.ph === 'end') { if (c === 'next') { this.g.radio.clear(); if (this.ph === 'end') { this.stop(); this.g.finish(); } else this.goStep(0); } return; }
    const st = STEPS[this.i];
    if (c === 'next') { this.g.radio.clear(); this.goStep(this.i + 1); }
    if (c === 'demo') { this.g.radio.clear(); this.ph = 'demo'; this.place(st); this.render(); }
  }
  event(r) { if (this.active) this.ev[r] = true; }

  /** input.poll の直後に呼ぶ。お手本の間は入力を差し替える */
  override(o) {
    if (!this.active) return;
    const live = this.ph === 'you' || this.ph === 'done';
    this.lit = live ? this.litOf(o) : {};
    if (live) return;
    for (const k in o) o[k] = typeof o[k] === 'boolean' ? false : 0;
    if (this.ph === 'demo') {
      const st = STEPS[this.i];
      this.demoDone = st.demo(this.t, o, this);
      this.lit = this.litOf(o);
      if (st.key === 'tut_laser' && o.mod && !o.laser && this.g.weapons.lz.full) this.lit.release = true;
    }
  }
  litOf(o) {
    const ms = this.g.player.form === 'ms';
    return {
      up: o.throttleDelta > 0 || o.fwd > 0, down: o.throttleDelta < 0 || o.rev > 0,
      left: ms ? o.slideX < 0 : o.roll > 0, right: ms ? o.slideX > 0 : o.roll < 0,
      space: o.brake || o.slideY > 0, sink: o.slideY < 0, dash: !!o.dash, mouse: !!(o.pitch || o.yaw),
      boost: !!(o.boost || o.qb), boostHold: ms && this.g.player.boosting, xform: !!o.xform,
      attack: !!(o.msl || o.ndl), attack2: !!(o.laser || o.orb), mod: !!o.mod, release: false,
    };
  }

  /** コースの updateGame の中で毎フレーム。画面下の表示文を返す */
  update(dt) {
    if (!this.active) return '';
    const { S } = this.g; this.t += dt;
    if (this.i >= 0 && this.i < STEPS.length && !STEPS[this.i].land && !S.stick) S.stickCd = Math.max(S.stickCd || 0, 0.5);   // 着陸の項目以外は吸い付かない
    const inp = this.g.input;
    if (inp.hit('Enter') || inp.gpHit.right) this.cmd('next');
    if (inp.hit('Backspace')) this.cmd('demo');
    const st = STEPS[this.i];
    switch (this.ph) {
      case 'intro': if (this.t > 1 && !this.talking()) this.goStep(0); break;
      case 'ask': if (this.t > 0.6 && !this.talking()) { this.ph = 'demo'; this.place(st); this.render(); } break;
      case 'demo':
        if (this.demoDone) { this.demoDone = false; this.ph = 'you'; this.say('tut_you'); this.place(st); this.render(); }
        break;
      case 'you':
        if (st.check(this, dt)) { this.ph = 'done'; this.t = 0; this.say('tut_ok'); this.g.audio.beep(1500, 0.12); this.render(); }
        break;
      case 'done': if (this.t > 1.2 && !this.talking()) this.goStep(this.i + 1); break;
      case 'end': if (this.t > 1 && !this.talking()) { this.stop(); this.g.finish(); } break;
    }
    this.paint();
    return '';
  }

  dev() {
    const inp = this.g.input;
    if (inp.pad && inp.padActive) return inp.pad.virtual ? 'touch' : 'pad';
    return 'pc';
  }
  keyText(a) {
    const d = this.dev(), form = this.g.player.form;
    if (a === 'release') return d === 'pc' ? '攻撃キーを離す' : '攻撃を離す';
    if (d === 'pc') {
      if (a === 'boostHold') return keysLabel(this.g.input.km, 'boost') + '（長押し）';
      if (a === 'attack') return keysLabel(this.g.input.km, 'attack') + ' / マウス左';
      if (a === 'attack2') return keysLabel(this.g.input.km, 'attack2') + ' / マウス中';
      if (a === 'mod') return keysLabel(this.g.input.km, 'mod') + ' / マウス右';
      if (a === 'dash') return keysLabel(this.g.input.km, 'thl') + ' / ' + keysLabel(this.g.input.km, 'thr');
      return PCX[a] || keysLabel(this.g.input.km, a);
    }
    const T = d === 'touch' ? TOUCH : PAD;
    return T[form][a] || T.any[a] || (T[form === 'ms' ? 'cruise' : 'ms'][a]) || '—';
  }
  render() {
    const n = STEPS.length, st = STEPS[this.i];
    const q = (s) => this.el.querySelector(s);
    this.el.dataset.ph = this.ph;
    const skip = this.dev() === 'pc' ? '［Enter］次へ　［Backspace］もう一度お手本' : this.dev() === 'pad' ? '［十字右］次へ' : '';
    if (this.ph === 'intro' || this.ph === 'end') {
      q('.tt').textContent = this.ph === 'intro' ? 'チュートリアル' : 'チュートリアル完了';
      q('.tm').textContent = this.ph === 'intro' ? '僚機がお手本を見たいそうです' : 'このあと母艦から発進します';
      q('.tk').innerHTML = ''; q('.tp').textContent = skip; this.rowsEl = []; return;
    }
    q('.tt').textContent = `チュートリアル ${this.i + 1}/${n}　${st.title}`;
    q('.tm').textContent = { ask: '', demo: 'お手本中（自動操縦）…', you: 'あなたの番：やってみよう', done: 'できました！' }[this.ph] || '';
    q('.tk').innerHTML = st.rows.map(([a, label]) => `<div class="tr" data-a="${a}"><b></b><span>${label}</span></div>`).join('');
    this.rowsEl = [...this.el.querySelectorAll('.tr')];
    q('.tp').textContent = st.tip + (skip ? '　' + skip : '');
    this.paint(true);
  }
  paint(force) {
    if (!this.rowsEl) return;
    const d = this.dev() + this.g.player.form;
    for (const r of this.rowsEl) {
      const a = r.dataset.a;
      if (force || d !== this._d) r.firstChild.textContent = this.keyText(a);
      r.classList.toggle('on', !!(this.lit && this.lit[a]));
    }
    this._d = d;
  }
}
