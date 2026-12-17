# 使い方：python3 -I tools/g47/bake_windows.py <G47 画像のフォルダー> <出力フォルダー>
# G47 M1（窓の白黒の模様、上下左右につながる）を、船体の窓の明かり用に焼く。
# 窓 1 つずつ（つながった白い塊、端をまたぐものは反対側と同じ窓）に明るさを決める：
#   2 割は消灯、残りは 0.35〜1.0。決め方は窓の位置から作る数なので毎回同じ。
# 遠くで点滅しないよう、少しぼかしてから縮める。出力は白黒（R に明るさ）。
import sys, os
from collections import deque
import numpy as np
from PIL import Image, ImageFilter
IMG, OUT = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(f'{IMG}/G47_M1_windows.png').convert('L')) > 127
H, W = a.shape
lab = np.zeros((H, W), np.int32); n = 0; val = np.zeros((H, W), np.float32)
for y0, x0 in zip(*np.nonzero(a)):
    if lab[y0, x0]: continue
    n += 1; q = deque([(y0, x0)]); lab[y0, x0] = n; px = []
    while q:
        y, x = q.popleft(); px.append((y, x))
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = (y + dy) % H, (x + dx) % W   # 端は反対側へつながる
            if a[yy, xx] and not lab[yy, xx]: lab[yy, xx] = n; q.append((yy, xx))
    ys = [p[0] for p in px]; xs = [p[1] for p in px]
    k = (min(ys) * 73856093 ^ min(xs) * 19349663) & 0xffff   # 位置から決まる数
    r = (k * 2654435761 % 4294967296) / 4294967296.0
    b = 0.0 if r < 0.2 else 0.35 + 0.65 * ((r - 0.2) / 0.8)
    for y, x in px: val[y, x] = b
print('windows', n, 'lit mean', round(float(val[a].mean()), 3))
img = Image.fromarray((val * 255).round().astype(np.uint8), 'L')
os.makedirs(f'{OUT}/g47', exist_ok=True)
for q, s in (('pc', 1024), ('sp', 512)):
    t = img.filter(ImageFilter.GaussianBlur(0.8)) if s == W else img
    t = t.resize((s, s), Image.LANCZOS) if s != W else t
    t.convert('RGB').save(f'{OUT}/g47/windows_{q}.webp', quality=92, method=6)
    print(q, os.path.getsize(f'{OUT}/g47/windows_{q}.webp'))
