"""葡萄畑の段丘と小さなワイン農園：石畳の素材を数式から焼く（外部素材なし）。 python3 tools/bake_textures.py
ほかの素材（bark・clouds・dapple・noise・rock・rubble・wood）は「麦穂と風車の巡礼路」と同じもの。"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
rng = np.random.default_rng(1223)

def noise(n, beta, lo, hi):
    f = np.fft.rfft2(rng.standard_normal((n, n)))
    k = np.hypot(np.fft.fftfreq(n)[:, None] * n, np.fft.rfftfreq(n)[None] * n); k[0, 0] = 1
    a = np.where((k >= lo) & (k <= hi), k ** (-beta), 0); a[0, 0] = 0
    r = np.fft.irfft2(f * a, (n, n)); return (r - r.mean()) / r.std()
def hexc(s): return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a * (1 - t) + b * t
def save(name, a, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)

# ── 石畳 5m：大小の平たい石、土と草の目地
n, M = 1024, 5.0
P = []
for r, count in ((.62, 34), (.40, 60), (.25, 60)):   # 大きい石から順に、すき間へ小さい石
    for _ in range(count * 60):
        p = rng.uniform(0, M, 2)
        if all(np.hypot(*((p - q + M / 2) % M - M / 2)) > (r + s) / 2 for q, s in P): P.append((p, r)); count -= 1
        if count <= 0: break
pts = np.array([p for p, _ in P]); rad = np.array([r for _, r in P])
y, x = np.mgrid[0:n, 0:n] / n * M; x = (x + noise(n, 1.8, 2, 60) * .028) % M; y = (y + noise(n, 1.8, 2, 60) * .028) % M
A = np.concatenate([pts + [i * M, j * M] for i in (-1, 0, 1) for j in (-1, 0, 1)]); q = np.stack([x, y], -1).reshape(-1, 2)
d, i = cKDTree(A).query(q, k=2, workers=-1); a, b = A[i[:, 0]], A[i[:, 1]]
e = (np.sum((q - (a + b) / 2) * (a - b), -1) / np.linalg.norm(a - b, axis=-1)).reshape(n, n); idx = (i[:, 0] % len(pts)).reshape(n, n)
big, mid, fine = noise(n, 1.8, 1, 12), noise(n, 1.2, 6, 160), noise(n, .5, 60, 400)
t = rng.normal(0, 1, len(pts))[idx]; warm = (rng.uniform(0, 1, len(pts)) < .35)[idx][..., None]
stone = mix(hexc('#e9d5b8'), hexc('#e3c7a2'), warm) * (1 + t * .035 + big * .02 + mid * .045 + fine * .018)[..., None]
cool = (rng.uniform(0, 1, len(pts)) < .22)[idx][..., None]; stone = mix(stone, hexc('#d3c2b2') * (1 + mid * .05)[..., None], cool * .55)
earth = hexc('#c4a47c') * (1 + mid * .08 + fine * .05)[..., None]; green = ss(.1, 1.1, noise(n, 1.6, 2, 60))[..., None]
earth = mix(earth, hexc('#9a9c58') * (1 + fine * .12)[..., None], green * .5)
dust = ss(-.2, 1.5, noise(n, 1.7, 2, 40)); k = ss(.006, .034 + .05 * dust, e + mid * .007 + fine * .002); col = mix(earth, stone, k[..., None] * (1 - .35 * dust)[..., None])
col *= (1 - .16 * (1 - dust) * np.exp(-((e - .014) / .012) ** 2))[..., None]
crack = np.exp(-(np.abs(noise(n, 1.7, 2, 40)) / .012) ** 2) * ss(.6, 1.6, noise(n, 1.8, 1, 8)) * k; col *= (1 - .2 * crack)[..., None]
save('pave', col, 82)
h = k * .016 + np.sqrt(np.clip(e / .2, 0, 1)) * .010 * k + (t * .003 + mid * .0018) * k + fine * .0004 - crack * .003
h = gaussian_filter(h, 1.1, mode='wrap'); s = n / M / 2
dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
v = np.stack([-dx, dy, np.ones_like(h)], -1); save('pave_n', v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5, 80)
