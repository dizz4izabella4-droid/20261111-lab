# 使い方：python3 -I tools/g47/bake_fx_cells.py <G47 画像のフォルダー> <出力フォルダー>
# ステージの火花・煙のスプライト（js/stage/stage_fx.js の 4x4 のアトラス）のうち、煙の 9 マス（2 と 8〜15）と破片のマス（6）を
# G47 の絵（S4 煙・S1 砂煙・S3 破片）に差し替えるための画像を焼く。アトラスと同じ大きさ（PC 512・スマホ 256）で、差し替えるマスだけ描く。
# 色は白（粒ごとの色を掛ける）、透明度は絵の明るさ。煙は左上を少し明るく、右下を少し暗くする（今の手描きのマスと同じ向き）。
import sys, os
import numpy as np
from PIL import Image, ImageFilter
IMG, OUT = sys.argv[1], sys.argv[2]
def cells(name):
    im = Image.open(f'{IMG}/G47_{name}.png').convert('L')
    W, H = im.size; cw, ch = W // 4, H // 2
    return [im.crop((cx * cw, cy * ch, cx * cw + cw, cy * ch + ch)) for cy in range(2) for cx in range(4)]
S4, S1, S3 = cells('S4_smoke_puffs'), cells('S1_dust_puffs'), cells('S3_debris_shards')
# マス番号 → (絵, 種類)
PLAN = {2: (S4[0], 'smoke'), 6: (S3[0], 'shard'),
        8: (S4[1], 'smoke'), 9: (S1[0], 'dust'), 10: (S4[2], 'smoke'), 11: (S1[2], 'dust'),
        12: (S4[5], 'smoke'), 13: (S1[4], 'dust'), 14: (S4[7], 'smoke'), 15: (S1[6], 'dust')}
def cell_rgba(src, kind, px):
    m = np.asarray(src.resize((px, px), Image.LANCZOS)).astype(np.float32) / 255.0
    if kind == 'shard':
        a = np.clip(m, 0, 1); rgb = np.ones_like(m)[..., None].repeat(3, -1)
    else:
        # 外周を確実に透明に（マスの端で切れて四角が見えないように）
        yy, xx = np.mgrid[0:px, 0:px] / (px - 1) * 2 - 1
        edge = np.clip((1.0 - np.maximum(abs(xx), abs(yy))) / 0.12, 0, 1)
        k = 0.62 if kind == 'smoke' else 0.55
        a = np.clip(m, 0, 1) ** 1.25 * k * edge
        b = np.asarray(src.resize((px, px), Image.LANCZOS).filter(ImageFilter.GaussianBlur(px * 0.06))).astype(np.float32) / 255.0
        sh = max(1, px // 20)
        lit = np.roll(np.roll(b, sh, 0), sh, 1)   # 左上から光が当たったように：右下にずらした形との差
        shade = np.clip(0.86 + 0.28 * (b - lit), 0.72, 1.0)
        rgb = shade[..., None].repeat(3, -1)
    return np.concatenate([rgb, a[..., None]], -1)
for q, dim in (('pc', 512), ('sp', 256)):
    px = dim // 4
    at = np.zeros((dim, dim, 4), np.float32)
    for idx, (src, kind) in PLAN.items():
        cx, cy = idx % 4, idx // 4
        at[cy * px:(cy + 1) * px, cx * px:(cx + 1) * px] = cell_rgba(src, kind, px)
    os.makedirs(f'{OUT}/g47', exist_ok=True)
    out = f'{OUT}/g47/fx_cells_{q}.webp'
    Image.fromarray(np.clip(at * 255 + 0.5, 0, 255).astype(np.uint8), 'RGBA').save(out, lossless=True, method=6)
    print(q, out, os.path.getsize(out), 'cells', sorted(PLAN))
# 溶接の火花の光（S2）：8 マスのまま縮めて明るさだけ（js/stage/stage_weld.js が加算で描く）
S2 = Image.open(f'{IMG}/G47_S2_spark_streaks.png').convert('L')
for q, w in (('pc', 1024), ('sp', 512)):
    out = f'{OUT}/g47/weld_{q}.webp'
    S2.resize((w, w // 2), Image.LANCZOS).convert('RGB').save(out, quality=88, method=6)
    print(q, out, os.path.getsize(out))
