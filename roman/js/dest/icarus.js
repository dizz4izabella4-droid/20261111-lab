// [2026-12-13] ワープの行き先：イカロスの舞台（夕暮れの崩れた街）。本人の依頼「イカロスの舞台に、オービタルの主人公機及び僚機を登場させたい」
// [2026-12-13 作り直し] 本人の言葉「なんで省いたの？そのまま使ってよかったのに」「もともとスマホで動いていたんだから問題ないでしょ」
// 見た目は原本そのもの（icarus_stage.js が公開中の icarus/index.html の原本コードをそのまま動かす。描くのは main.js の IcarusPass）。
// ここは、ORBITAL の当たり判定（原本の街の並び blockInfo・浮島・根の輪をそのまま使う）と、僚機を照らす光だけを持つ。
// 街は原本どおり自機のまわりに無限に続くので、当たり判定も自機のまわり（boxesAt）だけを入れ替える。
import { loadIcarusStage } from './icarus_stage.js';

export async function build(THREE, opts = {}) {
  const stage = await loadIcarusStage(THREE, opts.renderer, { pc: !!opts.pc });
  const W = stage.W;
  const group = new THREE.Group(); group.name = 'dest_icarus';
  // ---- 原本の浮島（楕円体）と根の輪（球）を箱で近づける。動かないので最初に一度だけ
  const fixed = [];
  for (const I of W.ISL) {   // 原本 collide()：中心 cy、横 rx、縦 ry の楕円体
    const ry = (I.H + 0.07 * I.R) / 2 + 2, cy = I.y + 0.07 * I.R - ry + 2, rx = I.R + 2;
    for (const [fx, fy] of [[0.7, 0.7], [0.95, 0.3], [0.42, 0.9]]) fixed.push([I.x - rx * fx, cy - ry * fy, I.z - rx * fx, I.x + rx * fx, cy + ry * fy, I.z + rx * fx]);
  }
  for (const c of W.COLS) { const h = c.r * 0.75; fixed.push([c.x - h, c.y - h, c.z - h, c.x + h, c.y + h, c.z + h]); }
  // ---- 街：自機のいる区画のまわり CR 区画の建物。原本 collide() と同じ扱い（水の下から立つ棟は −8m から、半壊の棟は上を10m 削る）
  const CR = 5;
  function boxesAt(lx, lz) {
    const ci = Math.round(lx / W.BP), cj = Math.round(lz / W.BP), out = [];
    for (let di = -CR; di <= CR; di++) for (let dj = -CR; dj <= CR; dj++) {
      const n = W.blockInfo(ci + di, cj + dj);
      for (let k = 0; k < n; k++) {
        const o = k * 8, fl = W.sbuf[k * 4 + 3];
        const x0 = W.bbuf[o], y0 = W.bbuf[o + 1], z0 = W.bbuf[o + 2], x1 = W.bbuf[o + 3], y1 = W.bbuf[o + 4], z1 = W.bbuf[o + 5], shx = W.bbuf[o + 6], shz = W.bbuf[o + 7];
        const yb = y0 <= 0 ? -8 : y0, top = (fl > 1.5 && fl < 2.5) ? y1 - 10 : y1, sy = top - yb;
        if (fl === 3 && top < 10) continue;   // 根元の瓦礫（高さ10m未満）は省く（自機は水面から8m より下へは降りない）
        // 傾きは原本と同じく高さ y1−yb に対して進む
        const sh = (f) => [shx * f * (top - yb) / (y1 - yb), shz * f * (top - yb) / (y1 - yb)];
        const [ex, ez] = sh(1);
        if (Math.abs(ex) < 4 && Math.abs(ez) < 4) { out.push([x0 + Math.min(0, ex), yb, z0 + Math.min(0, ez), x1 + Math.max(0, ex), top, z1 + Math.max(0, ez)]); continue; }
        for (let q = 0; q < 3; q++) {   // 傾いた棟：高さを3つに分けて、それぞれの範囲を箱にする
          const a = q / 3, b = (q + 1) / 3, [ax, az] = sh(a), [bx, bz] = sh(b);
          out.push([x0 + Math.min(ax, bx), yb + sy * a, z0 + Math.min(az, bz), x1 + Math.max(ax, bx), yb + sy * b, z1 + Math.max(az, bz)]);
        }
      }
    }
    return out.concat(fixed.map(b => b.slice()));
  }
  const spawn = [-50, 260, 600], boxes = boxesAt(spawn[0], spawn[2]);
  const sunL = new THREE.DirectionalLight(0xffb070, 2.2); sunL.position.set(0, 400, -2000); sunL.target.position.set(0, 0, 0); group.add(sunL, sunL.target);
  group.add(new THREE.HemisphereLight(0x8aa6e0, 0x3a2a20, 1.1));
  return {
    group, boxes, spawn, yaw: 0,   // 原本の飛行ルート（x=−50 の通り）の手前の空から −Z へ。浮島は z −2900〜−4950
    exit: { c: [100, 732, -3790], axis: 'z' }, exitR: 140,   // 帰りの輪：原本の飛行ルートの目的の門（崩れかけた巨大な環 RING、半径230）の中。本人「イカロスの目的地あたりに置いておくだけでいい」
    ground: () => 0, gravity: 3.0, wingFollow: true, keep: true,
    stage, boxesAt,
    stats: { boxes: boxes.length },
  };
}
