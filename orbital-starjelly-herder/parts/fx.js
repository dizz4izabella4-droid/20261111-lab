import * as THREE from 'three';
import { glowTexture } from './textures.js';
import { clamp, smoothstep } from './util.js';

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();

// ---------------------------------------------------------------- speed streaks
export class SpeedStreaks {
  constructor(scene, n = 700, box = 260) {
    this.n = n; this.box = box;
    this.p = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) this.p[i] = (Math.random() * 2 - 1) * box;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 6); this.col = new Float32Array(n * 6);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  update(camPos, vel) {
    const B = this.box, sp = vel.length();
    const k = smoothstep(30, 380, sp);
    const len = 0.03 + k * 0.05;
    for (let i = 0; i < this.n; i++) {
      const o = i * 3;
      for (let a = 0; a < 3; a++) {
        const c = a === 0 ? camPos.x : a === 1 ? camPos.y : camPos.z;
        let d = this.p[o + a] - c;
        if (d > B) this.p[o + a] -= 2 * B; else if (d < -B) this.p[o + a] += 2 * B;
      }
      const x = this.p[o], y = this.p[o + 1], z = this.p[o + 2];
      this.pos[i * 6] = x; this.pos[i * 6 + 1] = y; this.pos[i * 6 + 2] = z;
      this.pos[i * 6 + 3] = x - vel.x * len; this.pos[i * 6 + 4] = y - vel.y * len; this.pos[i * 6 + 5] = z - vel.z * len;
      const dist = Math.hypot(x - camPos.x, y - camPos.y, z - camPos.z);
      const f = (1 - clamp(dist / B, 0, 1)) * (0.15 + k * 0.85) * 0.9;
      this.col[i * 6] = 0.55 * f; this.col[i * 6 + 1] = 0.75 * f; this.col[i * 6 + 2] = 1.0 * f;
      this.col[i * 6 + 3] = 0; this.col[i * 6 + 4] = 0; this.col[i * 6 + 5] = 0;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- ribbon trail
const trailMat = new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(0.5, 0.8, 2.0) } },
  vertexShader: `attribute float alpha; varying float vA; void main(){ vA=alpha; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform vec3 color; varying float vA; void main(){ gl_FragColor=vec4(color*vA,1.0); }`,
  blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
