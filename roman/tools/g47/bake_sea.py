# 使い方：python3 -I tools/g47/bake_sea.py <G47 画像のフォルダー> <出力フォルダー>
# G47 C2（遠い海の色）を、洋上の海面の「色ムラ」用に縮めて焼く。
# 色そのものは使わず、海面の水の色に「画像の色 ÷ 画像の平均」を掛けるので、平均を一緒に出す。
import sys, os
import numpy as np
from PIL import Image
IMG, OUT = sys.argv[1], sys.argv[2]
im = Image.open(f'{IMG}/G47_C2_sea_far.png').convert('RGB')
for q, s in (('pc', 512), ('sp', 256)):
    os.makedirs(f'{OUT}/ocean/{q}', exist_ok=True)
    r = im.resize((s, s), Image.LANCZOS)
    r.save(f'{OUT}/ocean/{q}/g47_sea_far.webp', quality=90, method=6)
    a = np.asarray(Image.open(f'{OUT}/ocean/{q}/g47_sea_far.webp').convert('RGB')).astype(np.float64) / 255.0
    print(q, 'mean', np.round(a.mean((0, 1)), 4).tolist(), 'ratio min', np.round((a / a.mean((0, 1))).min((0, 1)), 3).tolist(), 'max', np.round((a / a.mean((0, 1))).max((0, 1)), 3).tolist())
