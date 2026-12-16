#!/usr/bin/env python3
# [2026-12-16] 地平の帯の画像づくり（Gemini の「横一周の帯」4096×1024 ＋ 白黒マスク → ゲーム用の webp）
#   使いみち：EMBER LINE（G43）と、砂漠・雪原・夕雲（G44）など、js/ember/horizon_band.js の帯に貼る絵。
#   使い方：
#     python3 tools/bands/make_bands.py spec.json
#   spec.json の例：
#     { "src": "/tmp/g44/src", "out": "textures/stage/bands",
#       "layers": [
#         { "name": "g44_d1", "img": "G44_D1_desert_far_loop.png", "mask": "G44_D1_desert_far_loop_mask.png" },
#         { "name": "g44_e1", "img": "G44_E1_cloud_layer_loop.png", "mask": "G44_E1_cloud_layer_loop_mask.png", "blur": 3 },
#         { "name": "g44_s1", "img": "...", "mask": "...", "auto": true, "v1": 0.74 } ] }
#   層ごとの指定：
#     blur：マスクの縁をぼかす画素（既定 0.8）。dil：先にマスクを太らせる画素（既定 0）。
#     auto：空の色との差から作った切り抜きとも重ねる（マスクが空まで白く塗っている所を抜く。G43 の L1 で使った）。
#     v0・v1：切り出す高さ（上から 0〜1）。無ければマスクの白い一番上の行の少し上〜地平線の少し下（30 画素）。
#     horizon：地平線の高さ（既定 0.70 ＝ 717 行目）。
#     outlier：contour のあと、横 outlier 画素の中央値から 10 画素より外れた縁をその中央値に置きかえる
#       （空の四角い欠け・縁の上の四角いはみ出しを消す。なだらかな山並みだけに使う）。
#     recolor：["影の色", "明るい所の色"]（例 ["b9b8b6", "fdf8ee"]）。絵の明るさだけを残して2色の間に塗り直す
#       （夕焼け色の雲 E1 を昼の舞台で白い雲として使う）。明るさは帯の高さの範囲で 2%〜99.5% を 0〜1 に引き伸ばす。
#     lumalpha：[暗い所の濃さ, 明るい所の濃さ]（例 [0.25, 1.0]）。マスクの濃さに明るさを掛ける
#       （雲のすき間の空を薄く、雲の明るい所を濃く。灰色の壁にしない）。
#     whitekey：[彩度の上, 彩度の下]（例 [0.32, 0.14]）。白い雲を青空から抜く：彩度が上より高い所は透明、下より低い所は不透明
#       （G45 O1 の積雲。マスクは太らせて（dil）外枠だけに使う）。縁の色は空の青を引いて白へ寄せる。
#     whiterel：true なら whitekey の彩度を、その行の中央値（＝その高さの空）との比で見る（地平の近くほど空が白い絵で、
#       薄い巻雲を抜くとき。例 whitekey [0.85, 0.45]）。
#     alpha_q：webp の濃さの画質（既定 90）。lumalpha の雲は 60 くらいで十分軽くなる。
#     erode：マスクを先に細らせる画素（縁に残った空の色のふちを消す。雪のように空と色が近い絵向け）。
#     contour：マスクの上の縁を列ごとに読み、横 contour 画素の中央値でならしてから作り直す（細いとげ・四角い欠けを消す。
#       なめらかな山並み向け。崖の角を残したい絵は小さめに）。マスクに空の穴があっても、縁より下は全部白にする。
#   出力：out/pc/band_<name>.webp（元の大きさ）と out/sp/band_<name>.webp（半分）、out/bands.json（層の表に写す w・h・v0・v1）。
#   先に元の絵を確かめる（どれか不合格なら、その層は作らずに理由を出す）：
#     大きさ 4096×1024／左右の端の色の差（平均の絶対差）が 6 以下／マスクが白と黒だけ（中間 2% 以下）／
#     マスクの上 40% に白なし／地平線から下はほぼ全部白（98% 以上）。
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter

def load_rgb(p): return np.asarray(Image.open(p).convert('RGB')).astype(np.float32)
def load_l(p): return np.asarray(Image.open(p).convert('L')).astype(np.float32) / 255

