"""絵の用意：python3 tools/paint.py 麦穂の assets フォルダ → build/raw
既存の自作の絵（麦穂と風車の巡礼路）はそのままの中身で写し（ハッシュが変わらない）、落ち葉の道と苔の濃い岩（v2用）だけ新しく描く。"""
import os, shutil, sys
import numpy as np
from PIL import Image, ImageDraw
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build', 'raw'); os.makedirs(out, exist_ok=True)
for n in 'bark bark_n rock rock_n dirt dirt_n wood rubble shingle'.split(): shutil.copy(f'{src}/{n}.webp', f'{out}/tex-{n}.webp')
rng = np.random.default_rng(77); S = 1024
im = Image.open(f'{src}/dirt.webp').convert('RGB').point(lambda v: int(v * .62)); d = ImageDraw.Draw(im)
pal = [(176, 92, 34), (200, 128, 44), (146, 66, 30), (120, 80, 44), (206, 152, 70), (98, 58, 36)]
for i in range(5200):
    x, y = rng.uniform(0, S, 2); a = rng.uniform(0, 6.283); l = rng.uniform(9, 19); w = l * rng.uniform(.3, .46); c = np.array(pal[rng.integers(6)]) * rng.uniform(.55, 1.05) * (.7 + .3 * i / 5200)
    P = [(l, 0), (l * .3, w), (-l * .6, w * .7), (-l, 0), (-l * .6, -w * .7), (l * .3, -w)]; q = [(np.cos(a) * u - np.sin(a) * v, np.sin(a) * u + np.cos(a) * v) for u, v in P]
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            if -20 < x + ox < S + 20 and -20 < y + oy < S + 20:
                d.polygon([(x + ox + u + 2, y + oy + v + 3) for u, v in q], fill=(38, 26, 18)); d.polygon([(x + ox + u, y + oy + v) for u, v in q], fill=tuple(int(k) for k in c)); d.line([(x + ox + q[3][0], y + oy + q[3][1]), (x + ox + q[0][0], y + oy + q[0][1])], fill=tuple(int(k * .75) for k in c))
im.save(f'{out}/tex-litter.webp', quality=82, method=6)
r = np.asarray(Image.open(f'{src}/rock.webp').convert('RGB'), np.float32) / 255; f = np.fft.rfft2(rng.standard_normal((S, S))); k = np.hypot(np.fft.fftfreq(S)[:, None] * S, np.fft.rfftfreq(S)[None] * S); k[0, 0] = 1
n = np.fft.irfft2(f * np.where((k > 2) & (k < 200), k ** -1.4, 0), (S, S)); n = (n - n.mean()) / n.std(); t = np.clip((n - .1) / .7, 0, 1)[..., None] * .8
Image.fromarray((np.clip(r * (1 - t) + t * np.array([.40, .47, .20]) * (.7 + r.mean(-1, keepdims=True) * .5), 0, 1) * 255).astype(np.uint8)).save(f'{out}/tex-rock-v2.webp', quality=82, method=6)
