# 使い方：python3 -I tools/g47/bake_ice_col.py <G47 画像のフォルダー> <元の氷の色のフォルダー（pc/ と sp/ に ice_col.webp）> <出力フォルダー>
# 元の氷の色は G47 より前の物（git の ea4388c の textures/stage/canyon/{pc,sp}/ice_col.webp）を使う。
# G47 C1（氷壁の色）は灰色の太い縞と輪郭線が 1 枚（12m）ごとにくり返して見えるので、そのままは使わない。
# 縞と線を除いた氷の部分の色だけを、ぼかして（端は反対側とつなげて）なめらかな色ムラにし、
# 元の氷の色の平均との差の 4 割だけ元の色へ足す（ひびの模様は元のまま、全体が白っぽい水色へ寄る。G46 W1・W2）。
import sys, os
import numpy as np
from PIL import Image, ImageFilter
IMG, ORIG, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
K = 0.4
c = np.asarray(Image.open(f'{IMG}/G47_C1_ice_wall.png').convert('RGB')).astype(np.float64)
mx = c.max(2); sat = (mx - c.min(2)) / (mx + 1)
mask = ((mx > 150) & (sat > 0.05)).astype(np.float64)
def wblur(a, r):
    H, W = a.shape[:2]; t = np.tile(a, (3, 3, 1) if a.ndim == 3 else (3, 3))
    ch = [t] if t.ndim == 2 else [t[..., k] for k in range(3)]
    o = [np.asarray(Image.fromarray(np.clip(x, 0, 255).round().astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(r))).astype(np.float64) for x in ch]   # 8 ビットでぼかす
    o = o[0] if t.ndim == 2 else np.stack(o, 2)
    return o[H:2 * H, W:2 * W]
field = wblur(c * mask[..., None], 24) / np.maximum(wblur(mask * 255, 24) / 255, 1e-3)[..., None]
for q in ('pc', 'sp'):
    o = Image.open(f'{ORIG}/{q}/ice_col.webp').convert('RGB'); s = o.size[0]
    f = np.asarray(Image.fromarray(np.clip(field, 0, 255).astype(np.uint8)).resize((s, s), Image.LANCZOS)).astype(np.float64)
    a = np.asarray(o).astype(np.float64)
    n = np.clip(a + K * (f - a.mean((0, 1))), 0, 255)
    os.makedirs(f'{OUT}/canyon/{q}', exist_ok=True)
    Image.fromarray(n.round().astype(np.uint8)).save(f'{OUT}/canyon/{q}/ice_col.webp', quality=90, method=6)
    print(q, s, 'mean', a.mean((0, 1)).round(1).tolist(), '->', n.mean((0, 1)).round(1).tolist())
