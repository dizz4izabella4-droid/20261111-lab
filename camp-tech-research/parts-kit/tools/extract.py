#!/usr/bin/env python3
"""公開済みの作品から、部品の実データだけを取り出す（元のファイルは読むだけ）。
python3 -I tools/extract.py  → assets/trees.bin, trees.json, leaf.webp, raw_*.webp
"""
import base64, gzip, io, json, re, struct, pathlib
from PIL import Image
here = pathlib.Path(__file__).resolve().parent.parent; repo = here.parent.parent; F = repo / 'fantasy-forest'; W = repo / 'fantasy-wakakusa'; out = here / 'assets'
KINDS = ['oak_lean', 'young0']
join = lambda n: ''.join(p.read_text() for p in sorted(F.glob(f'data-{n}-*.txt'), key=lambda p: int(p.stem.split('-')[-1])))
# ── 王道の森：木2種（幹の形2段・葉の付く位置）
tb = gzip.decompress(base64.b64decode(join('trees_bin')))
meta = json.loads(re.search(r'id="trees_json"[^>]*>(.*?)</script>', (F / 'index.html').read_text(), re.S).group(1))
size = {'p': 2, 'n': 1, 'uv': 2, 'i0': 2, 'i1': 2, 'sp': 2, 'sq': 1, 'sa': 1}; buf = bytearray(); M = {}
for k in KINDS:
    e = dict(meta[k]); assert not e['i32']
    for a, s in size.items():
        o, n = e[a]
        while len(buf) % 4: buf.append(0)
        e[a] = [len(buf), n]; buf += tb[o:o + n * s]
    M[k] = e
(out / 'trees.bin').write_bytes(gzip.compress(bytes(buf), 9, mtime=0)); (out / 'trees.json').write_text(json.dumps(M))
# ── 葉の絵：上2段（ナラ・広葉）だけ、1マス256px
im = lambda n: Image.open(io.BytesIO(base64.b64decode(join(n))))
c = im('leaf_c').convert('RGB'); a = im('leaf_a').convert('L'); c = c.crop((0, 0, 2048, 1024)).resize((1024, 512), Image.LANCZOS); a = a.crop((0, 0, 2048, 1024)).resize((1024, 512), Image.LANCZOS); c.putalpha(a)
c.save(out / 'leaf.webp', quality=88, method=6, exact=True)
# ── 若草の街道：「原本の材質のまま」比較に使う質感3枚
h = (W / 'index.html').read_text()
for k in 'htn': (out / f'raw_{k}.webp').write_bytes(base64.b64decode(re.search(r'[{,\s]' + k + r':"data:image/webp;base64,([^"]+)"', h).group(1)))
print({p.name: p.stat().st_size for p in sorted(out.iterdir())})
