// [RESCUE G10] Stand-in rescue event for testing (?ev=test only, never in random bag)
// Lit civilian box + 3 swarm drones attacking it, using 'buoy' triggers for lines.

import * as THREE from 'three';

const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _m0 = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);

export class TestEvent {
  static id = 'test';

  constructor(ctx) {
    this.ctx = ctx;
    this.group = new THREE.Group();
    this.group.position.copy(ctx.at);
    this._foes = [];
    this._mats = [];
    this._geoms = [];
    this._t = 0;
    this._progress = 0;
    this._cancelling = false;
    this._fadeT = 1.0;
    this._stage = 'combat'; // 'combat' | 'wait_done' | 'wait_thanks' | 'ended'
    this._wave1Said = false;
    this._navLights = [];
  }

  start() {
    const { THREE: T, scene, pc, at } = this.ctx;
    scene.add(this.group);

    // Warm civilian hull box + lit windows + stripe + blinking nav lights
    const hullMat = new T.MeshStandardMaterial({
      color: 0xd9a86c,
      roughness: 0.55,
      metalness: 0.25,
      transparent: true,
      opacity: 1,
    });
    const stripeMat = new T.MeshStandardMaterial({
      color: 0xc84b31,
      roughness: 0.5,
      metalness: 0.2,
      transparent: true,
      opacity: 1,
    });
    const winMat = new T.MeshBasicMaterial({
      color: 0xffe6a3,
      transparent: true,
      opacity: 0.95,
    });
    const navRedMat = new T.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 1 });
    const navGrnMat = new T.MeshBasicMaterial({ color: 0x34d058, transparent: true, opacity: 1 });
    const navWhtMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
    this._mats.push(hullMat, stripeMat, winMat, navRedMat, navGrnMat, navWhtMat);

    const hullGeom = new T.BoxGeometry(22, 14, 30);
    const stripeGeom = new T.BoxGeometry(22.4, 3.2, 30.4);
    const winGeom = new T.BoxGeometry(22.6, 2.2, 16);
    const navGeom = new T.BoxGeometry(1.6, 1.6, 1.6);
    this._geoms.push(hullGeom, stripeGeom, winGeom, navGeom);

    this._boxMesh = new T.Group();
    this._boxMesh.add(new T.Mesh(hullGeom, hullMat));
    const stripe = new T.Mesh(stripeGeom, stripeMat);
    stripe.position.y = -3.4;
    this._boxMesh.add(stripe);
    const win = new T.Mesh(winGeom, winMat);
    win.position.y = 2.8;
    this._boxMesh.add(win);

    // Port (red), starboard (green), tail (white) nav lights
    const port = new T.Mesh(navGeom, navRedMat);
    port.position.set(-11.8, 0, 0);
    const stbd = new T.Mesh(navGeom, navGrnMat);
    stbd.position.set(11.8, 0, 0);
    const tail = new T.Mesh(navGeom, navWhtMat);
    tail.position.set(0, 7.8, 15.6);
    this._boxMesh.add(port, stbd, tail);
    this._navLights.push(port, stbd, tail);

    if (pc) {
      const antGeom = new T.BoxGeometry(1.2, 14, 1.2);
      this._geoms.push(antGeom);
      const ant = new T.Mesh(antGeom, hullMat);
      ant.position.set(0, 14, -4);
      this._boxMesh.add(ant);
    }
    this.group.add(this._boxMesh);

    // 3 swarm drones (hp 1, radius 5 m, speed 380 m/s, red glow, attack the lit box)
    const dBodyMat = new T.MeshStandardMaterial({
      color: 0x30353d,
      roughness: 0.55,
      metalness: 0.55,
      transparent: true,
      opacity: 1,
    });
    const dEyeMat = new T.MeshBasicMaterial({
      color: new T.Color(4, 0.45, 0.25),
      transparent: true,
      opacity: 1,
    });
    this._mats.push(dBodyMat, dEyeMat);

    const dBodyGeom = new T.BoxGeometry(3, 1.6, 7);
    const dWingGeom = new T.BoxGeometry(9, 0.6, 2.4);
    const dEyeGeom = new T.BoxGeometry(2.2, 0.9, 0.8);
    this._geoms.push(dBodyGeom, dWingGeom, dEyeGeom);

    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const obj = new T.Group();
      obj.add(new T.Mesh(dBodyGeom, dBodyMat));
      obj.add(new T.Mesh(dWingGeom, dBodyMat));
      const eye = new T.Mesh(dEyeGeom, dEyeMat);
      eye.position.set(0, 0.2, -3.7);
      obj.add(eye);
      this.group.add(obj);

      const pos = new T.Vector3(
        at.x + Math.cos(ang) * 320,
        at.y + (i - 1) * 60,
        at.z + Math.sin(ang) * 320
      );
      obj.position.copy(pos).sub(at);

      this._foes.push({
        pos,
        vel: new T.Vector3(),
        r: 5,
        alive: true,
        hp: 1,
        rescue: true,
        obj,
        ph: ang,
      });
    }

    this.ctx.say('start');
    this.ctx.marker.set(at, 'TEST BUOY');
    this.ctx.bar.set(0, 'TEST REPAIR');
  }

  get foes() {
    return this._foes;
  }

  get props() {
    return null;
  }

  kill(t) {
    if (!t || !t.alive) return;
    t.alive = false;
    t.hp = 0;
    if (t.obj) t.obj.visible = false;
  }

  cancel() {
    this._cancelling = true;
    this._fadeT = 1.0;
    this.ctx.marker.clear();
    this.ctx.bar.clear();
  }

  update(dt) {
    if (dt <= 0) return 'run';
    this._t += dt;

    if (this._cancelling) {
      this._fadeT = Math.max(0, this._fadeT - dt);
      const op = this._fadeT;
      for (let i = 0; i < this._mats.length; i++) {
        this._mats[i].opacity = op;
      }
      return 'run';
    }

    // Gentle box rotation + blinking nav lights
    if (this._boxMesh) {
      this._boxMesh.rotation.y += dt * 0.15;
    }
    const blink = (this._t % 1.2) < 0.6;
    for (let i = 0; i < this._navLights.length; i++) {
      this._navLights[i].visible = blink;
    }

    // Update swarm drones attacking the box
    const at = this.ctx.at;
    const player = this.ctx.player;
    let aliveCount = 0;
    for (let i = 0; i < this._foes.length; i++) {
      const d = this._foes[i];
      if (!d.alive) continue;
      aliveCount++;
      d.ph += dt * 2.4;

      _v0.copy(at).sub(d.pos);
      const dist = _v0.length();
      if (dist < 26) {
        // Bounce off the protected box
        if (dist > 1e-3) _v0.divideScalar(dist);
        else _v0.set(1, 0, 0);
        d.vel.copy(_v0).multiplyScalar(-260);
      } else {
        _v0.divideScalar(dist);
        _v1.set(Math.sin(d.ph), Math.cos(d.ph * 1.3), Math.cos(d.ph)).multiplyScalar(0.35);
        _v0.add(_v1).normalize().multiplyScalar(380);
        d.vel.lerp(_v0, 1 - Math.exp(-2.2 * dt));
      }
      d.pos.addScaledVector(d.vel, dt);
      d.obj.position.copy(d.pos).sub(at);
      if (d.vel.lengthSq() > 4) {
        _v1.copy(d.pos).add(d.vel);
        _m0.lookAt(d.pos, _v1, _up);
        d.obj.quaternion.setFromRotationMatrix(_m0);
      }

      // Ram player if player is directly in the way
      if (player && player.pos && d.pos.distanceTo(player.pos) < d.r + 12) {
        this.ctx.hitPlayer(8, d.pos, 'swarm');
        d.vel.negate();
      }
    }

    // Progress bar advances steadily (faster once drones are cleared)
    const rate = aliveCount === 0 ? 0.12 : 0.03;
    this._progress = Math.min(1, this._progress + dt * rate);
    this.ctx.bar.set(this._progress, 'TEST REPAIR');
    this.ctx.marker.set(at, 'TEST BUOY');

    if (aliveCount === 0 && !this._wave1Said) {
      this._wave1Said = true;
      this.ctx.say('wave1_clear');
    }

    if (this._stage === 'combat') {
      if (aliveCount === 0 && this._progress >= 1 && !this.ctx.talking()) {
        this.ctx.say('done');
        this._stage = 'wait_done';
      }
    } else if (this._stage === 'wait_done') {
      if (!this.ctx.talking()) {
        this.ctx.say('thanks');
        this._stage = 'wait_thanks';
      }
    } else if (this._stage === 'wait_thanks') {
      if (!this.ctx.talking()) {
        this._stage = 'ended';
        return 'done';
      }
    }

    return 'run';
  }

  dispose() {
    this.ctx.marker.clear();
    this.ctx.bar.clear();
    if (this.group && this.group.parent) {
      this.group.parent.remove(this.group);
    }
    for (let i = 0; i < this._geoms.length; i++) this._geoms[i].dispose();
    for (let i = 0; i < this._mats.length; i++) this._mats[i].dispose();
    this._geoms.length = 0;
    this._mats.length = 0;
    this._foes.length = 0;
    this._navLights.length = 0;
  }
}
