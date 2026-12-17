# [2026-12-17] 洋上（AZURE SPAN）の空の高い雲を、Poly Haven の CC0 の空（HDR）から作る道具。
#   使い方：python3 -I make_high_clouds.py <in.hdr> <out_dir>
#   出力：<out_dir>/pc/high_clouds.webp（1024）・<out_dir>/sp/high_clouds.webp（512）。
#     真上から見た平面（p = 方向.xz / 方向.y、半径 R_SRC まで）に雲を写したもの。
#     R = 雲の濃さ（青空との彩度の差から抜く）、G = 雲の明るさ（陰の濃淡）。
#   太陽のまわり（いちばん明るい所から SUN_CUT 度）は白飛びが雲に見えるので抜く。
import sys, os, math
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hdr import read_hdr

R_SRC = 3.0        # 真上から見た平面の半径（tan で 3 ＝高さ約18度まで）
SUN_CUT = 14.0     # 太陽のまわりを抜く角度（度）

def main(src, out):
    a = read_hdr(src)
    H, W, _ = a.shape
    lum = a @ np.array([0.2126, 0.7152, 0.0722])
    # 太陽（いちばん明るい所）の方向
    y0, x0 = np.unravel_index(np.argmax(lum), lum.shape)
    def dir_of(px, py):
        th = (px + 0.5) / W * 2 * math.pi - math.pi
        el = math.pi / 2 - (py + 0.5) / H * math.pi
        return np.array([math.cos(el) * math.sin(th), math.sin(el), -math.cos(el) * math.cos(th)])
    sun = dir_of(x0, y0)
    for N, sub in ((1024, 'pc'), (512, 'sp')):
        u = (np.arange(N) + 0.5) / N
        px, pz = np.meshgrid((u - 0.5) * 2 * R_SRC, (u - 0.5) * 2 * R_SRC)
        d = np.stack([px, np.ones_like(px), pz], -1)
        d /= np.linalg.norm(d, axis=-1, keepdims=True)
        th = np.arctan2(d[..., 0], -d[..., 2])
        el = np.arcsin(np.clip(d[..., 1], -1, 1))
        sx = ((th + math.pi) / (2 * math.pi) * W).astype(int) % W
        sy = np.clip(((math.pi / 2 - el) / math.pi * H).astype(int), 0, H - 1)
        c = a[sy, sx]
        L = c @ np.array([0.2126, 0.7152, 0.0722]) + 1e-4
        blueness = (c[..., 2] - c[..., 0]) / L          # 青空ほど大きい、雲ほど小さい
        sky_b = np.percentile(blueness, 92)
        m = np.clip(1.0 - blueness / max(sky_b, 1e-3), 0, 1)
        m = np.clip((m - 0.58) / 0.36, 0, 1) ** 1.3      # 薄い所は空に返す（雲の量は全体の 2〜3 割に）
        ang = np.degrees(np.arccos(np.clip(d @ sun, -1, 1)))
        w = np.clip((ang - SUN_CUT) / 8.0, 0, 1)
        # 太陽のまわりは、まわりの雲をぼかして埋める（穴を見せない）。少し薄めにする
        def blur(x, rad):
            k = np.exp(-0.5 * (np.arange(-int(3 * rad), int(3 * rad) + 1) / rad) ** 2); k /= k.sum()
            x = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 0, x)
            return np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), 1, x)
        rad = N / 24
        fill = blur(m * w, rad) / np.maximum(blur(w, rad), 1e-3)
        m = m * w + fill * 0.85 * (1 - w)
        r = np.sqrt(px ** 2 + pz ** 2) / R_SRC
        m *= np.clip((0.92 - r) / 0.22, 0, 1)           # 外周（地平のもや）は雲ではないので薄くして切る
        Ln = np.clip(L / np.percentile(L[m > 0.3], 85) if (m > 0.3).any() else L, 0, 1.2)
        g = np.clip(Ln, 0, 1)
        img = np.stack([m, g, np.zeros_like(m)], -1)
        os.makedirs(os.path.join(out, sub), exist_ok=True)
        Image.fromarray((img * 255).astype(np.uint8)).save(os.path.join(out, sub, 'high_clouds.webp'), quality=88 if sub == 'pc' else 85)
        print(sub, N, 'mean_mask=%.3f' % m.mean())

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
