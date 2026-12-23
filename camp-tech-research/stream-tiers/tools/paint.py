# 地面の絵を焼く：python3 tools/paint.py → assets/near-tex-*.webp（2048角）と mid-tex-*.webp（256角）
# 模様は世界座標で決めるので、区画の境目でも絵がつながる。
import json, pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
H = pathlib.Path(__file__).resolve().parent; OUT = H.parent / 'assets'; P = json.loads((H / 'placement.json').read_text())
L, N = P['L'], P['N']; S = 2048; PX = S / L; CX = np.array(P['cx'], np.float32)
PAD = 64  # 境目をまたぐ物とぼかしのための余白(px)
def lattice(seed, period_m, x0, s0, w, h):
    # 世界座標の格子に乱数を置いて滑らかに拡大
    g = np.random.default_rng(seed).integers(0, 256, (900, 260), dtype=np.uint8)
    ys = (np.arange(h) / PX + s0) / period_m + 8; xs = (np.arange(w) / PX + x0) / period_m + 130
    ys %= 898; xs %= 258
    yi, xi = ys.astype(int), xs.astype(int); fy, fx = (ys - yi).astype(np.float32), (xs - xi).astype(np.float32)
    fy = fy * fy * (3 - 2 * fy); fx = fx * fx * (3 - 2 * fx); g = g.astype(np.float32) / 255
    a = g[yi][:, xi] * (1 - fx) + g[yi][:, xi + 1] * fx; b = g[yi + 1][:, xi] * (1 - fx) + g[yi + 1][:, xi + 1] * fx
    return a * (1 - fy)[:, None] + b * fy[:, None]
def one(i):
    W = S + 2 * PAD; x0 = -16 - PAD / PX; s0 = i * L - PAD / PX
    s = np.arange(W, dtype=np.float32) / PX + s0; x = np.arange(W, dtype=np.float32) / PX + x0
    c = np.interp(np.clip(s, 0, P['LEN']), np.arange(len(CX)) / 8, CX).astype(np.float32); d = np.abs(x[None] - c[:, None])
    n1 = lattice(1, 3.1, x0, s0, W, W); n2 = lattice(2, .7, x0, s0, W, W); n3 = lattice(3, .16, x0, s0, W, W); n4 = lattice(4, .05, x0, s0, W, W)
    au = np.clip((s - 130) / 170, 0, 1)[:, None, None]
    n = (n1 * .4 + n2 * .3 + n3 * .3)[..., None]
    A = np.array([54, 78, 28], np.float32) + n * np.array([54, 58, 26], np.float32); B = np.array([112, 76, 32], np.float32) + n * np.array([92, 56, 22], np.float32)
    grass = (A * (1 - au) + B * au) * (.74 + .5 * n4[..., None])
    dirt = np.array([134, 110, 78], np.float32) + (n - .5) * 62 + (n4[..., None] - .5) * 40
    rut = np.exp(-((d - .62) / .2) ** 2)[..., None]; dirt *= 1 - .16 * rut
    k = np.clip((1.75 + (n2 - .5) * .9 + (n3 - .5) * .5 - d) / .35, 0, 1)[..., None]
    im = Image.fromarray(np.clip(grass * (1 - k) + dirt * k, 0, 255).astype(np.uint8)); del grass, dirt, A, B
    dr = ImageDraw.Draw(im)
    for j in range(i - 1, i + 2):  # 小石と落ち葉（隣の区画の分も描く＝境目で切れない）
        if j < 0 or j >= N: continue
        r = np.random.default_rng(500 + j); m = 2600; ss = j * L + r.random(m) * L; off = r.normal(0, 1.5, m); cc = np.interp(ss, np.arange(len(CX)) / 8, CX)
        for a, b, q, t in zip(ss, cc + off, r.random(m), r.random(m)):
            y, xx = (a - s0) * PX, (b - x0) * PX
            if -9 < y < W + 9 and -9 < xx < W + 9:
                R = 1.2 + 3.6 * q ** 3; v = int(88 + 58 * t); dr.ellipse((xx - R + 1.5, y - R * .8 + 1.5, xx + R + 1.5, y + R * .8 + 1.5), fill=(62, 50, 36)); dr.ellipse((xx - R, y - R * .8, xx + R, y + R * .8), fill=(v, int(v * .95), int(v * .86)))
        m = int(1500 + 9000 * min(1, max(0, (j * L - 110) / 170))); ss = j * L + r.random(m) * L; xs = -16 + r.random(m) * 32; an = r.random(m) * 6.28; q = r.random(m); t = r.random(m)
        for a, b, e, u, w in zip(ss, xs, an, q, t):
            y, xx = (a - s0) * PX, (b - x0) * PX
            if -9 < y < W + 9 and -9 < xx < W + 9:
                R = 2.5 + 3.5 * u; dx, dy = np.cos(e) * R, np.sin(e) * R; col = (int(150 + 70 * w), int(62 + 80 * u), 26) if j > 3 else (int(96 + 50 * w), int(100 + 40 * u), 40)
                dr.polygon([(xx - dx, y - dy), (xx + dy * .45, y - dx * .45), (xx + dx, y + dy), (xx - dy * .45, y + dx * .45)], fill=col)
    sh = Image.new('L', (W // 4, W // 4), 0); sd = ImageDraw.Draw(sh)  # 木・岩・家の影を焼く
    for lst, amt in ((P['trees'], 120), (P['rocks'], 150), (P['boxes'], 150)):
        for a, b, r in lst:
            X, Y = (a + r * .35 - x0) * PX / 4, (b - r * .3 - s0) * PX / 4; r *= PX / 4
            if -r < Y < W / 4 + r: sd.ellipse((X - r, Y - r, X + r, Y + r), fill=amt)
    sh = sh.filter(ImageFilter.GaussianBlur(10)).resize((W, W), Image.BILINEAR)
    im = Image.composite(Image.eval(im, lambda v: int(v * .42)), im, sh).crop((PAD, PAD, PAD + S, PAD + S))
    im.save(OUT / f'near-tex-{i}.webp', quality=82, method=4); im.resize((256, 256), Image.BOX).save(OUT / f'mid-tex-{i}.webp', quality=88)
    return i
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex: print(list(ex.map(one, range(N))))