export class Trail {
  constructor(scene, n = 60, width = 1.2, color = null) {
    this.n = n; this.w = width; this.pts = []; this.timer = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 2 * 3); this.al = new Float32Array(n * 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.al, 1).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx);
    const m = color ? trailMat.clone() : trailMat; if (color) m.uniforms.color.value = color;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.intensity = 1;
  }
  reset() { this.pts.length = 0; }
  update(dt, head, camPos) {
    this.timer -= dt;
    if (this.timer <= 0 || !this.pts.length) { this.timer = 0.025; this.pts.unshift(head.clone()); if (this.pts.length > this.n) this.pts.pop(); }
    else this.pts[0].copy(head);
    const n = this.pts.length;
    for (let i = 0; i < this.n; i++) {
      const p = this.pts[Math.min(i, n - 1)];
      if (!p) continue;
      const q = this.pts[Math.min(i + 1, n - 1)];
      _v.copy(q).sub(p); if (_v.lengthSq() < 1e-6) _v.set(0, 0, 1);
      _v2.copy(camPos).sub(p);
      _v3.crossVectors(_v, _v2).normalize();
      const f = 1 - i / (this.n - 1);
      const w = this.w * (0.35 + 0.65 * f);
      this.pos.set([p.x + _v3.x * w, p.y + _v3.y * w, p.z + _v3.z * w, p.x - _v3.x * w, p.y - _v3.y * w, p.z - _v3.z * w], i * 6);
      const a = i < n ? f * f * this.intensity : 0;
      this.al[i * 2] = a; this.al[i * 2 + 1] = a;
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.alpha.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- engine plume
const plumeMat = new THREE.ShaderMaterial({
  uniforms: { k: { value: 1 }, color: { value: new THREE.Color(0.22, 0.38, 1.1) } },
  vertexShader: `varying float vT; varying vec3 vN; varying vec3 vV;
    void main(){ vT=position.z; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform float k; uniform vec3 color; varying float vT; varying vec3 vN; varying vec3 vV;
    void main(){ float f=abs(dot(normalize(vN),normalize(vV))); float w=clamp(1.0-vT,0.0,1.0); float a=pow(w,1.6)*f*f*k; vec3 c=mix(color, vec3(1.1,1.2,1.5), pow(w,6.0)); gl_FragColor=vec4(c*a,1.0); }`,
  blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
});
export function makePlume(radius = 0.7) {
  const g = new THREE.ConeGeometry(radius, 1, 20, 1, true);
  g.rotateX(-Math.PI / 2); // tip toward +z
  g.translate(0, 0, 0.5);
  const m = new THREE.Mesh(g, plumeMat.clone());
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------- sparks + explosions
export class Particles {
  constructor(scene, max = 1500) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.life = new Float32Array(max); this.ml = new Float32Array(max);
    this.c = new Float32Array(max * 3); this.s = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    this.gp = new Float32Array(max * 3); this.gc = new Float32Array(max * 3); this.gs = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.gp, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcol', new THREE.BufferAttribute(this.gc, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('psize', new THREE.BufferAttribute(this.gs, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 800 } },
      vertexShader: `attribute vec3 pcol; attribute float psize; uniform float scale; varying vec3 vC;
        void main(){ vC=pcol; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=max(1.5, psize*scale/-mv.z); }`,
      fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.0,d); gl_FragColor=vec4(vC*a*a,1.0); }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    });
    this.mesh = new THREE.Points(g, this.mat); this.mesh.frustumCulled = false; scene.add(this.mesh);
  }
  emit(pos, vel, spread, count, color, size, life) {
    for (let k = 0; k < count; k++) {
      let i = this.n < this.max ? this.n++ : (Math.random() * this.max | 0);
      this.p[i * 3] = pos.x; this.p[i * 3 + 1] = pos.y; this.p[i * 3 + 2] = pos.z;
      let x, y, z; do { x = Math.random() * 2 - 1; y = Math.random() * 2 - 1; z = Math.random() * 2 - 1; } while (x * x + y * y + z * z > 1);
      const sp = spread * (0.3 + Math.random() * 0.7);
      this.v[i * 3] = vel.x + x * sp; this.v[i * 3 + 1] = vel.y + y * sp; this.v[i * 3 + 2] = vel.z + z * sp;
      this.life[i] = this.ml[i] = life * (0.5 + Math.random() * 0.8);
      this.c[i * 3] = color.r; this.c[i * 3 + 1] = color.g; this.c[i * 3 + 2] = color.b;
      this.s[i] = size * (0.5 + Math.random());
    }
  }
  update(dt) {
    let j = 0;
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) continue;
      if (i !== j) {
        for (let a = 0; a < 3; a++) { this.p[j * 3 + a] = this.p[i * 3 + a]; this.v[j * 3 + a] = this.v[i * 3 + a]; this.c[j * 3 + a] = this.c[i * 3 + a]; }
        this.life[j] = this.life[i]; this.ml[j] = this.ml[i]; this.s[j] = this.s[i];
      }
      for (let a = 0; a < 3; a++) this.p[j * 3 + a] += this.v[j * 3 + a] * dt;
      const f = this.life[j] / this.ml[j];
      this.gp[j * 3] = this.p[j * 3]; this.gp[j * 3 + 1] = this.p[j * 3 + 1]; this.gp[j * 3 + 2] = this.p[j * 3 + 2];
      this.gc[j * 3] = this.c[j * 3] * f; this.gc[j * 3 + 1] = this.c[j * 3 + 1] * f * f; this.gc[j * 3 + 2] = this.c[j * 3 + 2] * f * f * f;
      this.gs[j] = this.s[j] * (0.6 + 0.4 * f);
      j++;
    }
    this.n = j;
    const g = this.mesh.geometry; g.setDrawRange(0, this.n);
    g.attributes.position.needsUpdate = true; g.attributes.pcol.needsUpdate = true; g.attributes.psize.needsUpdate = true;
  }
}

