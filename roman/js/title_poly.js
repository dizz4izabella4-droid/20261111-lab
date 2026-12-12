// [2026-12-12] タイトルの背景：今のゲームの見た目に合わせた、チープなローポリの一枚絵（本人の依頼）。
// 画像ファイルは使わず、起動時に小さな WebGL で一度だけ描いて画像（data URL）にし、すぐ後片付けする。
// 以前の描き込んだ背景画像（textures/bg*_title_*.webp）はお蔵入り。ファイルと一覧（main.js の SETS.title）は残してある。
import * as THREE from 'three';

/** タイトル背景を描いて data URL を返す（失敗したら null） */
export function polyTitle(w = 1280, h = 720) {
  let renderer = null;
  try {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(1); renderer.setSize(w, h, false);
    renderer.setClearColor(0x04060c, 1);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 500);
    camera.position.set(-3.2, 0, 10); camera.lookAt(-3.2, 0, 0);   // 左に文字が乗るので、絵は右へ寄せる

    // 光：左上からの太陽と、ほんのりの環境光
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(-6, 5, 6); scene.add(sun);
    scene.add(new THREE.AmbientLight(0x1a2640, 1.2));
    const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9, metalness: 0.05, ...extra });

    // 星（固定の並び）
    let s = 20261212; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const sp = new Float32Array(900 * 3);
    for (let i = 0; i < 900; i++) { sp[i * 3] = (rnd() - 0.5) * 260; sp[i * 3 + 1] = (rnd() - 0.5) * 150; sp[i * 3 + 2] = -90 - rnd() * 40; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 2, sizeAttenuation: false })));

    // 惑星（角ばった20面体）と小さい月
    const planet = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 1), flat(0x2c6aa0, { emissive: 0x06142a }));
    planet.position.set(11, -9, -22); planet.rotation.set(0.4, 0.6, 0.1); scene.add(planet);
    const moon = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), flat(0x9aa3ad));
    moon.position.set(-2, 7.5, -30); scene.add(moon);

    // 母艦（箱の寄せ集め）
    const carrier = new THREE.Group();
    const hull = flat(0xb9c1cc), dark = flat(0x58606c), red = flat(0xc0392b);
    const box = (sx, sy, sz, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(x, y, z); carrier.add(b); return b; };
    box(1.6, 0.7, 7.5, 0, 0, 0, hull);          // 胴体
    box(1.9, 0.12, 6.2, 0, 0.41, -0.3, dark);   // 甲板
    box(0.5, 0.8, 1.0, 0.55, 0.85, 1.2, hull);  // 艦橋
    box(1.62, 0.12, 0.6, 0, 0.1, -2.6, red);    // 赤い帯
    for (const x of [-0.5, 0.5]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 1.1, 6), dark); e.rotation.x = Math.PI / 2; e.position.set(x, -0.05, 4.2); carrier.add(e); }
    carrier.position.set(3.4, 1.6, -8); carrier.rotation.set(0.18, -0.95, 0.06); scene.add(carrier);

    // 自機（8面体を伸ばした機体と、三角の翼）
    const ship = new THREE.Group();
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), flat(0x3d7bd9)); body.scale.set(0.7, 0.45, 2.2); ship.add(body);
    const wing = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.08, 3), flat(0xd5dbe3)); wing.rotation.set(0, Math.PI / 6, 0); wing.position.set(0, -0.05, 0.25); ship.add(wing);
    ship.position.set(1.4, -1.9, 4.2); ship.rotation.set(-0.15, -0.7, -0.35); scene.add(ship);

    // 練習用のグリッド構造物（テスト場の柄に寄せた線の箱とリング）
    const grid = (color) => new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.85 });
    const gb = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3, 4, 4, 4), grid(0xffa030)); gb.position.set(8.5, 4.6, -16); gb.rotation.set(0.3, 0.6, 0); scene.add(gb);
    const gt = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6, 1.4, 2, 8, 2), grid(0x30e0ff)); gt.position.set(15, 7, -30); gt.rotation.y = 0.4; scene.add(gt);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.22, 4, 14), flat(0x1a2230, { emissive: 0xff40c8, emissiveIntensity: 1.2 }));
    ring.position.set(1.6, -2.2, -7); ring.rotation.set(0.1, -0.8, 0); scene.add(ring);
    const ring2 = ring.clone(); ring2.position.set(-0.6, -2.9, -11); scene.add(ring2);

    renderer.render(scene, camera);
    const url = canvas.toDataURL('image/jpeg', 0.86);
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    return url;
  } catch (e) { console.warn('polyTitle', e); return null; }
  finally { if (renderer) { renderer.dispose(); renderer.forceContextLoss(); } }
}
