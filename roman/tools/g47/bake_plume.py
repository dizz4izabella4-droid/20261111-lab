# 使い方：python3 -I tools/g47/bake_plume.py <G47 画像のフォルダー> <出力フォルダー>
# G47 S6（噴射の芯、1024×256、左端＝ノズルがいちばん明るく右へ細く消える、右端 32 列は黒）を白黒で縮める。
import sys, os
import numpy as np
from PIL import Image
IMG, OUT = sys.argv[1], sys.argv[2]
im = Image.open(f'{IMG}/G47_S6_engine_core.png').convert('L')
os.makedirs(f'{OUT}/g47', exist_ok=True)
for q, w, h in (('pc', 512, 128), ('sp', 256, 64)):
    r = im.resize((w, h), Image.LANCZOS); a = np.asarray(r).astype(np.float64)
    a[0, :] = a[-1, :] = 0; a[:, -1] = 0
    Image.fromarray(a.round().astype(np.uint8), 'L').convert('RGB').save(f'{OUT}/g47/plume_{q}.webp', quality=92, method=6)
    print(q, 'nozzle', int(a[h // 2, 0]), 'mid', int(a[h // 2, w // 2]), 'end', int(a[h // 2, -2]))
