import json,sys
L=json.load(open('results/load.json')); Q={v:json.load(open(f'results/quality_{v}.json')) for v in('near','mid','far')}
N={'B':'写真の1枚板','C':'写真を壁に沿わせる','A':'立体（描いた葉）','D':'立体（写真の葉）','E':'壁に焼き込む','F':'距離で切り替え'}; V={'near':'近く 1.45m','mid':'中ほど 5.6m','far':'遠く 15m'}
def row(m,f): return f'<tr{" class=pick" if m=="F" else ""}><th>{N[m]}</th>'+''.join(f'<td>{f(v,m)}</td>' for v in V)+'</tr>'
def tab(cap,f): return f'<div class=t><table><caption>{cap}</caption><tr><th>方式</th>'+''.join(f'<th>{x}</th>' for x in V.values())+'</tr>'+''.join(row(m,f) for m in 'BCADEF')+'</table></div>'
l=L['load']; far0=lambda v,m:0 if m=='F' and v=='far' else l[v][m]['area']
T1=tab('ちらつき（横へ2.7cmずつ動いたときの余計な明滅。小さいほど良い）',lambda v,m:f"{Q[v][m]['flicker']:.1f}")
T2=tab('ツタのぶんの描画命令／三角形（影を除く）',lambda v,m:f"{l[v][m]['calls']-l[v]['N']['calls']}／{(l[v][m]['tris']-l[v]['N']['tris'])/1e4:.1f}万")
T3=tab('葉のために塗る面積（画面 960×540＝52万画素。重なりも数えた計算値）',lambda v,m:f"{far0(v,m)/1e4:.0f}万" if far0(v,m) else '0')
T4=tab('ツタのぶんの描画時間（GPUなしの環境、中央値、ミリ秒）',lambda v,m:f"+{l[v][m]['ms']-l[v]['N']['ms']:.0f}")
g=L['gap']; G=''.join(f"<tr><th>{n}</th><td>{g[k]['median']/10:.1f}</td><td>{g[k]['p95']/10:.1f}</td><td>{g[k]['inside']:.1f}%</td></tr>" for n,k in(('写真の1枚板','board'),('写真を壁に沿わせる','conform'),('立体（2方式とも同じ形）','solid')))
# 公開版との条件差（同じ環境での測り直し）
PM={v:json.load(open(f'results/public/measured_{v}.json')) for v in V}; PP={v:json.load(open(f'results/public/public_{v}.json')) for v in V}
assert all(PM[v][m]==PP[v][m] for v in V for m in 'ADEF')
T5='<div class=t><table><caption>ちらつき：測定版 → 公開版（同じ環境で測り直した値）</caption><tr><th>方式</th>'+''.join(f'<th>{x}</th>' for x in V.values())+'</tr>'+''.join(f'<tr><th>{N[m]}</th>'+''.join(f"<td>{PM[v][m]['flicker']:.1f} → {PP[v][m]['flicker']:.1f}</td>" for v in V)+'</tr>' for m in 'BCADEF')+'</table></div>'
open('report.html','w').write(f'''<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>壁を這うツタ｜結果のまとめ</title><style>
body{{margin:0;background:#f6f4ec;color:#22301c;font:16px/1.8 system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif}}main{{max-width:1100px;margin:auto;padding:28px 18px 80px}}h1{{font-size:26px;line-height:1.4;margin:0 0 8px}}h2{{font-size:20px;margin:44px 0 8px}}p,li{{max-width:46em}}img{{width:100%;height:auto;border-radius:6px;display:block}}figure{{margin:16px 0}}figcaption{{font-size:14px;color:#4b5844;margin-top:6px}}
table{{border-collapse:collapse;width:100%;font-size:15px;font-variant-numeric:tabular-nums}}caption{{text-align:left;font-weight:600;padding:8px 0}}th,td{{border-bottom:1px solid #d5d4c4;padding:6px 10px;text-align:right;white-space:nowrap}}th:first-child{{text-align:left;font-weight:500}}tr.pick{{background:#e3ecd6}}.t{{overflow-x:auto;margin:14px 0}}a{{color:#2c5a25}}</style></head><body><main>
<h1>壁を這うツタ：葉は立体、色は写真、遠くは壁に焼き込む</h1><p>2026-12-23・連絡帳 C-002 の研究。独立した試作で、公開中の作品には触れていません。<a href="index.html">試作を動かす</a>　<a href="../">技術研究の一覧へ</a></p>
<figure><img src="images/hero.jpg" alt="石壁の窓の脇を這うツタの近景"><figcaption>採用案の近景（1.45m）。</figcaption></figure>
<h2>使い分け</h2><div class="t"><table><tr><th>場面</th><th style="text-align:left">使うもの</th></tr>
<tr><th>約12mまで</th><td style="text-align:left;white-space:normal">立体の葉と茎。葉の色だけ写真から切り抜く。3m以内は葉1枚48三角形、それより先は16三角形</td></tr><tr><th>約12〜14m</th><td style="text-align:left;white-space:normal">先に焼き込みを出し、葉を1枚ずつ縮めて消す</td></tr><tr><th>約14mから</th><td style="text-align:left;white-space:normal">同じツタの色と法線を、壁の材質に焼き込む。追加の描画命令と三角形は0</td></tr></table></div>
<p>写真1株を透過の板として重ねる方法は、2つとも採りません。板を壁の凹凸に沿わせれば浮きは直りますが、茂らせるほど透明な部分の塗り重ねが増え、ちらつきも残ります。</p>
<h2>近く・中ほど・遠く・壁沿い</h2>
<figure><img src="images/near.jpg" alt="近景の6方式比較"><figcaption>近く。写真の2方式は、同じ枝ぶりの繰り返しと、壁が透ける細かなすき間が見えます。焼き込みはぼけます。</figcaption></figure>
<figure><img src="images/mid.jpg" alt="中景の6方式比較"><figcaption>中ほど。1枚板は柱の角でまっすぐ宙に張り出します。沿わせた写真は角を回りますが、葉が細かく散って見えます。</figcaption></figure>
<figure><img src="images/far.jpg" alt="遠景の6方式比較"><figcaption>遠く。立体と焼き込みの差は小さくなります。</figcaption></figure>
<figure><img src="images/far-zoom.jpg" alt="遠景の4倍拡大"><figcaption>遠くを4倍に拡大。1枚板は葉が粒になり、間の壁が白く光ります。</figcaption></figure>
<figure><img src="images/side.jpg" alt="壁沿いに見た6方式比較"><figcaption>壁から62cmの位置で、壁に沿って見たところ。厚みの差が最も出る角度です。</figcaption></figure>
<figure><img src="images/transition.jpg" alt="切り替え距離の前後"><figcaption>切り替えの前後。11.5mでは両方が重なる分だけ、立体より平均で5〜7階調（256階調中）暗くなります。すき間は空きません。</figcaption></figure>
<h2>測った値</h2>{T1}
<div class="t"><table><caption>葉と壁のすき間（cm）</caption><tr><th>方式</th><th>中央値</th><th>大きい方から5%</th><th>壁の中に埋まる割合</th></tr>{G}</table></div>
{T3}{T2}{T4}
<p>表の見方：遠くでは、写真の1枚板のほうが立体より描画時間は短く出ました。速さではなく、ちらつきと見た目で外しています。壁に沿わせる写真は、どの距離でも最も重い結果です。</p>
<h2>条件</h2><ul><li>幅約18m・高さ4.5mの石壁に、葉{L["setup"]["leaves"]:,}枚、茎{L["setup"]["stemM"]:.0f}m。立体の2方式は、育ち方も形の並びも同じで、葉の形と絵だけが違います。</li><li>写真の2方式は、同じ写真{L["setup"]["photos"]}枚を、向き・大きさ・左右を変えて同じ範囲に重ねました。立体のツタが覆う面の74%で止めているので、量は完全には同じではありません。まばらな1株だけなら、写真の負荷はずっと小さくなります。</li><li>ちらつきは640×360、風なし、4コマ。3倍の解像度で描いた絵を正解とし、動きそのものの変化は引いています。</li><li>描画時間は960×540の5回の中央値で、GPUのないChromeの値です。実機の速さではありません。影は動かないため最初の1回だけ描き、時間に含めていません。風を入れても影は止まったままです。</li></ul>
<h2>測定版と公開版の違い</h2><p>上の画像と数値は、すべて測定版（コミット 9b6c351）のものです。<a href="index.html">いま動かせる試作</a>は公開版で、「写真の板」2方式の絵だけを差し替えています。</p><ul><li>測定版は、板に S09-001 の1024pxの画像を使いました。公開版は、縦横を4分の1に縮めた256pxです。測定版が中ほどから先で実際に使っていた縮小版と、同じ計算で作りました。</li><li>板の枚数（{L["setup"]["photos"]}枚）、置き方、壁とのすき間、描画命令、三角形、塗る面積は同じです。</li><li>立体、焼き込み、距離で切り替える方式は、画も値も測定版と同じです。</li></ul>{T5}<p>近くの板は、公開版ではぼけるぶん、ちらつきの値が約1.4下がります。方式が良くなったわけではないので、近くの板の評価には測定版の画像と数値を使ってください。測定版の値が上の表とわずかに違うのは、測り直した環境の差です。描画時間は測り直していません。</p>
<h2>弱点</h2><ul><li>iPhone、Android、Mac、Safari、実物のコントローラーは未確認です。</li><li>焼き込みは壁の輪郭からはみ出せません。遠くでは柱の角や壁の上端で、葉の出っ張りが消えます。</li><li>焼き込みの色と法線で、GPUメモリを約26MB使います（計算値）。縦横を半分にすれば約6.5MBですが、見た目は未確認です。</li><li>葉の形は写真から8種類です。約60cmより近くへ寄ると、写真の解像度が足りずぼけ始めます（高さ720画素の画面での計算値）。</li><li>葉の裏から光が透ける表現はありません。横から見ると、葉がやや下向きにそろって見えます。</li><li>切り替え中（約12〜14m）は少し暗くなります。</li><li>反復の目立ちにくさは、画面を見た判断です。数値では測っていません。</li></ul>
<h2>次への教訓</h2><ul><li>葉のような小さく輪郭のはっきりした形は、透過の板より、輪郭に沿って切った三角形のほうがちらつかず、塗る面積も約10分の1で済みました。三角形は増えます。</li><li>透過写真は「板」ではなく「葉の色の原本」として使うと生きます。1株の写真から葉を8枚切り抜けば足りました。</li><li>写真がなくても、式で描いた葉で同じ軽さになります。近くの葉脈は写真のほうが自然です。</li><li>浮いて見えるのを止めたのは、壁の高さに合わせて葉を置くこと、葉の下の陰、葉が壁に落とす影の3つです。</li><li>焼き込みには、葉の影が壁に落ちる分も入れます。入れないと、遠くで急に明るくまばらに見えました。</li><li>次に頼む素材があるなら、葉1枚ずつを大きく写したもの（長辺512px以上、6〜8種、若葉と裏面を含む）が一番効きます。株全体の写真は足りています。</li></ul>
<h2>素材と権利</h2><ul><li>このページで「ツタの写真」と呼んでいるもの（S09-001）は、カメラで撮った写真ではなく、生成AIの画像です。依頼主が自分用に、OpenAI の ChatGPT Work の画像生成で作りました。原寸PNGと1024pxのWebPは、素材台帳のSHA256と一致しました。</li><li>CC0 ではありません。画像そのものや、切り抜いた葉の絵を、第三者が素材として再配布する許諾は付けていません。</li><li>他者の権利を侵害しないこと、著作権が成立することは、どちらも保証しません。</li><li>原本の画像と、切り抜いた葉の絵の単体ファイルは、このフォルダに置いていません。試作のHTMLに埋め込んでいるのは、葉8枚の切り抜き（1枚256px）と、板の比較に使う256pxの縮小画像だけです。埋め込んだ画像も、再配布できる素材ではありません。</li><li>石壁、描いた葉、草、空はすべて自作のコードで作りました。Three.js r180 は MIT です。</li></ul>
</main></body></html>''')
