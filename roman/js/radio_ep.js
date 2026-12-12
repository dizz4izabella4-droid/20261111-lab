// [2026-12-11] 追加無線（ハルとリンの雑談56話・ChatGPT台本）を、無線が空いたときだけ場面に合わせて抽選して流す。字幕のみ。
// 台本：conversation/radio_extra.json（scene＝この場面判定のキー。dormant はゲームにまだ該当する場面が無いので発火しない）
// 決まり：4発言ひとまとまり／必須の無線・警報・着艦誘導が始まったら打ち切る（radio.js の cutEpisode）／
// 同じ任務で同じ話はしない／場面に合う話が無ければ無音／帰投の話を着艦後に代用しない／艦長・ミオの回は出られるときだけ。

/** 調整できる値（任務中の抽選間隔・再生間隔・1任務の上限・待機中の待ち時間） */
export const RADIO_EP = {
  // [2026-12-11 試遊] 「ほとんど流れてこない」と本人。30〜60・60・2 → 10〜25・25・8（1話が終わってから次まで、無線が空いていればおおよそ35〜50秒）
  rollMin: 10, rollMax: 25,   // 任務中、抽選する間隔（秒）
  gap: 25,                    // 前の話が終わってから次を始めるまでの最短（秒）
  perMission: 8,              // 1任務（出撃準備〜次の出撃準備）に流す話の上限
  prepWait: 5,                // 出撃準備・帰着後の待機で、発進の案内が終わってから抽選するまで（秒）
  filmChance: 0.25,           // [2026-12-12] 映画回（film）を選ぶ確率（ふつうの話と映画回の両方が候補にあるとき）。映画回しか無いときもこの確率で流し、外れたら無音
  on: true,
};

// [2026-12-12] 映画回（radio_57〜74）の聞いた記録。段の順番（arc）と「その回を聞いてから」を守るため、出撃をまたいで残す
const FILM_KEY = 'roman.filmHeard';
const loadHeard = () => { try { return new Set(JSON.parse(localStorage.getItem(FILM_KEY) || '[]')); } catch (e) { return new Set(); } };

export class RadioEpisodes {
  /** [2026-12-12] 映画回の順番：段2は段1を2話、段3は段2を2話聞いてから。after＝その回を聞いてから。afterArc/afterN＝その段を N話聞いてから */
  filmOk(e) {
    if (!e.film) return true;
    const n = (arc) => this.eps.filter(x => x.film && x.arc === arc && this.filmHeard.has(x.id)).length;
    if (e.arc >= 2 && n(e.arc - 1) < 2) return false;
    if (e.after && !e.after.every(id => this.filmHeard.has(id))) return false;
    if (e.afterArc && n(e.afterArc) < e.afterN) return false;
    return true;
  }
  constructor(radio) {
    this.radio = radio; this.eps = []; this.ok = false;
    this.played = new Set();      // これまでに流した話（全部流し終えた場面は、その場面だけ忘れる）
    this.filmHeard = loadHeard(); this.lastFilm = false;   // [2026-12-12] 映画回：聞いた回（保存）・直前の話が映画回だったか
    this.newMission();
  }
  async load(url = 'conversation/radio_extra.json') {
    try { const r = await fetch(url); if (!r.ok) throw 0; const j = await r.json(); this.eps = j.episodes || []; this.ok = this.eps.length > 0; } catch (e) { this.ok = false; }
    return this.ok;
  }
  /** 出撃準備のたびに呼ぶ（ここから次の出撃準備までを1任務と数える） */
  newMission() { this.mission = new Set(); this.count = 0; this.rollT = RADIO_EP.rollMin + Math.random() * (RADIO_EP.rollMax - RADIO_EP.rollMin); this.since = 1e9; this.prepT = 0; }
  /**
   * ctx: { scenes:[今あてはまる場面キー], prep:bool（待機中）, wing:bool（ハル・リンが話せる）, captain:bool, mio:bool, calm:bool（警報・脅威・レーザーなし） }
   */
  update(dt, ctx) {
    const R = this.radio;
    if (R.episodeActive()) { if (!ctx.calm) R.cutEpisode(); return; }   // 危険が始まったら打ち切る
    if (this.since < -1e8) this.since = 0;   // 話が終わった（打ち切られた）ところ
    this.since += dt;
    if (!ctx.prep && this.since >= RADIO_EP.gap) this.rollT -= dt;   // [2026-12-11 試遊] 抽選の待ち時間は、ほかの無線や警報の間も進める（空くのを待つ時間が積み重なって、ほとんど流れなかった）
    if (!this.ok || !RADIO_EP.on || !ctx.calm || !ctx.scenes.length) return;
    if (this.count >= RADIO_EP.perMission || this.since < RADIO_EP.gap || R.busy()) return;
    if (ctx.prep) { this.prepT += dt; if (this.prepT < RADIO_EP.prepWait) return; }
    else { if (this.rollT > 0) return; this.rollT = RADIO_EP.rollMin + Math.random() * (RADIO_EP.rollMax - RADIO_EP.rollMin); }
    const fits = (e) => ctx.scenes.includes(e.scene) && this.filmOk(e) && !this.mission.has(e.id) && e.lines.every(l => (l.s === 'L2' || l.s === 'L3') ? ctx.wing : l.s === 'CTRL' ? ctx.captain : l.s === 'AI' ? ctx.mio : true);
    let cand = this.eps.filter(e => fits(e) && !this.played.has(e.id));
    if (!cand.length) {   // その場面を全部流し終えていたら、その場面の記録だけ消してもう一巡
      const all = this.eps.filter(fits); if (!all.length) { if (ctx.prep) this.prepT = -1e9; return; }
      for (const e of all) this.played.delete(e.id); cand = all;
    }
    // [2026-12-12] 映画回は低頻度・連続させない
    const films = cand.filter(e => e.film), plain = cand.filter(e => !e.film);
    if (films.length) cand = (!this.lastFilm && Math.random() < RADIO_EP.filmChance) ? films : plain;
    if (!cand.length) { if (ctx.prep) this.prepT = -1e9; return; }   // 外れたら無音（待機中はそこで1回分とする）
    const ep = cand[Math.random() * cand.length | 0];
    if (!R.episode(ep)) return;
    this.lastFilm = !!ep.film;
    if (ep.film) { this.filmHeard.add(ep.id); try { localStorage.setItem(FILM_KEY, JSON.stringify([...this.filmHeard])); } catch (e) {} }
    this.played.add(ep.id); this.mission.add(ep.id); this.count++; this.since = -1e9;   // 再生中は間隔を数えない（話が終わった所から gap を数える）
    if (ctx.prep) this.prepT = -1e9;   // 待機中は1回だけ
    this.last = ep.id;
  }
}
