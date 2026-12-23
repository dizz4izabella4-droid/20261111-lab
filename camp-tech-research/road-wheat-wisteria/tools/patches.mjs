// 原本に当てる差し替えの全リスト（組み込むときだけ。原本のファイルは変えない）
// [どちらの組, ファイル, 元の文字列, 置き換え, 理由]
const between = (s, a, b, to, why) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0 || s.indexOf(a, i + 1) >= 0) throw new Error('差し替え「' + why + '」の場所が見つからない'); return s.slice(0, i) + to + s.slice(j); };
export const PATCH = [
  // ── 麦の巡礼路 ──
  ['wheat', 'land', 'function raw(x, z) {', 'export function raw(x, z) {', '起伏の式を外から読む'],
  ['wheat', 'land', "export function buildLand(lite) {\n  for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) HG[j * HN + i] = raw(REG.x + (i + .5) / HN * REG.s, REG.z + (j + .5) / HN * REG.s);", "export function fillH() { for (let j = 0; j < HN; j++) for (let i = 0; i < HN; i++) HG[j * HN + i] = raw(REG.x + (i + .5) / HN * REG.s, REG.z + (j + .5) / HN * REG.s); }\nexport function buildLand(lite) { fillH();", '高さの格子だけを裏の処理でも作る'],
  ['wheat', 'land', 'function farMap() {', "import { ROAD_LINE, FIELDS } from 'trial:design';\nexport function farMap() {", '遠景の色地図を街道と共用する'],
  ['wheat', 'land', "  for (const w of WHEAT) poly(w, '#e5cd70');", "  { g.strokeStyle = '#a3b954'; g.lineCap = 'round'; g.lineWidth = 17 / k; g.beginPath(); ROAD_LINE.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), pz(z))); g.stroke(); for (const w of FIELDS) poly(w, '#e5cd70'); }\n  for (const w of WHEAT) poly(w, '#e5cd70');", '遠景に街道ぞいの草地と麦畑を描く'],
  ['wheat', 'land', '[[26, -157], [18, -185], [16, -240], [40, -330], [30, -460]]', 'ROAD_LINE', '原画風の遠景に描かれていた北への小道を、実際に歩ける街道の線に替える'],
  ['wheat', 'sky', "depthTest: false, fog: false, vertexShader: 'varying vec3 d;", "depthTest: false, fog: false, uniforms: { uK: U.uK, uSC: U.uSC }, vertexShader: 'varying vec3 d;", '空の色を白石中庭へ寄せる'],
  ['wheat', 'sky', 'gl_FragColor = vec4(skyCol(normalize(d)), 1.); }`', 'vec3 v = normalize(d); vec3 a = skyCol(v); if (uK > 0.) { float h = max(v.y, 0.); vec3 c = mix(vec3(.70,.86,.995), vec3(.36,.62,.965), smoothstep(0.,.42,h)); c = mix(c, vec3(.20,.47,.90), smoothstep(.4,1.,h)); c += vec3(.24,.17,.08)*pow(max(dot(v,uSC),0.),8.); c = pow(c, vec3(1.9)); c = mix(c*12.92, 1.055*pow(c, vec3(1./2.4)) - .055, step(vec3(.0031308), c)); a = mix(a, c, uK); } gl_FragColor = vec4(a, 1.); }`', '空の色を白石中庭へ寄せる（式は白石中庭 main.js の skyMat）'],
  ['wheat', 'sky', 'varying vec3 d; ${AIR} void main()', 'varying vec3 d; uniform float uK; uniform vec3 uSC; ${AIR} void main()', '同上'],
  ['wheat', 'sky', 't.a*vO); }`', "t.a*vO*(1. - uK)); }`", '麦側の雲を、白石中庭の雲と入れ替える'],
  ['wheat', 'sky', 'varying vec3 vOff; uniform sampler2D map;', 'varying vec3 vOff; uniform float uK; uniform sampler2D map;', '同上'],
  ['wheat', 'land', 'const map = farMap(), m = patch(', 'const map = MAP.t = farMap(), m = patch(', '遠景の色地図を街道と共用する'],
  ['wheat', 'land', 'export const RIVER = RIV;', 'export const RIVER = RIV; export const MAP = {};', '同上'],
  // ── 街道（麦の部品をもう一組、街道の範囲で使う）──
  ['road', 'mats', 'export const REG = { x: -95, z: -160, s: 210 }', 'export const REG = { x: -120, z: -402, s: 282 }', '街道の範囲'],
  ['road', 'mats', 'mat.customProgramCacheKey = () => JSON.stringify([', "mat.customProgramCacheKey = () => 'road' + JSON.stringify([", '麦の材質と組み立て結果を取り違えない'],
  ['road', 'land', "import { rngOf } from './kit.js';", "import { rngOf } from './kit.js';\nimport { ground } from 'trial:ground'; import { ROAD_PATHS, FIELDS, clear } from 'trial:design';", '街道の計画を使う'],
  ['road', 'land', (s) => between(s, 'const PTS = [', 'const ss = (a, b, x)', 'const tps = () => 0;\n', '起伏の点'), '', '起伏の点'],
  ['road', 'land', (s) => between(s, 'export const PATHS = [', 'export const MILL', 'export const PATHS = ROAD_PATHS(T);\n', '道の線'), '', '道の線'],
  ['road', 'land', (s) => between(s, 'function raw(x, z) {', 'const HN = 300', 'function raw(x, z) { return ground(x, z); }\n', '起伏の式'), '', '起伏の式'],
  ['road', 'land', (s) => between(s, 'const WHEAT = [', 'export function buildLand', 'const WHEAT = FIELDS, TREE = [1e5, 1e5];\n', '麦畑'), '', '麦畑'],
  ['road', 'land', 'export const MILL = { x: 27.2, z: -70.5,', 'export const MILL = { x: 1e5, z: 1e5,', '風車の台は街道に置かない'],
  ['road', 'land', '    const ex = (x - 1.2) / 6.0,', '    const cl = clear(x, z); w *= cl;\n    const ex = (x - 1.2) / 6.0,', '街と口のまわりは草を植えない'],
  ['road', 'land', 'S[c * 4 + 2] = Math.min(1, gr) * 255 *', 'S[c * 4 + 2] = Math.min(1, gr) * cl * 255 *', '同上'],
  ['road', 'land', (s) => between(s, 'export function landMesh(scene, tx, lite) {', 'function hills(scene', (() => { const i = s.indexOf('const map = farMap(), m = patch('), j = s.indexOf('  const me = new T.Mesh(g, m);', i); if (i < 0 || j < 0) throw new Error('大地の材質が見つからない'); let m = s.slice(i, j).replace('const map = farMap(), m =', 'const m =');
    const one = (a, b) => { if (m.split(a).length !== 2) throw new Error('大地の材質：' + a); m = m.replace(a, () => b); };
    one("uDirtN: { value: tx.dirt_n } }", "uDirtN: { value: tx.dirt_n }, uFlag: { value: tx.flag }, uFlagN: { value: tx.flag_n }, uCY: U.uCY, uCO: U.uCO }, vpars: 'attribute float aPave; varying float vPv;', vert: 'vPv = aPave;'");
    one("'uniform sampler2D uMap, uDirt, uDirtN; float gP;'", "'uniform sampler2D uMap, uDirt, uDirtN, uFlag, uFlagN; uniform vec2 uCY, uCO; varying float vPv; float gP; float gF; vec2 toC(vec2 w){ vec2 a = w - uCO; return vec2(a.x*uCY.x - a.y*uCY.y, a.x*uCY.y + a.y*uCY.x); }'");
    // 石畳は白石中庭の敷石の画像を、中庭の座標で貼る（口の継ぎ目で目地が続く）。土から顔を出す所は雑音と目地で決める
    one('diffuseColor.rgb = c; }`', 'gF = 0.; if (vPv > .004) { vec2 q = toC(w); vec3 fl = texture2D(uFlag, vec2(q.x, -q.y)/7.2).rgb; float lu = dot(fl, vec3(.33)); gF = smoothstep(.44,.56, vPv*1.12 - .06 + (n1.g - .5)*.55*(1.-vPv) + (n0.g - .5)*.5*(1.-vPv) + (lu - .42)*.35*(1.-vPv)); float hem = 1. - smoothstep(.0,.5, gF)*smoothstep(1.,.5, gF)*.35; c = mix(c*hem, fl*vec3(.930,.871,.776)*vec3(1.045,.988,.945), gF*smoothstep(.30,.52,e + (vPv - .8)*.35)); gF *= smoothstep(.30,.52,e); } diffuseColor.rgb = c; }`');
    one('nrm: `if (gP > .01) {', 'nrm: `if (gF > .01) { vec2 q = toC(vWP.xz); vec2 t = texture2D(uFlagN, vec2(q.x, -q.y)/7.2).xy*2. - 1.; vec2 l = vec2(t.x, -t.y); normal = normalize(normal + (viewMatrix*vec4(l.x*uCY.x + l.y*uCY.y, 0., -l.x*uCY.y + l.y*uCY.x, 0.)).xyz*gF*(1. - smoothstep(10., 50., length(vOff)))); } if (gP*(1. - gF) > .01) {');
    one('*gP*.95*', '*gP*(1. - gF)*.95*'); return 'export function landMaterial(tx, map) {\n  ' + m + '  return m;\n}\n'; })(), '大地の網の目と材質'), '', '大地の材質だけを使い、網の目は街道のものにする'],
  ['road', 'land', 'export const RIVER = RIV;', 'export const RIVER = RIV; export const HGrid = HG;', '裏で作った高さの格子を受け取る'],
  ['road', 'flora', 'near = Math.hypot(x, z) < 185', 'near = true', '街道では遠景用の粗い木を使わない'],
  ['road', 'world', (s) => { const cut = (a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('道しるべ：' + a); return s.slice(i, j + b.length); }; return s.slice(0, s.indexOf('export function buildWorld')) + 'export function signs(kit, S) {\n' + cut('const mark = (x, z, a) =>', 'S.push([x, z, x + .01, z, .28]); };') + '\nconst post = (x, z, arms) => ' + cut('{ const x = -1.55, z = 16.4, y = hAt(x, z);', 'S.push([x, z, x + .01, z, .1]); }').replace('const x = -1.55, z = 16.4, y = hAt(x, z)', 'const y = hAt(x, z)').replace('[[1.72, 2.75, .85], [1.44, .12 + Math.PI / 2, .7], [1.17, -1.35, .78]]', 'arms') + ';\nreturn { mark, post };\n}\n'; }, '', '貝の印の石柱と木の指し板だけを取り出す'],
  // ── 藤花の白石中庭 ──
  ['court', 'court', 's = new T.PlaneGeometry(44, 72); s.rotateX(-Math.PI / 2); s.translate(-10, -.012, -61);', 's = new T.PlaneGeometry(17.5, 19.5); s.rotateX(-Math.PI / 2); s.translate(-5.75, -.012, -34.75);', '街路の先に広がっていた無地の石畳を、街路の範囲で終わらせる'],
  ['court', 'court', 'f.tree(k, -28 + i * 5.2', 'backTree(f, k, -28 + i * 5.2', '街路の先の並木を地面に合わせ、街道をふさぐ木を外す'],
  ['court', 'court', "import { MASK, SUN } from './mats.js';", "import { MASK, SUN } from './mats.js'; import { backTree } from 'trial:dress'; import { init as groundInit } from 'trial:ground';", '同上'],
  ['court', 'court', ' ln([cx(-41) - 3, -41], [cx(-41) + 3, -41]);', '', '街角の行き止まりを開ける'],
  ['court', 'court', '    k.hip(-w / 2, w / 2, -d, 0, h + .1, rh,', "    k.in(at(0, 0, -d, Math.PI), () => { k.wall('ashlar', -w / 2, w / 2, h, .3, [], { color: o.c || '#fbf3e4', shade: (a, y) => 1 - .2 * T.MathUtils.smoothstep(y, h - .7, h) }); const n = Math.max(1, Math.round(w / 2.6)); for (let i = 0; i < n; i++) for (const y of h > 4 ? [1.0, 3.3] : [1.0]) { if ((i + (y > 2 ? 1 : 0)) % 3 === 2) continue; k.window(-w / 2 + w / n * (i + .5), y, .72, 1.05, { recess: -.045, rows: 3 }); } });\n    k.hip(-w / 2, w / 2, -d, 0, h + .1, rh,", '町家に裏の壁と窓を足す（外から近づくと中が空だったため）'],
  ['court', 'court', '  return { k, f, mask: mask(k, S)', "  dress?.(k, f, r, circ, T, at);\n  return { k, f, mask: mask(k, S)", '街の口の植え込みと低い塀を、同じ部品で足す'],
  ['court', 'court', 'export function buildCourt(lite) {', 'export function buildCourt(lite, dress) { groundInit(lite);', '同上'],
  ['court', 'extras', (s) => { const i = s.indexOf('function clouds(tx) {'), j = s.indexOf('// ── 歩く・見回す ──'); if (i < 0 || j < 0) throw new Error('白石中庭の空・噴水が見つからない'); return "import * as T from 'three'; import { U } from './mats.js'; import { YAW, diag } from './court.js'; import { at, rngOf } from './kit.js';\nlet scene, lite; const water = [], fall = [];\nexport const init = (s, l) => { scene = s; lite = l; };\n" + s.slice(i, j) + '\nexport { clouds, hills, fountain, petals }; export const tick = (t) => drift?.(t);\n'; }, '', '空・遠景・噴水・花びらだけを取り出す'],
];
