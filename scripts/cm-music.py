# 09시 길 음악 늘리기: 원래 곡(public/until09/audio)의 앞부분을 더 반복해서 터지는 자리를 60초(9시 정각)에 맞춘다.
# 쓰는 법: python3 scripts/cm-music.py morning|evening|night [내보낼 폴더]   (ffmpeg, numpy 필요)
# seq = 박자 번호로 [시작, 끝)을 이어 붙인 순서. drop = 터지는 박. loop = 반복해서 돌아갈 박(60초 뒤 첫 번째)
import subprocess, sys, os, numpy as np
A = os.path.join(os.path.dirname(__file__), '../public/until09/audio')
SONG = {
    'morning': dict(bpm=134.7, drop=63, pre=[(0, 50), (18, 36), (20, 44), (20, 63)], post=[(63, 115), (67, 138), (26, 67)], loop=67, gain=[(0, -2.5)]),
    'evening': dict(bpm=105, drop=32, pre=[(0, 12), (4, 12), (4, 12), (4, 28)] + [(20, 28)] * 5 + [(20, 32)], post=[(32, 84), (36, 92), (24, 36)], loop=36, gain=[(0, 4), (16, 0)]),
    'night':   dict(bpm=119.9, drop=71, pre=[(0, 50), (18, 34), (18, 71)], post=[(71, 100), (76, 116), (28, 76)], loop=76, gain=[(0, -2.5)]),
}
SR = 44100
def load(k):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{A}/{k}.mp3', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2)
def onset(m, H=128, N=2048):   # 22050Hz 한 줄 소리 → 음이 시작되는 세기
    w = np.hanning(N); n = (len(m) - N) // H
    L = np.log1p(20 * np.array([np.abs(np.fft.rfft(m[i*H:i*H+N] * w)) for i in range(n)], np.float32))
    o = np.r_[0, np.maximum(np.diff(L, axis=0), 0).sum(1)]
    o = np.maximum(o - np.convolve(o, np.ones(171) / 171, 'same'), 0)
    return o / o.std(), 22050 / H, N / 2 / 22050
def beats(o, F, t0, bpm):
    P = 60 / bpm * F; n = len(o); sc = o.copy(); bp = np.full(n, -1)
    lag = np.arange(int(P * .8), int(P * 1.25)); pen = -300 * np.log(lag / P) ** 2
    for i in range(lag[-1], n):
        c = sc[i - lag] + pen; j = c.argmax(); sc[i] = o[i] + c[j]; bp[i] = i - lag[j]
    i = int(n - P * 3 + np.argmax(sc[int(n - P * 3):])); B = []
    while i >= 0: B.append(i); i = bp[i]
    return np.array(B[::-1]) / F + t0
def build(k):
    s = SONG[k]; x = load(k); m = x.mean(1)[::2]
    o, F, t0 = onset(m); B = beats(o, F, t0, s['bpm'])
    def fix(e, b):   # 끊는 자리(e)와 이어질 자리(b)의 앞뒤 2박이 가장 잘 겹치게 b를 조금 옮김
        W = int((B[e + 1] - B[e]) * 2 * F); ie, ib = (int((B[q] - t0) * F) for q in (e, b)); lo = min(W, ib - 12)
        u = o[ie - lo:ie + W]; return max((float(u @ o[ib - lo + d:ib + W + d]), d) for d in range(-9, 10))[1] / F
    X = int(.012 * SR); PRE = .014   # 박 바로 앞에서 0.024초 겹치기
    seq = s['pre'] + s['post']; out = np.zeros((0, 2), np.float32); at = {}; off = 0.; log = []
    for i, (a, e) in enumerate(seq):
        ta = 0. if i == 0 else B[a] + off - PRE
        if i == len(s['pre']): at['drop'] = len(out) / SR + PRE
        ne = seq[i + 1] if i + 1 < len(seq) else None
        te = B[e] - PRE
        seg = x[int(ta * SR) - (X if i else 0):int(te * SR) + (X if ne else int(1.5 * SR))].copy()
        if i < len(s['pre']):   # 터지기 전 소리 크기
            g = np.zeros(len(seg)); t = np.arange(len(seg)) / SR + ta
            for b, db in s['gain']: g[t >= (B[b] - PRE if b else 0)] = db
            z = int(.02 * SR); g = np.convolve(np.pad(g, z, 'edge'), np.ones(2*z+1) / (2*z+1), 'valid'); seg *= (10 ** (g / 20))[:, None].astype(np.float32)
        if a <= s['loop'] < e or (ne is None and e == s['loop']):
            if i >= len(s['pre']): at.setdefault('loops', []).append((len(out) - (X if i else 0)) / SR + (B[s['loop']] - ta) + (X / SR if i else 0))
        if i:
            f = np.linspace(0, np.pi / 2, 2 * X)[:, None]; same = seq[i - 1][1] == a
            p, q = (np.cos(f) ** 2, np.sin(f) ** 2) if same else (np.cos(f), np.sin(f))
            out = np.vstack([out[:-2 * X], out[-2 * X:] * p + seg[:2 * X] * q, seg[2 * X:]]).astype(np.float32)
            # 겹친 만큼 자리 맞춤: 두 조각이 X씩 더 가져왔으므로 길이는 그대로
        else: out = seg
        off = fix(e, ne[0]) if ne and ne[0] != e else 0.
    # drop 자리 = 앞 조각 길이의 합
    return x, B, out, at
if __name__ == '__main__':
    k = sys.argv[1]; dst = sys.argv[2] if len(sys.argv) > 2 else A
    x, B, out, at = build(k)
    # 조각 끝에는 X만큼 더 붙어 있어 drop은 X 앞
    X = .012; drop = at['drop'] - X; l0 = at['loops'][0] - X; l1 = at['loops'][-1] - X
    r = drop / 60.0   # 60초에 딱 맞게 아주 조금 빠르게/느리게
    out = out * min(1, .84 / np.abs(out).max()); f = f'{dst}/{k}-long.mp3'
    out[-int(.4 * SR):] *= np.linspace(1, 0, int(.4 * SR))[:, None]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(int(round(SR * r))), '-ac', '2', '-i', '-', '-ar', '44100', '-b:a', '112k', f], input=out.astype(np.float32).tobytes(), check=True)
    print(k, 'raw drop %.3f 빠르기 x%.4f | loop start %.3f end %.3f | 길이 %.1f' % (drop, r, l0 / r, l1 / r, len(out) / SR / r))
