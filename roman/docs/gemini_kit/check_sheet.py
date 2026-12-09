# 指示書13のスプライトシート検査（Claude 用）。使い方：python3 check_sheet.py a.png b.png ...
# 大きさ・形式・各コマの端40pxに明るい画素が無いか・コマごとの明るさ・最後のコマが暗いかを出す。
import sys
from PIL import Image
import numpy as np
ok = True
for f in sys.argv[1:]:
    im = Image.open(f); a = np.asarray(im.convert('L')).astype(float)
    good = im.size == (2048, 2048) and im.mode in ('RGB', 'L', 'P')
    lum, edge = [], []
    for k in range(16):
        r, c = divmod(k, 4); cell = a[r*512:(r+1)*512, c*512:(c+1)*512]
        lum.append(cell.mean())
        m = np.ones_like(cell, bool); m[40:-40, 40:-40] = False
        edge.append(float((cell[m] > 40).mean() * 100))
    peak = int(np.argmax(lum)) + 1
    last = lum[15] / max(max(lum), 1e-6)
    bg = float(np.percentile(a, 5))
    good &= max(edge) < 0.5 and last < 0.15 and bg < 8
    ok &= good
    print(f"{f}: {im.size[0]}x{im.size[1]} {im.mode} 背景{bg:.0f} 最も明るいコマ={peak} 最後のコマ/最大={last:.2f} 端の明るい画素(最大%)={max(edge):.2f} => {'PASS' if good else 'FAIL'}")
    print('  明るさ:', ' '.join(f'{v:.0f}' for v in lum))
print('SHEET_CHECK_PASSED=' + str(ok).lower())
