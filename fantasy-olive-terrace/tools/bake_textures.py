"""石灰台地のオリーブ並木：オリーブの樹皮と石灰岩を数式から焼く（外部素材なし）。 python3 tools/bake_textures.py
noise / dapple / clouds / rock / wood は「麦穂と風車の巡礼路」の同名素材と同じ（作り方はそちらの tools/bake_textures.py）。"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
rng = np.random.default_rng(1015)

def noise(n, beta=1.8, lo=1, hi=1e9, stretch=(1, 1)):
    f = np.fft.rfft2(rng.standard_normal((n, n)).astype(np.float32))
    ky = np.fft.fftfreq(n)[:, None] * n * stretch[0]; kx = np.fft.rfftfreq(n)[None] * n * stretch[1]
    k = np.hypot(ky, kx); k[0, 0] = 1
    a = np.where((k >= lo) & (k <= hi), k ** (-beta), 0); a[0, 0] = 0
    r = np.fft.irfft2(f * a, (n, n)); return ((r - r.mean()) / r.std()).astype(np.float32)
def hexc(s): return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
def save(name, a, q=82): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)
def normal(h, s):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.stack([-dx, dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a * (1 - t) + b * t

# ── オリーブの樹皮（横＝幹まわり1m、縦＝1m）：縄のようにうねる縦の筋と深い溝
n = 1024; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
wx = noise(n, 2.0, 1, 10) * 26 + noise(n, 1.8, 3, 30) * 9
def warp(a): return map_coordinates(a, [yy, (xx + wx) % n], order=1, mode='wrap')
a, b, c = warp(noise(n, 1.3, 5, 90, (7, 1))), warp(noise(n, 1.0, 16, 200, (9, 1))), noise(n, .8, 30, 300, (3, 1))
rid = 1 - np.abs(np.tanh(a * .9)); gro = ss(.62, .98, rid); fib = 1 - np.abs(np.tanh(b * .9))
big = noise(n, 1.8, 1, 8); crack = ss(1.5, 2.3, noise(n, 1.1, 8, 120, (1, 2.4))) * (1 - gro)
v = 1 + a * .05 + c * .05 - fib * .11; col = mix(hexc('#bba284'), hexc('#dccaab'), ss(-.8, 1.4, a * .6 + big * .7)[..., None]) * v[..., None]
col = mix(col, hexc('#a39a8e') * v[..., None], (ss(.3, 1.8, noise(n, 1.7, 1, 16)) * .5)[..., None]); col = mix(col, hexc('#c08f5c') * v[..., None], (ss(.6, 2, noise(n, 1.7, 2, 24)) * .4)[..., None])
col = mix(col, hexc('#6e5542') * (1 + c * .08)[..., None], (gro * .60)[..., None]); col *= (1 - .3 * crack)[..., None]
save('olive', col, 82); save('olive_n', normal(gaussian_filter(-gro * .016 - fib * .0035 - crack * .003 + c * .0004, 1.0, mode='wrap'), n / 2 * .8), 78)

# ── 石灰岩（1枚＝石畳や岩で2m、断崖で7m）：角ばった割れ、縦の染み、白い肌
G = 9; P = (np.stack(np.meshgrid(np.arange(G), np.arange(G)), -1).reshape(-1, 2) + rng.uniform(.05, .95, (G * G, 2))) / G
Q = np.concatenate([P + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); q = np.array([1.25, .8])
X = np.stack([xx / n + noise(n, 1.9, 2, 90) * .010, yy / n + noise(n, 1.9, 2, 90) * .010], -1).reshape(-1, 2) * q
d, i = cKDTree(Q * q).query(X, k=2, workers=-1); A, B = Q[i[:, 0]] * q, Q[i[:, 1]] * q
e = (np.sum((X - (A + B) / 2) * (A - B), -1) / np.linalg.norm(A - B, axis=-1)).reshape(n, n).astype(np.float32); idx = (i[:, 0] % len(P)).reshape(n, n)
t = rng.normal(0, 1, len(P))[idx]; gx, gy = rng.normal(0, 1, len(P))[idx], rng.normal(0, 1, len(P))[idx]
big, mid, fine = noise(n, 1.8, 1, 12), noise(n, 1.25, 6, 160), noise(n, .4, 70); st = noise(n, 1.5, 2, 90, (1.5, .25))
cr = np.exp(-(e / .0022) ** 2) * ss(-.3, .8, noise(n, 1.8, 2, 18)); pit = ss(1.6, 2.6, noise(n, .9, 20, 240))
col = hexc('#f0e8da') * (1 + gaussian_filter(t, 1.5, mode='wrap') * .022 + big * .02 + mid * .034 + fine * .016)[..., None]
col = mix(col, hexc('#e2c39a'), (ss(.4, 2, noise(n, 1.7, 2, 30)) * .42)[..., None]); col = mix(col, hexc('#bdb6c4'), (ss(.3, 1.9, st) * .50)[..., None])
col *= (1 - .22 * pit)[..., None]; col = mix(col, hexc('#93847c'), (cr * .55)[..., None]); col *= (1 + .05 * np.exp(-((e - .007) / .004) ** 2))[..., None]
ly = (yy / n - .5); lx = (xx / n - .5); h = t * .0040 + (np.sin(lx * 40 + gx * 6) * gx + np.sin(ly * 40 + gy * 6) * gy) * .0004 + mid * .0018 + fine * .0003 - pit * .003 - cr * .005
save('lime', col, 82); save('lime_n', normal(gaussian_filter(h, 1.1, mode='wrap'), n / 2 * .7), 78)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
