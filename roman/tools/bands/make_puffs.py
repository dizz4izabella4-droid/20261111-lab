#!/usr/bin/env python3
# [2026-12-16] 洋上の雲のかたまりの絵（Gemini G45 の C 組：2048×1024、横4×縦2マス、白＝濃い雲・黒＝何もない）を確かめ、
#   ゲーム用の textures/stage/ocean/cloud_puffs.webp（グレー）にする。js/stage/ocean/ocean_puff_paint.js が読む。
# 使い方：python3 tools/bands/make_puffs.py <絵.png> <出力.webp>
#   8枚が別々の PNG（512×512）で届いたときは、並べる順に8つ渡す：make_puffs.py c1.png … c8.png 出力.webp
# 確かめ（どれか不合格なら作らない）：
#   大きさ 2048×1024（8枚なら各 512×512）／各マスの外周 24 画素がほぼ黒（最大 16 以下）／
#   各マスに雲がある（白っぽい所 128 以上が 5% 以上。G45 の小さい丸い雲は 7% ほど）／色が付いていない（R・G・B の差が平均 6 以下）
import sys
import numpy as np
from PIL import Image

def check(a):
    out, ok = [], True
    def r(c, m):
        nonlocal ok
        ok = ok and c; out.append(('合格 ' if c else '不合格 ') + m)
    H, W, _ = a.shape
    r((W, H) == (2048, 1024), f'大きさ {W}×{H}（2048×1024）')
    if (W, H) != (2048, 1024): return ok, out
    tint = float(np.abs(a[..., 0] - a[..., 1]).mean() + np.abs(a[..., 1] - a[..., 2]).mean()) / 2
    r(tint <= 6, f'色の付き方 {tint:.2f}（6 以下）')
    g = a.mean(2)
    for k in range(8):
        cy, cx = divmod(k, 4); c = g[cy * 512:(cy + 1) * 512, cx * 512:(cx + 1) * 512]
        rim = np.concatenate([c[:24].ravel(), c[-24:].ravel(), c[:, :24].ravel(), c[:, -24:].ravel()])
        cov = float((c >= 128).mean())
        r(rim.max() <= 16 and cov >= 0.05, f'マス{k + 1}：外周の最大 {rim.max():.0f}（16 以下）・雲 {cov * 100:.1f}%（5% 以上）')
    return ok, out

def main(args):
    if len(args) == 2: a = np.asarray(Image.open(args[0]).convert('RGB')).astype(np.float32)
    elif len(args) == 9:
        a = np.zeros((1024, 2048, 3), np.float32)
        for k, p in enumerate(args[:8]):
            im = Image.open(p).convert('RGB')
            if im.size != (512, 512): print(f'不合格 {p} の大きさ {im.size}（512×512）'); return 1
            cy, cx = divmod(k, 4); a[cy * 512:(cy + 1) * 512, cx * 512:(cx + 1) * 512] = np.asarray(im)
    else: print('使い方：make_puffs.py <絵.png> <出力.webp>  または  c1.png … c8.png <出力.webp>'); return 1
    ok, lines = check(a); print('\n'.join(lines))
    if not ok: print('→ 作らない'); return 1
    Image.fromarray(a.mean(2).clip(0, 255).astype(np.uint8), 'L').save(args[-1], 'WEBP', quality=90, method=6)
    print('→ 作った：' + args[-1]); return 0

if __name__ == '__main__': sys.exit(main(sys.argv[1:]))
