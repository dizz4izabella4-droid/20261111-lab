"""公開用の「写真の板」の絵を作る。元の1024pxを、描画で使われる2段目の縮小版（256px）と同じ計算で縮める。
出力（どれも同梱・再配布しない）: assets/board_rgba.webp（1枚板用）, board_rgb.webp と board_a.png（壁に沿わせる板用）, board.json。配置の型 board_mask.png は bake_mask.mjs で作る"""
import numpy as np, json
from PIL import Image
S = 4  # 1024 -> 256
raw = np.array(Image.open('assets/photo1024.webp').convert('RGBA')).astype(float) / 255
half = lambda x: x.reshape(x.shape[0] // 2, 2, x.shape[1] // 2, 2, -1).mean((1, 3))
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
q = np.concatenate([lin(raw[..., :3]), raw[..., 3:]], -1)
q = half(half(q)); q[..., :3] = enc(q[..., :3])   # GPUの縮小版と同じく、色は光の量で平均する
Image.fromarray(np.round(q * 255).astype(np.uint8), 'RGBA').save('assets/board_rgba.webp', lossless=True, exact=True)
rgb = np.array(Image.open('assets/photo_fixed_rgb.webp').convert('RGB')).astype(int); a = np.array(Image.open('assets/photo_fixed_a.png')).astype(int)
ih = lambda x: x.reshape(x.shape[0] // 2, 2, x.shape[1] // 2, 2, -1).sum((1, 3)) // 4   # ivy.js の fixedPhoto と同じ
Image.fromarray(ih(ih(rgb)).astype(np.uint8), 'RGB').save('assets/board_rgb.webp', lossless=True)
Image.fromarray(ih(ih(a[..., None]))[..., 0].astype(np.uint8), 'L').save('assets/board_a.png')
json.dump({'cover': float((a > 127).mean())}, open('assets/board.json', 'w'))
