// 開発者メニュー（2026-12-16）。開発者モード（devmode.js）がオンの間だけ、一時停止画面に「開発者：」の行を出す。
//   場面へ飛ぶ        … 隠しURLスイッチ（?dest= など）をボタンの一覧に。押すとそのURLで開き直す
//   武器・敵の調整    … 武器・敵の数値をスライダーで変える（保存しない。開き直すと元に戻る）
//   ここが気になる    … 今の場面・位置・最後の台詞番号を、ひとことと一緒に「不具合の控え」へ書く
// 普段のプレイ（開発者モードがオフ）では何も出さず、何も変えない。
import { isDevMode } from '../devmode.js';

const NOTES_KEY = 'roman.devNotes';   // 「ここが気になる」の控え（最新50件）
const NOTES_MAX = 50;
const NOTE_TEXT_MAX = 1000;   // [2026-12-16] 1件の「ひとこと」は1000文字まで（50件でも約100KB以内）

const STYLE = `
.dev-overlay{position:fixed;inset:4vh 6vw;z-index:60;background:rgba(6,12,20,.94);border:1px solid #3a5a74;border-radius:8px;color:#cde;padding:14px 18px;overflow:auto;font:13px/1.5 'Hiragino Sans',system-ui,sans-serif;pointer-events:auto}
.dev-overlay h2{font-size:15px;margin:0 0 8px;color:#ffd27a}
.dev-overlay h3{font-size:13px;margin:12px 0 4px;color:#9cf}
.dev-overlay button{font-size:12px;padding:4px 10px;margin:2px 4px 2px 0}
.dev-overlay .dv-row{display:flex;align-items:center;gap:8px;margin:2px 0}
.dev-overlay .dv-row span{flex:0 0 220px;opacity:.85}
.dev-overlay .dv-row input[type=range]{flex:1}
.dev-overlay .dv-row output{flex:0 0 70px;text-align:right}
.dev-overlay textarea{width:100%;box-sizing:border-box;background:#0b1622;color:#def;border:1px solid #3a5a74}
.dev-overlay .dv-note{opacity:.7;font-size:12px}
.dev-overlay .dv-close{position:sticky;top:0;float:right}
`;

