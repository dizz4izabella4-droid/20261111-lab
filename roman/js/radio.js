import { isDevMode } from './devmode.js';   // [2026-12-16] 開発者モードで字幕の横に台詞番号
// Radio chatter: English speech (Web Speech API) + Japanese subtitles. The player never speaks.
export const SPK = {
  CTRL: { tag: 'ALBATROSS / TAKAMORI', ja: '艦長 高森', color: '#ffd27a', voice: 'm', pitch: 0.7, rate: 0.95 },
  L2: { tag: 'LANCER 2 / HARU', ja: '春', color: '#9fd6ff', voice: 'f2', pitch: 0.92, rate: 1.06 },
  L3: { tag: 'LANCER 3 / RIN', ja: '凛', color: '#ffa8d8', voice: 'f', pitch: 1.12, rate: 1.1 },
  AI: { tag: 'SYSTEM', ja: '機体AI', color: '#9effc1', voice: 'ai', pitch: 0.62, rate: 1.0 },
};

// [2026-12-18] 本人「一旦字幕見えなくしようか　全部」「字幕というか　音声も」「演出考えるの時間がかかるから。　消さなくていい　とりあえず見えなく、聞こえなくするだけ」
//   → 台詞の字幕と声を一旦すべて止める。台詞・声・字幕のデータと仕組みはそのまま（流れの時間も今まで通り進む）。
//   戻すときは LINES_OFF を false に。確かめるだけなら URL に ?lines=on を付けると今まで通り出る。効果音・BGM はそのまま。
// [2026-12-20] 本人「僚機のセリフなど　無線やAIとのコミュニケーションを復帰」→ 戻した（LINES_OFF=false）。?lines=off で止めた状態を確かめられる
export const LINES_OFF = false;
const _q = () => (typeof location !== 'undefined' ? (location.search || '') : '');
export const linesOff = () => (LINES_OFF ? !/(?:^|[?&])lines=on(?:&|$)/.test(_q()) : /(?:^|[?&])lines=off(?:&|$)/.test(_q()));
const L = (s, en, ja) => ({ s, en, ja });
// [2026-12-14] 僚機（ハル・リン）のセリフを切る設定。一時停止画面の字幕の列で切り替え、端末に保存
export const WING_CUT_KEY = 'roman.wingcut';
const WING_IDS = new Set(['L2', 'L3', 'HARU', 'RIN', 'ハル', 'リン']);
export const isWingLine = (l) => !!l && WING_IDS.has(l.s);
// each key: list of variants; each variant: a sequence of lines (an exchange)
export const LINES = {
  boot: [[L('AI', 'Main generator online. All systems nominal.', 'メイン動力起動。全システム正常。')]],
  // [2026-12-20] 通常発艦の段階（launch_lift.js）。台本は ChatGPT、本人「管制2.外1採用」。声は未収録（字幕だけ）
  video_on: [[L('AI', 'External video online.', '外部映像、表示開始。')]],
  lift_go: [[L('CTRL', 'Lancer One, we are raising you to catapult one.', 'ランサー1、第1カタパルトへ上昇開始。')]],
  launch_ready: [[
    L('CTRL', 'Lancer One, catapult one is yours. Deck is clear. Launch at your discretion.', 'ランサー1、第1カタパルトを譲渡。デッキクリア。発進のタイミングは任せる。'),
  ]],
  launch_go: [[L('AI', 'Catapult engaged.', 'カタパルト接続。'), L('CTRL', 'Lancer One, launch confirmed. Good luck out there.', 'ランサー1、発進を確認。幸運を。')]],
  wing_launch: [[L('L2', 'Lancer Two, launching!', 'ランサー2、出るぞ！'), L('L3', 'Lancer Three, right behind you.', 'ランサー3、続きます。')]],
  formation: [[L('L2', 'Two, on your left wing.', '2番機、左につきました。'), L('L3', 'Three, holding right. Lead, the floor is yours.', '3番機、右を維持。隊長、どうぞお好きに。')]],
  brief: [[
    L('CTRL', 'Albatross to Lancer flight. The debris belt is your playground today. Free flight, no live targets.', 'アルバトロスよりランサー隊へ。本日はデブリ帯で自由飛行。実弾目標はなし。'),
    L('L2', 'So we just go dance with rocks?', 'つまり岩と踊ってこいってことか？'),
    L('CTRL', 'Correct. Try not to bring any of them home.', 'その通り。お土産に持ち帰らないように。'),
  ]],
  near: [
    [L('L2', 'Whoa, that was closer than it looked!', 'うおっ、見た目より近かったぞ！')],
    [L('L3', 'Nice line, Lead.', 'いいラインです、隊長。')],
    [L('L2', 'You are threading needles out there!', '針の穴を通してやがる！')],
    [L('L3', 'I felt that one from here.', 'こっちまでヒヤッとしました。')],
    [L('L2', 'Show-off.', '見せつけやがって。')],
    [L('CTRL', 'Lancer One, Albatross. Please stop scaring my deck crew.', 'ランサー1、こちら母艦。整備班が青ざめている。ほどほどにしてくれ。')],
    [L('L3', 'Clean pass. Not even a scratch.', 'きれいに抜けました。傷ひとつなし。')],
  ],
  razor: [
    [L('L3', 'That was less than a meter! Are you even human?', '1メートル切ってましたよ！人間ですか？')],
    [L('L2', 'Paint-swap distance! Unbelievable.', '塗装がこすれる距離だぞ！信じられん。')],
  ],
  chain: [
    [L('L3', 'Three in a row. I am not following you through there.', '3連続…私はそこ、ついていきませんからね。')],
    [L('L2', 'Okay, now you are just showing off.', 'わかった、もう完全に見せびらかしだな。')],
    [L('CTRL', 'Albatross copies. The bridge is taking bets on you now.', '母艦了解。艦橋で賭けが始まったぞ。')],
  ],
  hit: [
    [L('AI', 'Impact. Shield absorbing.', '被弾。シールドで吸収。')],
    [L('L2', 'Lead, you okay?', '隊長、大丈夫か？')],
    [L('L3', 'Careful! That one bit back.', '気をつけて！今のは噛みついてきました。')],
  ],
  shield_low: [[L('AI', 'Warning. Shield critical.', '警告。シールド残量わずか。')]],
  hull_low: [[L('AI', 'Warning. Hull integrity compromised.', '警告。機体損傷、危険域。'), L('L2', 'Lead, ease off! You are falling apart!', '隊長、無茶するな！機体がもたないぞ！')]],
  xform_ms: [[L('AI', 'Transforming. Assault Form.', '変形。アサルトフォーム。')]],
  xform_cruise: [[L('AI', 'Transforming. Cruise mode.', '変形。巡航モード。')]],
  boost_heat: [[L('AI', 'Boost overheat. Cooling.', 'ブースト過熱。冷却中。')]],
  drift_on: [
    [L('AI', 'Flight assist, off.', 'フライトアシスト、オフ。')],
    [L('AI', 'Flight assist, off.', 'フライトアシスト、オフ。'), L('L3', 'Going manual? Bold.', '手動ですか。大胆ですね。')],
  ],
  drift_off: [[L('AI', 'Flight assist, on.', 'フライトアシスト、オン。')]],
  wing_kill_haru: [[L('L2', 'Splash one!', '1機撃墜！')]],   // [2026-12-13] main.js にあった1本（wing_lines.json の案に足される）
  wing_kill_rin: [[L('L3', 'Kill confirmed.', '撃墜、確認。')]],
  roll: [[L('L2', 'Nice roll!', 'いいロールだ！')], [L('L3', 'Pretty.', 'きれい。')]],
  dense: [
    [L('L3', 'Heavy debris ahead. Watch your spacing.', '前方、デブリ密集。間隔に注意。')],
    [L('L2', 'Thick field coming up. Stay sharp.', '濃いのが来るぞ。気を抜くな。')],
  ],
  hulk: [[L('L2', 'That is what is left of the Corvina. Big ship, bad day.', 'あれはコルヴィナの残骸だ。でかい船の、最悪の日の成れの果てさ。')]],
  leave: [[L('CTRL', 'Lancer One, you are leaving the training zone. Turn back.', 'ランサー1、訓練空域を離脱しつつある。引き返せ。')]],
  chatter: [
    [L('L3', 'The aurora is active tonight. Look ahead, over the horizon.', '今夜はオーロラが出ています。前方、地平線の向こう。'), L('L2', 'Pretty. Still cold, though.', 'きれいだな。寒そうだけど。')],
    [L('L2', 'You know, this whole belt used to be a satellite yard.', 'このデブリ帯、昔は衛星の造船所だったんだってさ。'), L('L3', 'Then somebody had a very bad day.', 'それから誰かが、ひどい一日を過ごしたわけですね。')],
    [L('CTRL', 'Albatross maintaining station. Recovery window is open whenever you want it.', '母艦は定位置を維持。いつでも着艦を受け入れる。')],
    [L('L3', 'Sunrise in about forty minutes. Best view in the system.', 'あと40分くらいで日の出です。ここからが一番の眺め。')],
    [L('L2', 'Lead, the new unit handles great. Even I can tell from here.', '隊長、新型の動き、ここから見てもいいのがわかるぜ。')],
  ],
  rtb_offer: [[L('CTRL', 'Lancer One, you are inside the recovery zone. Press for auto-recovery when ready.', 'ランサー1、着艦圏内に入った。準備ができたら自動着艦を。')]],
  rtb_start: [[L('AI', 'Auto-landing sequence initiated.', '自動着艦シーケンス開始。'), L('CTRL', 'Lancer One, approach cleared. Guide lights are on.', 'ランサー1、進入を許可。誘導灯点灯。')]],
  rtb_manual: [[L('CTRL', 'Nice approach, Lancer One. Deck has you.', '見事な進入だ、ランサー1。デッキで受け止める。')]],
  landed: [[L('CTRL', 'Welcome home, Lancer One.', 'おかえり、ランサー1。'), L('L2', 'Two, coming in behind you.', '2番機、続いて着艦する。')]],
  down: [[L('L2', 'Lead! LEAD!', '隊長！隊長！'), L('CTRL', 'Ejection confirmed. Recovery team is moving. Spare unit to catapult one.', '脱出を確認。回収班が向かう。予備機を第1カタパルトへ。')]],
};

