# 使い方：python3 -I tools/g47/bake_cone.py <G47 画像のフォルダー> <出力フォルダー>
# G47 S7（照明の光の円すい、上が光源で下へ広がりながら消える、左右対称）を、
# 円すいの形の物体に貼るための表（横＝中心からの割合 0〜1、縦＝光源からの距離）に焼き直す。
# 各行の「明るさが中心の 3% になる幅」を半幅として測り、直線に合わせてから、その幅の中で読む。
import sys, os
import numpy as np
from PIL import Image
IMG, OUT = sys.argv[1], sys.argv[2]
g = np.asarray(Image.open(f'{IMG}/G47_S7_light_cone.png').convert('RGB')).astype(np.float64).mean(2) / 255.0
H, W = g.shape; cx = W // 2; Hu = H - 33   # 下端 32 行は黒
rows, hws = [], []
for y in range(8, Hu, 8):
    c = g[y, cx]
    if c < 0.02: continue
    r = g[y, cx:]; k = np.nonzero(r < c * 0.03)[0]
    rows.append(y); hws.append(max(4.0, float(k[0]) if len(k) else float(W - cx)))
A = np.polyfit(rows, hws, 1)
print('halfwidth fit', np.round(A, 3).tolist())
def bake(sw, sh):
    out = np.zeros((sh, sw))
    for j in range(sh):
        y = j / (sh - 1) * (Hu - 1); hw = max(4.0, np.polyval(A, y))
        for i in range(sw):
            x = cx + i / (sw - 1) * hw
            x0 = int(np.floor(x)); fx = x - x0; x1 = min(x0 + 1, W - 1); y0 = int(y)
            out[j, i] = g[y0, min(x0, W - 1)] * (1 - fx) + g[y0, x1] * fx
    out[:, -1] = 0.0
    return out
os.makedirs(f'{OUT}/g47', exist_ok=True)
for q, sw, sh in (('pc', 64, 256), ('sp', 32, 128)):
    o = bake(sw, sh)
    Image.fromarray((np.clip(o, 0, 1) * 255).round().astype(np.uint8), 'L').convert('RGB').save(f'{OUT}/g47/cone_{q}.webp', lossless=True)
    print(q, 'mean', round(float(o.mean()), 4), 'top', round(float(o[0, 0]), 3), 'mid', round(float(o[sh // 2, 0]), 3))
