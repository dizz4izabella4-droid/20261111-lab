# 台本の一覧（番号つき）を作る。使い方: python3 -I build_scripts_all.py <git作業フォルダ> <出力.txt>
# 番号は区画ごとに固定：0001〜 FIRST FEATHER／1001〜 SPEARPOINT／2001〜 EMBER LINE／3001〜 ランダムイベント（1件100番ずつ）／4001〜 ミッション中の無線（1場面100番ずつ）
import json, subprocess, sys
repo, out = sys.argv[1], sys.argv[2]
def show(ref, path):
    try: return json.loads(subprocess.run(['git','-C',repo,'show',f'{ref}:{path}'],capture_output=True,check=True).stdout.decode('utf-8'))
    except Exception: return None
WHO = {'CTRL':'タカモリ','L2':'ハル','L3':'リン','AI':'ミオ','CARGO':'船長','RESC':'回収船','TUG':'作業船','DEPOT':'補給基地','MINER':'採掘船','WORKER':'作業員'}
L = []
def head(t): L.append(''); L.append(t)
def line(n, who, ja): L.append(f'{n:04d} {who}：{ja}')
L.append('ORBITAL LANCER 台本一覧（採用ずみ）')
L.append('直してほしい行は、番号で教えてください（例：「2015を直して」）。番号は区画ごとに決まっていて、あとから台本が増えても今の番号は変わりません。')
L.append('区画：0001〜 FIRST FEATHER（チュートリアル）／1001〜 SPEARPOINT（初回任務）／2001〜 EMBER LINE／3001〜 宇宙のランダムイベント（1件100番ずつ）／4001〜 ミッション中の無線（1場面100番ずつ、台本待ち）')
# FIRST FEATHER
t = show('origin/relay/ember-line','roman/docs/relay/tutorial_lines_v2.json') or show('origin/main','roman/conversation/tutorial_lines.json')   # 2026-12-14 作り直し版（採用）を優先
head('■ FIRST FEATHER（チュートリアル）'); n = 1
for k, vars_ in t.items():
    if not isinstance(vars_, list): continue
    L.append(f'［{k}］')
    for v in vars_:
        for x in v: line(n, WHO.get(x['s'], x['s']), x['ja']); n += 1
# SPEARPOINT
m = show('origin/main','roman/conversation/m1_lines.json')
head('■ SPEARPOINT（初回任務）'); n = 1001; ph = None
for x in m:
    if x.get('phase') != ph: ph = x.get('phase'); L.append(f'［場面 {ph}］')
    line(n, x['speaker'], x['ja']); n += 1
# EMBER LINE
e = show('origin/main','roman/conversation/ember_lines.json')
head('■ EMBER LINE'); n = 2001; tr = None
for x in e['lines']:
    if x['trigger'] != tr: tr = x['trigger']; L.append(f'［{e["keys"].get(tr, tr)}］')
    line(n, WHO.get(x['s'], x['s']), x['ja']); n += 1
# ランダムイベント
r = show('origin/rescue-base','roman/conversation/random_event_lines.json')
NAME = [('cargo','貨物船の救援'),('pods','救命ポッドの護衛'),('tug','止まった作業船'),('tanks','流れてくる燃料タンク'),('miner','採掘船の護衛'),('robot','迷子の作業ロボ'),('buoy','ブイ修理の見張り')]
head('■ 宇宙のランダムイベント')
for i, (ev, nm) in enumerate(NAME):
    L.append(''); L.append(f'◆ {i+1}. {nm}'); n = 3001 + 100 * i; tr = None
    for x in r['lines']:
        if x['event'] != ev: continue
        if x['trigger'] != tr: tr = x['trigger']; L.append(f'［{r["keys"].get(tr, tr)}］')
        line(n, WHO.get(x['s'], x['s']), x['ja']); n += 1
# ミッション中の無線（採用されたら mission_lines.json から）
ml = show('origin/main','roman/conversation/mission_lines.json')
head('■ ミッション中の無線')
if not ml: L.append('（台本待ち。ChatGPT Work が書いたら、ここに 4001〜 で入ります）')
else:
    for k, vars_ in ml.items():
        if k == 'ASSUMPTIONS' or not isinstance(vars_, list): continue
        L.append(f'［{k}］')
        for v in vars_:
            for x in v: line(x['no'], WHO.get(x['s'], x['s']), x['ja'])
open(out, 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print(sum(1 for l in L if l[:4].isdigit()))
