import * as THREE from 'three';

const _v = new THREE.Vector3();
const $ = (id) => document.getElementById(id);

export class HUD {
  constructor() {
    this.root = $('hud');
    this.el = {
      fpm: $('fpm'), stick: $('stick'), spd: $('spd'), gval: $('gval'), gbar: $('gbar').firstElementChild,
      thr: $('thr').firstElementChild, boost: $('boost'), boostI: $('boost').firstElementChild, nitro: $('nitro'), nitroI: $('nitro') && $('nitro').firstElementChild,
      fa: $('mFA'), form: $('mFORM'), xform: $('xform'), bst: $('mBST'), brk: $('mBRK'), shield: $('shield'), hull: $('hull'),
      cc: $('ccCount'), chain: $('ccChain'), pts: $('acePts'), nm: $('nearmiss'), home: $('home'), w2: $('w2'), w3: $('w3'),
      warn: $('warn'), prompt: $('prompt'),
    };
    this.warnText = ''; this.promptText = '';
    this.thrEl = [];   // [2026-12-11] 向かってくる敵ドローンの印（画面外は端の赤い矢印）
  }
  /** [緑の光 2026-12-15] EMBER LINE の追う光の目印（画面外は端の緑の矢印）。t：{ pos, label } か null */
  lightMark(t, cam, dist) {
    if (!this.lightEl) { const el = document.createElement('div'); el.className = 'mk light'; el.innerHTML = '<div class="d"></div><span></span><em></em>'; this.root.appendChild(el); this.lightEl = el; }
    const el = this.lightEl;
    if (!t) { el.style.display = 'none'; return; }
    this.marker(el, t.pos, cam, `${Math.round(dist)}m`);
    const sp = el.querySelector('span'); if (sp.textContent !== t.label) sp.textContent = t.label;
  }
  threatMarks(list, cam) {
    while (this.thrEl.length < list.length) {
      const el = document.createElement('div'); el.className = 'mk threat'; el.innerHTML = '<div class="d"></div><span>DRONE</span><em></em>';
      this.root.appendChild(el); this.thrEl.push(el);
    }
    this.thrEl.forEach((el, i) => {
      const t = list[i]; if (!t) { el.style.display = 'none'; return; }
      this.marker(el, t.pos, cam, `${Math.round(t.dist)}m`);
      const sp = el.querySelector('span'), lb = t.label || 'DRONE'; if (sp.textContent !== lb) sp.textContent = lb;   // [2026-12-12] 艦隊の敵機は ENEMY
      el.classList.toggle('close', t.dist < 600);
    });
  }
  show(on) { this.root.classList.toggle('hidden', !on); }

