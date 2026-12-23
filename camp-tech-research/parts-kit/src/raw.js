// 比較専用：若草・森の部品を「原本の材質のまま」描く。影の地図と地面の高さの受け口だけ、この場所用に差し替える
import * as T from 'three';
import S from '../ledger/raw-shaders.json';
import { cottageGeometry } from './parts/waka-geo.js';
export function rawMats(tx, sun, hAt0) {
  const one = (v) => ({ value: v }), dt = new T.DepthTexture(1, 1); const W = { uTime: one(0), uWind: one(0), uDens: one(1), uSun: one(new T.Vector3(...S.wakaSun)), uGlow: one(new T.Vector3(...S.wakaGlow)), uH: one(tx.raw_h), uT: one(tx.raw_t), uN: one(tx.raw_n), uLeaf: one(null), uCS: one([0, 1, 2, 3].map(() => new T.Vector4(9e3, 9e3, 1, 1))), uCR: one([0, 0, 0, 0]) };
  for (const k of ['raw_h', 'raw_t', 'raw_n']) { tx[k].colorSpace = T.NoColorSpace; tx[k].needsUpdate = true; } // 元作品と同じ読み方
  const waka = (k) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S[k].v, fragmentShader: S[k].f, uniforms: W, side: T.DoubleSide });
  const vol = new T.Data3DTexture(new Uint8Array([165, 90, 90, 255]), 1, 1, 1); vol.format = T.RGBAFormat; vol.needsUpdate = true; const con = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); con.needsUpdate = true;
  const arr = (img, nrm) => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); if (img) g.drawImage(img, 0, 0, 512, 512); else { g.fillStyle = 'rgb(128,128,200)'; g.fillRect(0, 0, 512, 512); } const d = g.getImageData(0, 0, 512, 512).data, a = new Uint8Array(d.length); a.set(d); const t = new T.DataArrayTexture(a, 512, 512, 1); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; if (!nrm) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; };
  const lc = tx.leaf, F = { uSun: one(new T.Vector3(...S.forestSun)), uSunC: one(new T.Color(5.6, 4.75, 3.35)), uAmb: one(2.35), uM0: one(new T.Matrix4()), uM1: one(new T.Matrix4()), tVol: one(vol), uVMin: one(new T.Vector3()), uVSize: one(new T.Vector3(1, 1, 1)), uTime: one(0), uWind: one(0), uCon: one(0), uFar: one(1), uCrown: one(1), tCon: one(con), uRect: one(new T.Vector4(0, 0, 1, 1)), uLS: one(1), tLeafC: one(lc), tLeafN: one(con), uCut: one(60) };
  const forest = (k, extra = {}) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S[k].v, fragmentShader: S[k].f, uniforms: { ...F, ...extra }, defines: S[k].d, side: T.DoubleSide });
  const bc = arr(tx.bark.image), bn = arr(null, 1);
  return { stone: waka('stone'), fence: waka('fence'), cottage: waka('cottage'), cottageGeo: cottageGeometry(), wood: forest('wood', { tBC: one(bc), tBN: one(bn), tGC: one(bc), tGN: one(bn), uLay: one(0), uTile: one(1.25), uTint: one(new T.Color(1, .88, .74)), uMoss: one(0), uPS: one(1) }), spray: Object.assign(forest('spray'), { alphaToCoverage: true }) };
}
