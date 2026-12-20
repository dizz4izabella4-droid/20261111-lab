// [2026-12-19] NO ORDERS の発艦イベント。本人「それで作って」（G55 の合格7枚が目標）
// [2026-12-20] 本人「スクランブル発進じゃないんだから」「通常発艦はさ　時間をかけたい」「補助照明だけから入り　中央のコンソールにOSの起動画面　一つずつ点灯した後、
//   スクリーンの映像が入る、発艦位置に移動の指示があり、昇降、発艦許可の後、出撃」→ 段階ごとにじっくり（約43秒）。SPEARPOINT も同じ（main.js）。
//   1 補助照明だけ → 2 中央の丸い画面に OS の起動画面（仮。G57 のコンセプト画が来たら差し替え）→ 3 ランプの点検・左の画面・右の画面・計器の針・レーダーが一つずつ
//   → 4 全周の画面に外の映像（前からあるタイルの起動）→ 5 発艦位置へ移動の指示（昇降機の固定が外れる音）→ 6 昇降（10秒）→ 甲板で発艦許可 → ブーストで出撃
//   ・Enter で甲板の許可待ちまで飛ばす（ブーストの早送りはなし）。秒数は LIFT の表で変えられる。?launch=old で前の甲板歩き
//   ・昇降路は小さな箱（内側を描く板4枚＋床）と1枚の絵（canvas）だけ（12/19 のまま）
import * as THREE from 'three';

export const LAUNCH_OLD = typeof location !== 'undefined' && /[?&]launch=old(&|$)/.test(location.search || '');
export const LIFT = {
  aux: 4.0,       // 1 補助照明だけ（計器も全周の画面も消えている）
  os: 8.0,        // 2 中央の丸い画面に OS の起動画面
  inst: 10.0,     // 3 計器が一つずつ：ランプの点検 → 左の画面 → 右の画面 → 計器の針 → レーダー（5等分）
  video: 4.0,     // 4 全周の画面に外の映像（タイルが一枚ずつ点く）
  order: 4.0,     // 5 発艦位置へ移動の指示（無線は台本待ち）・昇降機の固定が外れる
  rise: 10.0,     // 6 昇降路を上がる
  deck: 2.5,      // 甲板に着いてから発艦許可（無線）と発進の案内まで
  depth: 30,      // 上がる高さ（m）：甲板の下 depth m から
  shaft: [16, 20],  // 昇降路の幅（x）・奥行き（z）（m）
};
const STEPS = ['aux', 'os', 'inst', 'video', 'order', 'rise'];
export function liftTotal() { return STEPS.reduce((a, k) => a + LIFT[k], 0); }

