# 🌃 미드나이트 132의 곡 파일 만들기 (docs/dev/paddle-myth.md 11장). 네온 출근길 곡(gaiden.mp3)의 57마디부터 10박(점수·컷신용) + 승리 포즈용 132 BPM 판
#  쓰는 법: pip install librosa soundfile → python3 scripts/paddle/keytar-song.py
import librosa, numpy as np, soundfile as sf, subprocess, tempfile, os
R = os.path.join(os.path.dirname(__file__), '../..'); SR = 44100; BPM = 113.2; B = 60 / BPM; BAR = 57
y, _ = librosa.load(f'{R}/public/until09/audio/gaiden.mp3', sr=SR, mono=True)
at = lambda beat: int(round((0.085 + (BAR * 4 + beat) * B) * SR))
out = np.zeros(int(16.3 * SR)); a = y[at(0):at(10)]; out[:len(a)] = a
# 8초: 승리 포즈. 2.8초가 4박(멜로디가 치고 나오는 곳)이 되게, 132 BPM으로 빠르게(음높이는 그대로)
src = y[at(4 - 2.8 / (60 / 132)):][:int(8.3 * 132 / BPM * SR)]
with tempfile.TemporaryDirectory() as d:
    sf.write(f'{d}/a.wav', src, SR); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/a.wav', '-af', f'rubberband=tempo={132 / BPM}', f'{d}/b.wav'], check=True)
    w, _ = sf.read(f'{d}/b.wav'); w = w[:int(8.2 * SR)]; w[-int(1.6 * SR):] *= np.linspace(1, 0, int(1.6 * SR)) ** 1.5; out[8 * SR:8 * SR + len(w)] = w
    out *= 0.9 / np.abs(out).max(); sf.write(f'{d}/o.wav', out, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/o.wav', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1', f'{R}/src/sounds/keytar-song.mp3'], check=True)
