"""海風の松原と白い砂浜：松の樹皮と砂を数式から焼く（外部素材なし）。 python3 tools/bake_textures.py
noise / dapple / clouds / rock / wood は「麦穂と風車の巡礼路」の同名素材と同じ（作り方はそちらの tools/bake_textures.py）。"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
rng = np.random.default_rng(1013)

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

# ── 松の樹皮（横＝幹まわり1m、縦＝1m）：縦に長い厚い板がひび割れ、板の面は薄片が重なる
n = 1024; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n
gx, gy = 15, 5; P = []
for i in range(gx):
    for j in range(gy): P.append([(i + .5 + rng.uniform(-.34, .34)) / gx, (j + .5 * (i % 2) + .5 + rng.uniform(-.38, .38)) / gy])
P = np.array(P) % 1; Q = np.concatenate([P + [a, b] for a in (-1, 0, 1) for b in (-1, 0, 1)]); sq = np.array([1, .26])
X = np.stack([xx + noise(n, 1.7, 2, 80, (1, 1)) * .010, yy + noise(n, 1.7, 2, 80) * .014], -1).reshape(-1, 2) * sq
d, i = cKDTree(Q * sq).query(X, k=2, workers=-1); a, b = Q[i[:, 0]] * sq, Q[i[:, 1]] * sq
e = (np.sum((X - (a + b) / 2) * (a - b), -1) / np.linalg.norm(a - b, axis=-1)).reshape(n, n).astype(np.float32); idx = (i[:, 0] % len(P)).reshape(n, n)
mid, fine, big, grain = noise(n, 1.2, 6, 160), noise(n, .6, 40), noise(n, 1.8, 1, 10), noise(n, 1.1, 5, 300, (5, 1))
t = rng.normal(0, 1, len(P))[idx]; plate = ss(-.001, .0085, e + mid * .0018 + fine * .0008)
flake = np.floor((noise(n, 1.6, 2, 40, (1, 1.6)) * .5 + e * 60) * 1.6) # 板の上の薄片の段
fl = (np.sin(flake * 12.9898) * 43758.5453) % 1; fe = np.abs(np.roll(flake, 1, 0) - flake) + np.abs(np.roll(flake, 1, 1) - flake); fe = np.clip(gaussian_filter(fe, .8), 0, 1)
col = mix(hexc('#a98672'), hexc('#c9a78f'), ss(-1.2, 1.2, t + big * .5)[..., None]); col = mix(col, hexc('#c08a68'), (ss(.55, 1, fl) * .45)[..., None]); col = mix(col, hexc('#a39a98'), (ss(.5, 1.8, noise(n, 1.6, 2, 30)) * .4)[..., None])
col = col * (1 + grain * .055 + mid * .04 + fine * .03 - fe * .18)[..., None]
col = mix(hexc('#5e4337') * (1 + mid * .1)[..., None], col, plate[..., None]); col *= (1 - .22 * np.exp(-((e - .008) / .005) ** 2))[..., None]
save('pine', col, 82); save('pine_n', normal(gaussian_filter(plate * .012 + fl * .0016 * plate + grain * .0008 + np.minimum(e, .05) * .10, 1.0, mode='wrap'), n / 1.0 / 2 * .75), 78)

# ── 白い砂 4m：風紋、踏まれてできた浅いくぼみ、細かな粒
n, M = 1024, 4.0; yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n
big, mid, fine = noise(n, 1.9, 1, 12), noise(n, 1.3, 5, 90), noise(n, .25, 80)
w = noise(n, 1.9, 1, 14); rip = np.sin(2 * np.pi * (yy * 26 + xx * 3) + w * 2.4) * ss(-.3, 1.2, noise(n, 1.8, 1, 9))
h = big * .010 + mid * .0030 + rip * .0028 + fine * .0002
pits = np.zeros((n, n), np.float32)
for _ in range(150):
    cx, cy, th, L = rng.uniform(0, 1), rng.uniform(0, 1), rng.uniform(0, np.pi), rng.uniform(.018, .034); dx = (xx - cx + .5) % 1 - .5; dy = (yy - cy + .5) % 1 - .5
    u, v = (dx * np.cos(th) + dy * np.sin(th)) / L, (-dx * np.sin(th) + dy * np.cos(th)) / (L * .5); r = np.sqrt(u * u + v * v)
    k = rng.uniform(.4, 1); pits += k * (-np.exp(-(r / .75) ** 2) + .38 * np.exp(-((r - 1.25) / .3) ** 2))
h = h + pits * .011
col = hexc('#f1dfc8') * (1 + big * .012 + mid * .022 + fine * .028)[..., None]; col = mix(col, hexc('#e3c5a6'), (ss(.2, 2, noise(n, 1.7, 2, 40)) * .35)[..., None])
lit = gaussian_filter(h, 1.2, mode='wrap'); sl = (np.roll(lit, -2, 1) - np.roll(lit, 2, 1)) * n / M / 4; col = col * (1 + np.clip(sl * .9, -.12, .10))[..., None]
col *= (1 - .10 * ss(.1, 1, -pits))[..., None]; spk = noise(n, .1, 150) > 2.7; col = np.where(spk[..., None], col * .80, col)
save('sand', col, 84); save('sand_n', normal(gaussian_filter(h, 1.3, mode='wrap'), n / M / 2), 80)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