function shaftTex(phone) {
  const s = phone ? 128 : 256, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'); if (!g) return null;
  g.fillStyle = '#20262c'; g.fillRect(0, 0, s, s);
  g.fillStyle = '#151a1f'; for (let i = 0; i < 4; i++) g.fillRect(0, i * s / 4, s, s / 32);          // 横の梁
  g.fillStyle = '#2c343b'; g.fillRect(s * 0.1, 0, s / 16, s); g.fillRect(s * 0.84, 0, s / 16, s);  // 縦の柱
  g.fillStyle = '#ffd890'; for (let i = 0; i < 4; i++) g.fillRect(s * 0.45, i * s / 4 + s / 10, s * 0.1, s / 64);   // 灯り
  g.fillStyle = '#5fd8ff'; g.fillRect(0, s - s / 64, s, s / 64);                                    // 段の境の細い光
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class LaunchLift {
  /** o: { scene, x, z, deckY（甲板の上面）, posY（甲板に立ったときの自機の高さ）, phone } */
  constructor(o) {
    Object.assign(this, o);
    this.active = false; this.done = false; this.t = 0; this.y = o.posY; this.step = 'aux'; this.stepK = 0;
    this.group = null;
  }
  _build() {
    const [W, D] = LIFT.shaft, H = this.deckY - (this.posY - LIFT.depth) + 12, tex = shaftTex(this.phone);
    if (tex) tex.repeat.set(W / 8, H / 8);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: tex || null, side: THREE.BackSide });
    const none = new THREE.MeshBasicMaterial({ visible: false });
    const box = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), [mat, mat, none, mat, mat, mat]);   // 上（+Y）は開けておく
    box.position.set(this.x, this.deckY - H / 2, this.z);
    const plat = new THREE.Mesh(new THREE.BoxGeometry(W - 1, 0.6, D - 1), new THREE.MeshBasicMaterial({ color: 0x3a434b }));
    const edge = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 0.2, D - 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 1.6, 2.0) }));
    edge.position.y = 0.25; plat.add(edge);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.3, D + 0.4), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.9, 1.0), side: THREE.BackSide }));
    rim.position.set(this.x, this.deckY - 0.4, this.z);
    this.plat = plat; this.group = new THREE.Group(); this.group.add(box, plat, rim);
    this.group.visible = false; this.scene.add(this.group);
  }
  start() {
    if (!this.group) this._build();
    this.active = true; this.done = false; this.t = 0; this.y = this.posY - LIFT.depth; this.step = 'aux'; this.stepK = 0;
    this.group.visible = true; this.plat.position.set(this.x, this.y - 9.2, this.z);
    return this;
  }
  /** 今の段階と、その段階の中の進み（0〜1） */
  _where(t) { let a = 0; for (const k of STEPS) { if (t < a + LIFT[k]) return [k, (t - a) / LIFT[k]]; a += LIFT[k]; } return ['done', 1]; }
  /** 毎フレーム。skip：Enter（甲板まで飛ばす）。返り値：{ step: 段階が変わったらその名前, sub: 計器の小さな段（0〜4）が変わったらその番号, rise, arrived } */
  update(dt, skip = false) {
    const ev = { step: null, sub: null, rise: false, arrived: false };
    if (!this.active || this.done) return ev;
    const total = liftTotal(), [s0, k0] = this._where(this.t);
    this.t = skip ? total : this.t + dt;
    const [s1, k1] = this._where(this.t);
    if (s1 !== s0) { ev.step = s1; if (s1 === 'rise') ev.rise = true; }
    if (s1 === 'inst') { const a = s0 === 'inst' ? Math.floor(k0 * 5) : -1, b = Math.floor(k1 * 5); if (b !== a) ev.sub = b; }
    this.step = s1; this.stepK = k1;
    const k = s1 === 'rise' ? k1 : s1 === 'done' ? 1 : 0, e = k * k * (3 - 2 * k);
    this.y = this.posY - LIFT.depth * (1 - e);
    this.plat.position.y = this.y - 9.2;
    if (this.t >= total) { this.done = true; ev.arrived = true; this.y = this.posY; this.step = 'done'; }
    return ev;
  }
  /** 段階から計器の点き方を出す（cockpit.setSeq へ渡す） */
  seq() {
    const s = this.step, k = this.stepK, order = STEPS.indexOf(s), after = (n) => s === 'done' || order > STEPS.indexOf(n);
    const sub = s === 'inst' ? Math.floor(k * 5) : after('inst') ? 5 : -1;   // 0 ランプ点検, 1 左, 2 右, 3 針, 4 レーダー
    return {
      power: s === 'aux' ? 0 : s === 'os' ? 0.15 : s === 'inst' ? 0.15 + 0.85 * k : 1,
      aux: s !== 'done',
      os: s === 'os' ? k : null,
      lamps: sub < 0 ? 'off' : sub === 0 ? 'test' : 'live',
      left: sub >= 1, right: sub >= 2,
      dials: sub < 3 ? 'off' : sub === 3 ? Math.min(1, (k * 5 - 3)) : 'live',
      radar: sub >= 4,
      canopy: s === 'video' ? -0.1 + k * 1.17 : after('video') ? 1.07 : -0.1,   // 0 だと「番号 0 付近のタイル」が1枚だけ点いてしまう（写真）ので、消えている間は −0.1
      hud: s === 'done' || (s === 'video' && k > 0.6) || order > STEPS.indexOf('video'),   // 全周の画面の表示（左右の飛行データ・方位）は映像が入ってから
    };
  }
  /** 発進したら・場面を離れたら片付ける（昇降路は隠すだけ） */
  end() { this.active = false; if (this.group) this.group.visible = false; }
}
