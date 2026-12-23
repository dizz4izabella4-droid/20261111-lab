// 解凍・組み立て・絵の復号・縮小（ミップ）を主スレッドの外で済ませる。
import { buildNear, buildMid } from './world.js';
const gunzip = (b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const lin = new Float32Array(256).map((_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const inv = new Uint8Array(4097).map((_, i) => { const c = i / 4096; return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); });
async function mips(img, skip) {
  const bmp = await createImageBitmap(new Blob([img], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const n = bmp.width >> skip, cv = new OffscreenCanvas(n, n), g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, n, n); bmp.close();
  let total = 0; for (let w = n; w >= 1; w >>= 1) total += w * w * 4;
  const out = new Uint8Array(total); out.set(g.getImageData(0, 0, n, n).data);
  let a = 0; for (let w = n; w > 1; w >>= 1) { const b = a + w * w * 4, h = w >> 1; for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const p = a + (y * 2 * w + x * 2) * 4, q = b + (y * h + x) * 4, r = p + w * 4; for (let k = 0; k < 3; k++) out[q + k] = inv[((lin[out[p + k]] + lin[out[p + 4 + k]] + lin[out[r + k]] + lin[out[r + 4 + k]]) * 1024 + 0.5) | 0]; out[q + 3] = 255; } a = b; }
  return out;
}
onmessage = async ({ data: { id, kind, bin, img, skip } }) => {
  try {
    if (kind === 'near') { const [raw, tex] = await Promise.all([gunzip(bin), mips(img, skip)]); const d = buildNear(raw); postMessage({ id, ...d, tex }, [d.pos.buffer, d.nor.buffer, d.col.buffer, d.idx.buffer, d.gpos.buffer, d.gnor.buffer, d.guv.buffer, d.gmat.buffer, d.gcol.buffer, tex.buffer]); }
    else { const [raw, bmp] = await Promise.all([gunzip(bin), createImageBitmap(new Blob([img], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })]); const d = buildMid(raw); postMessage({ id, ...d, bmp }, [d.pos.buffer, d.nor.buffer, d.col.buffer, d.idx.buffer, d.gpos.buffer, d.gnor.buffer, d.guv.buffer, bmp]); }
  } catch (e) { postMessage({ id, err: String(e.message || e) }); }
};
