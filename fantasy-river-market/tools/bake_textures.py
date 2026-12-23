"""広い浅瀬の河畔市場と船着き場：石畳・切り石の壁・青いスレートを数式から焼く（外部素材なし）。 python3 tools/bake_textures.py
ほかの素材（bark・clouds・dapple・noise・rock・wood）は「麦穂と風車の巡礼路」と同じもの。"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
rng = np.random.default_rng(1616)

def noise(n, beta, lo, hi):
    f = np.fft.rfft2(rng.standard_normal((n, n)))
    k = np.hypot(np.fft.fftfreq(n)[:, None] * n, np.fft.rfftfreq(n)[None] * n); k[0, 0] = 1
    a = np.where((k >= lo) & (k <= hi), k ** (-beta), 0); a[0, 0] = 0
    r = np.fft.irfft2(f * a, (n, n)); return (r - r.mean()) / r.std()
def hexc(s): return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a * (1 - t) + b * t
def save(name, a, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)
def split(total, lo, hi):  # 合計がtotalになる不ぞろいな幅の列
    w = []
    while sum(w) < total: w.append(rng.uniform(lo, hi))
    w = np.array(w); return np.concatenate([[0], np.cumsum(w * total / w.sum())])
def courses(n, M, rows, wid, warp, corner):  # 段ごとに幅の違う石。縁までの距離と石の番号
    y, x = np.mgrid[0:n, 0:n] / n * M; x = x + noise(n, 1.7, 2, 50) * warp; y = (y + noise(n, 1.7, 2, 50) * warp) % M
    R = split(M, *rows); r = np.clip(np.searchsorted(R, y, 'right') - 1, 0, len(R) - 2); e = np.zeros((n, n)); idx = np.zeros((n, n), int); base = 0
    for i in range(len(R) - 1):
        m = r == i; W = split(M, *wid); X = (x[m] + rng.uniform(0, M)) % M; j = np.clip(np.searchsorted(W, X, 'right') - 1, 0, len(W) - 2)
        dx = np.minimum(X - W[j], W[j + 1] - X); dy = np.minimum(y[m] - R[i], R[i + 1] - y[m]); a, b = np.maximum(corner - dx, 0), np.maximum(corner - dy, 0)
        e[m] = np.where((a > 0) & (b > 0), corner - np.hypot(a, b), np.minimum(dx, dy)); idx[m] = base + j; base += len(W)
    return e, idx, base
def normal(name, h, n, M, blur=1.0, q=80):
    h = gaussian_filter(h, blur, mode='wrap'); s = n / M / 2
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    v = np.stack([-dx, dy, np.ones_like(h)], -1); save(name, v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5, q)

# ── 石畳 4m：横に並ぶ平たい石、目地に土と草
n, M = 1024, 4.0
e, idx, c = courses(n, M, (.27, .40), (.34, .72), .012, .05)
mid, fine, big = noise(n, 1.2, 6, 160), noise(n, .5, 60, 400), noise(n, 1.8, 1, 10)
t = rng.normal(0, 1, c)[idx]; u = rng.uniform(0, 1, c)[idx][..., None]
stone = np.where(u < .34, hexc('#d9c6ae'), np.where(u < .62, hexc('#cdbba8'), np.where(u < .84, hexc('#c2b3a6'), hexc('#dfd0ba')))) * (1 + t * .035 + mid * .045 + fine * .02 + big * .02)[..., None]
earth = hexc('#a08a6e') * (1 + mid * .08 + fine * .05)[..., None]; green = ss(.3, 1.2, noise(n, 1.6, 2, 40))[..., None]
earth = mix(earth, hexc('#8a9650') * (1 + fine * .14)[..., None], green * .75)
k = ss(.005, .018 + .02 * green[..., 0], e + mid * .004 + fine * .0015); col = mix(earth, stone, k[..., None])
col *= (1 - .20 * np.exp(-((e - .012) / .012) ** 2))[..., None]; col *= (1 + .06 * ss(.02, .05, e) * ss(.10, .05, e))[..., None]
save('pave', col, 82)
normal('pave_n', k * .014 + np.sqrt(np.clip(e / .12, 0, 1)) * .010 * k + (t * .003 + mid * .0018) * k + fine * .0004, n, M)

# ── 切り石の壁 4m：段のそろった白い石灰岩
e, idx, c = courses(n, M, (.30, .46), (.42, .98), .005, .022)
mid, fine, big = noise(n, 1.2, 6, 160), noise(n, .5, 60, 400), noise(n, 1.8, 1, 10)
t = rng.normal(0, 1, c)[idx]; u = rng.uniform(0, 1, c)[idx][..., None]
stone = np.where(u < .5, hexc('#f1e7d5'), np.where(u < .72, hexc('#ebdcc3'), np.where(u < .88, hexc('#e2d8cb'), hexc('#e9d2b2')))) * (1 + t * .022 + mid * .03 + fine * .014 + big * .018)[..., None]
pit = ss(1.5, 2.4, noise(n, .9, 20, 200)); stone *= (1 - .16 * pit)[..., None]
k = ss(.003, .010, e + mid * .002); col = mix(hexc('#cbb798') * (1 + mid * .04)[..., None], stone, k[..., None]); col *= (1 - .10 * np.exp(-((e - .008) / .010) ** 2))[..., None]
save('ashlar', col, 82)
normal('ashlar_n', k * .007 + np.sqrt(np.clip(e / .05, 0, 1)) * .004 * k + (t * .0015 + mid * .0011) * k - pit * .002 + fine * .0002, n, M)

# ── 青いスレート 2.4m：下端が重なる薄い石板
n, M = 512, 2.4; rows = 8; H = M / rows
y, x = np.mgrid[0:n, 0:n] / n * M; wob = noise(n, 1.7, 2, 30); mid, fine = noise(n, 1.3, 4, 120), noise(n, .5, 40, 200)
yy = (y + wob * .004) % M; r = np.minimum((yy / H).astype(int), rows - 1); f = yy / H - r; col = np.zeros((n, n, 3)); h = np.zeros((n, n)); C = [hexc(s) for s in ('#6f86b4', '#5f78a8', '#7f93ba', '#566d9c', '#8a9abc')]
for i in range(rows):
    m = r == i; W = split(M, .20, .36); X = (x[m] + i * .13) % M; j = np.clip(np.searchsorted(W, X, 'right') - 1, 0, len(W) - 2); d = np.minimum(X - W[j], W[j + 1] - X); tn = rng.uniform(.88, 1.10, len(W))[j]; ci = rng.integers(0, 5, len(W))[j]
    g = ss(.002, .010, d); sh = 1 - .42 * ss(.16, .0, f[m]); col[m] = np.array(C)[ci] * (tn * sh * (.55 + .45 * g) * (1 + mid[m] * .05 + fine[m] * .025))[:, None]; h[m] = f[m] * .020 + g * .006 + tn * .008
save('slate', col, 84); normal('slate_n', h, n, M, .8)