def check(img, msk, hz):
    """元の絵とマスクの確かめ。返り値：(合格か, 結果の文の一覧)"""
    out, ok = [], True
    H, W = img.shape[:2]
    def r(cond, msg):
        nonlocal ok
        ok = ok and cond; out.append(('合格 ' if cond else '不合格 ') + msg)
    r((W, H) == (4096, 1024), f'大きさ {W}×{H}（4096×1024）')
    edge = float(np.abs(img[:, 0] - img[:, -1]).mean())
    r(edge <= 6, f'左右の端の差 {edge:.2f}（6 以下）')
    if msk is None: return ok, out
    r(msk.shape == (H, W), f'マスクの大きさ {msk.shape[1]}×{msk.shape[0]}')
    if msk.shape != (H, W): return ok, out
    mid = float(((msk > 0.02) & (msk < 0.98)).mean())
    r(mid <= 0.02, f'マスクの中間の色 {mid*100:.2f}%（2% 以下）')
    top = float((msk[:int(0.4 * H)] > 0.5).mean())
    r(top == 0, f'マスクの上 40% の白 {top*100:.3f}%（0%）')
    below = float((msk[hz + 2:] > 0.5).mean())
    r(below >= 0.98, f'地平線から下の白 {below*100:.1f}%（98% 以上）')
    medge = float(np.abs(msk[:, 0] - msk[:, -1]).mean())
    r(medge <= 0.02, f'マスクの左右の端の差 {medge:.3f}（0.02 以下）')
    return ok, out

def lum01(a, hz):
    """明るさ 0〜1（帯の高さの範囲 0.41〜地平線の下 20 行で 2%〜99.5% を引き伸ばす）"""
    L = (a / 255) @ np.array([0.299, 0.587, 0.114], np.float32)
    band = L[int(0.41 * a.shape[0]):hz + 20]
    p1, p99 = np.percentile(band, 2), np.percentile(band, 99.5)
    return np.clip((L - p1) / max(p99 - p1, 1e-4), 0, 1) ** 0.85

def hexrgb(s): return np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)], np.float32)