/** 隠しURLスイッチの一覧（code_map の「隠しスイッチ（URL）」と同じもの） */
function jumpGroups(dests) {
  return [
    ['行き先から始める（?dest=）', dests.map((d) => [d.label || d.id, `dest=${encodeURIComponent(d.id)}`])],
    ['試験用の入口', [
      ['名所の一覧とコースを出す（?course）', 'course'],
      ['名所の一覧を出す（?warp）', 'warp'],
      ['救難イベントの試験（?ev=test）', 'ev=test'],
      ['演出のデモ（?cine=demo）', 'cine=demo'],
      ['話の枠の試験（?epf=test）', 'epf=test'],
      ['試作の街（?proto=city）', 'proto=city'],
      ['動きの試験（?feel=test）', 'feel=test'],
      ['軽い試験表示（?test）', 'test'],
      ['ストーリーボードの試し（?board=board_test）', 'board=board_test'],
      // [2026-12-18] 見た目の切り分け・見比べ（試験版）
      ['砂漠：前の見た目（?desertfx=old）', 'dest=landship&desertfx=old'],
      ['砂漠：砂の模様の凹凸なし（?sanddbg=nonrm）', 'dest=landship&sanddbg=nonrm'],
      ['砂漠：砂の波紋なし（?sanddbg=norip）', 'dest=landship&sanddbg=norip'],
      ['砂漠：砂を一色・照りなし（?sanddbg=flat）', 'dest=landship&sanddbg=flat'],
      ['砂漠：固定カメラ（?diagcam=1）', 'dest=landship&diagcam=1'],
      ['砂漠：固定カメラ2・砂丘の斜面（?diagcam=2）', 'dest=landship&diagcam=2'],
      ['砂漠：固定カメラ3・低空の逆光（?diagcam=3）', 'dest=landship&diagcam=3'],
      ['砂漠：固定カメラ＋照りだけ粗さ1（?sanddbg=rough1）', 'dest=landship&diagcam=1&sanddbg=rough1'],
      ['砂漠：かげろうなし（?sanddbg=nohaze）', 'dest=landship&sanddbg=nohaze'],
      ['砂漠：風の筋・砂煙・履帯の跡なし（?sanddbg=nofx）', 'dest=landship&sanddbg=nofx'],
      ['雪原：氷の色を混ぜない応急処置（?snowfx=noice）', 'dest=canyon&snowfx=noice'],
      ['地面の向き：直す前の計算（?terrainfix=old）', 'dest=landship&terrainfix=old'],
      ['操縦席：前の計器画面3枚（?cockpit=old）', 'cockpit=old'],
      ['操縦席：予備計器の新しいパネル（?panel=new・試験）', 'panel=new'],
      ['操縦席：左右の計器画面を前の位置に（?sidemfd=old・比べる用）', 'sidemfd=old'],
      ['発艦：前の甲板歩き（NO ORDERS、?launch=old）', 'launch=old'],
      ['ミサイル：前の撃ち方（押した瞬間に32発、?missile=old）', 'missile=old'],
      ['武器：12/19 の改良の前（レーザー・拡散・ホーミング、?weapons=old）', 'weapons=old'],
      ['フリーフライト：前の的の数（?freetgt=old）', 'freetgt=old'],
      ['雪原：氷の色を赤に（?snowdbg=red）', 'dest=canyon&snowdbg=red'],
      ['雪原：固定カメラ1・谷の縁（?snowcam=1）', 'dest=canyon&snowcam=1'],
      ['雪原：固定カメラ2・遠くの山（?snowcam=2）', 'dest=canyon&snowcam=2'],
      ['雪原：固定カメラ3・谷の中（?snowcam=3）', 'dest=canyon&snowcam=3'],
      ['雪原：遠くの山の板なし（?snowfix=nocards）', 'dest=canyon&snowcam=2&snowfix=nocards'],
      ['雪原：遠くの山の板の端をぼかす前（?snowcards=old）', 'dest=canyon&snowcam=2&snowcards=old'],
      ['雪原：洞窟の黒い箱にも霧（?snowfix=cavefog）', 'dest=canyon&snowcam=3&snowfix=cavefog'],
      ['雪原：谷の壁と谷底の前の向き（?snowwall=old）', 'dest=canyon&snowcam=3&snowwall=old'],
      ['雪原：雪面の影なし（?snowdbg=noshadow）', 'dest=canyon&snowdbg=noshadow'],
      ['撮影：お手本の自動操縦（?shoot=demo&scene=ace_of）', 'shoot=demo&scene=ace_of'],
      ['撮影：操作記録の再生（ふだんは撮影ツールから。?shoot=play）', 'shoot=play'],
    ]],
    ['表示・計測', [
      ['画質：高（?q=high）', 'q=high'], ['画質：中（?q=mid）', 'q=mid'], ['画質：低（?q=low）', 'q=low'], ['画質：最軽量（?q=min）', 'q=min'],
      ['スマホ操作を出す（?touch）', 'touch'],
      ['お蔵入りの名所も出す（?full）', 'full'],
      ['ステージの負荷を60秒計る（?perf=1）', 'perf=1'],
      ['ステージの負荷試験（?stress=1）', 'stress=1'],
      ['負荷を60秒計る・自動軽量化なし（?perf=1&nostep=1）', 'perf=1&nostep=1'],
    ]],
  ];
}

/** 数値の葉を集める（入れ子は3段まで）。[[path, 値], …] */
function leaves(obj, pre = [], out = [], depth = 0) {
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (typeof v === 'number' && isFinite(v)) out.push([[...pre, k], v]);
    else if (v && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype && depth < 2) leaves(v, [...pre, k], out, depth + 1);
  }
  return out;
}
const getAt = (o, path) => path.reduce((a, k) => a[k], o);
const setAt = (o, path, v) => { const last = path[path.length - 1]; getAt(o, path.slice(0, -1))[last] = v; };

function niceStep(v) {
  const a = Math.abs(v) || 1;
  const p = Math.pow(10, Math.floor(Math.log10(a)) - 2);
  return +p.toPrecision(1);
}

