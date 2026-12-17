# 使い方：python3 -I tools/g47/bake_hull.py <G47 画像のフォルダー> <roman フォルダー> <出力フォルダー>（出力を textures/g47/ へ）
# G47 船体の細部：今の凹み（Concrete034）に、パネル溝・リベット・細傷を足した法線と、汚れ・艶・塗装はがれのマスクを焼く
import sys
import numpy as np
from PIL import Image
IMG, ROMAN, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
def g(name, size):
    im = Image.open(f'{IMG}/G47_{name}.png').convert('L').resize((size, size), Image.BICUBIC)
    return np.asarray(im).astype(np.float32) / 255.0
def dent(path, size):
    # 今の凹みは 1 枚＝6m（1024x512）。新しい 1 枚＝12m なので 2x2 回並べる
    im = Image.open(path).convert('RGB').resize((size // 2, size // 2), Image.BICUBIC)
    a = np.asarray(im).astype(np.float32) / 255.0
    return np.tile(a, (2, 2, 1))
for tag, S in (('pc', 2048), ('sp', 1024)):
    h = (g('H1_panel_seams', S) - 0.5) * 1.0 + (g('H2_rivets', S) - 0.5) * 0.55 + (g('H3_scratches', S) - 0.5) * 0.35
    k = 6.0 * S / 1024.0          # 斜面の強さ（溝の幅が画素で倍になっても同じ傾きに）
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * k
    n2 = np.stack([-dx, dy, np.ones_like(h)], -1)   # 画像の上が +v（three の flipY 済み）
    n2 /= np.linalg.norm(n2, axis=-1, keepdims=True)
    d = dent(f'{ROMAN}/textures/tex_hull_dent_n.webp', S) * 2 - 1
    n = np.concatenate([d[..., :2] + n2[..., :2], (d[..., 2:] * n2[..., 2:])], -1)   # whiteout で重ねる
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(np.clip((n * 0.5 + 0.5) * 255 + 0.5, 0, 255).astype(np.uint8)).save(f'{OUT}/hull_n_{tag}.webp', quality=92, method=6)
    r0 = dent(f'{ROMAN}/textures/tex_hull_dent_r.webp', S)[..., 1]
    grime = g('H4_grime_streaks', S)                       # 暗い＝汚れ
    scr = g('H3_scratches', S)
    rough = np.clip(r0 * (1.0 + (0.5 - grime) * 0.6) + (scr - 0.5) * 0.4, 0, 1)   # 汚れは艶を消し、傷は少し光る
    peel = g('H5_paint_peel', S)                           # 黒＝はがれて地金
    m = np.stack([grime, rough, peel], -1)
    Image.fromarray(np.clip(m * 255 + 0.5, 0, 255).astype(np.uint8)).save(f'{OUT}/hull_m_{tag}.webp', quality=90, method=6)
    print(tag, 'rough mean %.3f' % rough.mean(), 'grime mean %.3f' % grime.mean(), 'peel mean %.3f' % peel.mean())
