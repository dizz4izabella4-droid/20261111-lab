// [2026-12-16] ストーリーボードを読んで動かす部品。新しい話（と開発者モードの試し）だけが使う。今ある話（EMBER LINE など）は使わない。
// ストーリーボードの書き方：docs/storyboard_guide.md。使える言葉：board_vocab.js。
// 場面（beats）を上から順に進める：きっかけ（when）がそろったら、すること（do）を上から順にする。最後の場面が終わったら止まる。
// ゲームとのつなぎ（h）：
//   THREE, player（pos・vel）, cine（play・stop・slow・duck・unduck・letterbox・locked）, radio（external・busy）, bgm（set）, shake（add）,
//   base() …点の基準（ステージの中心。無ければ null＝世界の原点）, spawn(count, pos) …出した敵の配列, pressed(name), log(text, kind), place(pos)
import { ANCHORS } from './board_vocab.js';   // 言葉の一覧（点検機と同じもの）

export class StoryRunner {
  constructor(h) {
    this.h = h;
    this.board = null; this.lines = []; this.active = false;
    this.i = 0; this.phase = 'when'; this.t = 0; this.step = 0;
    this.waitFor = null; this.q = []; this.foes = []; this.shotOn = false;
    this.tune = { wait: 1, shot: 1 };   // 開発者モードのつまみ（待ち時間・カメラの長さの倍率）
    this.onChange = null;               // 場面が変わったら呼ぶ（開発者モードの表示用）
    this._pts = new Map();
  }
  load(board, lines) { this.board = board; this.lines = Array.isArray(lines) ? lines : []; this._pts.clear(); }
  get beats() { return (this.board && this.board.beats) || []; }
  get beat() { return this.beats[this.i] || null; }
  start(i = 0) { this.active = true; this.enter(i, true); }
  stop() { this.active = false; this.q.length = 0; this.waitFor = null; if (this.shotOn) this.h.cine.stop(); this.shotOn = false; this._changed(); }
  /** i 番目の場面から始める（jump＝飛ぶ・再生し直すときは、出ている台詞・カメラ・敵を片付けて、setup の場所へ動かす） */
  enter(i, jump = false) {
    this.i = i; this.phase = 'when'; this.t = 0; this.step = 0; this.waitFor = null;
    if (jump) {
      this.q.length = 0; if (this.shotOn) this.h.cine.stop(); this.shotOn = false;
      for (const f of this.foes) if (f.u && f.u.alive && f.u.despawn) f.u.despawn();
      this.foes.length = 0;
      const b = this.beat; if (b && b.setup && b.setup.at) { const p = this.point(b.setup.at); if (p) this.h.place(p); }
    }
    if (!this.beat) { this.active = false; this.h.log('ストーリーボード：最後の場面まで終わりました', 'g'); }
    this._changed();
  }
  _changed() { if (this.onChange) this.onChange(this); }
  /** 点の名前 → 世界の位置（points はステージの中心からの位置） */
  point(name) {
    const P = this.board && this.board.points && this.board.points[name]; if (!P) return null;
    let v = this._pts.get(name); if (!v) { v = new this.h.THREE.Vector3(); this._pts.set(name, v); }
    v.set(P[0], P[1], P[2]); const b = this.h.base(); if (b) v.add(b); return v;
  }
  talking() { return this.q.length > 0 || this.h.radio.busy(); }
  /** 出した敵の残り。出す命令から4秒は、まだ出てきていない機体も数える（発進口から順に出るため） */
  foesLeft() { const now = performance.now(); let n = 0; for (const f of this.foes) { if (f.u.alive) f.seen = true; if (f.u.alive || (!f.seen && now - f.t < 4000)) n++; } return n; }
  /** いま何を待っているか（開発者モードの表示用） */
  status() {
    if (!this.active) return '止まっています';
    if (this.phase === 'when') return 'きっかけ待ち';
    const w = this.waitFor; if (!w) return '進行中';
    if (w.sec != null) return `待ち ${Math.max(0, w.sec).toFixed(1)} 秒`;
    return w.lineDone ? '台詞が終わるのを待ち' : w.shotDone ? 'カメラが終わるのを待ち' : `敵が残り ${w.foesLeft} 機になるのを待ち`;
  }
  update(dt) {
    if (!this.active) return;
    this._pump();
    const b = this.beat; if (!b) return;
    this.t += dt;
    if (this.phase === 'when') { if (!this._whenOk(b.when || {})) return; this.phase = 'do'; this.t = 0; this._changed(); }
    if (this.waitFor && this.waitFor.sec != null) this.waitFor.sec -= dt;
    const steps = b.do || [];
    for (let guard = 0; guard < 64; guard++) {
      if (this.waitFor) { if (!this._waitOk(this.waitFor)) return; this.waitFor = null; }
      const s = steps[this.step];
      if (!s) { this.enter(this.i + 1); return; }
      this.step++; this._run(s);
    }
  }
  _whenOk(w) {
    if (w.time != null && this.t < w.time * this.tune.wait) return false;
    if (w.near) { const p = this.point(w.near); if (!p || this.h.player.pos.distanceTo(p) > (w.dist || 500)) return false; }
    if (w.foesLeft != null && this.foesLeft() > w.foesLeft) return false;
    if (w.lineDone && this.talking()) return false;
    if (w.press && !this.h.pressed(w.press)) return false;
    return true;
  }
  _waitOk(w) {
    if (w.sec != null) return w.sec <= 0;
    if (w.lineDone) return !this.talking();
    if (w.shotDone) return !this.shotOn;
    if (w.foesLeft != null) return this.foesLeft() <= w.foesLeft;
    return true;
  }
  _run(s) {
    const h = this.h;
    if (s.say != null) {
      let n = 0; for (const ln of this.lines) if (ln && ln.trigger === s.say) { this.q.push(ln); n++; }
      if (!n) h.log(`ストーリーボード：台詞「${s.say}」がありません`, 'w');
      this._pump();
    } else if (s.shot) {
      const shots = s.shot.map((sh) => this._shot(sh));
      this.shotOn = true;
      h.cine.play(shots, { letterbox: s.letterbox !== false, lock: s.lock !== false, onDone: () => { this.shotOn = false; } });
    } else if (s.bgm) {
      h.bgm.set(s.bgm);
    } else if (s.fx) {
      if (s.fx === 'slow') h.cine.slow(s.scale ?? 0.3, (s.sec ?? 1) * this.tune.wait);
      else if (s.fx === 'letterbox') h.cine.letterbox(s.on !== false);
      else if (s.fx === 'duck') h.cine.duck(s.level ?? 0.4, undefined, (s.sec ?? 2) * this.tune.wait);
      else if (s.fx === 'shake') h.shake.add(s.amount ?? 0.5);
    } else if (s.spawn) {
      const at = this.point(s.at) || h.player.pos;
      const us = h.spawn(Math.min(3, Math.max(1, s.count || 3)), at) || [];
      const t = performance.now(); for (const u of us) this.foes.push({ u, t, seen: false });
    } else if (s.wait != null) {
      const w = s.wait;
      this.waitFor = typeof w === 'number' ? { sec: w * this.tune.wait } : w === 'lineDone' ? { lineDone: true } : w === 'shotDone' ? { shotDone: true } : (w && w.foesLeft != null) ? { foesLeft: w.foesLeft } : null;
    }
  }
  /** ショットの写し：点の名前の anchor を位置に、長さに倍率をかける */
  _shot(sh) {
    const o = Object.assign({}, sh);
    if (o.dur != null) o.dur = o.dur * this.tune.shot;
    if (typeof o.anchor === 'string' && !ANCHORS.includes(o.anchor)) { const p = this.point(o.anchor); o.anchor = p ? { pos: p.clone() } : 'world'; }
    return o;
  }
  _pump() {
    if (!this.q.length || this.h.radio.busy()) return;
    const ln = this.q.shift();
    this.h.radio.external({ s: ln.s || 'AI', ja: ln.ja || '', en: ln.en || '', id: ln.id }, null, true, true);
  }
  /** つまみの倍率を数字に焼き込んだ写し（「値をコピー」用） */
  baked() {
    const b = JSON.parse(JSON.stringify(this.board)); const r = (x) => Math.round(x * 100) / 100;
    for (const bt of b.beats || []) {
      if (bt.when && bt.when.time != null) bt.when.time = r(bt.when.time * this.tune.wait);
      for (const s of bt.do || []) {
        if (typeof s.wait === 'number') s.wait = r(s.wait * this.tune.wait);
        if (s.fx && s.sec != null) s.sec = r(s.sec * this.tune.wait);
        if (s.shot) for (const sh of s.shot) if (sh.dur != null) sh.dur = r(sh.dur * this.tune.shot);
      }
    }
    return b;
  }
}