def skymask(a, hz, soft=(6, 16)):
    """空の色（行ごとに横方向の滑らかな曲線で当てる）との差から、空でない所を 1 にする"""
    H, W, _ = a.shape; x = np.linspace(0, 2 * np.pi, W, endpoint=False); K = 4
    B = np.stack([np.ones(W)] + [f(k * x) for k in range(1, K + 1) for f in (np.cos, np.sin)], 1)
    obj = np.zeros((H, W), bool); sky = np.zeros_like(a); dist = np.zeros((H, W), np.float32)
    for _ in range(4):
        prev = None
        for rr in range(H):
            ok = ~obj[rr]
            if rr > hz + 4: sky[rr] = sky[rr - 1]; continue
            fr = ok.mean()
            if fr < 0.2 and prev is not None:
                if fr > 0.04:
                    Bl = B[:, :3]; c1, *_ = np.linalg.lstsq(Bl[ok], a[rr, ok] - prev[ok], rcond=None); sky[rr] = prev + Bl @ c1
                else: sky[rr] = prev
                prev = sky[rr]; continue
            coef, *_ = np.linalg.lstsq(B[ok], a[rr, ok], rcond=None); sky[rr] = B @ coef; prev = sky[rr]
        dist = np.sqrt(((a - sky) ** 2).sum(2))
        obj = dist > (soft[0] + soft[1]) * 0.5
        obj = np.asarray(Image.fromarray((obj * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 127
    t = np.clip((dist - soft[0]) / (soft[1] - soft[0]), 0, 1); al = t * t * (3 - 2 * t)
    al[hz + 2:] = 1.0
    return al

def filt(m, kind, n):
    im = Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8))
    if kind == 'max': im = im.filter(ImageFilter.MaxFilter(int(n) | 1))
    elif kind == 'min': im = im.filter(ImageFilter.MinFilter(int(n) | 1))
    else: im = im.filter(ImageFilter.GaussianBlur(n))
    return np.asarray(im).astype(np.float32) / 255

def _cmed(v, n):
    h = max(1, n // 2)
    ext = np.concatenate([v[-h:], v, v[:h]])
    return np.median(np.lib.stride_tricks.sliding_window_view(ext, 2 * h + 1), axis=1)

def contour(m, n, outlier=0):
    """マスクの上の縁（列ごとの最初の白）を、左右をつないで横 n 画素の中央値でならし、その下を全部白にする"""
    H, W = m.shape
    wh = m > 0.5
    top = np.where(wh.any(0), wh.argmax(0), H).astype(np.float32)
    top = _cmed(top, n)
    if outlier:
        big = _cmed(top, outlier)
        top = np.where(np.abs(top - big) > 10, big, top)
    rr = np.arange(H)[:, None].astype(np.float32)
    return (rr >= np.round(top)[None, :]).astype(np.float32)

def save(out, name, a, al, v0, v1, aq=90):
    H = a.shape[0]; r0, r1 = int(v0 * H), int(v1 * H)
    rgba = np.dstack([np.clip(a[r0:r1], 0, 255), np.clip(al[r0:r1] * 255, 0, 255)]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA')
    for tier, sc in (('pc', 1.0), ('sp', 0.5)):
        os.makedirs(f'{out}/{tier}', exist_ok=True)
        im2 = im if sc == 1 else im.resize((int(im.width * sc) // 2 * 2, int(im.height * sc) // 2 * 2), Image.LANCZOS)
        im2.save(f'{out}/{tier}/band_{name}.webp', 'WEBP', quality=80, method=6, alpha_quality=aq)
    return {'w': im.width, 'h': im.height, 'v0': round(r0 / H, 4), 'v1': round(r1 / H, 4)}

def make(spec):
    src, out = spec['src'], spec['out']
    info, report = {}, []
    jp = f'{out}/bands.json'
    if os.path.exists(jp): info = json.load(open(jp))
    for L in spec['layers']:
        name = L['name']
        img = load_rgb(os.path.join(src, L['img']))
        msk = load_l(os.path.join(src, L['mask'])) if L.get('mask') else None
        H = img.shape[0]; hz = int(L.get('horizon', 0.70) * H)
        ok, lines = check(img, msk, hz)
        report.append(f'■ {name}（{L["img"]}）'); report += ['  ' + s for s in lines]
        if not ok and not L.get('force'):
            report.append('  → 作らない（force: true で強行できる）'); continue
        if msk is None: al = skymask(img, hz)
        else:
            m = filt(msk, 'max', L['dil']) if L.get('dil') else msk.copy()
            if L.get('contour'): m = contour(m, int(L['contour']), int(L.get('outlier', 0)))
            if L.get('erode'): m = filt(m, 'min', L['erode'])
            if L.get('auto'): m = np.minimum(m, skymask(img, hz))
            bl = L.get('blur', 0.8)
            al = filt(m, 'blur', bl) if bl else m
        if L.get('whitekey'):
            hi, lo = L['whitekey']
            mx = img.max(2); mn = img.min(2); sat = (mx - mn) / np.maximum(mx, 1)
            if L.get('whiterel'): sat = sat / np.maximum(np.median(sat, 1, keepdims=True), 1e-3)
            k = np.clip((hi - sat) / max(hi - lo, 1e-4), 0, 1); k = k * k * (3 - 2 * k)
            k = filt(k, 'blur', 0.8)
            al = al * k
            # 縁（半透明）は空の青が混ざっているので、彩度を落として白へ寄せる
            g = img.mean(2, keepdims=True)
            img = img + (g - img) * (1 - k[..., None]) * 0.9
        if L.get('recolor') or L.get('lumalpha'):
            t = lum01(img, hz)
            if L.get('lumalpha'):
                a0, a1 = L['lumalpha']; al = al * (a0 + (a1 - a0) * filt(t, 'blur', 1.5))   # 絵の粒は濃さに出さない（重くなる）
            if L.get('recolor'):
                c0, c1 = hexrgb(L['recolor'][0]), hexrgb(L['recolor'][1])
                img = c0[None, None] * (1 - t[..., None]) + c1[None, None] * t[..., None]
        rows = np.where((al > 0.5).any(1))[0]
        v0 = L.get('v0', max(0, rows[0] - 8) / H if len(rows) else 0.5)
        v1 = L.get('v1', min(H, hz + 30) / H)
        info[name] = save(out, name, img, al, v0, v1, int(L.get('alpha_q', 90)))
        report.append(f'  → 作った：{json.dumps(info[name], ensure_ascii=False)}')
    os.makedirs(out, exist_ok=True)
    json.dump(info, open(jp, 'w'), indent=1, ensure_ascii=False)
    return info, report

if __name__ == '__main__':
    if len(sys.argv) < 2: print(__doc__ or '使い方：make_bands.py spec.json'); sys.exit(1)
    spec = json.load(open(sys.argv[1]))
    info, rep = make(spec)
    print('\n'.join(rep))
    print(json.dumps(info, ensure_ascii=False))