export class Explosions {
  constructor(scene, particles) {
    this.scene = scene; this.parts = particles; this.list = [];
    this.tex = glowTexture(128, [[0, 'rgba(255,255,240,1)'], [0.25, 'rgba(255,200,120,0.7)'], [0.6, 'rgba(255,100,40,0.2)'], [1, 'rgba(120,40,20,0)']]);
    this.ringTex = glowTexture(128, [[0, 'rgba(255,255,255,0)'], [0.82, 'rgba(255,255,255,0)'], [0.9, 'rgba(200,230,255,0.9)'], [1, 'rgba(255,255,255,0)']]);
    this.light = new THREE.PointLight(0xffaa66, 0, 600, 1.6); scene.add(this.light);
    // [2026-12-09] 実写系の爆発（Gemini 指示書13）：火球（加算合成）と残煙（通常合成）の 4×4＝16コマ連番。読めるまでは従来の光の演出だけ
    this.sheet = {};
    const ld = new THREE.TextureLoader();
    for (const k of ['fireball', 'smoke']) ld.load(`textures/fx_explosion_${k}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; this.sheet[k] = t; });
    // [2026-12-10] 戦闘の演出のスプライトシート（Gemini 指示書19）。小爆発・青い爆発・火花・レーザー着弾・バリア波紋・粉塵。読めた分から使う（見た目だけ。挙動は変えない）
    for (const [k, f] of [['small', 'explosion_small'], ['blue', 'explosion_blue'], ['sparks', 'impact_sparks'], ['laserhit', 'laser_hit'], ['ripple', 'shield_ripple'], ['dust', 'dust_burst'],
      ['leak', 'leak_smoke'], ['spark', 'short_spark'], ['breakup', 'cannon_breakup']])   // [2026-12-11] 指示書41・42（初回任務：止まった機体の煙・火花、砲の崩壊）
      ld.load(`textures/fx_${f}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; this.sheet[k] = t; });
    this.one = []; this.oneBudget = 0;
  }
  /** 単発の連番スプライト（4×4＝16コマ）。kind：small／blue／sparks／laserhit／ripple／dust。画像が読めていなければ何もしない */
  sprite(kind, pos, size, dur = 0.8, opacity = 1) {
    const sh = this.sheet[kind]; if (!sh || this.one.length > 40) return false;
    const t = sh.clone(); t.repeat.set(0.25, 0.25); t.needsUpdate = true;
    const dust = kind === 'dust';
    const m = new THREE.SpriteMaterial({ map: t, color: dust ? new THREE.Color(0.7, 0.66, 0.6) : new THREE.Color(1.5, 1.4, 1.3), blending: dust ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    if (dust) m.alphaMap = t;
    m.rotation = kind === 'ripple' ? 0 : Math.random() * Math.PI * 2;
    const sp = new THREE.Sprite(m); sp.position.copy(pos); sp.scale.setScalar(size); this.scene.add(sp);
    this.one.push({ sp, t: 0, dur, size, opacity }); return true;
  }
  _updateOne(dt) {
    for (let i = this.one.length - 1; i >= 0; i--) {
      const e = this.one[i]; e.t += dt; const k = e.t / e.dur;
      if (k >= 1) { this.scene.remove(e.sp); e.sp.material.map.dispose(); e.sp.material.dispose(); this.one.splice(i, 1); continue; }
      const f = Math.min(15, Math.floor(k * 16)); e.sp.material.map.offset.set((f % 4) * 0.25, 0.75 - Math.floor(f / 4) * 0.25);
      e.sp.material.opacity = e.opacity;
    }
  }
  /** 連番の1枚を貼ったスプライト（テクスチャは共有の画像を切り出して使う） */
  _seq(k, mat) {
    const t = this.sheet[k].clone(); t.repeat.set(0.25, 0.25); t.needsUpdate = true;
    mat.map = t;   // 残煙の画像は、元の明るさから透明度を作った RGBA（textures/fx_explosion_smoke.webp。元の画像は黒地で暗いため）
    const sp = new THREE.Sprite(new THREE.SpriteMaterial(mat)); sp.material.rotation = Math.random() * Math.PI * 2;
    return sp;
  }
  _frame(sp, k) {   // k：0〜15。左上から右へ、上の段から
    const m = sp.material, f = Math.min(15, Math.max(0, k | 0));
    m.map.offset.set((f % 4) * 0.25, 0.75 - Math.floor(f / 4) * 0.25);
  }
  spawn(pos, size = 10, kind) {
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, color: new THREE.Color(6, 4, 2.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    fl.position.copy(pos); this.scene.add(fl);
    const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ringTex, color: new THREE.Color(1.5, 1.8, 2.5), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    ring.position.copy(pos); this.scene.add(ring);
    const e = { fl, ring, t: 0, size };
    if (kind === 'blue' && this.sheet.blue) { e.fb = this._seq('blue', { color: new THREE.Color(1.5, 1.5, 1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); e.fb.position.copy(pos); this.scene.add(e.fb); this._frame(e.fb, 0); e.fbDur = 1.0 + Math.min(0.9, size * 0.03); }
    else if (size < 5 && this.sheet.small) { e.fb = this._seq('small', { color: new THREE.Color(1.5, 1.4, 1.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); e.fb.position.copy(pos); this.scene.add(e.fb); this._frame(e.fb, 0); e.fbDur = 0.55; }
    else if (this.sheet.fireball) {
      e.fb = this._seq('fireball', { color: new THREE.Color(1.6, 1.45, 1.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
      e.fb.position.copy(pos); this.scene.add(e.fb); this._frame(e.fb, 0);
      e.fbDur = 0.75 + Math.min(0.9, size * 0.03);   // 大きい爆発ほどゆっくり
    }
    if (this.sheet.smoke && size >= 5) {   // ミサイルの小さな爆発（2.5）は煙なし（数が多いので）
      e.sm = this._seq('smoke', { color: new THREE.Color(0.62, 0.6, 0.57), depthWrite: false, transparent: true, opacity: 0 });
      e.sm.position.copy(pos); this.scene.add(e.sm); this._frame(e.sm, 0);
      e.smDur = 2.2 + Math.min(1.6, size * 0.05);
    }
    this.list.push(e);
    this.parts.emit(pos, _v.set(0, 0, 0), size * 9, 120, new THREE.Color(3.5, 1.8, 0.7), size * 0.25, 1.6);
    this.parts.emit(pos, _v.set(0, 0, 0), size * 3, 60, new THREE.Color(2.5, 2.2, 2.0), size * 0.6, 0.7);
    this.light.position.copy(pos); this.light.intensity = 4e5 * size / 10;
  }
  update(dt) {
    this._updateOne(dt);
    this.light.intensity *= Math.exp(-dt * 6);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i]; e.t += dt;
      const s = e.size;
      e.fl.scale.setScalar(s * (3 + e.t * 8)); e.fl.material.opacity = Math.max(0, 1 - e.t / 1.1);
      e.ring.scale.setScalar(s * (2 + e.t * 40)); e.ring.material.opacity = Math.max(0, 1 - e.t / 0.8);
      if (e.fb) {   // 火球：16コマを fbDur 秒で。少しずつ膨らむ
        const k = e.t / e.fbDur; e.fb.visible = k < 1;
        if (k < 1) { this._frame(e.fb, k * 16); e.fb.scale.setScalar(s * (4.2 + 2.2 * Math.sqrt(k))); e.fl.material.opacity *= 0.35; }
      }
      if (e.sm) {   // 残煙：火球の少しあとから。ゆっくり広がって消える
        const k = (e.t - 0.12) / e.smDur; e.sm.visible = k > 0 && k < 1;
        if (k > 0 && k < 1) { this._frame(e.sm, k * 16); e.sm.scale.setScalar(s * (4 + 3.5 * k)); e.sm.material.opacity = Math.min(1, k * 8) * 0.85; }
      }
      const end = Math.max(1.2, e.fb ? e.fbDur : 0, e.sm ? e.smDur + 0.12 : 0);
      if (e.t > end) {
        this.scene.remove(e.fl, e.ring); e.fl.material.dispose(); e.ring.material.dispose();
        for (const x of [e.fb, e.sm]) if (x) { this.scene.remove(x); x.material.map.dispose(); x.material.dispose(); }
        this.list.splice(i, 1);
      }
    }
  }
}

// trauma-based camera shake
export class Shake {
  constructor() { this.trauma = 0; this.t = 0; this.out = new THREE.Vector3(); }
  add(a) { this.trauma = Math.min(1, this.trauma + a); }
  update(dt) {
    this.t += dt; this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const s = this.trauma * this.trauma * 0.05;
    const t = this.t * 40;
    this.out.set(Math.sin(t * 1.1) * Math.cos(t * 0.37) * s, Math.sin(t * 0.9 + 3) * Math.cos(t * 0.53) * s, Math.sin(t * 1.3 + 7) * s * 0.7);
    return this.out;
  }
}
