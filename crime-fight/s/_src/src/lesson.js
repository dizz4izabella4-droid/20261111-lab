/* ===== レッスン（2026-12-08）：この戦い方の面白いところを、短い課題で順に体験する =====
   トレーニングの上で動く。相手（2P）は課題ごとの決まった動き（lessonDummy）、できたかどうかは lessonTick が数える。
   課題：ガード → 対空 → インパクト返し → パリィ → ドライブラッシュ → パニッシュカウンター → 投げ → 投げ抜け → スーパーアーツ。
   説明の文は操作の種類（モダン／クラシック）に合わせる。画面に元ネタの作品名は出さない */
let LESSON = null;
const LS_KEY = 'crimeFightS.lesson'; // クリアした課題（この作品だけの保存名）
const LS = [
  { id: 'guard', title: 'ガード', goal: 5, unit: '回ガード',
    text: '相手と反対の方向（後ろ）に入れるとガード。<b>斜め下うしろ</b>なら、しゃがんだままガードできて、足元への攻撃（下段）も防げます。この戦い方は「まず守る」が基本です。',
    how: { m: '移動：↙（後ろ＋下）を押しっぱなし', c: '移動：↙（後ろ＋下）を押しっぱなし' }, miss: 'しゃがみガード：↙ を押しっぱなしに' },
  { id: 'aa', title: '対空', goal: 3, unit: '回落とす',
    text: '跳び込んでくる相手は、<b>しゃがみ強P</b>で落とします。相手が跳んだのを見たら、近づいてくるところで早めに押すのがコツ。落とせば相手の攻めが止まります。',
    how: { m: '↓＋強', c: '↓＋強P' }, miss: '跳んだのを見たら ↓＋強 を早めに' },
  { id: 'di', title: 'インパクト返し', goal: 2, unit: '回返す',
    text: '相手が<b>緑に光って突っ込む</b>技がドライブインパクト。こちらの攻撃を2発まで受け止めて殴ってきます。見えたら、<b>こちらもインパクト</b>。あとから出した方が相手のインパクトを受け止め、崩れた相手に追い打ちできます。',
    how: { m: 'インパクトボタン（キーボードは Space）', c: '強P＋強K' }, miss: '緑の光が見えたら、すぐインパクト' },
  { id: 'parry', title: 'パリィ', goal: 3, unit: '回受け流す',
    text: '<b>パリィ</b>を押している間は、攻撃も飛び道具も受け流せます。ゲージ（緑）を少し使いますが、受けると増えます。当たる直前に押せば<b>パーフェクトパリィ</b>で、相手が固まります。',
    how: { m: 'パリィボタン（キーボードは H）', c: '中P＋中K' }, miss: '弾が来たらパリィを押す' },
  { id: 'dr', title: 'ドライブラッシュ', goal: 2, unit: '回決める',
    text: '<b>しゃがみ中K</b>が当たった瞬間に<b>パリィ</b>を押すと、緑の残像で一気に詰める<b>ドライブラッシュ</b>（ゲージ3本）。そのまま<b>強</b>で追い打ちし、<b>SP</b>につなぎます。足元の小技から大ダメージへ、がこの戦い方の醍醐味です。',
    how: { m: '↓＋中 → パリィ → 強 → SP', c: '↓＋中K → 中P＋中K → 強P → ↓↙←＋強P' }, miss: '↓＋中 が当たったら、すぐパリィ' },
  { id: 'pc', title: 'パニッシュカウンター', goal: 2, unit: '回決める',
    text: '相手の大技（アッパー）を<b>ガード</b>したら反撃のチャンス。技の隙に当てると <b>PUNISH COUNTER</b>（ダメージ増・ゲージを削る）。ガードしたら、すぐ<b>強 → SP</b>。',
    how: { m: 'ガード → 強 → SP', c: 'ガード → 強P → ↓↙←＋強P' }, miss: 'まずガード（後ろ）。ガードできたらすぐ強' },
  { id: 'throw', title: '投げ', goal: 2, unit: '回投げる',
    text: 'ガードを固めている相手には<b>投げ</b>。ガードでは防げません。近づいて投げましょう。',
    how: { m: '投げボタン（または 弱＋中。キーボードは U）', c: '弱P＋弱K' }, miss: 'もっと近づいてから投げる' },
  { id: 'tech', title: '投げ抜け', goal: 2, unit: '回抜ける',
    text: 'つかまれた瞬間に<b>投げ</b>を入れると抜けられます（ほんの一瞬）。相手が近づいてきたら、投げを入れる準備を。',
    how: { m: 'つかまれたら投げボタン', c: 'つかまれたら弱P＋弱K' }, miss: 'つかまれたら、すぐ投げ' },
  { id: 'sa', title: 'スーパーアーツ', goal: 1, unit: '回当てる',
    text: '画面下の<b>スーパーアーツ</b>のゲージが満タンです。<b>SP＋強</b>で出ます（←で2、↓で3。体力が少ないと3がさらに強いクリティカルアーツに）。強 → SP のあとに続けると当てやすい。',
    how: { m: 'SP＋強（↓＋SP＋強 で SA3）', c: '↓↘→↓↘→＋P（K で SA3）' }, miss: '強 → SP → SP＋強 の順に' },
];
/* キャラ（技セット）ごとの課題：ふつうの9課題のあとに続く。ルークは追加なし */
const KIT_LS = {
  bold: [
    { id: 'b_grab', title: 'つかみ（ボルド）', goal: 3, unit: '回つかむ',
      text: 'ボルドの<b>ベアクラッシュ</b>はガードできない<b>つかみ技</b>。しゃがんで守っている相手も、近づけばつかめます。投げより少し遠くから届き、ダメージも大きい。ただし空振りすると隙が大きいので、届く距離まで歩いてから。',
      how: { m: '近づいて ←＋SP', c: '近づいて →↘↓↙←＋P' }, miss: 'もう少し近づいてからつかむ' },
    { id: 'b_armor', title: '受け止めて押し返す（ボルド）', goal: 2, unit: '回押し返す',
      text: '<b>OD ショルダーチャージ</b>は出がかりに相手の攻撃を<b>2発まで受け止めて</b>、そのまま体当たりします（強は1発）。相手が技を振ってくるのに合わせて出しましょう。',
      how: { m: 'SP＋中（OD・ゲージ2本）', c: '↓↘→＋強P（OD は P を2つ）' }, miss: '相手が技を出したところに合わせる' },
  ],
  hayate: [
    { id: 'h_run', title: '影走りの二択（ハヤテ）', goal: 3, unit: '回崩す',
      text: '<b>影走り</b>で走り込み、<b>攻撃で中段</b>（しゃがみガードできない）、<b>↓＋攻撃で下段</b>（立ちガードできない）。相手は立ちとしゃがみのガードを切り替えます。構えを見て、逆を出しましょう。',
      how: { m: '←＋SP → 攻撃（中段）／↓＋攻撃（下段）', c: '↓↙←＋K → P（中段）／K（下段）' }, miss: '立っていたら下、しゃがんでいたら上' },
    { id: 'h_combo', title: 'つないで締める（ハヤテ）', goal: 2, unit: '回つなぐ',
      text: '<b>しゃがみ中K</b>（下段）が当たったら、すぐ<b>疾風脚</b>につなぎます。出の早い小技から、踏み込む蹴りで倒し切るのがハヤテの基本です。',
      how: { m: '↓＋中 → SP', c: '↓＋中K → ↓↘→＋K' }, miss: '↓＋中 が当たったら、すぐ SP' },
  ],
};
const LSX = () => LS.concat((MODE === 'S' && P1 && P1.kit && KIT_LS[P1.kit.id]) || []); // いまの課題の並び
function lsDone() { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (e) { return []; } }
function lsMark(id) { try { const d = lsDone(); if (!d.includes(id)) { d.push(id); localStorage.setItem(LS_KEY, JSON.stringify(d)); } } catch (e) { } }
/* 課題を始める（説明のカードを出し、試合は止める） */
function lessonOpen(i) {
  if (!P1 || !P1.update) return; const L = LSX()[i];
  LESSON = { i, n: 0, t: 0, clear: 0, st0: null, prevHit: null, p2di: -99, p2atk: -99, card: true }; document.body.classList.add('lesson');
  game.mode = 'lessonCard'; clearProj(); dummyMode = 'stand'; dummyRev = 'none';
  const cl = CLS() ? 'c' : 'm', done = lsDone();
  $('lcNo').textContent = 'レッスン ' + (i + 1) + ' / ' + LSX().length + (done.includes(L.id) ? '　クリア済み' : '');
  $('lcTitle').textContent = L.title; $('lcText').innerHTML = L.text; $('lcHow').innerHTML = '<b>操作</b>　' + esc(L.how[cl]) + '<br><b>目標</b>　' + L.goal + L.unit;
  $('lcPrev').disabled = i === 0; $('lcNext').textContent = i === LSX().length - 1 ? 'おわり ›' : 'つぎ ›';
  $('lsCard').classList.add('on'); hideMsg(); lsBar();
}
function lessonGo() {
  if (!LESSON) return; const L = LSX()[LESSON.i]; $('lsCard').classList.remove('on'); LESSON.card = false;
  P1.reset(); P2.reset(); P1.st = newStats(); P2.st = newStats(); P1.hp = P2.hp = 100; P1.drive = P2.drive = SF_DRIVE; P1.sa = L.id === 'sa' ? SF_SA : 0;
  if (L.id === 'aa' || L.id === 'parry') { P2.x = P1.x + P1.facing * 2.4; }
  if (L.id === 'dr' || L.id === 'sa') { P2.x = P1.x + P1.facing * 1.45; }
  if (L.id === 'h_combo' || L.id === 'b_armor') { P2.x = P1.x + P1.facing * 1.45; } if (L.id === 'h_run') { P2.x = P1.x + P1.facing * 2.6; }
  LESSON.st0 = { pc: 0, parry: 0, thr: 0, tech: 0, diHit: 0 }; LESSON.prevHit = game.lastHit = null; LESSON.ai = { t: 0 };
  game.mode = 'training'; $('lsHint').textContent = ''; lsBar();
}
function lessonEnd() { LESSON = null; document.body.classList.remove('lesson'); $('lsCard').classList.remove('on'); }
function lsBar() {
  if (!LESSON) return; const L = LSX()[LESSON.i];
  $('lsNo').textContent = (LESSON.i + 1) + '/' + LSX().length; $('lsTitle').textContent = L.title; $('lsGoal').textContent = Math.min(LESSON.n, L.goal) + ' / ' + L.goal;
  $('lsHow').textContent = L.how[CLS() ? 'c' : 'm'];
}
function lsHint(t) { const e = $('lsHint'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
/* 毎フレーム（トレーニングの step から）：できた数を数える */
function lessonTick() {
  const S = LESSON; if (!S || S.card) return; const L = LSX()[S.i]; S.t++;
  if (P2.atk && P2.atk.def.id === 'di') S.p2di = game.t; if (P2.atk && P2.atk !== S.p2a) { S.p2a = P2.atk; S.p2atk = game.t; }
  if (S.clear) { if (--S.clear === 0) { hideMsg(); if (S.i + 1 < LSX().length) lessonOpen(S.i + 1); else { lessonOpen(S.i); lessonFinal(); } } return; }
  // ゲージ：課題に合わせて満タンに保つ
  P1.drive = Math.max(P1.drive, L.id === 'dr' || L.id === 'di' || L.id === 'parry' || L.id === 'b_armor' || L.id === 'h_run' ? SF_DRIVE : P1.drive); if (P1.drive >= SF_DRIVE) P1.burnout = false; P2.drive = SF_DRIVE; P2.burnout = false;
  if (L.id === 'sa' && P1.state !== 'attack') P1.sa = SF_SA;
  let add = 0; const h = game.lastHit;
  if (h && h !== S.prevHit) { S.prevHit = h;
    if (L.id === 'guard') { if (h.by === P2 && h.blocked && !h.parry) add++; else if (h.by === P2 && !h.blocked) lsHint(L.miss); }
    else if (L.id === 'aa') { if (h.by === P1 && !h.blocked && (P2.y > .05 || P2.air)) add++; else if (h.by === P2) lsHint(L.miss); }
    else if (L.id === 'dr') { if (h.by === P1 && !h.blocked && P1.atk && P1.atk.dr && h.combo >= 2) add++; }
    else if (L.id === 'sa') { if (h.by === P1 && !h.blocked && ((P1.atk && P1.atk.def.sa) || /^(SA|CA)/.test(h.name || ''))) add++; } // つかみの SA（ボルド）は当たると P1.atk が消える
    else if (L.id === 'b_grab') { if (h.by === P1 && !h.blocked && /ベアクラッシュ|アイアンハグ|ギガントボム/.test(h.name || '')) add++; }
    else if (L.id === 'b_armor') { if (h.by === P1 && !h.blocked && /(強|OD) ショルダー/.test(h.name || '') && game.t - S.p2atk < 40) add++; else if (h.by === P2 && !h.blocked) lsHint(L.miss); }
    else if (L.id === 'h_run') { if (h.by === P1 && !h.blocked && /飛燕落とし|滑り込み/.test(h.name || '')) add++; else if (h.by === P1 && h.blocked && /飛燕落とし|滑り込み/.test(h.name || '')) lsHint(L.miss); }
    else if (L.id === 'h_combo') { if (h.by === P1 && !h.blocked && /疾風脚/.test(h.name || '') && h.combo >= 2) add++; }
    else if (h.by === P2 && !h.blocked && L.miss) lsHint(L.miss);
  }
  const st = P1.st, d = k => (st[k] || 0) - S.st0[k], take = k => { const v = d(k); S.st0[k] = st[k] || 0; return v; };
  if (L.id === 'parry') add += take('parry');
  if (L.id === 'pc') add += take('pc');
  if (L.id === 'throw') add += take('thr');
  if (L.id === 'tech') add += take('tech');
  if (L.id === 'di') { const v = take('diHit'); if (v && game.t - S.p2di < 90) add += v; else if (v) lsHint('相手のインパクトを見てから出すと「返し」になります'); }
  if (add > 0) { S.n += add; sfx('stamp'); lsBar(); if (S.n >= L.goal) { lsMark(L.id); S.clear = 100; show('CLEAR!', L.title, 'fight'); } else popText(S.n + ' / ' + L.goal); }
}
function lessonFinal() {
  $('lcNo').textContent = 'レッスン　おわり'; $('lcTitle').textContent = 'おつかれさまでした';
  $('lcText').innerHTML = 'ガード・対空・インパクト返し・パリィ・ドライブラッシュ・パニッシュカウンター・投げ・スーパーアーツ。これで基本の攻防がそろいました。<br>あとは<b>アーケード</b>で腕だめし。CPU は強くなるほど、ガード・反撃・インパクト返しが上手になります。';
  $('lcHow').innerHTML = ''; $('lcPrev').disabled = false; $('lcNext').textContent = 'アーケードへ ›'; LESSON.fin = true; $('lsCard').classList.add('on'); hideMsg();
}
/* 課題ごとの相手の動き（me＝2P、op＝1P）。入力はモダン（P 弱・HP 中・LK 強、必殺技は名前） */
function lessonDummy(me, op) {
  const S = LESSON, L = LSX()[S.i], A = S.ai || (S.ai = { t: 0 }), inp = { l: 0, r: 0, u: 0, d: 0 }, f = me.facing, FW = f > 0 ? 'r' : 'l', BK = f > 0 ? 'l' : 'r', dx = Math.abs(op.x - me.x), free = me.free() && me.grounded;
  A.t++;
  const keep = (lo, hi) => { if (dx > hi) inp[FW] = 1; else if (dx < lo) inp[BK] = 1; return dx >= lo && dx <= hi; };
  switch (L.id) {
    case 'guard': if (!free) return inp; if (keep(1.25, 1.5) && A.t % 70 === 0) { const k = (A.t / 70 | 0) % 4; if (k === 2) inp.LK = 1; else { inp.HP = 1; inp.d = 1; } } return inp;
    case 'aa':
      if (me.state === 'jump' || (me.state === 'attack' && me.atk.def.air)) { if (me.vy < 0 && dx < 1.2 && me.y < 1.3 && !me.airAtkUsed) inp.LK = 1; return inp; }
      if (!free) return inp; if (A.wait > 0) { A.wait--; return inp; }
      if (dx < 2.15) { inp[BK] = 1; return inp; } if (dx > 2.6) { inp[FW] = 1; return inp; } inp.u = 1; inp[FW] = 1; A.wait = 60; return inp;
    case 'di': if (!free) return inp; if (keep(1.6, 2.0) && A.t % 150 === 40) inp.RC = 1; return inp;
    case 'parry': if (!free) return inp; if (dx < 1.9) { inp[BK] = 1; return inp; } if (A.t % 100 === 30 && !PROJ.some(q => q.owner === me)) inp.SP = 'sbM'; return inp;
    case 'dr': if (free) keep(1.15, 1.42); return inp; // 立っているだけ（離れたら近づいてくる）
    case 'pc': if (!free) return inp; if (keep(.75, 1.05) && A.t % 110 === 60) inp.SP = 'upL'; return inp;
    case 'throw': if (!free) return inp; if (dx > 1.0) inp[FW] = 1; else { inp[BK] = 1; inp.d = 1; } return inp;
    case 'tech': if (!free) return inp; if (dx > .85) { inp[FW] = 1; return inp; } if (A.t % 90 === 0) inp.T = 1; return inp;
    case 'sa': if (free) keep(1.2, 1.7); return inp;
    case 'b_grab': if (!free) return inp; if (dx > 1.0) inp[FW] = 1; else { inp[BK] = 1; inp.d = 1; } return inp; // 近づいてしゃがみガード
    case 'b_armor': if (!free) return inp; if (keep(1.25, 1.6) && A.t % 60 === 20) { if ((A.t / 60 | 0) % 2) inp.HP = 1; else { inp.HP = 1; inp.d = 1; } } return inp; // 中の技を振り続ける
    case 'h_run': if (!free) return inp; if (dx > 2.8) { inp[FW] = 1; return inp; } inp[BK] = 1; inp.d = (A.t / 100 | 0) % 2; return inp; // 立ち・しゃがみのガードを切り替える
    case 'h_combo': if (free) keep(1.15, 1.42); return inp;
  }
  return inp;
}
/* 画面 */
$('tLesson').onclick = async () => { audio(); if (!ENT.p1) return; await SCREENS.training(); lessonOpen(0); };
$('lcGo').onclick = () => { if (LESSON && LESSON.fin) { lessonOpen(0); return; } lessonGo(); };
$('lcPrev').onclick = () => { if (!LESSON) return; lessonOpen(LESSON.fin ? LSX().length - 1 : Math.max(0, LESSON.i - 1)); };
$('lcNext').onclick = () => { if (!LESSON) return; if (LESSON.fin) { lessonEnd(); SCREENS.title().then(() => setStep('arcade')); return; } if (LESSON.i + 1 < LSX().length) lessonOpen(LESSON.i + 1); else lessonFinal(); };
$('lcQuit').onclick = () => { lessonEnd(); SCREENS.title(); };
$('lsOpen').onclick = () => { if (LESSON) lessonOpen(LESSON.i); };
{ const t0 = SCREENS.title; SCREENS.title = (...a) => { lessonEnd(); return t0(...a); }; }
{ const x0 = $('trExit').onclick; $('trExit').onclick = (...a) => { if (LESSON) { lessonEnd(); SCREENS.title(); return; } return x0(...a); }; }
window.CF_DEBUG.lesson = { get L() { return LESSON; }, open: lessonOpen, go: lessonGo, LS, LSX }; window.CF_DEBUG.SP = () => SPECIALSX()[MODE]; // テスト用