const COOLDOWN = { laser_clear: 6, laser_after: 20, wing_kill_haru: 8, wing_kill_rin: 8, player_kill: 12, enemy_launch: 20, enemy_pass: 12, player_hit: 10, drone_ram: 10, player_dodge: 20, travel_start: 90, haru_acro: 75, haru_dodge: 40,   // [2026-12-13] 僚機セリフ（wing_lines.json）
  gz_near: 8, gz_razor: 10, gz_hot: 0, gz_wild: 0, gz_ace: 0, gz_end: 0, gz_broken: 0,   // [2026-12-16] すれすれ通過のコンボ（段・終わり・切れは毎回。単発は main.js 側で間引く）
  near: 9, razor: 14, chain: 25, hit: 6, roll: 30, drift_on: 4, drift_off: 4, boost_heat: 10, xform_ms: 1, xform_cruise: 1, shield_low: 15, hull_low: 25, dense: 30, leave: 15, chatter: 1, rtb_offer: 60 };

// [2026-12-13] 僚機の顔（ui/faces/*.webp、ユーザー支給の絵を16枚に切り分けたもの）。字幕の名前の左に小さく、通信らしく暗くノイズを混ぜて出す（css #subs .face）
// どの絵が誰か：赤髪＝ハル、銀髪＝リン（仮。逆なら FACE_OF の2つを入れ替えるだけ）
export const FACE_OF = { L2: 'haru', L3: 'rin' };
// [2026-12-20] 本人「僚機顔写真は隠したまま　代わりに青と赤の狩枠用意　仮のヘルメット姿（顔見えない）を表示させて」：
//   顔の絵の代わりに、仮の枠（ハル＝青、リン＝赤）と顔の見えないヘルメット姿（バイザーを下ろした絵、SVG で作る）を出す。?faces=photo で前の顔の絵
export const FACE_HELMET = !/(?:^|[?&])faces=photo(?:&|$)/.test(typeof location !== 'undefined' ? (location.search || '') : '');
const HELMET_FRAME = { haru: '#3f8cff', rin: '#ff4a4a' };
function helmetSvg(who) {
  const c = HELMET_FRAME[who] || '#9aa';
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' fill='#0a1216'/>`
    + `<path d='M8 64 C10 50 20 46 32 46 C44 46 54 50 56 64 Z' fill='#2a3138'/>`
    + `<path d='M14 34 C14 18 22 10 32 10 C42 10 50 18 50 34 C50 42 46 47 32 47 C18 47 14 42 14 34 Z' fill='#d9dde2'/>`
    + `<path d='M17 30 C18 22 25 19 32 19 C39 19 46 22 47 30 C47 36 42 39 32 39 C22 39 17 36 17 30 Z' fill='#11181e'/>`
    + `<path d='M21 25 C25 21 31 20 36 21' stroke='#7fb8d8' stroke-width='2' fill='none' opacity='0.7'/>`
    + `<path d='M14 34 h-3 v6 h4 Z M50 34 h3 v6 h-4 Z' fill='#9aa3ab'/>`
    + `<rect x='28' y='11' width='8' height='6' rx='2' fill='${c}'/>`
    + `<rect x='1.5' y='1.5' width='61' height='61' rx='4' fill='none' stroke='${c}' stroke-width='3'/></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
const FACE_FILE = {
  haru: { calm: ['haru_calm'], smile: ['haru_happy'], grin: ['haru_wink'], shout: ['haru_shout'], surprise: ['haru_surprise'], serious: ['haru_serious'], strain: ['haru_strain'], pain: ['haru_pain'] },
  rin: { calm: ['rin_neutral'], smile: ['rin_smile', 'rin_smile2'], grin: ['rin_smile2'], shout: ['rin_shout'], surprise: ['rin_surprise'], serious: ['rin_serious'], strain: ['rin_strain'], pain: ['rin_pain'] },
};
// 場面（無線の key）ごとの表情。[ハル（L2）の表情, リン（L3）の表情]。無い key は calm
const KEY_MOOD = {
  laser_clear: ['grin', 'serious'], laser_after: ['smile', 'calm'], wing_kill_haru: ['grin', 'grin'], wing_kill_rin: ['smile', 'smile'],
  player_kill: ['smile', 'smile'], enemy_launch: ['serious', 'serious'], enemy_pass: ['surprise', 'serious'], player_hit: ['shout', 'strain'],
  drone_ram: ['shout', 'shout'], hull_low: ['strain', 'strain'], player_dodge: ['grin', 'calm'], travel_start: ['grin', 'calm'],
  haru_acro: ['grin', 'serious'], haru_dodge: ['grin', 'serious'], near: ['surprise', 'calm'], razor: ['surprise', 'surprise'],
  chain: ['smile', 'calm'], roll: ['smile', 'calm'], dense: ['serious', 'serious'], landed: ['smile', 'smile'], down: ['pain', 'strain'],
  gz_near: ['grin', 'calm'], gz_razor: ['surprise', 'surprise'], gz_hot: ['grin', 'smile'], gz_wild: ['shout', 'surprise'], gz_ace: ['shout', 'smile'], gz_end: ['smile', 'calm'], gz_broken: ['strain', 'serious'],   // [2026-12-16]
  wing_launch: ['smile', 'calm'], formation: ['smile', 'calm'], brief: ['smile', 'serious'], chatter: ['smile', 'calm'], hit: ['shout', 'strain'],
};
// 初回任務の台本（m1_lines.json の番号）ごとの表情
const M1_MOOD = { 7: 'smile', 8: 'grin', 9: 'serious', 11: 'pain', 12: 'serious', 14: 'smile', 19: 'grin', 21: 'surprise', 23: 'smile', 24: 'smile', 27: 'serious', 28: 'smile' };
function faceName(line) {
  const who = FACE_OF[line.s]; if (!who) return null;
  const m = line.f || (line.mid && M1_MOOD[line.mid]) || (line.key && KEY_MOOD[line.key] && KEY_MOOD[line.key][line.s === 'L2' ? 0 : 1]) || 'calm';
  const list = FACE_FILE[who][m] || FACE_FILE[who].calm;
  return list[Math.floor(Math.random() * list.length)];
}

// [2026-12-16] 本人「イベントの間が短すぎる。次々と会話がとめどなく流れる」：台詞と台詞の間を空ける（秒）。
// line＝同じ会話（同じきっかけで一緒に入った行）の次の行まで、talk＝別の会話・別のイベントの台詞まで。
// 警告など急ぎの行（say の優先度3で任務の台本でないもの・urgent の external）は line だけ待つ／待たない。台詞そのものは変えない
export const RADIO_GAP = { line: 0.9, talk: 3.2 };
const grpOf = (l) => l.grp || l.key || (l.ep ? 'ep:' + l.ep : null) || 'b:' + l._b;

export class Radio {
  constructor(audio) {
    this.audio = audio; this.queue = []; this.cur = null; this.cool = {}; this.gap = 0;
    this.sinceEnd = 99; this.lastGrp = null; this._batch = 0; this._xn = 0;   // [2026-12-16] 台詞の間（RADIO_GAP）
    this.voices = {}; this.voiceOn = !linesOff(); this.onLine = null;   // [2026-12-18] 台詞を止めている間は声なし   // onLine：[2026-12-15] 字幕に出した台詞を無線ログへ渡す（main.js が設定）
    // [2026-12-14] 本人「僚機のセリフカット機能も、字幕選択のところにつけて。…音声も字幕も出ない。ただ、それだけ。」
    this.wingCut = false; try { this.wingCut = localStorage.getItem(WING_CUT_KEY) === '1'; } catch (_) { /* */ }
    this.el = document.getElementById('subs');
    if (linesOff() && document.body) document.body.classList.add('linesOff');   // [2026-12-18] 字幕を隠す（style.css の body.linesOff #subs）
    this.who = this.el.querySelector('.who'); this.ja = this.el.querySelector('.ja'); this.en = this.el.querySelector('.en');
    this.synth = window.speechSynthesis || null;
    if (this.synth) { this.pickVoices(); this.synth.onvoiceschanged = () => this.pickVoices(); }
    this.idx = {};
    this.faceInit();
  }
  /** [2026-12-13] 顔の枠を字幕に足す（名前の左）。ノイズの模様は一度だけ作って使い回す */
  faceInit() {
    try {
      const f = this.faceEl = document.createElement('div'); f.className = 'face';
      const img = this.faceImg = document.createElement('img'); img.alt = ''; img.decoding = 'async';
      const n = document.createElement('i'); n.className = 'nz'; f.appendChild(img); f.appendChild(n);
      this.el.insertBefore(f, this.who);
      const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
      if (g) { const d = g.createImageData(64, 64); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); n.style.backgroundImage = `url(${c.toDataURL()})`; }
    } catch (e) { this.faceEl = null; }
  }
  /** 僚機の行なら顔を出し、それ以外は隠す。顔が替わるときだけ短く乱れる */
  showFace(line) {
    const f = this.faceEl; if (!f) return;
    const name = faceName(line);
    if (!name) { f.classList.remove('on'); this.faceNow = null; return; }
    const sp = SPK[line.s]; if (sp) f.style.color = sp.color;
    if (name !== this.faceNow) {
      this.faceImg.src = FACE_HELMET ? helmetSvg(FACE_OF[line.s]) : `ui/faces/${name}.webp`; this.faceNow = name;
      f.classList.remove('glitch'); void f.offsetWidth; f.classList.add('glitch');
    }
    f.classList.add('on');
  }
  /** 顔の絵を先に読んでおく（16枚・合わせて約180KB） */
  preloadFaces() { if (this.facesLoaded || FACE_HELMET) return; this.facesLoaded = true; for (const w in FACE_FILE) for (const m in FACE_FILE[w]) for (const n of FACE_FILE[w][m]) { const i = new Image(); i.src = `ui/faces/${n}.webp`; } }
  pickVoices() {
    const all = this.synth.getVoices().filter(v => /^en[-_]/i.test(v.lang) || /^en$/i.test(v.lang));
    if (!all.length) return;
    const find = (names) => { for (const n of names) { const v = all.find(v => v.name.toLowerCase().includes(n)); if (v) return v; } return null; };
    const m = find(['daniel', 'alex', 'aaron', 'arthur', 'fred', 'google uk english male', 'guy', 'david', 'mark', 'male']) || all[0];
    const f = find(['samantha', 'ava', 'allison', 'google us english', 'zira', 'aria', 'jenny', 'susan', 'female']) || all[Math.min(1, all.length - 1)];
    const f2 = find(['karen', 'moira', 'serena', 'tessa', 'kate', 'google uk english female', 'libby', 'sonia']) || f;
    const ai = find(['ralph', 'zarvox', 'trinoids', 'fred', 'albert']) || m;
    this.voices = { m, f, f2, ai };
  }
  /** 会話モジュール（conversation/speakers.json + lines.json + audio/<話者>/<id>.mp3）があれば内蔵の台詞を置き換える。無ければ何もしない */
  async loadData(base = 'conversation/') {
    try {
      const get = async (f) => { const r = await fetch(base + f); if (!r.ok) throw new Error(f); return r.json(); };
      const [sp, ln] = await Promise.all([get('speakers.json'), get('lines.json')]);
      for (const x of sp) SPK[x.id] = { voice: 'm', pitch: 1, rate: 1, ...(SPK[x.id] || {}), tag: x.tag ?? SPK[x.id]?.tag, ja: x.ja ?? SPK[x.id]?.ja, color: x.color ?? SPK[x.id]?.color ?? '#fff' };
      // [Claude 2026-12-09] 会話モジュールの台詞で丸ごと置き換える（無い場面は話さない。被弾・変形などは機体AI＝ディレクターが話す）
      const builtIn = { ...LINES };   // [2026-12-13] 僚機セリフの追加分（wing_lines.json）で、消える前の内蔵の台詞も残すため
      for (const k in LINES) if (!(Array.isArray(ln[k]) && ln[k].length)) delete LINES[k];
      for (const k in ln) if (Array.isArray(ln[k]) && ln[k].length) LINES[k] = ln[k];
      // [2026-12-13] 僚機セリフ（ChatGPT台本）。声はまだ無いので字幕だけ（txt）。既にある場面には案を足し、無い場面は新しく作る
      try {
        const wl = await get('wing_lines.json');
        // 声（Macで作る。tools/build_wing_lines_voice.py）：wing_voice.json に { id: 秒数 } がある行だけ声あり。無い行は字幕だけ
        let wv = {}; try { wv = await get('wing_voice.json'); } catch (e) { /* まだ無い */ }
        for (const k in wl) {
          if (k === 'ASSUMPTIONS' || !Array.isArray(wl[k])) continue;
          const add = wl[k].map((v, vi) => v.map((l, li) => { const id = l.id || `w_${k}_${vi + 1}_${li + 1}`;   /* [2026-12-16] 声は台詞の名前（id）で決める。名前の無い行だけ並び順から作る */ return wv[id] ? { ...l, id, voiced: true, dur: wv[id] } : { ...l, id, txt: true }; }));
          const have = LINES[k] || (builtIn[k] || []).filter(v => v.every(l => l.s !== 'AI')).map(v => v.map(l => ({ ...l, txt: true })));   // 機体AIの警告は残さない（ディレクターが話す）
          LINES[k] = have.concat(add);
        }
      } catch (e) { /* 無ければ従来どおり */ }
      this.base = base; this.data = Object.keys(ln).length; try { this.preloadFaces(); } catch (e) { /* */ } return true;
    } catch (e) { return false; }
  }
  setVoice(on) { this.voiceOn = !!on && !linesOff(); if (!on) { if (this.cur && this.cur.el) { try { this.cur.el.pause(); } catch (e) { /* */ } } if (this.synth) this.synth.cancel(); } }

  /** [2026-12-14] 僚機のセリフを切る：オンなら僚機の行は声も字幕も出さない。今話している僚機の行もすぐ止める */
  setWingCut(on) {
    this.wingCut = !!on; try { localStorage.setItem(WING_CUT_KEY, on ? '1' : '0'); } catch (_) { /* */ }
    if (on && this.cur && this.cur.wing) { this.cur.ended = true; this.cur.dur = 0; if (this.cur.el) { try { this.cur.el.pause(); } catch (e) { /* */ } } if (this.synth) this.synth.cancel(); }
  }
  /** say(key, priority) — priority 3 = warnings, 2 = normal, 1 = chatter */
  say(key, pri = 2, force = false) {
    const now = performance.now() / 1000;
    if (pri >= 2 && LINES[key]) this.cutEpisode();   // [2026-12-11] 必須の無線が来たら、追加無線（雑談）は打ち切る
    if (!force && this.cool[key] && now < this.cool[key]) return false;
    let vars = LINES[key]; if (!vars) return false;
    if (this.onlyWho) { vars = vars.filter(v => v.every(l => l.s === this.onlyWho)); if (!vars.length) return false; }   // [2026-12-27] ミニゲーム：この話者だけの案から選ぶ
    if (this.queue.length >= 6) {
      const low = this.queue.reduce((a, b) => (a.pri <= b.pri ? a : b));
      if (low.pri >= pri) return false;
      this.queue.splice(this.queue.indexOf(low), 1);
    }
    if (pri <= 1 && (this.cur || this.queue.length)) return false;
    this.cool[key] = now + (COOLDOWN[key] ?? 8);
    // cycle variants so repeats are rare
    let i;
    if (key.startsWith('gz_')) {   // [2026-12-16] すれすれ通過の台詞：場面ごとに全部を一度ずつ使い切るまで同じ台詞を出さない（順番は毎回まぜる。区切りでも直前の台詞は続けない）
      const bk = key + (this.onlyWho || ''), bag = (this.bag || (this.bag = {}));   // bk：話者を絞ったときは別の袋
      let b = bag[bk];
      if (!b || !b.length) { b = bag[bk] = vars.map((_, k) => k); for (let k = b.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [b[k], b[r]] = [b[r], b[k]]; } if (b.length > 1 && b[b.length - 1] === this.idx[key]) [b[0], b[b.length - 1]] = [b[b.length - 1], b[0]]; }
      i = this.idx[key] = b.pop();
    } else i = (this.idx[key] = ((this.idx[key] ?? Math.floor(Math.random() * vars.length)) + 1) % vars.length);
    for (const line of vars[i]) this.queue.push({ ...line, pri, key });   // key：顔の表情を選ぶため
    return true;
  }
  /** [Claude 2026-12-09] 機体AI（ディレクター）の発言を字幕に出す。done が解決するまで他の台詞は待つ。urgent なら今の無線を切る */
  external(line, done, urgent, keepQueue) {
    if (this.wingCut && isWingLine(line)) { this._cutText = true; return true; }   // [2026-12-14] 僚機のセリフを切る：出したことにして何も出さない
    this._cutText = false;
    if (urgent) { const q = this.queue.slice(); this.clear(); if (keepQueue) this.queue = q; } else if (this.cur) return false;
    const sp = SPK[line.s] || SPK.AI;
    this.who.textContent = `${sp.tag}  ·  ${sp.ja}`; this.who.style.color = sp.color;
    this.ja.textContent = line.ja; this.en.textContent = line.en || '';
    this._devTag(line);
    this.showFace(line);
    this.el.classList.add('on');
    this._log(line, sp, line.file || null);   // [2026-12-15] 無線ログ（声は届いた mp3 があるときだけ）
    this.lastGrp = line.grp || 'x:' + (++this._xn);   // [2026-12-16] 台詞の間：どの会話の行か
    const cur = this.cur = { t: 0, dur: line.dur ? line.dur + 0.4 : Math.max(1.6, line.ja.length * 0.15), speaking: true, ended: false, ext: true };
    if (done && this.voiceOn) { cur.dur = 30; done.then(() => { cur.ended = true; }); } else cur.speaking = false;
    return true;
  }
  /** [2026-12-11] 追加無線（4発言ひとまとまり）を流す。字幕のみ。無線が空いていなければ流さない */
  episode(ep) {
    if (this.busy()) return false;
    ep.lines.forEach((l, i) => { const lid = l.id || `${ep.id}_${i + 1}`; this.queue.push({ s: l.s, ja: l.ja, en: l.en || '', ep: ep.id, epN: i + 1, epLine: lid, pri: 0, epVoice: l.v ? `${this.base || 'conversation/'}audio/${l.s}/${lid}.mp3` : null, dur: l.dur }); });   // [2026-12-16] 声は台詞の名前（id）で決める（並べ替えても声がずれない）   // [2026-12-12] 声あり（v）の行は mp3 を流す
    this.epId = ep.id; return true;
  }
  /** 追加無線の残りを捨てる（話している途中なら字幕もすぐ消す） */
  cutEpisode() {
    if (!this.epId) return;
    this.queue = this.queue.filter(l => !l.ep);
    if (this.cur && this.cur.ep) { this.cur = null; this.el.classList.remove('on'); this.audio.static(false); this.gap = 0.2; }
    this.epId = null;
  }
  episodeActive() { return !!this.epId && (!!(this.cur && this.cur.ep) || this.queue.some(l => l.ep)); }
  clear() { if (this.cur && this.cur.mid && this.onEnd) this.onEnd(this.cur.mid);   // [2026-12-11] 初回任務の台詞（mid）が途中で消えても、終わった扱いにして進行を止めない
    this._stopDropout(); // [CINE G22]
    this.epId = null; this.queue.length = 0; if (this.cur && this.cur.el) { try { this.cur.el.pause(); } catch (e) { /* */ } } if (this.synth) this.synth.cancel(); this.cur = null; this.el.classList.remove('on'); this.audio.static(false); }
  _stopDropout() { // [CINE G22]
    if (this._dropFlick) { clearTimeout(this._dropFlick); this._dropFlick = 0; }
    if (this._dropEnd) { clearTimeout(this._dropEnd); this._dropEnd = 0; }
    if (this._dropSaved) {
      for (let i = 0; i < this._dropSaved.length; i++) {
        const s = this._dropSaved[i];
        if (s.el && s.el.style) { s.el.style.opacity = s.opacity; s.el.style.filter = s.filter; }
      }
      this._dropSaved = null;
    }
    if (this._dropOn) { this._dropOn = false; if (this.audio && this.audio.static) this.audio.static(false); }
  }
  /** [2026-12-15] 字幕に出した台詞を無線ログへ（失敗しても無線は止めない） */
  _log(line, sp, voiceUrl) { if (!this.onLine || linesOff()) return;   // [2026-12-18] 台詞を止めている間は無線ログにも残さない
    try { this.onLine({ speaker: line.s, who: `${sp.tag}  ·  ${sp.ja}`, color: sp.color, ja: line.ja || '', en: line.en || '', voiceUrl }); } catch (e) { /* */ } }
  dropout(sec = 1.6) { // [CINE G22]
    if (this.calmBlink) return;   // [2026-12-15] 演出の強さ「点滅を止める」：字幕・顔の明滅を出さない
    const els = [this.faceImg, this.ja, this.en];
    if (!this._dropSaved) {
      this._dropSaved = els.map((el) => ({ el, opacity: el && el.style ? el.style.opacity : '', filter: el && el.style ? el.style.filter : '' }));
    }
    if (this._dropFlick) { clearTimeout(this._dropFlick); this._dropFlick = 0; }
    if (this._dropEnd) { clearTimeout(this._dropEnd); this._dropEnd = 0; }
    this._dropOn = true;
    if (this.audio && this.audio.static) this.audio.static(true);
    if (this.audio && this.audio.ready && this.audio.ctx && this.audio.master) {
      try {
        const ctx = this.audio.ctx;
        const now = ctx.currentTime;
        const dur = 0.25;
        const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(g);
        g.connect(this.audio.master);
        src.start(now);
        src.stop(now + dur);
      } catch (_e) { /* audio context unavailable */ }
    }
    let flip = false;
    const step = () => {
      if (!this._dropOn) return;
      flip = !flip;
      const op = flip ? '0.15' : '0.9';
      const fl = flip ? 'contrast(1.8) brightness(1.4)' : 'none';
      for (let i = 0; i < els.length; i++) {
        if (els[i] && els[i].style) { els[i].style.opacity = op; els[i].style.filter = fl; }
      }
      this._dropFlick = setTimeout(step, 60 + Math.random() * 60);
    };
    step();
    this._dropEnd = setTimeout(() => this._stopDropout(), Math.max(0, sec) * 1000);
  }
  /** [2026-12-12] 今の字幕は声の無い行（追加無線・会話の中の機体AI）：名前の欄に「文字のみ」を足す */
  /** [2026-12-16] 台詞の番号（台詞台帳 voice_ledger の id と同じ形）。lastLine は開発者メニューの「ここが気になる」が使う。開発者モードの間だけ字幕の名前の横に出す */
  _devTag(line) {
    const id = line.id || line.epLine || (line.ep ? `${line.ep}_${line.epN || '?'}` : null) || (line.file ? String(line.file).split('/').pop().replace(/\.[a-z0-9]+$/i, '') : null) || (line.key ? `${line.key}（コード内）` : null) || '番号なし';
    this.lastLine = { id, ja: line.ja || '' };
    if (!isDevMode()) return;
    const t = document.createElement('i'); t.className = 'devLineId'; t.textContent = `  ［${id}］`; t.style.cssText = 'opacity:.75;font-style:normal;color:#ffd27a'; this.who.appendChild(t);
  }
  textOnly() { if (this._cutText) return; const t = document.createElement('i'); t.textContent = '  ［文字のみ］'; t.style.cssText = 'opacity:.6;font-style:normal'; this.who.appendChild(t); }
  busy() { return !!this.cur || this.queue.length > 0 || this.sinceEnd < RADIO_GAP.line; }   // [2026-12-16] 言い終えてすぐ（RADIO_GAP.line 秒）も話し中とみなす
  talking() { return this.busy(); }   // [2026-12-16] ステージ（stage_host.js）が見る名前
  /** [2026-12-16] 外から1行ずつ流す側（EMBER LINE・ステージ・救援）用：grp（きっかけの名前）の行を今出してよいか。前の行と同じ会話なら line、別なら talk 秒あける */
  ready(grp) { return !this.cur && !this.queue.length && this.sinceEnd >= (grp && grp === this.lastGrp ? RADIO_GAP.line : RADIO_GAP.talk); }
  /** [2026-12-11] 声が実際に鳴っているか（字幕だけの行は false）。BGM を下げるのはこのときだけ */
  speaking() { return !!(this.cur && this.cur.speaking && !this.cur.ended); }

  update(dt) {
    this._batch++; for (const l of this.queue) if (l._b === undefined) l._b = this._batch;   // [2026-12-16] 同じ時に入った行＝同じ会話
    if (this.cur) {
      this.cur.t += dt;
      const done = this.cur.ended || (!this.cur.speaking && this.cur.t > this.cur.dur) || this.cur.t > this.cur.dur + 6;
      if (done) { if (this.cur.mid && this.onEnd) this.onEnd(this.cur.mid); if (this.cur.el) { try { this.cur.el.pause(); } catch (e) { /* */ } } this.audio.static(false); if (this.cur.ep && !this.queue.some(l => l.ep)) this.epId = null; this.cur = null; this.gap = 0.35; this.hideT = 1.4; this.sinceEnd = 0; }
      return;
    }
    this.sinceEnd += dt;
    if (this.hideT > 0) { this.hideT -= dt; if (this.hideT <= 0 && !this.queue.length) this.el.classList.remove('on'); }
    if (this.gap > 0) { this.gap -= dt; return; }
    if (this.blocked && this.blocked()) return;   // 機体AIが話している間は待つ
    { const nx = this.queue[0];   // [2026-12-16] 台詞の間：同じ会話なら line、別の会話なら talk 秒あける（任務の台本でない警告は line だけ）
      if (nx && this.sinceEnd < (grpOf(nx) === this.lastGrp || (nx.pri >= 3 && !nx.mid) ? RADIO_GAP.line : RADIO_GAP.talk)) return; }
    let line = this.queue.shift();
    while (line && this.wingCut && isWingLine(line)) {   // [2026-12-14] 僚機のセリフを切る：声も字幕も出さずに飛ばす（初回任務の進行は止めない）
      if (line.mid) { if (this.onStart) this.onStart(line.mid); if (this.onEnd) this.onEnd(line.mid); }
      if (line.ep && !this.queue.some(l => l.ep)) this.epId = null;
      line = this.queue.shift();
    }
    if (!line) return;
    this.lastGrp = grpOf(line);   // [2026-12-16]
    this._cutText = false;
    const sp = SPK[line.s];
    // [2026-12-10] 僚機（L2・L3）は声だけ出して字幕は出さない（発射シークエンスの字幕が僚機の雑談で上書きされるため）
    // 艦長（CTRL）も、レーザーの間（quiet() が真）は声だけ
    // [2026-12-11] セリフ最優先：僚機・艦長の字幕も常に出す（隠さない）
    {
    this.who.textContent = `${sp.tag}  ·  ${sp.ja}`; this.who.style.color = sp.color;
    this.ja.textContent = line.ja; this.en.textContent = line.en;
    this._devTag(line);
    this.showFace(line);
    this.el.classList.add('on');
    this._log(line, sp, line.ep ? line.epVoice || null : (this.data && line.id && line.voiced) ? (line.file || `${this.base}audio/${line.s}/${line.id}.mp3`) : null);   // [2026-12-15] 無線ログ
    }
    this.audio.static(true);
    const cur = this.cur = { t: 0, dur: line.dur ? line.dur + 0.3 : Math.max(1.6, line.en.length * 0.068), speaking: false, ended: false, spk: line.s, ep: line.ep, mid: line.mid, wing: isWingLine(line) };
    if (line.mid && this.onStart) this.onStart(line.mid);   // [2026-12-11] 初回任務（mission_m1.js）が台詞の始まり・終わりで進む
    if (line.ep && line.epVoice && this.voiceOn) {   // [2026-12-12] 追加無線の声（届いた mp3）。失敗したら字幕だけで続ける（合成音声は使わない）
      cur.dur = Math.max(2.4, line.ja.length * 0.17 + 0.9, (line.dur || 0) + 0.4);
      const a = cur.el = this.audio.voice(line.epVoice);
      a.onplaying = () => { cur.speaking = true; }; a.onended = () => { cur.ended = true; cur.dur = Math.min(cur.dur, cur.t + 0.4); };
      const fail = () => { cur.el = null; cur.speaking = false; this.voiceFail = (this.voiceFail || 0) + 1; };
      a.onerror = fail; const pr = a.play(); if (pr && pr.catch) pr.catch(fail);
      return;
    }
    if (line.ep) {   // 追加無線：音声未収録なので字幕だけ（合成音声も鳴らさない）。読める長さだけ出す
      cur.dur = Math.max(2.4, line.ja.length * 0.17 + 0.9);
      this.textOnly();   // [2026-12-12] 声が無い行だと分かるように印を付ける（不具合と見分けるため）
      return;
    }
    const synth = () => {
      if (!(this.synth && this.voiceOn && this.voices.m)) return;
      const u = new SpeechSynthesisUtterance(line.en);
      u.voice = this.voices[sp.voice] || this.voices.m; u.lang = u.voice.lang;
      u.pitch = sp.pitch; u.rate = sp.rate; u.volume = 1;
      u.onstart = () => { cur.speaking = true; };
      u.onend = () => { cur.ended = true; };
      u.onerror = () => { cur.speaking = false; };
      setTimeout(() => this.synth.speak(u), 90);
    };
    if (line.txt) {   // [2026-12-13] 僚機セリフの追加分：声が届くまでは字幕だけ（合成音声は鳴らさない）
      cur.dur = Math.max(1.8, line.ja.length * 0.16 + 0.6);
      this.textOnly();
    } else if (line.s === 'AI' && this.data && !line.file) {
      // 機体AIの声は AIディレクター（ai_voice）だけ。会話の中のAIの行は字幕だけ出す
      cur.dur = Math.max(1.8, line.ja.length * 0.16);
      this.textOnly();
    } else if (this.data && line.id && line.voiced && this.voiceOn) {
      // 事前生成した音声ファイルを優先。読めなければ従来の合成音声に切り替える
      const a = cur.el = this.audio.voice(line.file || `${this.base}audio/${line.s}/${line.id}.mp3`);   // file：チュートリアルの台詞（機体AIの行も声あり）   // [2026-12-09] Web Audio で鳴らす（audio.js）
      a.onplaying = () => { cur.speaking = true; }; a.onended = () => { cur.ended = true; };
      const fail = (e) => { if (cur.failed) return; cur.failed = true; cur.speaking = false; cur.el = null; this.voiceFail = (this.voiceFail || 0) + 1; console.warn('radio voice', line.id, e); synth(); };   // [2026-12-12] 失敗の数を残す（__game.radio.voiceFail）
      a.onerror = fail;
      const pr = a.play(); if (pr && pr.catch) pr.catch(fail);
    } else synth();
  }
}
