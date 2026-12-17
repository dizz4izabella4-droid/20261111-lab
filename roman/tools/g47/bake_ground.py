# 使い方：python3 -I tools/g47/bake_ground.py <G47 画像のフォルダー> <roman フォルダー> <出力フォルダー>
# G47 の地面の高さ（H7 砂の波紋・H9 氷の地層・H10 雪の吹きだまり）を、今の地面の法線に重ねて焼く（whiteout）。
# H8 履帯の跡は、陸上艦の走った跡の帯に貼る色（track_c）と法線（track_n）。帯の幅方向が画像の横になるよう 90 度回す。
import sys
import numpy as np
from PIL import Image
IMG, ROMAN, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
def height(name, w, h, rot=False):
    im = Image.open(f'{IMG}/G47_{name}.png').convert('L')
    if rot: im = im.transpose(Image.ROTATE_90)
    return np.asarray(im.resize((w, h), Image.BICUBIC)).astype(np.float32) / 255.0
def nrm_from(hgt, k):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 0.5 * k
    dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 0.5 * k
    n = np.stack([-dx, dy, np.ones_like(hgt)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)
def save_n(n, path):
    Image.fromarray(np.clip((n * 0.5 + 0.5) * 255 + 0.5, 0, 255).astype(np.uint8)).save(path, quality=92, method=6)
def overlay(base_path, name, k, out_path):
    b = Image.open(base_path).convert('RGB'); W, H = b.size
    bn = np.asarray(b).astype(np.float32) / 127.5 - 1
    d = nrm_from(height(name, W, H), k * W / 1024.0)
    n = np.concatenate([bn[..., :2] + d[..., :2], bn[..., 2:] * d[..., 2:]], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    save_n(n, out_path)
for q in ('pc', 'sp'):
    L = f'{ROMAN}/textures/stage/landship/{q}'; C = f'{ROMAN}/textures/stage/canyon/{q}'
    import os
    os.makedirs(f'{OUT}/landship/{q}', exist_ok=True); os.makedirs(f'{OUT}/canyon/{q}', exist_ok=True)
    overlay(f'{L}/sand_nrm.webp', 'H7_sand_ripples', 10.0, f'{OUT}/landship/{q}/sand_nrm.webp')
    overlay(f'{C}/snow_nrm.webp', 'H10_snow_crust', 14.0, f'{OUT}/canyon/{q}/snow_nrm.webp')
    overlay(f'{C}/ice_nrm.webp', 'H9_ice_strata', 4.0, f'{OUT}/canyon/{q}/ice_nrm.webp')
    w, h = (256, 1024) if q == 'pc' else (128, 512)
    t = height('H8_track_marks', w, h, rot=True)
    save_n(nrm_from(t, 4.0 * w / 256.0), f'{OUT}/landship/{q}/g47_track_n.webp')
    c = 0.6 + 0.5 * t                                    # 平均およそ 0.84。材質の色を 1/0.84 倍して明るさを合わせる
    Image.fromarray(np.clip(np.repeat(c[..., None], 3, -1) * 255 + 0.5, 0, 255).astype(np.uint8)).save(f'{OUT}/landship/{q}/g47_track_c.webp', quality=90, method=6)
    print(q, 'track mean %.3f' % c.mean())
