// [2026-12-19] NO ORDERS の発艦イベント（試作・試験版のみ）。本人「それで作って」（G55 の合格7枚が目標）
//   真っ暗 → レーダー起動 → 甲板の下の昇降路を上がりながら全周の画面がまん中から点く → 甲板（第1カタパルト）→ 今のカタパルト発進
//   ・新しいステージ・描画の段は足さない。昇降路は小さな箱（内側を描く板4枚＋床）と1枚の絵（canvas）だけ。全周の画面は画面の上の黒いタイル（DOM）
//   ・ブースト（SHIFT／RT）を押している間は6倍速。操作できるまでの時間は今の甲板歩き（約15.5秒、早足5.1秒）より短い（約7秒、早送り約1.5秒）
//   ・?launch=old で今の甲板歩き。他の話は今までどおり
import * as THREE from 'three';
import { RADAR_PITCH } from './cockpit.js';

export const LAUNCH_OLD = typeof location !== 'undefined' && /[?&]launch=old(&|$)/.test(location.search || '');
export const LIFT = {
  dark: 0.6,      // 真っ暗（計器も消えている）
  power: 1.2,     // 計器・レーダーが立ち上がる
  live: 0.8,      // レーダーが回り出す。画面はまだ黒い
  rise: 4.0,      // 昇降路を上がる時間
  depth: 30,      // 上がる高さ（m）：甲板の下 depth m から
  openAt: 0.2, openDur: 1.8,   // 上がり始めて openAt 秒から openDur 秒かけて全周の画面がまん中から点く
  fast: 6,        // ブーストを押している間の倍率
  cols: 12, rows: 7,
  shaft: [16, 20],  // 昇降路の幅（x）・奥行き（z）（m）
};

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
  /** o: { scene, x, z, deckY（甲板の上面）, posY（甲板に立ったときの自機の高さ）, phone, canvas（WebGL の canvas。黒いタイルはこの直後に置く） } */
  constructor(o) {
    Object.assign(this, o);
    this.active = false; this.done = false; this.t = 0; this.boot = 0; this.y = o.posY;
    this.group = null; this.wrap = null; this.tiles = [];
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
  _buildWrap(camera) {
    if (typeof document === 'undefined' || !document.createElement) return;
    const w = document.createElement('div'); w.className = 'liftwrap';
    Object.assign(w.style, { position: 'fixed', left: '0', top: '0', right: '0', bottom: '0', pointerEvents: 'none', display: 'none' });
    for (let r = 0; r < LIFT.rows; r++) for (let c = 0; c < LIFT.cols; c++) {
      const e = document.createElement('div');
      Object.assign(e.style, { position: 'absolute', left: (c * 100 / LIFT.cols) + '%', top: (r * 100 / LIFT.rows) + '%', width: (100 / LIFT.cols + 0.05) + '%', height: (100 / LIFT.rows + 0.05) + '%',
        background: '#000', boxShadow: 'inset 0 0 0 1px rgba(70,100,120,0.22)', transition: 'opacity .35s, box-shadow .2s' });
      const cx = (c + 0.5) / LIFT.cols - 0.5, cy = (r + 0.5) / LIFT.rows - 0.5;
      e._d = Math.hypot(cx * 1.6, cy) / Math.hypot(0.8, 0.5);   // まん中から外へ（0〜1）
      e._c = c; e._r = r; w.appendChild(e); this.tiles.push(e);
    }
    if (this.canvas && this.canvas.after) this.canvas.after(w); else if (document.body && document.body.appendChild) document.body.appendChild(w);
    this.wrap = w;
  }
  /** レーダーの画面にかかるタイルは最初から開けておく（全周の画面が黒い間もレーダーは見える） */
  _holeTiles(camera) {
    const vf = (camera && camera.fov ? camera.fov : 66) * Math.PI / 360, asp = camera && camera.aspect ? camera.aspect : 16 / 9;
    const ty = (a) => 0.5 + Math.tan(a) / Math.tan(vf) * 0.5, tx = (a) => 0.5 + Math.tan(a) / (Math.tan(vf) * asp) * 0.5;
    const y0 = ty(RADAR_PITCH - 7.5 * Math.PI / 180), y1 = ty(RADAR_PITCH + 7.5 * Math.PI / 180), x0 = tx(-8 * Math.PI / 180), x1 = tx(8 * Math.PI / 180);
    for (const e of this.tiles) {
      const l = e._c / LIFT.cols, r = (e._c + 1) / LIFT.cols, t = e._r / LIFT.rows, b = (e._r + 1) / LIFT.rows;
      e._hole = r > x0 && l < x1 && b > y0 && t < y1;
    }
  }
  start(camera) {
    if (!this.group) this._build();
    if (!this.wrap) this._buildWrap(camera);
    this._holeTiles(camera);
    this.active = true; this.done = false; this.t = 0; this.boot = 0; this.y = this.posY - LIFT.depth; this._opened = false;
    this.group.visible = true; this.plat.position.set(this.x, this.y - 9.2, this.z);
    if (this.wrap) { this.wrap.style.display = 'block'; for (const e of this.tiles) { e._op = e._hole; e.style.opacity = e._hole ? '0' : '1'; e.style.boxShadow = 'inset 0 0 0 1px rgba(70,100,120,0.22)'; } }
    return this;
  }
  /** 毎フレーム。fast：ブーストを押している。返り値：{ power: 計器が点き始めた, rise: 上がり始めた, arrived: 甲板に着いた } */
  update(dt, fast = false) {
    const ev = { power: false, rise: false, arrived: false };
    if (!this.active || this.done) return ev;
    const L = LIFT, t0 = this.t; this.t += dt * (fast ? L.fast : 1);
    const tP = L.dark, tL = tP + L.power, tR = tL + L.live, tA = tR + L.rise;
    if (t0 < tP && this.t >= tP) ev.power = true;
    if (t0 < tR && this.t >= tR) ev.rise = true;
    this.boot = Math.min(1, Math.max(0, (this.t - tP) / L.power)) * 1.07;
    const k = Math.min(1, Math.max(0, (this.t - tR) / L.rise)), e = k * k * (3 - 2 * k);
    this.y = this.posY - L.depth * (1 - e);
    this.plat.position.y = this.y - 9.2;
    if (this.wrap) {   // 全周の画面：まん中から外へ、縁が光ってから開く
      const o = Math.max(0, (this.t - tR - L.openAt) / L.openDur);
      for (const el of this.tiles) {
        if (el._op) continue;
        if (o >= el._d) { el._op = true; el.style.boxShadow = 'inset 0 0 0 2px rgba(120,230,255,0.95)'; el.style.opacity = '0'; }
      }
    }
    if (this.t >= tA) { this.done = true; ev.arrived = true; this.y = this.posY; this._hideWrap(); }
    return ev;
  }
  _hideWrap() { if (this.wrap) this.wrap.style.display = 'none'; }
  /** 発進したら・場面を離れたら片付ける（昇降路は隠すだけ） */
  end() { this.active = false; this._hideWrap(); if (this.group) this.group.visible = false; }
}
