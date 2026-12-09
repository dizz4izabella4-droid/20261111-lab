# 指示書12のテクスチャ検査（Claude 用）。使い方：python3 check_tex.py a.png b.png ...
# 大きさ・形式・明るさ・つなぎ目（端どうしの差を、画像内部の隣り合う行・列の差と比べる）を出す。
import sys
from PIL import Image, ImageStat
import numpy as np
ok = True
for f in sys.argv[1:]:
    im = Image.open(f); mode = im.mode; a = np.asarray(im.convert('RGB')).astype(float)
    h, w, _ = a.shape
    inner = (np.abs(np.diff(a, axis=0)).mean() + np.abs(np.diff(a, axis=1)).mean()) / 2
    seam = (np.abs(a[0] - a[-1]).mean() + np.abs(a[:, 0] - a[:, -1]).mean()) / 2
    ratio = seam / max(inner, 1e-6)
    lum = a.mean() / 255 * 100
    q = [a[:h//2, :w//2].mean(), a[:h//2, w//2:].mean(), a[h//2:, :w//2].mean(), a[h//2:, w//2:].mean()]
    uneven = (max(q) - min(q)) / 255 * 100
    rb = (a[..., 2].mean() - a[..., 0].mean())
    good = (w, h) == (1024, 1024) and mode in ('RGB', 'P', 'L') and ratio < 1.6 and uneven < 6
    ok &= good
    print(f"{f}: {w}x{h} {mode} 明るさ{lum:.0f}% 片寄り{uneven:.1f}% 青み{rb:+.1f} 境目/内部={ratio:.2f} => {'PASS' if good else 'FAIL'}")
print('TEX_CHECK_PASSED=' + str(ok).lower())
