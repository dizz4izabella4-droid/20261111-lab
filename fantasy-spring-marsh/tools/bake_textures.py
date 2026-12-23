"""春の湿原と花咲く木道：縄の模様を数式から焼く（外部素材なし）。 python3 tools/bake_textures.py
ほかの素材は「麦穂と風車の巡礼路」（bark・rock・wood・dirt・rubble・shingle・clouds・noise・dapple）と「白樺の湖畔と古い石橋」（pebble）の同名素材と同じ。"""
import os
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
rng = np.random.default_rng(17); n = 128
y, x = np.mgrid[0:n, 0:n] / n                       # x＝縄の長さ方向、y＝まわり
p = (x * 2 + y * 2) % 1; h = np.sqrt(np.clip(1 - (p * 2 - 1) ** 2, 0, 1))   # ななめに巻いた撚り
fib = np.sin((x * 2 - y * 14 + p * 1.5) * 2 * np.pi) * .5 + rng.normal(0, .35, (n, n)); g = .46 + .54 * h + fib * .05
c = np.stack([g * .86, g * .72, g * .53], -1); Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(OUT + '/rope.webp', quality=86, method=6)
H = h * 5 + fib * .25; dx = np.roll(H, -1, 1) - np.roll(H, 1, 1); dy = np.roll(H, -1, 0) - np.roll(H, 1, 0)
v = np.stack([-dx, dy, np.ones_like(H)], -1); v /= np.linalg.norm(v, axis=-1, keepdims=True); Image.fromarray(((v * .5 + .5) * 255).astype(np.uint8)).save(OUT + '/rope_n.webp', quality=86, method=6)
