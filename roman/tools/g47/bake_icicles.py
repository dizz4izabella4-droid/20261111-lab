# 使い方：python3 -I tools/g47/bake_icicles.py <G47 画像のフォルダー> <出力フォルダー>
# G47 S5（つららの切り絵 8 枚、4×2 の升目、2048×1024、白＝氷）を、つららの板の透明度用に縮める。
import sys, os
import numpy as np
from PIL import Image
IMG, OUT = sys.argv[1], sys.argv[2]
im = Image.open(f'{IMG}/G47_S5_icicles.png').convert('L')
for q, w, h in (('pc', 1024, 512), ('sp', 512, 256)):
    os.makedirs(f'{OUT}/canyon/{q}', exist_ok=True)
    r = im.resize((w, h), Image.LANCZOS)
    r.convert('RGB').save(f'{OUT}/canyon/{q}/g47_icicles.webp', lossless=True)
    a = np.asarray(r).astype(np.float64) / 255
    cells = [round(float(a[(k // 4) * h // 2:(k // 4 + 1) * h // 2, (k % 4) * w // 4:(k % 4 + 1) * w // 4].mean()), 3) for k in range(8)]
    print(q, os.path.getsize(f'{OUT}/canyon/{q}/g47_icicles.webp'), 'cells', cells)
