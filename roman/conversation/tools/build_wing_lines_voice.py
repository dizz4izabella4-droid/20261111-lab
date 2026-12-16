#!/usr/bin/env python3
"""[2026-12-13] 僚機セリフの追加分（conversation/wing_lines.json、ChatGPT台本）を Kokoro で英語の声にする。
声の設定は build_wingman_voice.py と同じ（ハル L2=af_heart 1.0、リン L3=af_bella 1.08、タカモリ CTRL=bm_george 0.95 en-gb）。
出力形式も既存と同じ：mp3・モノラル・22050Hz・32kbps、前後の無音を切って loudnorm I=-16 TP=-1.5。
行の id は w_<key>_<案の番号>_<行の番号>（どちらも1から）。ゲーム側（radio.js loadData）も同じ規則で id を作る。
準備: pip3 install kokoro-onnx soundfile numpy / brew install ffmpeg / kokoro-v1.0.int8.onnx と voices-v1.0.bin
実行: python3 build_wing_lines_voice.py --models <モデルのあるフォルダ> [--lines <wing_lines.json のパスかURL>] [--out <出力先>] [--force]
出力: <out>/audio/<L2|L3|CTRL>/<id>.mp3 と <out>/wing_voice.json（{ id: 秒数 }）
"""
import argparse, json, os, subprocess, tempfile, urllib.request

LINES_URL = 'https://raw.githubusercontent.com/dizz4izabella4-droid/20261111-lab/orbital-winglines/roman/conversation/wing_lines.json'
VOICES = {
    'L2': dict(mix=[['af_heart', 1.0]], speed=1.0, lang='en-us'),
    'L3': dict(mix=[['af_bella', 1.0]], speed=1.08, lang='en-us'),
    'CTRL': dict(mix=[['bm_george', 1.0]], speed=0.95, lang='en-gb'),
}
FILTER = ("silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,"
          "silenceremove=start_periods=1:start_silence=0.05:start_threshold=-50dB,areverse,"
          "loudnorm=I=-16:TP=-1.5:LRA=11")

def load_lines(src):
    if src.startswith('http'):
        with urllib.request.urlopen(src) as r: return json.loads(r.read().decode('utf-8'))
    return json.load(open(src, encoding='utf-8'))

def items(lines):
    for key, variants in lines.items():
        if key == 'ASSUMPTIONS' or not isinstance(variants, list): continue
        for vi, var in enumerate(variants):
            for li, ln in enumerate(var):
                yield ln.get('id') or f'w_{key}_{vi + 1}_{li + 1}', ln   # [2026-12-16] 台詞の名前（id）があればそれで声を決める

def dur(path):
    out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True, check=True)
    return round(float(out.stdout.strip()), 2)

if __name__ == '__main__':
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument('--models', default=os.path.join(here, '..', 'models'))
    ap.add_argument('--model-file', default='kokoro-v1.0.int8.onnx')
    ap.add_argument('--lines', default=LINES_URL)
    ap.add_argument('--out', default=os.path.join(here, '..'))
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    from kokoro_onnx import Kokoro
    import soundfile as sf
    k = Kokoro(os.path.join(a.models, a.model_file), os.path.join(a.models, 'voices-v1.0.bin'))
    st = {s: sum(w * k.get_voice_style(n) for n, w in v['mix']) for s, v in VOICES.items()}
    man, made = {}, 0
    for lid, ln in items(load_lines(a.lines)):
        s = ln['s']
        if s not in VOICES: print('skip (no voice)', lid, s); continue
        out = os.path.join(a.out, 'audio', s, lid + '.mp3')
        if not (os.path.isfile(out) and not a.force):
            v = VOICES[s]
            audio, sr = k.create(ln['en'], voice=st[s], speed=v['speed'], lang=v['lang'])
            os.makedirs(os.path.dirname(out), exist_ok=True)
            with tempfile.TemporaryDirectory() as td:
                wav = os.path.join(td, 't.wav'); sf.write(wav, audio, sr)
                subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wav, '-af', FILTER, '-ac', '1', '-ar', '22050', '-b:a', '32k', out], check=True)
            made += 1
        man[lid] = dur(out)
        print(lid, s, man[lid], ln['en'], flush=True)
    with open(os.path.join(a.out, 'wing_voice.json'), 'w', encoding='utf-8') as f: json.dump(man, f, ensure_ascii=False, indent=1)
    print(f'done: {len(man)} clips (new {made})')
