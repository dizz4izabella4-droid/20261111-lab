# 使い方：python3 -I tools/g47/bake_carbon.py <G47 画像のフォルダー> <出力フォルダー>（出力を textures/g47/ へ）
# G47 H6 炭素テープの織り目（高さ）→ 法線。PC 512・スマホ 256。織り目 1 つ＝64px（元の 1024 で 16 回）。
import sys
import numpy as np
from PIL import Image
IMG, OUT = sys.argv[1], sys.argv[2]
for tag, S in (('pc', 512), ('sp', 256)):
    im = Image.open(f'{IMG}/G47_H6_carbon_weave.png').convert('L').resize((S, S), Image.LANCZOS)
    h = np.asarray(im).astype(np.float32) / 255.0
    k = 5.0 * S / 512.0
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * k
    n = np.stack([-dx, dy, np.ones_like(h)], -1)   # 画像の上が +v（three の flipY 済み）
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(np.clip((n * 0.5 + 0.5) * 255 + 0.5, 0, 255).astype(np.uint8)).save(f'{OUT}/carbon_n_{tag}.webp', quality=92, method=6)
    print(tag, S, 'max tilt %.3f' % np.max(np.hypot(n[..., 0], n[..., 1])))
