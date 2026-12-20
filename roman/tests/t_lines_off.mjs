// [2026-12-18] 本人「一旦字幕見えなくしようか　全部」「字幕というか　音声も」「消さなくていい　とりあえず見えなく、聞こえなくするだけ」の試験
//  1. radio.js の LINES_OFF が true、?lines=on のときだけ戻る
//  2. 声：voiceOn の初期値と setVoice が LINES_OFF の間は false のまま
//  3. 字幕：body に linesOff、CSS で #subs を隠す。無線ログにも残さない。発射画面の台詞の文字も出さない
//  4. 台詞のデータは残っている（LINES と声の一覧のファイルを消していない）
import path from 'node:path'; import fs from 'node:fs';
const R = path.resolve(process.argv[2] || '.');
let all = true;
const report = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} | ${n}${d ? ' — ' + d : ''}`); if (!ok) all = false; };
const rs = fs.readFileSync(path.join(R, 'js/radio.js'), 'utf8');
const css = fs.readFileSync(path.join(R, 'css/style.css'), 'utf8');
const mj = fs.readFileSync(path.join(R, 'js/main.js'), 'utf8');
// [2026-12-20] 本人「無線やAIとのコミュニケーションを復帰」：既定は戻した。止める仕組みは ?lines=off で残す
report('1 戻した・止める切り替えは残す', /export const LINES_OFF = false;/.test(rs) && /lines=off/.test(rs) && /lines=on/.test(rs));
report('2 声を止める', /this\.voiceOn = !linesOff\(\);/.test(rs) && /setVoice\(on\) \{ this\.voiceOn = !!on && !linesOff\(\);/.test(rs));
report('3 字幕を隠す', /classList\.add\('linesOff'\)/.test(rs) && /body\.linesOff #subs\{display:none!important\}/.test(css)
  && /_log\(line, sp, voiceUrl\) \{ if \(!this\.onLine \|\| linesOff\(\)\) return;/.test(rs) && /!toSubs && !radioLinesOff\(\)/.test(mj));
const nLines = (rs.match(/L\('(?:CTRL|L2|L3|AI)'/g) || []).length;
report('4 データは残す', nLines > 50 && fs.existsSync(path.join(R, 'ai_voice/laser_lines.json')), `台詞 ${nLines} 行`);
console.log(`ALL_PASSED=${all}`);
if (!all) process.exitCode = 1;
