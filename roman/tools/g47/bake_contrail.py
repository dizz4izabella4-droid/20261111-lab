# 使い方：python3 -I tools/g47/bake_contrail.py <G47 画像のフォルダー> <出力フォルダー>
# G47 S8（飛行機雲の筋、横につながる 2048×128、上下 16 行は黒）を白黒で縮める。横＝飛んだ方向、縦＝帯の幅。
import sys, os
import numpy as np
from PIL import Image
IMG, OUT = sys.argv[1], sys.argv[2]
im = Image.open(f'{IMG}/G47_S8_contrail.png').convert('L')
os.makedirs(f'{OUT}/g47', exist_ok=True)
for q, w, h in (('pc', 1024, 64), ('sp', 512, 32)):
    r = im.resize((w, h), Image.LANCZOS)
    a = np.asarray(r).astype(np.float64); a[0, :] = 0; a[-1, :] = 0
    Image.fromarray(a.round().astype(np.uint8), 'L').convert('RGB').save(f'{OUT}/g47/contrail_{q}.webp', quality=92, method=6)
    print(q, 'mean', round(a.mean() / 255, 3), 'left-right diff', round(float(np.abs(a[:, 0] - a[:, -1]).mean()), 2))
