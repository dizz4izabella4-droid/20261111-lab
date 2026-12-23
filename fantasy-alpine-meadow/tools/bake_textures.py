"""（「麦穂と風車の巡礼路」の写し。「高山の花野と放牧小屋」は同じ素材を使う）
麦穂と風車の巡礼路：素材をすべて数式から焼く（外部素材なし）。 python3 tools/bake_textures.py
wood / wood_n / dapple は「藤花の白石中庭」で同じ作り方で焼いたものを流用（このスクリプトでは作らない）。"""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
rng = np.random.default_rng(2224)

def noise(n, beta=1.8, lo=1, hi=1e9, stretch=(1, 1)):
    f = np.fft.rfft2(rng.standard_normal((n, n)).astype(np.float32))
    ky = np.fft.fftfreq(n)[:, None] * n * stretch[0]; kx = np.fft.rfftfreq(n)[None] * n * stretch[1]
    k = np.hypot(ky, kx); k[0, 0] = 1
    a = np.where((k >= lo) & (k <= hi), k ** (-beta), 0); a[0, 0] = 0
    r = np.fft.irfft2(f * a, (n, n)); return ((r - r.mean()) / r.std()).astype(np.float32)
def hexc(s): return np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
def save(name, a, q=84): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)
def normal(h, s):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.stack([-dx, dy, np.ones_like(h)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a * (1 - t) + b * t

def cells(n, m, pts, warp, sq=1.0, round_=0):
    """継ぎ目のないボロノイ。戻り値：番号・縁までの距離(m)"""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n * m
    x = (x + noise(n, 1.9, 2, 90) * warp) % m; y = (y + noise(n, 1.9, 2, 90) * warp) % m
    P = np.concatenate([pts + [i * m, j * m] for i in (-1, 0, 1) for j in (-1, 0, 1)]); q = [1, sq]
    d, i = cKDTree(P * q).query(np.stack([x, y], -1).reshape(-1, 2) * q, k=2, workers=-1)
    a, b = P[i[:, 0]] * q, P[i[:, 1]] * q; X = np.stack([x, y], -1).reshape(-1, 2) * q
    e = np.sum((X - (a + b) / 2) * (a - b), -1) / np.linalg.norm(a - b, axis=-1)
    if round_: e = np.minimum(e, (round_ * (.75 + .5 * (np.sin(i[:, 0] % len(pts) * 91.7) * .5 + .5)) - d[:, 0]))
    return (i[:, 0] % len(pts)).reshape(n, n), e.reshape(n, n).astype(np.float32)
def scatter(count, m, r):
    P = []
    for _ in range(count * 30):
        p = rng.uniform(0, m, 2)
        if all(np.hypot(*((p - q + m / 2) % m - m / 2)) > r for q in P): P.append(p)
        if len(P) >= count: break
    return np.array(P)

# ── 土の道 4m：踏み固めた桃色がかった土、埋まった小石、細かい砂利
n, M = 1024, 4.0
big, mid, fine = noise(n, 1.9, 1, 14), noise(n, 1.3, 5, 120), noise(n, .5, 60)
col = hexc('#dab8a0') * (1 + big * .035 + mid * .060 + fine * .034)[..., None]
w = ss(-.2, 1.6, noise(n, 1.8, 2, 40))[..., None]; col = mix(col, hexc('#bd957a') * (1 + mid * .05)[..., None], w * .45)
h = big * .006 + mid * .0035 + fine * .0007
for count, r, cov, up, tone in ((700, .085, .22, .002, '#e4cbb4'), (3600, .037, .30, .004, '#d6b89e')):
    P = scatter(count, M, r); idx, e = cells(n, M, P, .016, 1.0, r * .62); k = rng.uniform(0, 1, len(P)); on = (k < cov)[idx] * ss(0, .5, noise(n, 1.7, 2, 24) + .9)
    e = e + mid * .0025; t = rng.normal(0, 1, len(P))[idx]; a = ss(.006, .013, e) * (on > .5)
    c = hexc(tone) * (1 + t * .07 + mid * .03)[..., None]; c = mix(c, hexc('#b7a3a2') * (1 + t * .05)[..., None], (np.abs(t) > 1.1)[..., None] * .7)
    rim = np.exp(-((e - .004) / .005) ** 2) * (on > .5); col = mix(col, c, a[..., None] * .6) * (1 - .09 * rim)[..., None]
    h = h + a * up * np.sqrt(np.clip(e / r * 3, 0, 1))
save('dirt', col, 82); save('dirt_n', normal(gaussian_filter(h, 1.0, mode='wrap'), n / M / 2), 80)

# ── 岩・野石の表面 1.6m：面の割れ、気孔、地衣、筆のむら
n = 1024
P = scatter(240, 1.6, .06); idx, e = cells(n, 1.6, P, .02); t = gaussian_filter(rng.normal(0, 1, len(P))[idx], 2.5, mode='wrap')
big, mid, fine = noise(n, 1.8, 1, 12), noise(n, 1.2, 6, 160), noise(n, .4, 70)
col = hexc('#e6dace') * (1 + t * .030 + big * .035 + mid * .05 + fine * .022)[..., None]
warm = ss(.2, 2, noise(n, 1.7, 2, 40))[..., None]; col = mix(col, hexc('#dcb896'), warm * .42)
cool = ss(.4, 2, noise(n, 1.7, 2, 40))[..., None]; col = mix(col, hexc('#b3a8b4'), cool * .5)
pit = ss(1.7, 2.6, noise(n, .8, 25, 260)); col *= (1 - .26 * pit)[..., None]
cr = np.exp(-(e / .0022) ** 2) * ss(.2, 1.1, noise(n, 1.8, 2, 20)); col *= (1 - .16 * cr)[..., None]
lich = ss(1.25, 1.75, noise(n, 1.35, 5, 90))[..., None]; col = mix(col, hexc('#cfc48a') * (1 + mid * .06)[..., None], lich * .45)
save('rock', col, 82); h = t * .0022 + mid * .0016 + fine * .0003 - pit * .004 - cr * .003; save('rock_n', normal(gaussian_filter(h, 1, mode='wrap'), n / 1.6 / 2), 78)

# ── 風車の壁 4m：大小まじりの野石積み（目地は明るい）
P = []
y = 0
rows = rng.uniform(.17, .30, 17); rows = np.cumsum(rows) / rows.sum() * 4
for a, b in zip(np.r_[0, rows[:-1]], rows):
    x = rng.uniform(0, .4); L = 4 + x - .1
    while x < L: w = rng.uniform(.22, .55); P.append([(x + w / 2) % 4, ((a + b) / 2 + rng.normal(0, .02)) % 4]); x += w
P = np.array(P); idx, e = cells(n, 4.0, P, .012, 1.65); t = rng.normal(0, 1, len(P)); u = rng.normal(0, 1, len(P))
big, mid, fine = noise(n, 1.7, 1, 16), noise(n, 1.2, 8, 200), noise(n, .4, 70)
col = hexc('#ead9bd') * (1 + t[idx] * .055 + mid * .04 + fine * .02 + big * .03)[..., None]; col *= 1 + u[idx][..., None] * np.array([.014, 0, -.028])
g = ss(.004, .016, e + mid * .003)[..., None]; col = mix(hexc('#d3bd9c') * (1 + mid * .05)[..., None], col, g); col *= (1 - .10 * np.exp(-((e - .010) / .009) ** 2))[..., None]
save('rubble', col, 80); save('rubble_n', normal(gaussian_filter(np.sqrt(np.clip(e, 0, .03) / .03) * .012 + mid * .0018 + t[idx] * .003 * g[..., 0], 1, mode='wrap'), n / 4 / 2), 78)

# ── 樹皮：縦の割れ目と苔
n = 512
g = noise(n, 1.25, 3, 120, (3.4, 1)); g2 = noise(n, 1.7, 2, 40, (2.6, 1)); fine = noise(n, .6, 40)
rid = 1 - np.abs(np.clip(g * .55 + g2 * .4, -1, 1)); rid = ss(.35, 1.0, rid)
v = mix(1.05, .74, rid) + fine * .05 + g2 * .05; col = hexc('#9a8878') * v[..., None]; warm = ss(.3, 1.8, noise(n, 1.6, 2, 20))[..., None]; col = mix(col, hexc('#c3a27a') * v[..., None], warm * .25)
moss = ss(.5, 1.6, noise(n, 1.5, 2, 60)); col = mix(col, hexc('#8f9440') * (v * .95)[..., None], moss[..., None] * .35)
save('bark', col, 82); save('bark_n', normal(gaussian_filter(-rid * .02 + fine * .0008, .8, mode='wrap'), n / 1.2 / 2), 80)

# ── 木の板葺き 2.4m
n, M, R, W = 1024, 2.4, 11, 12
y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n; yy = y * R + noise(n, 2, 3, 80) * .025; row = np.floor(yy).astype(int) % R; fy = yy % 1
xx = x * W + rng.uniform(0, 1, R)[row] + noise(n, 2, 3, 60) * .03; ci = np.floor(xx).astype(int) % W; fx = xx % 1
t = rng.normal(0, 1, (R, W))[row, ci]; low = rng.uniform(-.06, .06, (R, W))[row, ci]; gr = noise(n, 1.2, 5, 200, (.12, 1)); gap = np.minimum(fx, 1 - fx)
col = hexc('#b9a899') * (1 + t * .10 + gr * .07)[..., None]; col = mix(col, hexc('#b08e70') * (1 + gr * .06)[..., None], (rng.uniform(0, 1, (R, W))[row, ci] > .6)[..., None] * .6)
col *= (1 - .5 * np.exp(-(gap / .035) ** 2) - .0)[..., None]; col *= (1 - .5 * np.exp(-(fy / (.13 + low)) ** 2) + .14 * np.exp(-((fy - .92) / .06) ** 2))[..., None]
save('shingle', col, 82); save('shingle_n', normal(gaussian_filter(fy * .018 - .008 * np.exp(-(gap / .03) ** 2) + t * .002 + gr * .0008, .8, mode='wrap'), n / M / 2), 80)

# ── 汎用ノイズ（RGB＝粗・中・細、一様分布へ）
n = 512; out = []
for a in (noise(n, 1.7, 2, 40), noise(n, 1.2, 6, 120), noise(n, .7, 24, 250)): out.append((np.argsort(np.argsort(a.ravel())).reshape(n, n) / n / n))
save('noise', np.stack(out, -1), 88)

# ── 雲：上段＝積雲2種、下段＝筋雲2種
W, H = 1024, 512; A = np.zeros((H * 2, W * 2, 4), np.float32); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
def fb(beta, lo, hi, st=(1, 1)): return noise(1024, beta, lo, hi, st)[:H, :W]
L = np.array([-.62, -.62, .48]); L /= np.linalg.norm(L)
for k in range(2):
    S = []; peaks = [(.30, 150, .20), (.55, 235, .24), (.74, 130, .18)] if k == 0 else [(.24, 95, .20), (.47, 130, .2), (.70, 175, .22), (.84, 80, .12)]
    for cx, hh, ww in peaks:
        for i in range(46):
            u = rng.normal(0, .5); u = np.clip(u, -1, 1); v = rng.uniform(0, 1) ** .8 * (1 - u * u) ** .7; r = mix(62, 26, v) * rng.uniform(.6, 1.15); S.append((cx * W + u * ww * W * .62, H * .80 - v * hh - r * .2, rng.uniform(-30, 30), r))
    for x, y, z, r in list(S):
        for _ in range(7): a = rng.uniform(np.pi * .92, np.pi * 2.08); q = r * rng.uniform(.16, .42); S.append((x + np.cos(a) * r * .88, y + np.sin(a) * r * .88, z + rng.uniform(0, 1) * r * .6, q))
    Z = np.full((H, W), -1e9, np.float32); lit = np.zeros((H, W), np.float32); den = np.zeros((H, W), np.float32)
    dx, dy = fb(1.6, 6, 200) * 5, fb(1.6, 6, 200) * 5
    for x, y, z, r in S:
        x0, x1, y0, y1 = int(max(0, x - r - 22)), int(min(W, x + r + 22)), int(max(0, y - r - 22)), int(min(H, y + r + 22))
        if x1 <= x0 or y1 <= y0: continue
        s = np.s_[y0:y1, x0:x1]; X, Y = (xx[s] + dx[s] - x) / r, (yy[s] + dy[s] - y) / r; q = 1 - X * X - Y * Y; m = q > 0; zz = np.sqrt(np.clip(q, 0, 1)); hgt = z + zz * r; m &= hgt > Z[s]
        lam = X * L[0] + Y * L[1] + zz * L[2]; lit[s] = np.where(m, lam, lit[s]); Z[s] = np.where(m, hgt, Z[s]); den[s] = np.maximum(den[s], np.sqrt(np.clip(q, 0, 1)))
    lt = gaussian_filter(lit, 2.2) * .42 + gaussian_filter(lit, 9) * .58; up = np.clip((H * .82 - yy) / 210, 0, 1)
    v = np.clip(.30 + lt * .62 + up * .30 + fb(1.4, 5, 120) * .035, 0, 1)
    al = ss(.10, .62, den + fb(1.2, 8, 200) * .07) * ss(H * .86, H * .70, yy + fb(1.7, 2, 40) * 14); al = gaussian_filter(al, 1.3)
    al *= ss(0, 50, xx) * ss(W, W - 50, xx) * ss(0, 14, yy)
    c = mix(hexc('#bccdf0'), hexc('#f0e3ee'), ss(.15, .55, v)[..., None]); c = mix(c, hexc('#fffdf8'), ss(.48, .85, v)[..., None]); A[:H, k * W:(k + 1) * W] = np.dstack([c, al])
for k in range(2):
    f = fb(1.35, 2, 300, (5.5, .8)); f2 = fb(1.8, 1, 12); th = -.16 if k == 0 else .10; X, Y = (xx - W / 2), (yy - H / 2); xr = X * np.cos(th) - Y * np.sin(th) + W / 2 + 200; yr = X * np.sin(th) + Y * np.cos(th) + H / 2 + 200 + 26 * np.sin(xx / 170 + k)
    N = noise(1024, 1.25, 2, 300, (1, 7)); f = map_coordinates(N, [yr % 1024, xr % 1024], order=1, mode='wrap'); e = 1 - ((X / (W * .46)) ** 2 + (Y / (H * .36)) ** 2)
    al = gaussian_filter(ss(.1, 1.9, f * .8 + f2 * .7 + e * 1.0 - .5) * ss(0, .5, e), 1.2) * .85; A[H:, k * W:(k + 1) * W] = np.dstack([np.broadcast_to(hexc('#fdfcff'), (H, W, 3)), al])
save('clouds', A, 84)
for f in sorted(os.listdir(OUT)): print(f, os.path.getsize(f'{OUT}/{f}') // 1024, 'KB')
