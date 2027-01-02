# 🌃 미드나이트 132의 노래 파일 만들기 (docs/dev/paddle-myth.md 11장). 네온 출근길 곡(gaiden.mp3)의 57마디부터 8마디를
#  멜로디 / 베이스 / 드럼 셋으로 나눔(셋을 더하면 원래 곡) + 승리 포즈용 132 BPM 판. 쓰는 법: pip install librosa soundfile → python3 scripts/paddle/keytar-song.py
import librosa, numpy as np, soundfile as sf, subprocess, tempfile, os
R = os.path.join(os.path.dirname(__file__), '../..'); SR = 44100; BPM = 113.2; B = 60 / BPM; BAR = 57
y, _ = librosa.load(f'{R}/public/until09/audio/gaiden.mp3', sr=SR, mono=True)
at = lambda beat: int(round((0.085 + (BAR * 4 + beat) * B) * SR))
pad = SR; a0, a1 = at(0) - pad, at(36) + pad
S = librosa.stft(y[a0:a1], n_fft=4096, hop_length=1024); H, P = librosa.decompose.hpss(S, margin=1.0, kernel_size=(31, 31))
f = librosa.fft_frequencies(sr=SR, n_fft=4096)[:, None]; hi = np.clip((f - 130) / 60, 0, 1)  # 130~190Hz에서 넘어감
inv = lambda X: librosa.istft(X, hop_length=1024, length=a1 - a0)
stems = [inv(H * hi), inv(H * (1 - hi)), inv(P)]; i = lambda beat: at(beat) - a0
out = np.zeros(int(68.5 * SR)); n = i(32) - i(0); x = int(0.012 * SR); ramp = np.linspace(0, 1, x)
for k, s in enumerate(stems):  # 0·20·40초에 하나씩. 32박 뒤엔 처음 4박을 이어 붙임(되돌아가도 끊기지 않게)
    loop = s[i(0):i(0) + n + x].copy(); head = s[i(0):i(4)].copy(); head[:x] = head[:x] * ramp + loop[n:] * (1 - ramp)
    seg = np.concatenate([loop[:n], head]); out[k * 20 * SR:k * 20 * SR + len(seg)] = seg
# 60초: 승리 포즈. 2.8초가 4박(멜로디가 치고 나오는 곳)이 되게, 132 BPM으로 빠르게(음높이는 그대로)
q = BPM / 132; lead = 2.8 / (60 / 132); src = y[at(4 - lead):at(4 - lead) + int(8.3 / q * SR)]
with tempfile.TemporaryDirectory() as d:
    sf.write(f'{d}/a.wav', src, SR); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/a.wav', '-af', f'rubberband=tempo={132 / BPM}', f'{d}/b.wav'], check=True)
    w, _ = sf.read(f'{d}/b.wav'); w = w[:int(8.2 * SR)]; w[-int(1.6 * SR):] *= np.linspace(1, 0, int(1.6 * SR)) ** 1.5; out[60 * SR:60 * SR + len(w)] = w
    out *= 0.9 / np.abs(out).max(); sf.write(f'{d}/o.wav', out, SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{d}/o.wav', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '56k', '-map_metadata', '-1', f'{R}/src/sounds/keytar-song.mp3'], check=True)
rms = lambda v: round(20 * np.log10(np.sqrt((v ** 2).mean())), 1)
print('멜로디·베이스·드럼 dB', [rms(out[k * 20 * SR:k * 20 * SR + n]) for k in range(3)], '승리', rms(w), '합-원곡', rms(sum(s[i(0):i(32)] for s in stems) - y[at(0):at(32)]))
