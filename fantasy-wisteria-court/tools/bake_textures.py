"""藤花の白石中庭：素材をすべて数式から焼く（外部素材なし）。 python3 tools/bake_textures.py"""
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1123)

def noise(n, beta=1.8, lo=1, hi=1e9, stretch=(1, 1)):
    """継ぎ目のない 1/f ノイズ（平均0・標準偏差1）"""
    f = np.fft.rfft2(rng.standard_normal((n, n)).astype(np.float32))
    ky = np.fft.fftfreq(n)[:, None] * n * stretch[0]
    kx = np.fft.rfftfreq(n)[None] * n * stretch[1]
    k = np.hypot(ky, kx); k[0, 0] = 1
    a = np.where((k >= lo) & (k <= hi), k ** (-beta), 0); a[0, 0] = 0
    r = np.fft.irfft2(f * a, (n, n)); return ((r - r.mean()) / r.std()).astype(np.float32)

def hexc(s): return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
def save(name, a, q=86):
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)
def normal(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5

def blocks(n, metres, rows, wmin, wmax, gap, wob, rnd):
    """段積みの目地。戻り値：石の番号・縁までの距離(m)・石の中の座標"""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n * metres
    wx, wy = noise(n, 2.2, 2, 60) * wob, noise(n, 2.2, 2, 60) * wob
    x = (x + wx) % metres; y = (y + wy) % metres
    ed = np.concatenate([[0], np.cumsum(rows)]); ed = ed / ed[-1] * metres
    idx = np.zeros((n, n), np.int32); dist = np.zeros((n, n), np.float32); c = 0
    r = np.clip(np.searchsorted(ed, y, 'right') - 1, 0, len(rows) - 1)
    dy = np.minimum(y - ed[r], ed[r + 1] - y)
    for i in range(len(rows)):
        w = []
        while sum(w) < metres - wmin: w.append(rnd.uniform(wmin, wmax))
        e = np.concatenate([[0], np.cumsum(w)]); e = e / e[-1] * metres
        off = rnd.uniform(0, metres); m = r == i
        xx = (x[m] + off) % metres
        j = np.clip(np.searchsorted(e, xx, 'right') - 1, 0, len(w) - 1)
        idx[m] = c + j; dist[m] = np.minimum(np.minimum(xx - e[j], e[j + 1] - xx), dy[m]); c += len(w)
    return idx, dist - gap / 2, c

def stone(name, n, metres, rows, wmin, wmax, gap, wob, base, spread, mortar, depth, q):
    idx, d, c = blocks(n, metres, rows, wmin, wmax, gap, wob, rng)
    tone = rng.normal(0, 1, c)[idx]; hue = rng.normal(0, 1, c)[idx]
    big, mid, fine = noise(n, 1.6, 1, 30), noise(n, 1.2, 6, 200), noise(n, .5, 60)
    v = 1 + tone * spread + big * .028 + mid * .032 + fine * .014
    col = hexc(base) * v[..., None]
    col *= 1 + hue[..., None] * np.array([.012, 0, -.028])
    # 筆でなでたような暖色と灰紫のむら
    warm = np.clip(noise(n, 1.7, 2, 50) - .5, 0, 2)[..., None]
    col = col * (1 - warm * .10) + hexc('#dcb27a') * warm * .10
    cool = np.clip(noise(n, 1.7, 2, 40) - .8, 0, 2)[..., None]
    col = col * (1 - cool * .09) + hexc('#a79fb0') * cool * .09
    # 小さな欠け・気孔
    pit = np.clip(noise(n, .8, 30, 260) - 2.45, 0, 1)
    col *= (1 - pit * .22)[..., None]
    edge = np.clip(d / .022, 0, 1); rim = np.exp(-((d - .016) / .009) ** 2)
    col *= (1 - .10 * (1 - edge) + .055 * rim)[..., None]
    m = np.clip(d / .004 + .5, 0, 1)[..., None]
    col = col * m + hexc(mortar) * (1 + mid[..., None] * .06) * (1 - m)
    save(name, col, q)
    h = np.clip(d, 0, .02) / .02
    h = np.sqrt(h) * depth + mid * .0012 + big * .001 - pit * .006 + rng.normal(0, .0025, c)[idx] * m[..., 0]
    save(name + '_n', normal(gaussian_filter(h, .8, mode='wrap'), n / metres / 2), q)

stone('ashlar', 1024, 4, rng.uniform(.27, .37, 13), .34, .78, .008, .005, '#f3e6d3', .028, '#d3bfa3', .008, 84)
stone('flag', 2048, 7.2, rng.uniform(.5, .86, 11), .55, 1.35, .013, .007, '#f0e2d2', .034, '#b9a48f', .007, 82)

# 面取りした役物・柱に使う一枚石
n = 512
v = 1 + noise(n, 1.5, 1, 20) * .035 + noise(n, 1.1, 8, 120) * .03 + noise(n, .4, 60) * .012
c = hexc('#f3e5d0') * v[..., None]
w = np.clip(noise(n, 1.7, 2, 30) - .4, 0, 2)[..., None]; c = c * (1 - .13 * w) + hexc('#d3a671') * .13 * w
pit = np.clip(noise(n, .8, 25, 200) - 2.0, 0, 1); c *= (1 - .18 * pit)[..., None]
save('trim', c); save('trim_n', normal(noise(n, 1.3, 4, 160) * .0014 - pit * .005, n / 2 / 2))

# 天然スレート：下の段ほど厚みの影が出る
n = 1024; M = 3.0; R = 15
y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n
yy = y * R + noise(n, 2, 3, 80) * .018; row = np.floor(yy).astype(int) % R; fy = yy % 1
W = 13; off = rng.uniform(0, 1, R)[row]; xx = x * W + off + noise(n, 2, 3, 80) * .02
ci = np.floor(xx).astype(int) % W; fx = xx % 1
t = rng.normal(0, 1, (R, W)); hu = rng.normal(0, 1, (R, W)); ti = t[row, ci]
low = rng.uniform(-.05, .05, (R, W))[row, ci]
c = hexc('#7590ba') * (1 + ti * .085 + noise(n, 1.4, 3, 120, (1, 3)) * .05)[..., None]
c = c * (1 + hu[row, ci][..., None] * np.array([.05, .012, -.02]))
gap = np.minimum(fx, 1 - fx)
c *= (1 - .45 * np.exp(-(gap / .022) ** 2))[..., None]
c *= (1 - .52 * np.exp(-(fy / (.10 + low * .5)) ** 2) + .20 * np.exp(-((fy - .93) / .05) ** 2))[..., None]
save('slate', c, 84)
h = fy * .016 - .008 * np.exp(-(gap / .02) ** 2) + ti * .0015 + noise(n, 1.4, 6, 120) * .0006
save('slate_n', normal(gaussian_filter(h, .8, mode='wrap'), n / M / 2), 84)

# 木目（縦方向＝繊維）。色は材質側でつける
n = 512
g = noise(n, 1.1, 4, 240, (9, 1)); g2 = noise(n, 1.6, 2, 60, (7, 1))
v = .88 + g * .07 + g2 * .075; v -= np.clip(noise(n, 1.0, 10, 200, (12, 1)) - 1.4, 0, 1) * .3
c = np.stack([v * 1.02, v, v * .97], -1); save('wood', c)
save('wood_n', normal(g * .0022 + g2 * .001, n / 2))

# 葉かげ：重なる葉の「高さ」。しきい値を変えると木もれ日の密度が変わる
n = 1024; S = 2; im = Image.new('L', (n * S, n * S), 0); d = ImageDraw.Draw(im)
N = 2600
for i in range(N):
    h = int(255 * (i + 1) / N); cx, cy = rng.uniform(0, n * S, 2); a = rng.uniform(0, 6.283)
    for k in range(rng.integers(2, 6)):
        b = a + rng.normal(0, .9); L = rng.uniform(26, 58) * S; w = L * rng.uniform(.2, .3)
        px, py = cx + rng.normal(0, 20 * S), cy + rng.normal(0, 20 * S)
        u = np.linspace(0, 1, 9); prof = np.sin(np.pi * u ** .8) * w
        ax = np.r_[u * L, u[::-1] * L]; ay = np.r_[prof, -prof[::-1]]
        X = px + ax * np.cos(b) - ay * np.sin(b); Y = py + ax * np.sin(b) + ay * np.cos(b)
        for ox in (-n * S, 0, n * S):
            for oy in (-n * S, 0, n * S):
                if X.max() + ox < 0 or X.min() + ox > n * S or Y.max() + oy < 0 or Y.min() + oy > n * S: continue
                d.polygon(list(zip(X + ox, Y + oy)), fill=h)
a = np.asarray(im.resize((n, n), Image.BOX), np.float32) / 255
# 一様分布へ（しきい値＝影の割合になる）
o = np.argsort(np.argsort((a + rng.uniform(0, 1e-4, a.shape)).ravel())).reshape(a.shape) / a.size
save('dapple', gaussian_filter(o, 3.2, mode='wrap'), 90)

# 雲：平たい底と丸い頭。4種を1枚に
W, H = 1024, 512; atlas = np.zeros((H, W, 4), np.float32)
for k in range(4):
    w, h = W // 2, H // 2; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    den = np.zeros((h, w), np.float32); lit = np.zeros((h, w), np.float32)
    for i in range(150):
        u = rng.normal(0, .36); u = np.clip(u, -.86, .86); r = rng.uniform(9, 34) * (1 - abs(u) * .75)
        cx = w / 2 + u * w * .5; cy = h * .70 - r * .5 - rng.uniform(0, 1) ** 1.6 * 82 * (1 - abs(u)) ** 1.2
        q = np.clip(1 - ((xx - cx) ** 2 + ((yy - cy) * 1.15) ** 2) / r ** 2, 0, 1)
        shade = np.clip(.72 + (cy - yy) / r * .30 + (xx - cx) / r * .12, 0, 1.0)
        lit = np.where(q > 0, lit * (1 - np.sqrt(q)) + shade * np.sqrt(q), lit); den = np.maximum(den, np.sqrt(q))
    nn = noise(512, 1.5, 4, 120)[:h, :w]
    al = np.clip(den * 1.25 + nn * .16 - .28, 0, 1); al *= np.clip((h * .74 - yy) / 26 + nn * .1, 0, 1)
    al = gaussian_filter(al, 2.6); al *= np.clip(np.minimum(np.minimum(xx, w - xx), np.minimum(yy, h - yy)) / 14, 0, 1)
    lit = gaussian_filter(lit + nn * .05, 5.0)[..., None]
    col = hexc('#b9cdec') * (1 - lit) + hexc('#ffffff') * lit
    Y, X = (k // 2) * h, (k % 2) * w; atlas[Y:Y + h, X:X + w] = np.dstack([col, al])
save('clouds', atlas, 88)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