export function createDevMenu({ row, dests = [], tlog = null, radio = null, getPlace = () => ({}), tuneGroups = [], onOpenChange = null }) {
  if (!document.getElementById('devMenuStyle')) { const st = document.createElement('style'); st.id = 'devMenuStyle'; st.textContent = STYLE; document.head.appendChild(st); }
  const box = document.createElement('div'); box.className = 'dev-overlay'; box.style.display = 'none';
  document.body.appendChild(box);
  for (const ev of ['click', 'pointerdown', 'mousedown', 'keydown', 'keyup', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
  const defaults = tuneGroups.map(([, obj]) => leaves(obj));   // 開いた時点の値（元に戻す・変えた数値の比較に使う）

  let open = false;
  const show = (html, bind) => {
    box.innerHTML = '<button type="button" class="dv-close" data-a="close">閉じる</button>' + html;
    box.querySelector('[data-a=close]').addEventListener('click', hide);
    if (bind) bind(box);
    box.style.display = ''; open = true; if (onOpenChange) onOpenChange(true);
  };
  function hide() { if (!open) return; box.style.display = 'none'; open = false; if (onOpenChange) onOpenChange(false); }

  // ---- 場面へ飛ぶ
  function showJumps() {
    let h = '<h2>場面へ飛ぶ</h2><div class="dv-note">押すと、そのURLでゲームを開き直します（今のプレイは終わります）。</div>';
    for (const [title, items] of jumpGroups(dests)) {
      h += `<h3>${title}</h3>` + items.map(([label, q]) => `<button type="button" data-q="${q}">${label}</button>`).join('');
    }
    h += '<h3>ステージの段階から始める（?dest=…&stagephase=）</h3><div class="dv-row"><select data-a="ph-dest">' +
      dests.map((d) => `<option value="${d.id}">${d.label || d.id}</option>`).join('') +
      '</select><input data-a="ph-n" type="number" min="0" step="1" value="0" style="width:70px"><button type="button" data-a="ph-go">開く</button></div>';
    h += `<h3>今のURL</h3><div class="dv-note">${location.search || '（なし）'}</div><button type="button" data-q="">スイッチなしで開き直す</button>`;
    show(h, (b) => {
      b.querySelectorAll('[data-q]').forEach((x) => x.addEventListener('click', () => { location.search = x.dataset.q ? '?' + x.dataset.q : ''; }));
      b.querySelector('[data-a=ph-go]').addEventListener('click', () => {
        const d = b.querySelector('[data-a=ph-dest]').value, n = Math.max(0, parseInt(b.querySelector('[data-a=ph-n]').value, 10) || 0);
        location.search = `?dest=${encodeURIComponent(d)}&stagephase=${n}`;
      });
    });
  }

  // ---- 武器・敵の調整（保存しない）
  function showTune() {
    let h = '<h2>武器・敵の調整</h2><div class="dv-note">すぐ反映します。保存はしません（開き直すと元に戻る）。作るときだけ読む数値は、次に出てくる物から効きます。</div>';
    tuneGroups.forEach(([title], gi) => {
      h += `<h3>${title}</h3>`;
      defaults[gi].forEach(([path, d], li) => {
        const v = getAt(tuneGroups[gi][1], path);
        const lo = d < 0 ? d * 3 : 0, hi = d > 0 ? d * 3 : (d === 0 ? 1 : 0), st = niceStep(d);
        h += `<label class="dv-row"><span>${path.join('.')}</span><input type="range" data-g="${gi}" data-l="${li}" min="${lo}" max="${hi}" step="${st}" value="${v}"><output>${+v.toFixed(4)}</output></label>`;
      });
    });
    h += '<h3>まとめて</h3><button type="button" data-a="reset">全部元に戻す</button><button type="button" data-a="copy">変えた数値をコピー</button><textarea readonly rows="4" data-a="out"></textarea>';
    show(h, (b) => {
      const out = b.querySelector('[data-a=out]');
      const changed = () => {
        const o = {}; tuneGroups.forEach(([title, obj], gi) => { for (const [path, d] of defaults[gi]) { const v = getAt(obj, path); if (v !== d) (o[title] = o[title] || {})[path.join('.')] = v; } });
        return JSON.stringify(o, null, 1);
      };
      const refreshOut = () => { out.value = changed(); };
      b.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => {
        const gi = +r.dataset.g; setAt(tuneGroups[gi][1], defaults[gi][+r.dataset.l][0], parseFloat(r.value));
        r.nextElementSibling.textContent = +parseFloat(r.value).toFixed(4); refreshOut();
      }));
      b.querySelector('[data-a=reset]').addEventListener('click', () => { tuneGroups.forEach(([, obj], gi) => { for (const [path, d] of defaults[gi]) setAt(obj, path, d); }); showTune(); });
      b.querySelector('[data-a=copy]').addEventListener('click', (e) => { out.select(); try { navigator.clipboard.writeText(out.value); } catch (err) { document.execCommand('copy'); } e.target.textContent = 'コピーしました'; });
      refreshOut();
    });
  }

  // ---- ここが気になる
  const loadNotes = () => { try { const a = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const saveNotes = (a) => { try { localStorage.setItem(NOTES_KEY, JSON.stringify(a.slice(-NOTES_MAX))); } catch (e) { /* */ } };
  function placeText() {
    const p = getPlace() || {};
    const pos = Array.isArray(p.pos) ? p.pos.map((v) => Math.round(v)).join(', ') : '—';
    const line = radio && radio.lastLine ? `${radio.lastLine.id}「${(radio.lastLine.ja || '').slice(0, 24)}」` : '—';
    return { scene: [p.episode && `話:${p.episode}`, p.dest && `行き先:${p.dest}`, p.mode && `場面:${p.mode}`, p.form && `形態:${p.form}`].filter(Boolean).join(' ') || '—', pos, line };
  }
  function showNote() {
    const t = placeText();
    const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const list = loadNotes().slice().reverse();
    let h = `<h2>ここが気になる</h2><div>場面：${esc(t.scene)}<br>位置：${esc(t.pos)}<br>最後の台詞：${esc(t.line)}</div>` +
      '<h3>ひとこと</h3><textarea rows="3" data-a="txt" placeholder="何が気になったか"></textarea><button type="button" data-a="add">不具合の控えに書く</button><span data-a="done" class="dv-note"></span>' +
      `<h3>これまでの控え（${list.length}件・新しい順）</h3><button type="button" data-a="copy">全部コピー</button><button type="button" data-a="save">ファイルに書き出す</button><button type="button" data-a="clear">全部消す</button>` +
      `<textarea readonly rows="8" data-a="all">${esc(list.map((n) => `${n.at}  ${n.scene} ／ 位置 ${n.pos} ／ 台詞 ${n.line}${n.text ? ' ／ ' + n.text : ''}`).join('\n'))}</textarea>`;
    show(h, (b) => {
      b.querySelector('[data-a=add]').addEventListener('click', () => {
        const text = b.querySelector('[data-a=txt]').value.trim().slice(0, NOTE_TEXT_MAX);   // [2026-12-16] 保存の上限（1件の文の長さ）
        const n = { at: new Date().toLocaleString('ja-JP'), ...t, text };
        const a = loadNotes(); a.push(n); saveNotes(a);
        if (tlog) tlog.note('気になる', `${t.scene} ／ 位置 ${t.pos} ／ 台詞 ${t.line}${text ? ' ／ ' + text : ''}`);
        showNote(); const d = box.querySelector('[data-a=done]'); if (d) d.textContent = '書きました';
      });
      b.querySelector('[data-a=copy]').addEventListener('click', (e) => { const ta = b.querySelector('[data-a=all]'); ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (err) { document.execCommand('copy'); } e.target.textContent = 'コピーしました'; });
      b.querySelector('[data-a=clear]').addEventListener('click', () => { saveNotes([]); showNote(); });
      // [2026-12-16] 「ここが気になる」をファイルに書き出す（場面・時刻・位置・最後の台詞つきの Markdown。AI にそのまま渡せば場所がわかる）
      b.querySelector('[data-a=save]').addEventListener('click', (e) => {
        const cell = (v) => String(v == null ? '' : v).replace(/\|/g, '／').replace(/\n/g, ' ');
        const rows = loadNotes().map((n) => `| ${cell(n.at)} | ${cell(n.scene)} | ${cell(n.pos)} | ${cell(n.line)} | ${cell(n.text)} |`);
        const md = `# オービタル「ここが気になる」の控え（${new Date().toLocaleString('ja-JP')}、${rows.length}件・古い順）\n\n` +
          '場面＝話・行き先・場面・形態、位置＝自機の位置（x, y, z）、最後の台詞＝字幕に出た台詞番号（台詞台帳の id）。\n\n' +
          '| 時刻 | 場面 | 位置 | 最後の台詞 | ひとこと |\n|---|---|---|---|---|\n' + rows.join('\n') + '\n';
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([md], { type: 'text/markdown' }));
        a.download = `orbital_kininaru_${new Date().toISOString().slice(0, 10)}.md`; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000); e.target.textContent = '書き出しました';
      });
    });
  }

  // ---- 一時停止画面の行
  if (row) {
    row.innerHTML = '<span>開発者：</span>';
    row.addEventListener('click', (e) => e.stopPropagation());
    for (const [label, fn] of [['場面へ飛ぶ', showJumps], ['武器・敵の調整', showTune], ['ここが気になる', showNote]]) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      row.appendChild(b);
    }
  }

  return {
    /** 一時停止画面を開いたときに呼ぶ：開発者モードの間だけ行を出す */
    sync() { if (row) row.style.display = isDevMode() ? '' : 'none'; if (!isDevMode()) hide(); },
    hide,
    get isOpen() { return open; },
  };
}
