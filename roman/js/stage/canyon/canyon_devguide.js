// [2026-12-15] 本人「想定したルートを表示して　開発者モード」「表示は簡単でいい。わかりやすく。見どころのポイントも教えてほしい。一時停止して説明入れて　開発者モードのときだけ」
// WHITE VEIN（氷の峡谷）の開発者モード専用の案内：想定ルートを光る線で出し、見どころに着いたら一時停止して説明を出す。
// 普段のプレイでは何も作らない（ctx.dev.on のときだけ）。既存のイベント・台詞・見た目には触れない。
import { CONFIG } from './canyon_config.js';
import { FINISH_Z, cx, sOfZ, zOfS, canyonFloor } from './canyon_world_shape.js';

const FLW = CONFIG.flow, SPN = CONFIG.coords.spawn;
const SPOTS = [
  { s: 0, name: '峡谷の入口', text: 'ハルが先に谷へ飛び込む。ここから壁すれすれの低空飛行が始まる。' },
  { s: FLW.archFirstS, name: '最初の氷のアーチ', text: '前方に天然の氷のアーチ。レーザーで撃ち崩せる。' },
  { s: FLW.s2StartS, name: '狭い谷（砲台とドローン）', text: '壁の砲台が起動し、壁からドローンの群れが出る。リンの狙撃、ミオが印を付けたアーチを落として下の敵を埋めるのが見どころ。' },
  { s: FLW.s3StartS, name: '盆地と氷の尖塔', text: '谷が開けて盆地へ。氷の尖塔の群れが並ぶ。' },
  { s: FLW.s3bStartS, name: '氷河のダム', text: 'アサルトフォームで操作台（PAD）に降りて持ちこたえると水門が開く。ダムを撃ち壊す道もある。' },
  { s: FLW.s4StartS, name: '凍った港', text: '残った敵を全部倒すと任務完了。' },
];
const LIFT = 60;   // 線の高さ（谷底から m）

export class CanyonDevGuide {
  constructor({ THREE, ctx, stageScene }) {
    this.on = !!(ctx && ctx.dev && ctx.dev.on);
    if (!this.on) return;
    this.ctx = ctx; this.scene = stageScene; this.first = true; this.shown = null;
    const pt = (s) => { const z = zOfS(s); return new THREE.Vector3(cx(z), canyonFloor(s) + LIFT, z); };
    const pts = [new THREE.Vector3(SPN[0], SPN[1], SPN[2])];
    const sEnd = sOfZ(FINISH_Z);
    for (let s = 0; s <= sEnd; s += 120) pts.push(pt(s));
    const mat = new THREE.LineBasicMaterial({ color: 0x40ffd0, transparent: true, opacity: 0.85, depthTest: false, fog: false });
    this.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
    this.line.renderOrder = 999; this.line.frustumCulled = false;
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffd040, depthTest: false, fog: false });
    this.dotGeo = new THREE.SphereGeometry(14, 10, 8);
    this.group = new THREE.Group(); this.group.add(this.line);
    for (const sp of SPOTS) { const m = new THREE.Mesh(this.dotGeo, dotMat); m.position.copy(pt(sp.s)); m.renderOrder = 999; this.group.add(m); }
    this.mats = [mat, dotMat];
    if (this.scene) this.scene.add(this.group);
    // 説明の窓
    const el = this.el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;max-width:min(520px,86vw);padding:18px 22px;background:rgba(6,16,24,.88);border:1px solid #40ffd0;border-radius:10px;color:#e8fff8;font:15px/1.6 sans-serif;display:none;pointer-events:auto';
    el.innerHTML = '<div style="font-size:12px;color:#40ffd0">開発者モード：見どころ <span></span></div><b style="display:block;font-size:18px;margin:4px 0"></b><p style="margin:0 0 12px"></p><button style="font:inherit;padding:6px 16px;border-radius:6px;border:1px solid #40ffd0;background:#0c2a24;color:#e8fff8;cursor:pointer">続ける（Enter／Aボタン）</button>';
    document.body.appendChild(el);
    el.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); this._resume(); });
    this._key = (e) => { if (this.shown && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) { e.preventDefault(); this._resume(); } };
    addEventListener('keydown', this._key);
  }

  /** 毎フレーム：自機の位置（ローカル）。見どころに着いたら一時停止して説明 */
  update(pLocal) {
    if (!this.on || this.shown) return;
    const s = sOfZ(pLocal.z);
    if (this.first) { this.first = false; for (const sp of SPOTS) if (sp.s < s - 200) sp._done = true; }   // 途中から始めたときは、過ぎた所を飛ばす
    for (let i = 0; i < SPOTS.length; i++) {
      const sp = SPOTS[i];
      if (sp._done || s < sp.s) continue;
      sp._done = true; this._show(sp, i); return;
    }
  }

  _show(sp, i) {
    this.shown = sp;
    this.el.querySelector('span').textContent = `${i + 1}／${SPOTS.length}`;
    this.el.querySelector('b').textContent = sp.name; this.el.querySelector('p').textContent = sp.text;
    this.el.style.display = '';
    if (this.ctx.pause) this.ctx.pause(true);
    this._padWait = true; const poll = () => {   // コントローラーの A：押したまま来たら一度離すのを待つ
      if (!this.shown) return;
      const g = navigator.getGamepads ? [...navigator.getGamepads()].find(x => x && x.connected) : null, a = !!(g && g.buttons[0] && g.buttons[0].pressed);
      if (!a) this._padWait = false; else if (!this._padWait) { this._resume(); return; }
      requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  }

  _resume() {
    if (!this.shown) return;
    this.shown = null; this.el.style.display = 'none';
    if (this.ctx.pause) this.ctx.pause(false);
  }

  dispose() {
    if (!this.on) return;
    if (this.shown) this._resume();
    removeEventListener('keydown', this._key);
    if (this.el && this.el.parentNode) this.el.parentNode.removeChild(this.el);
    if (this.scene) this.scene.remove(this.group);
    this.line.geometry.dispose(); this.dotGeo.dispose(); for (const m of this.mats) m.dispose();
  }
}

// 書き換えの合否を調べるときの入口
export const DEV_GUIDE_SPOTS = SPOTS;
