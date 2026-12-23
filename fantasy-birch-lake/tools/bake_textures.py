"""白樺の湖畔と古い石橋：白樺の樹皮と、岸・湖底の小石を数式から焼く（外部素材なし）。 python3 tools/bake_textures.py
noise / dapple / clouds / dirt / rock / wood は「麦穂と風車の巡礼路」の同名素材と同じ（作り方はそちらの tools/bake_textures.py）。"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
rng = np.random.default_rng(1223)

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

# ── 白樺の樹皮（横＝幹まわり、縦＝1.4m）：乳白の地、横に走る皮目、めくれ、枝跡の黒い眼
n = 1024
band, fine, big = noise(n, 1.3, 3, 200, (1, 7)), noise(n, .7, 30, 400, (1, 3)), noise(n, 1.8, 1, 10)
col = hexc('#f4efe6') * (1 + band * .022 + fine * .012 + big * .02)[..., None]
col = mix(col, hexc('#ecd3bd'), (ss(.5, 2.0, noise(n, 1.6, 1, 30, (1, 4))) * .55)[..., None])   # 桃色がかった若い皮
col = mix(col, hexc('#cfd0d2'), (ss(.6, 2.0, noise(n, 1.6, 1, 24, (1, 3))) * .55)[..., None])
yy, xx = np.mgrid[0:n, 0:n].astype(np.float32); ink = np.zeros((n, n), np.float32); wob = noise(n, 1.4, 4, 120) * 2.2
def dash(cx, cy, w, h, a):
    dx = (xx - cx + n / 2) % n - n / 2; dy = (yy - cy + wob + n / 2) % n - n / 2
    m = np.abs(dx) < w; m &= np.abs(dy) < h * 3
    v = np.where(m, np.clip(1 - np.abs(dx) / w, 0, 1) ** .5 - np.abs(dy) / h, -1); np.maximum(ink, ss(0, .5, v) * a, out=ink)
for _ in range(210): dash(rng.uniform(0, n), rng.uniform(0, n), rng.uniform(14, 70), rng.uniform(1.6, 4.2), rng.uniform(.35, .85))
for _ in range(26): dash(rng.uniform(0, n), rng.uniform(0, n), rng.uniform(70, 190), rng.uniform(3, 8), rng.uniform(.6, .95))
for _ in range(8):   # 枝跡
    cx, cy = rng.uniform(0, n, 2); dash(cx, cy, rng.uniform(48, 84), rng.uniform(15, 26), 1); dash(cx, cy - 26, rng.uniform(80, 130), 6, .8)
ink = np.clip(ink * (1 + fine * .16), 0, 1); col = mix(col, hexc('#3b3431') * (1 + fine * .10)[..., None], ink[..., None] * .92)
peel = ss(.75, 1.0, np.sin((yy / n * 9 + noise(n, 1.8, 1, 16, (1, 3)) * .5) * 2 * np.pi)) * ss(0, 1.2, noise(n, 1.6, 2, 20, (1, 4))); col *= (1 - .10 * peel)[..., None]
save('birch', col, 84); save('birch_n', normal(gaussian_filter(-ink * .006 + band * .0012 + peel * .003, 1.0, mode='wrap'), n / 1.4 / 2), 80)

# ── 小石 2.4m：丸い石が大小まざる
n, M = 1024, 2.4
def cells(g, seed_j, sq=1):
    j = (np.stack(np.meshgrid(np.arange(g), np.arange(g)), -1).reshape(-1, 2) + .5 + rng.uniform(-seed_j, seed_j, (g * g, 2))) / g * M
    P = np.concatenate([j + [a * M, b * M] for a in (-1, 0, 1) for b in (-1, 0, 1)]); w = np.stack([noise(n, 1.9, 2, 70), noise(n, 1.9, 2, 70)], -1) * .008
    X = (np.stack([xx, yy], -1) / n * M + w).reshape(-1, 2); d, i = cKDTree(P).query(X, k=2, workers=-1); a, b = P[i[:, 0]], P[i[:, 1]]
    e = np.sum((X - (a + b) / 2) * (a - b), -1) / np.linalg.norm(a - b, axis=-1); r = M / g * .5
    return (i[:, 0] % (g * g)).reshape(n, n), np.minimum(e, r * 1.15 - d[:, 0]).reshape(n, n).astype(np.float32), r
PAL = np.array([hexc(c) for c in ('#d9d3c6', '#c9beaa', '#aab0b2', '#e6e0d2', '#b9a58c', '#8f9aa0', '#d2b896', '#c4c6c0', '#efe9dc', '#a59a8c')])
mid, fine = noise(n, 1.2, 6, 160), noise(n, .5, 60)
col = hexc('#b5a78f') * (1 + mid * .06 + fine * .05)[..., None]; h = mid * .001 + fine * .0004
for g, cov, up in ((58, .95, .006), (26, .62, .015), (13, .34, .030)):
    idx, e, r = cells(g, .40); on = (rng.uniform(0, 1, g * g) < cov)[idx]; a = ss(.0, r * .22, e) * on; t = rng.normal(0, 1, g * g)[idx]
    c = PAL[rng.integers(0, len(PAL), g * g)][idx] * (1 + t * .05 + mid * .035 + fine * .02)[..., None]
    sh = np.exp(-(np.clip(-e, 0, 1) / (r * .28)) ** 2) * gaussian_filter(on.astype(np.float32), 3, mode='wrap'); col *= (1 - .30 * sh * (1 - a))[..., None]
    dome = np.sqrt(np.clip(e / r, 0, 1)); c = c * (.80 + .26 * dome)[..., None]; col = mix(col, c, a[..., None]); h = np.where(a > .5, up * dome + h * .3, h)
save('pebble', col, 80); save('pebble_n', normal(gaussian_filter(h, 1.1, mode='wrap'), n / M / 2 * .8), 78)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
