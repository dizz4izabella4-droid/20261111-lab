// [2026-12-16] 本人「いきなり射出の位置にワープするけど、違和感すごいから移動するシーンを足して、動線はスムーズに」
// 甲板の上を歩いて射出位置（第1カタパルト）まで移動する。操縦席の視点のまま（自機のロボットは外から映さない）。
//   ・出撃のはじめ：甲板の中ほど（艦尾向き）から歩き出し、艦尾の手前で左へ回り込んで、艦首向きでカタパルトに乗る
//   ・帰艦のあと：止まった所でその場で向きを変え、同じ回り込みでカタパルトへ
// 歩くあいだに出撃準備（計器の立ち上げ・無線・任務説明）は進む。着いたらカタパルトに固定（ガチャン）。
// ブースト（SHIFT／RT）を押している間は3倍速で進む。
import * as THREE from 'three';

export const TAXI = {
  start: [6, 180],                       // 出撃のはじめに立つ所（x, z）。艦尾（＋Z）を向いて立つ
  turnZ: 262, turnR: 17,
  sCurveZ: 268,                          // ここより艦尾側で止まったときは回り込まず、前へ歩きながら左へ寄る                 // 回り込み：艦尾の手前（z=262）で半径17mの左へのUターン（x=6 → x=−28）
  speed: 15, turnSpeed: 9, accel: 4.5, speedMax: 40, longSec: 14,   // 遠いときは道のり÷longSec 秒の速さ（上限 speedMax）   // 歩く速さ（m/s）、回り込みの間の速さ、加減速
  turnRate: 1.5,                         // その場で向きを変える速さ（rad/s）
  stride: 5.2,                           // 一歩の長さ（m）：足音と小さな揺れ
  fast: 3,                               // ブーストを押している間の倍率
};

const yawOf = (dx, dz) => Math.atan2(-dx, -dz);   // 前（−Z）をこの向きに回す角
const wrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export class DeckTaxi {
  /** end：カタパルトの位置（x, z）、y：甲板の上の高さ。from：{ x, z, yaw }（無ければ出撃のはじめの所） */
  constructor(end, y, from = null) {
    this.y = y;
    const sx = from ? from.x : TAXI.start[0], sz = from ? from.z : TAXI.start[1];
    // 道筋：今の所 → 艦尾の手前（x=カタパルトの右、z=turnZ）までまっすぐ → 半円で左へ回る → カタパルトの真後ろからまっすぐ乗る
    const pts = [new THREE.Vector3(sx, 0, sz)]; let turn;
    if (sz >= TAXI.sCurveZ) {
      // 艦尾ぎりぎりで止まったとき（手動の着艦）：回り込む場所が無いので、そのまま前へ歩きながら左へ寄ってカタパルトに乗る（ゆるいS字）
      const zm = end[1] + 14;
      for (let i = 1; i <= 8; i++) { const k = i / 8, e = k * k * (3 - 2 * k); pts.push(new THREE.Vector3(sx + (end[0] - sx) * e, 0, sz + (zm - sz) * k)); }
      pts.push(new THREE.Vector3(end[0], 0, end[1] + 7), new THREE.Vector3(end[0], 0, end[1]));
      turn = [0, 1e9];
    } else {
      // 道筋：今の所 → 艦尾の手前（x=カタパルトの右、z=turnZ）までまっすぐ → 半円で左へ回る → カタパルトの真後ろからまっすぐ乗る
      const zt = Math.max(TAXI.turnZ, sz + 4), R = TAXI.turnR, cx = end[0] + R, ax = cx + R;
      const lead = Math.hypot(ax - sx, zt - sz), n = Math.max(2, Math.round(lead / 8));
      for (let i = 1; i <= n; i++) pts.push(new THREE.Vector3(sx + (ax - sx) * i / n, 0, sz + (zt - sz) * i / n));
      for (let i = 1; i <= 16; i++) { const a = Math.PI * i / 16; pts.push(new THREE.Vector3(cx + R * Math.cos(a), 0, zt + R * Math.sin(a))); }
      for (let z = zt - 4; z > end[1] + 0.5; z -= 4) pts.push(new THREE.Vector3(end[0], 0, z));
      pts.push(new THREE.Vector3(end[0], 0, end[1]));
      turn = [lead - 4, lead + Math.PI * R + 2];
    }
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.len = this.curve.getLength();
    this.turnS = turn;   // 回り込みの区間（道のり）：ここは turnSpeed まで落とす
    this.vmax = Math.max(TAXI.speed, Math.min(TAXI.speedMax, this.len / TAXI.longSec));   // 艦首のほうで止まったとき（遠い）は早足
    this.acc = TAXI.accel * this.vmax / TAXI.speed;
    this.s = 0; this.v = 0; this.stepD = 0; this.steps = 0;
    const t0 = this.curve.getTangentAt(0);
    this.yaw = from ? from.yaw : yawOf(t0.x, t0.z);
    this.pivot = Math.abs(wrap(yawOf(t0.x, t0.z) - this.yaw)) > 0.12;   // 最初の向きが道と合わなければ、先にその場で向きを変える
    this.done = false; this.arrived = false;
    this.pos = new THREE.Vector3(sx, y, sz);
    this.quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
  }
  /** 毎フレーム。fast：ブーストを押している。返り値：{ step: この時に足が着いた, arrived: この時に着いた } */
  update(dt, fast = false) {
    const ev = { step: false, arrived: false };
    if (this.done) return ev;
    const k = fast ? TAXI.fast : 1, h = dt * k;
    if (this.pivot) {
      const t0 = this.curve.getTangentAt(0), want = yawOf(t0.x, t0.z), d = wrap(want - this.yaw);
      const r = Math.sign(d) * Math.min(Math.abs(d), TAXI.turnRate * h * Math.min(1, 0.25 + Math.abs(d) * 1.2));
      this.yaw = wrap(this.yaw + r); this.stepD += Math.abs(r) * 4;   // 向きを変えるあいだも足踏み
      if (Math.abs(d) < 0.02) { this.yaw = want; this.pivot = false; }
    } else {
      const left = this.len - this.s;
      const toTurn = this.turnS[0] - this.s, inTurn = this.s >= this.turnS[0] && this.s <= this.turnS[1];
      const vTurn = inTurn ? TAXI.turnSpeed : toTurn > 0 ? Math.sqrt(TAXI.turnSpeed ** 2 + 2 * this.acc * toTurn) : this.vmax;
      const vt = Math.min(this.vmax, vTurn, Math.sqrt(2 * TAXI.accel * Math.max(0, left)) + 0.4);
      this.v += Math.max(-this.acc * 2 * h, Math.min(this.acc * h, vt - this.v));
      const ds = Math.min(left, this.v * h); this.s += ds; this.stepD += ds;
      const u = this.len > 0 ? this.s / this.len : 1, p = this.curve.getPointAt(u), t = this.curve.getTangentAt(Math.min(u, 0.999));
      this.pos.set(p.x, this.y, p.z);
      const want = yawOf(t.x, t.z); this.yaw = wrap(this.yaw + wrap(want - this.yaw) * (1 - Math.exp(-8 * h)));
      if (left - ds < 0.05) { this.done = true; this.arrived = ev.arrived = true; this.yaw = yawOf(0, -1); this.v = 0; }
    }
    if (this.stepD >= TAXI.stride) { this.stepD -= TAXI.stride; this.steps++; ev.step = true; }
    this.quat.setFromAxisAngle(_up, this.yaw);
    return ev;
  }
}
const _up = new THREE.Vector3(0, 1, 0);
