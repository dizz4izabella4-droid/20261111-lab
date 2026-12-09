#!/usr/bin/env python3
"""チュートリアルの台詞（../tutorial_lines.json）を Kokoro で音声化する [2026-12-09]
春・凛は audio/<L2|L3>/<id>.mp3、機体AI（ミオ）は ../../ai_voice/tut/<id>.mp3。
長さ（dur 秒）と file を tutorial_lines.json に書き戻す。声の設定は build_wingman_voice.py と ai_voice（ミオ）に合わせる。
実行: python3 build_tutorial_voice.py --models <kokoro のモデルがあるフォルダ> [--force]
"""
import argparse, json, os, subprocess, tempfile
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
CONV = os.path.join(HERE, '..')
VOICES = {
    'L2': dict(mix=[['af_heart', 1.0]], speed=1.0, lang='en-us'),
    'L3': dict(mix=[['af_bella', 1.0]], speed=1.08, lang='en-us'),
    'AI': dict(mix=[['af_bella', 0.7], ['jf_alpha', 0.3]], speed=0.95, lang='en-us'),   # ミオ
}
FILTER = ("silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,"
          "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,"
          "loudnorm=I=-16:TP=-1.5:LRA=11")
ap = argparse.ArgumentParser()
ap.add_argument('--models', default=os.path.join(HERE, '..', 'models'))
ap.add_argument('--model-file', default='kokoro-v1.0.onnx')
ap.add_argument('--force', action='store_true')
a = ap.parse_args()
k = Kokoro(os.path.join(a.models, a.model_file), os.path.join(a.models, 'voices-v1.0.bin'))
st = {s: sum(w * k.get_voice_style(n) for n, w in v['mix']) for s, v in VOICES.items()}
src = os.path.join(CONV, 'tutorial_lines.json')
lines = json.load(open(src, encoding='utf-8'))
for key, variants in lines.items():
    for var in variants:
        for ln in var:
            rel = f"ai_voice/tut/{ln['id']}.mp3" if ln['s'] == 'AI' else f"conversation/audio/{ln['s']}/{ln['id']}.mp3"
            out = os.path.join(CONV, '..', rel)
            if a.force or not os.path.isfile(out):
                v = VOICES[ln['s']]
                audio, sr = k.create(ln['en'], voice=st[ln['s']], speed=v['speed'], lang=v['lang'])
                os.makedirs(os.path.dirname(out), exist_ok=True)
                with tempfile.TemporaryDirectory() as td:
                    wav = os.path.join(td, 't.wav'); sf.write(wav, audio, sr)
                    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wav, '-af', FILTER, '-ac', '1', '-ar', '22050', '-b:a', '32k', out], check=True)
                print(ln['id'], flush=True)
            dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], capture_output=True, text=True).stdout.strip())
            ln['file'] = rel; ln['dur'] = round(dur, 2); ln['voiced'] = True
with open(src, 'w', encoding='utf-8') as f:
    json.dump(lines, f, ensure_ascii=False, indent=1); f.write('\n')
print('done')
