#!/usr/bin/env python3
"""極太レーザー照射シークエンスの音声を、laser_sequence_lines.md の表どおりに作る。
出力は roman/ からの相対パス（ai_voice/seq/*.mp3, conversation/audio/<話者>/*.mp3）と laser_lines.json。
準備と実行（Mac）: pip3 install kokoro-onnx soundfile numpy / brew install ffmpeg / モデルは ai_voice/build_ai_voice.py の README と同じ
  python3 build_laser_voice.py --models <モデルのフォルダ> [--force]
"""
import argparse, json, os, re, subprocess, tempfile
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
VOICES = {
    'AI':   dict(mix=[['af_bella', .7], ['jf_alpha', .3]], speed=.95, lang='en-us'),   # ミオ
    'L2':   dict(mix=[['af_heart', 1.0]], speed=1.0, lang='en-us'),                    # 春
    'L3':   dict(mix=[['af_bella', 1.0]], speed=1.08, lang='en-us'),                   # 凛
    'CTRL': dict(mix=[['bm_george', 1.0]], speed=.95, lang='en-gb'),                   # 艦長（案）
}
SPEED_OVERRIDE = {'ai_voice/seq/seq_ready.mp3': 0.8}                                   # 「撃てます」だけ遅く
WING_FILTER = ("silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,"
               "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,"
               "loudnorm=I=-16:TP=-1.5:LRA=11")      # wingman_voice と同じ

def parse(md):
    rows = []; group = ''
    for line in open(md, encoding='utf-8'):
        if line.startswith('## '): group = line[3:].strip()
        if not line.startswith('|'): continue
        c = [x.strip() for x in line.strip().strip('|').split('|')]
        f = next((re.sub('`', '', x) for x in c if re.fullmatch(r'`[\w/.-]+\.mp3`', x)), None)
        if not f: continue
        i = c.index('`' + f + '`')
        if f.startswith('ai_voice/'): sp, en, ja = 'AI', c[i + 1], c[i + 2]
        else: sp, en, ja = c[i + 1], c[i + 2], c[i + 3]
        rows.append(dict(file=f, s=sp, en=en, ja=ja, group=group, no=c[0]))
    return rows

def prep(x, sr):   # ai_voice/build_ai_voice.py の prep と同じ（RMS -20dBFS、ピーク -1dBFS 以内）
    thr = 10 ** (-45 / 20); idx = np.where(np.abs(x) > thr)[0]
    if len(idx): x = x[max(0, idx[0] - int(.01 * sr)): idx[-1] + int(.03 * sr)]
    x = x * (10 ** (-20 / 20) / (np.sqrt(np.mean(x ** 2)) + 1e-9))
    pk = np.max(np.abs(x)); x = x * (.89 / pk) if pk > .89 else x
    f = int(.004 * sr); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    return x

def dur(p):
    return round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', p],
                                      capture_output=True, text=True, check=True).stdout), 2)

ap = argparse.ArgumentParser()
ap.add_argument('--models', default=os.path.join(HERE, 'models')); ap.add_argument('--model-file', default='kokoro-v1.0.int8.onnx')
ap.add_argument('--force', action='store_true'); a = ap.parse_args()
rows = parse(os.path.join(HERE, 'laser_sequence_lines.md'))
k = Kokoro(os.path.join(a.models, a.model_file), os.path.join(a.models, 'voices-v1.0.bin'))
st = {s: sum(w * k.get_voice_style(n) for n, w in v['mix']) for s, v in VOICES.items()}
for r in rows:
    out = os.path.join(HERE, r['file']); v = VOICES[r['s']]
    if not (os.path.isfile(out) and not a.force):
        os.makedirs(os.path.dirname(out), exist_ok=True)
        audio, sr = k.create(r['en'], voice=st[r['s']], speed=SPEED_OVERRIDE.get(r['file'], v['speed']), lang=v['lang'])
        with tempfile.TemporaryDirectory() as td:
            wav = os.path.join(td, 't.wav')
            if r['s'] == 'AI':
                sf.write(wav, prep(np.asarray(audio, dtype=np.float32), sr), sr)
                cmd = ['ffmpeg', '-y', '-v', 'error', '-i', wav, '-ac', '1', '-ar', '22050', '-b:a', '32k', out]
            else:
                sf.write(wav, audio, sr)
                cmd = ['ffmpeg', '-y', '-v', 'error', '-i', wav, '-af', WING_FILTER, '-ac', '1', '-ar', '22050', '-b:a', '32k', out]
            subprocess.run(cmd, check=True)
    r['dur'] = dur(out); print(f"{r['file']:<58} {r['s']:<5} {r['dur']:>4}s  {r['en'][:40]}", flush=True)
json.dump(rows, open(os.path.join(HERE, 'laser_lines.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('done', len(rows), 'files')