  marker(el, worldPos, cam, label, edge = true) {
    // [2026-12-12] 後ろかどうかはカメラから見た奥行きで決める（遠景の外＝40kmより遠い物は投影の z が 1 を超えるので、正面でも「後ろ」と誤って裏返っていた）
    const behind = _v.copy(worldPos).applyMatrix4(cam.matrixWorldInverse).z > 0;
    _v.copy(worldPos).project(cam);
    let x = _v.x, y = _v.y;
    if (behind) { x = -x; y = -y; }
    const m = 0.92;
    const off = behind || Math.abs(x) > m || Math.abs(y) > m;
    if (off && !edge) { el.style.display = 'none'; return; }
    el.style.display = '';
    if (off) {
      const k = m / Math.max(Math.abs(x), Math.abs(y), 1e-6); x *= k; y *= k;
      el.classList.add('edge'); el.style.setProperty('--a', `${Math.atan2(x, y)}rad`);
    } else el.classList.remove('edge');
    el.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth}px, ${(-y * 0.5 + 0.5) * innerHeight}px)`;
    if (label !== undefined) { const em = el.querySelector('em'); if (em) em.textContent = label; }
  }

  update(d, cam) {
    const e = this.el;
    // flight path marker
    _v.copy(d.pos).addScaledVector(d.vel, 2).project(cam);
    if (d.speed > 15 && _v.z < 1) { e.fpm.style.display = ''; e.fpm.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px, ${(-_v.y * 0.5 + 0.5) * innerHeight}px)`; }
    else e.fpm.style.display = 'none';
    e.stick.style.transform = `translate(${d.stick.x * 110}px, ${d.stick.y * 110}px)`;
    e.spd.textContent = String(Math.round(d.speed)).padStart(3, '0');
    e.gval.textContent = d.g.toFixed(1);
    e.gbar.style.width = `${Math.min(100, d.g / 12 * 100)}%`;
    e.thr.style.height = `${d.throttle * 100}%`;
    e.boostI.style.width = `${d.boost * 100}%`;
    e.boost.classList.toggle('lock', d.boostLock);
    if (e.nitro && d.nitro) { e.nitroI.style.width = `${(d.nitro.on ? d.nitro.t : d.nitro.g) * 100}%`; e.nitro.classList.toggle('full', !d.nitro.on && d.nitro.g >= 1); e.nitro.classList.toggle('on', d.nitro.on); e.nitro.style.visibility = d.form === 'ms' ? 'hidden' : ''; }   // [2026-12-15] A のブースト（画面の表示は BOOST）
    const fl = d.xf ? 'TRANSFORM' : d.form === 'ms' ? 'AF' : 'OF';
    if (e.form.textContent !== fl) e.form.textContent = fl;
    e.form.className = d.xf ? 'xf' : d.form === 'ms' ? 'ms' : 'cr';
    if (d.xf) { e.xform.style.display = ''; e.xform.textContent = d.xf.to === 'ms' ? 'OF ▶ AF' : 'AF ▶ OF'; e.xform.style.setProperty('--k', d.xf.k); }
    else e.xform.style.display = 'none';
    e.fa.textContent = d.drift ? 'FA OFF' : 'FA ON'; e.fa.classList.toggle('drift', d.drift); e.fa.classList.toggle('on', !d.drift);
    e.bst.classList.toggle('on', d.boosting); e.brk.classList.toggle('on', d.brake);
    e.shield.firstElementChild.style.width = `${d.shield}%`; e.shield.classList.toggle('low', d.shield < 30);
    e.hull.firstElementChild.style.width = `${d.hull}%`; e.hull.classList.toggle('low', d.hull < 40);
    e.cc.textContent = d.closeCalls; e.chain.textContent = `×${d.chain}`; e.pts.textContent = d.pts;
    if (d.homePos) this.marker(e.home, d.homePos, cam, d.homeDist < 1000 ? `${Math.round(d.homeDist)}m` : `${(d.homeDist / 1000).toFixed(1)}km`);
    e.home.style.display = d.homePos ? e.home.style.display : 'none';
    for (const [el, w] of [[e.w2, d.wing[0]], [e.w3, d.wing[1]]]) {
      if (w && w.state !== 'docked') this.marker(el, w.pos, cam, undefined, false); else el.style.display = 'none';
    }
    this.threatMarks(d.threats || [], cam);
    if (d.warn !== this.warnText) { this.warnText = d.warn; e.warn.textContent = d.warn; e.warn.classList.toggle('blink', !!d.warn); }
    if (d.prompt !== this.promptText) {
      // [2026-12-14] 案内が変わったら出し直す。スマホ（touchmode）では6秒で薄く消す（数字だけ変わったときは出し直さない＝給電中 45% など）
      const sameHead = (a, b) => a && b && a.replace(/[0-9.,%]+/g, '') === b.replace(/[0-9.,%]+/g, '');
      if (!sameHead(d.prompt, this.promptText)) { e.prompt.classList.remove('dim'); clearTimeout(this._promptDim);
        if (d.prompt && document.body.classList.contains('touchmode')) this._promptDim = setTimeout(() => e.prompt.classList.add('dim'), 6000); }
      this.promptText = d.prompt; e.prompt.textContent = d.prompt; }
  }

  nearMiss(gap, chain, razor) {
    const div = document.createElement('div');
    div.className = 'nm' + (razor ? ' razor' : '');
    div.innerHTML = `${razor ? 'RAZOR PASS' : 'CLOSE CALL'}<small>${gap.toFixed(1)}m${chain > 1 ? `  ×${chain}` : ''}</small>`;
    this.el.nm.prepend(div);
    while (this.el.nm.children.length > 4) this.el.nm.lastChild.remove();
    setTimeout(() => div.remove(), 1500);
  }
}
