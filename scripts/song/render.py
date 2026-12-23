"""🎼 심해 합주 소리 만들기: score.py 악보 → A 오케스트라 록(FluidR3 진짜 악기 소리, MIT) · B 네온 신스(코드로 만든 소리)
준비: apt install fluidsynth fluid-soundfont-gm ffmpeg · pip install numpy scipy
실행: python scripts/song/render.py [A|B ...]   → public/song/{a,b}-{drums,bass,melody,back}.mp3 + public/song/score.json
파트를 따로 껐다 켜야 해서(놓치면 그 악기만 사라짐) 파일을 네 개로 나눈다. 네 파일을 그냥 더하면 노래."""
import json, os, struct, subprocess, sys, tempfile, warnings
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt
import score as S

warnings.filterwarnings('ignore', category=wavfile.WavFileWarning)

SR = 44100
SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/song')
LEN = S.t(S.END_BEAT) + S.TAIL
N = int(LEN * SR)
rnd = np.random.default_rng(7)
db = lambda x: 10 ** (x / 20)
hz = lambda n: 440 * 2 ** ((n - 69) / 12)


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=0)


# ── 미디 파일 쓰기 (1틱 = 1ms)
def vlq(n):
    out = [n & 127]
    while n := n >> 7:
        out.insert(0, (n & 127) | 128)
    return bytes(out)


def midi(notes, prog, drum=False):
    ch, ev = (9 if drum else 0), []
    for (b, d, n, v) in notes:
        a = int(round(S.t(b) * 1000))
        z = max(a + 25, int(round(S.t(b + d) * 1000)) - 6)
        ev += [(a, 1, bytes([0x90 | ch, n, int(min(127, max(1, v)))])), (z, 0, bytes([0x80 | ch, n, 0]))]
    ev.sort(key=lambda e: (e[0], e[1]))
    trk, last = b'\x00\xff\x51\x03' + (480000).to_bytes(3, 'big') + b'\x00' + bytes([0xC0 | ch, prog]), 0
    for (tk, _, m) in ev:
        trk += vlq(tk - last) + m
        last = tk
    trk += b'\x00\xff\x2f\x00'
    return b'MThd' + struct.pack('>IHHH', 6, 0, 1, 480) + b'MTrk' + struct.pack('>I', len(trk)) + trk


def fit(x):
    x = x[:N]
    return np.pad(x, ((0, N - len(x)), (0, 0)))


def play(mid):                                # 미디 → 소리 (fluidsynth, 울림 없이)
    with tempfile.TemporaryDirectory() as d:
        open(d + '/x.mid', 'wb').write(mid)
        subprocess.run(['fluidsynth', '-ni', '-q', '-R', '0', '-C', '0', '-g', '0.6', '-r', str(SR), '-O', 'float', '-T', 'wav', '-F', d + '/x.wav', SF2, d + '/x.mid'],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return wavfile.read(d + '/x.wav')[1].astype(np.float64)


def late(notes, prog):                        # 이 악기가 누른 뒤 몇 초 만에 '소리났다' 싶은가 (떨어진 음 6개를 쳐서 가장 큰 크기의 20%에 닿는 때, 최대 45ms)
    ps = sorted(n[2] for n in notes)
    x = np.abs(play(midi([(2 + i * 2, .4, ps[int((i + .5) / 6 * len(ps))], 100) for i in range(6)], prog))).max(1)
    out = []
    for i in range(6):
        a = int(S.t(2 + i * 2) * SR)
        e = np.maximum.reduceat(x[a:a + int(.25 * SR)], np.arange(0, int(.25 * SR), 88))   # 2ms마다
        out.append(np.argmax(e > e.max() * .2) * .002)
    return min(.045, float(np.median(out)))


def sf(notes, prog, gain=0, pan=0, drum=False):   # 악기 하나 연주 — 늦게 울리는 악기(현·나팔)는 그만큼 앞당겨 박자에 딱
    x = play(midi(notes, prog, drum))
    k = 0 if drum else int(late(notes, prog) * SR)
    x = fit(x[k:])
    return x * db(gain) * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * np.sqrt(2)


# ── 울림(큰 홀) · 누르기(컴프) · 부드러운 자르기
def hall(sec, dark):
    n = int(sec * SR)
    ir = rnd.standard_normal((n, 2)) * np.exp(-6.9 * np.arange(n) / n)[:, None]
    ir = filt(filt(ir, 'lowpass', dark), 'highpass', 220)
    ir[: int(.012 * SR)] = 0
    return ir / np.sqrt((ir ** 2).sum(0))


def wet(x, ir, amt):
    return x + fftconvolve(x, ir, axes=0)[:N] * amt


def comp(x, thr=-18, ratio=3, rel=.12):      # 큰 소리 누르기 (5ms마다 크기를 재서)
    h = int(.005 * SR)
    pk = np.abs(x).max(1)
    e = np.maximum.reduceat(pk, np.arange(0, len(pk), h))
    env, c, k = np.zeros_like(e), 0.0, np.exp(-.005 / rel)
    for i, v in enumerate(e):
        c = max(v, c * k)
        env[i] = c
    over = np.maximum(0, 20 * np.log10(env + 1e-9) - thr)
    g = db(-over * (1 - 1 / ratio))
    return x * np.interp(np.arange(len(x)), np.arange(len(g)) * h, g)[:, None]


def sat(x, d=1.0):
    return np.tanh(x * d) / d


def ramp(pts):                                # [(박, dB)] 크기 변화
    return db(np.interp(np.arange(N) / SR, [S.t(b) for b, _ in pts], [v for _, v in pts]))[:, None]


# ── 함께 쓰는 소리: 파도 · 🐋 고래 노래(부드럽게 미끄러지는 낮은 소리)
def add(buf, at, x, g=1.0, pan=0.0):
    i = int(at * SR)
    x = x[: max(0, N - i)]
    buf[i: i + len(x), 0] += x * g * np.cos((pan + 1) * np.pi / 4) * 1.414
    buf[i: i + len(x), 1] += x * g * np.sin((pan + 1) * np.pi / 4) * 1.414


def whale(sec, pts):
    n = int(sec * SR); tt = np.arange(n) / SR
    f = np.interp(tt / sec, [p[0] for p in pts], [p[1] for p in pts]) * (1 + .012 * np.sin(2 * np.pi * 5.2 * tt))
    ph = 2 * np.pi * np.cumsum(f) / SR
    e = np.sin(np.pi * np.clip(tt / sec, 0, 1)) ** .7
    return (np.sin(ph) + .35 * np.sin(2 * ph) + .12 * np.sin(3 * ph)) * e


def sea():
    x = filt(filt(rnd.standard_normal((N, 2)), 'lowpass', 900), 'highpass', 120)
    tt = np.arange(N) / SR
    return x * (.6 + .4 * np.sin(2 * np.pi * tt / 5.5))[:, None] * ramp([(0, -26), (14, -28), (24, -50), (40, -90)])


def whales():
    w = np.zeros((N, 2))
    add(w, S.t(3), whale(3.6, [(0, 185), (.35, 247), (.7, 220), (1, 123)]), .10, -.4)
    add(w, S.t(10), whale(3.2, [(0, 147), (.5, 294), (1, 185)]), .09, .4)
    add(w, S.t(284) + .6, whale(3.6, [(0, 185), (.4, 370), (.75, 294), (1, 247)]), .14, 0)
    return w


def octave(notes, o, dv=0, a=0, z=999, long=1.0):
    return [(b, d * long, n + 12 * o, v + dv) for (b, d, n, v) in notes if a <= b < z]


STARS = [(b, .5, n, v) for b, n, v in [(0, 83, 60), (2.5, 90, 46), (4, 86, 56), (5.5, 95, 42), (7, 90, 50), (8, 88, 58), (9.5, 83, 46), (10.5, 91, 48), (12, 86, 60), (13, 90, 54), (14, 95, 58), (14.5, 91, 52), (15, 90, 56), (15.5, 86, 50)]]


def comping(a, z, offs, dur, vel, up=0):      # 화음을 정해진 박자 자리(2박 안)에 짚기
    return [(b + o, dur, n + up, vel) for b in range(a, z, 2) for o in offs for n in S.chord_at(b)[1]]


def power(a, z, dur=.45, vel=92):             # 전기 기타 파워코드 (바탕음 + 다섯째 음 + 옥타브)
    out = []
    for b in range(a, z, 2):
        r = S.chord_at(b)[0] + 12
        r = r + 12 if r < 40 else r
        for j in range(4):
            out += [(b + j * .5, dur, r + k, vel + (8 if j == 0 else 0)) for k in (0, 7, 12)]
    return out


def hits(notes, vel=118):
    return [(h, .8 if h != 284 else 3.5, n, vel) for h in S.HITS for n in notes]


# ══ A 오케스트라 록 ══
def make_a():
    M, W, C, R, F, E = S.melody(), 16, 80, 144, 208, 272
    tremolo = [(0, 15.5, 35, 62), (0, 15.5, 42, 54), (8, 7.5, 47, 60)]
    roll = [(b / 4, .3, 35, 26 + b * .6) for b in range(32, 64)]
    long_ch = lambda a, z, up, v: [(b, 1.95, n + up, v) for b in range(a, z, 2) for n in S.chord_at(b)[1]]
    J = {
        # 멜로디: 살금살금(파곳 + 뜯는 현) → 현악 → 나팔 → 다 같이
        'm_pizz': (octave(M, 0, 14, W, C), 45, 5, -.1), 'm_basn': (octave(M, 0, -4, W, C, .6), 70, -1, .1), 'm_clar': (octave(M, 1, -10, W + 16, C, .6), 71, -3, .2),
        'm_str': (octave(M, 1, 8, C, E, .75), 48, 2, -.2), 'm_oboe': (octave(M, 2, -8, C, R, .7), 68, -5, .25), 'm_pizz2': (octave(M, 1, 16, C, R), 45, 3, 0),
        'm_trp': (octave(M, 1, 10, R, 999, .8), 56, -1, .15), 'm_str2': (octave(M, 2, 8, R, 999, .85), 48, 0, -.25), 'm_xyl': (octave(M, 2, -6, R, 999), 13, -5, .3),
        'm_gtr': (octave(M, 1, 4, F, 999, .95), 30, -10, -.15), 'm_picc': (octave(M, 3, -14, F, 999, .7), 72, -9, .3), 'm_tbn': (octave(M, 0, 10, F, 999, .8), 57, -3, .1),
        # 베이스: 뜯는 콘트라베이스 → 손가락 베이스 → 피크 베이스
        'b_cb': ([n for n in S.bass() if n[0] < C], 32, 5, 0), 'b_piz': (octave(S.bass(), 0, 10, 0, C), 45, 1, 0),
        'b_fing': ([n for n in S.bass() if C <= n[0] < R], 33, 4, 0), 'b_pick': ([n for n in S.bass() if n[0] >= R], 34, 4, 0), 'b_tuba': (octave(S.bass(), 0, 0, F), 58, -5, 0),
        # 반주
        'k_trem': (tremolo, 44, -4, 0), 'k_timp': (roll + [(h, .8, 35, 120) for h in S.HITS] + [(s, 1, 35, 104) for s in (C, R, F)], 47, 0, 0),
        'k_cel': (STARS, 8, -1, .2), 'k_bell': ([(0, 4, 59, 60), (C - .01, 3, 71, 60), (R, 3, 71, 72), (F, 3, 71, 84), (284, 4, 71, 110)], 14, -8, -.3),
        'k_viola': (comping(W, C, (1,), .3, 58), 45, -3, .35), 'k_stac': (comping(C, R, (.5, 1.5), .3, 70, 12), 48, -7, .35),
        'k_horn': (long_ch(C, F, 0, 62), 60, -9, -.35), 'k_gtrL': (power(R, E, .3), 29, -17, -.75), 'k_gtrR': (power(R, E, .3, 88), 30, -20, .75),
        'k_choir': (long_ch(F, E, 12, 84) + hits((59, 62, 66, 71)), 52, -8, 0), 'k_brass': ([(b, .6, n, 104) for b in range(F, E, 16) for n in (47, 54, 59, 62)] + hits((47, 54, 59, 62, 66)), 61, -7, .1),
        'k_orch': (hits((59,), 112), 55, -9, 0),
    }
    with ThreadPoolExecutor(4) as ex:
        futs = {k: ex.submit(sf, n, p, g, pan) for k, (n, p, g, pan) in J.items()}
        futs['d'] = ex.submit(sf, [n for n in S.drums() if n[0] < C], 48, 5, 0, True)      # 오케스트라 북
        futs['d0'] = ex.submit(sf, [n for n in S.drums() if n[0] < C and n[2] != S.SN], 0, 2, 0, True)
        futs['d2'] = ex.submit(sf, [n for n in S.drums() if n[0] >= C], 16, 3, 0, True)    # 록 북
        X = {k: f.result() for k, f in futs.items()}
    pick = lambda p: sum(v for k, v in X.items() if k.startswith(p))
    ir = hall(1.6, 5200)
    d = X['d0'] * ramp([(0, 5), (80, 5), (80.1, 0)]) + X['d'] * .5 + X['d2']
    drums = comp(wet(d, ir, .10), -16, 3)
    bass = comp(filt(pick('b_'), 'highpass', 32), -20, 4)
    mel = comp(wet(filt(pick('m_'), 'highpass', 70), ir, .18), -18, 2.5)
    back = comp(wet(filt(pick('k_'), 'highpass', 45), ir, .35), -18, 2.5) * ramp([(0, -7), (15, -5), (16, 0)])
    return drums, bass, mel, back


# ══ B 네온 신스 ══
def saw(f, n, ph=0.0):                        # 거친 소리 안 나게 다듬은 톱니파
    dt = f / SR
    p = (ph + dt * np.arange(n)) % 1
    y = 2 * p - 1
    a, z = p < dt, p > 1 - dt
    u = p[a] / dt; y[a] -= u + u - u * u - 1
    u = (p[z] - 1) / dt; y[z] -= u * u + u + u + 1
    return y


def env(n, a, d, sus, r):
    tt = np.arange(n) / SR
    e = np.minimum(1, tt / a) * (sus + (1 - sus) * np.exp(-np.maximum(0, tt - a) / d))
    k = min(n, int(r * SR)); e[n - k:] *= np.linspace(1, 0, k)
    return e


def synth(notes, voices=1, det=0, a=.004, d=.18, sus=.3, r=.05, dark=900, bright=6000, bd=.07, square=False, width=0.0, gain=0.0):
    lo, hi = np.zeros((N, 2)), np.zeros((N, 2))   # 어두운 층은 길게, 밝은 층은 짧게 → '뾱' 하고 닫히는 소리
    for (b, dur, m, v) in notes:
        n = int((S.t(b + dur) - S.t(b) + r) * SR)
        for k in range(voices):
            c = (k / (voices - 1) - .5) * 2 if voices > 1 else 0
            f = hz(m) * 2 ** (det * c / 1200)
            ph = rnd.random()
            w = saw(f, n, ph)
            if square: w = (w - saw(f, n, ph + .5)) * .7
            g = (v / 127) ** 1.5 / voices ** .6
            add(lo, S.t(b), w * env(n, a, d, sus, r), g, c * width)
            add(hi, S.t(b), w * env(n, a, bd, sus * .55, r), g, c * width)
    return (filt(lo, 'lowpass', dark) + filt(filt(hi, 'highpass', dark), 'lowpass', bright, 4) * 1.5) * db(gain)


def drum_kit():
    tt = lambda s: np.arange(int(s * SR)) / SR
    q = tt(.34); kick = np.sin(2 * np.pi * (47 * q + 3.1 * (1 - np.exp(-q * 38)))) * np.exp(-q * 9.5) + rnd.standard_normal(len(q)) * np.exp(-q * 500) * .25
    q = tt(.26); nz = filt(rnd.standard_normal(len(q)), 'highpass', 1300)
    snare = nz * np.exp(-q * 17) * .5 + np.sin(2 * np.pi * 195 * q) * np.exp(-q * 26) * .7
    clap = filt(filt(rnd.standard_normal(len(q)), 'highpass', 800), 'lowpass', 5500) * (sum(np.exp(-np.maximum(0, q - o) * 140) * (q >= o) for o in (0, .011, .022)) * .4 + np.exp(-q * 20) * .5)
    q = tt(.05); ch = filt(rnd.standard_normal(len(q)), 'highpass', 7500) * np.exp(-q * 85)
    q = tt(.22); oh = filt(rnd.standard_normal(len(q)), 'highpass', 6800) * np.exp(-q * 16)
    q = tt(1.9); cr = filt(rnd.standard_normal(len(q)), 'highpass', 4200) * np.exp(-q * 2.6)
    q = tt(.3); tom = lambda f: np.sin(2 * np.pi * (f * q + f * .035 * (1 - np.exp(-q * 30)))) * np.exp(-q * 11)
    return {S.K: (kick, 1), S.SN: (snare + clap * .6, .55), S.SS: (clap, .5), S.CH: (ch, .5), S.TB: (ch, .5), S.RD: (ch, .6), S.OH: (oh, .4), S.CR: (cr, .34), S.CR2: (cr, .3),
            S.T1: (tom(230), .6), S.T2: (tom(170), .6), S.T3: (tom(125), .65), S.T4: (tom(92), .7)}


def make_b():
    M, W, C, R, F, E = S.melody(), 16, 80, 144, 208, 272
    kit, D = drum_kit(), np.zeros((N, 2))
    ev = [n for n in S.drums() if not (n[2] == S.K and C <= n[0] < E)] + [(b, .2, S.K, 112) for b in range(C, E)]   # 추격부터 네 박 쿵쿵쿵쿵
    for (b, _, n, v) in ev:
        w, g = kit[n]
        add(D, S.t(b), w, g * (v / 127) ** 1.6, {S.CH: .25, S.TB: -.35, S.OH: .2, S.T1: -.3, S.T4: .3}.get(n, 0))
    duck = np.ones(N)                          # 쿵 할 때마다 나머지가 살짝 비킴 (댄스 음악의 '훅훅')
    for (b, _, n, v) in ev:
        if n == S.K and b >= C:
            i = int(S.t(b) * SR); k = min(int(.2 * SR), N - i)
            duck[i:i + k] = np.minimum(duck[i:i + k], np.linspace(.35, 1, k) ** .8)
    duck = duck[:, None]
    bs = S.bass()
    sub = np.zeros((N, 2))
    for (b, d, m, v) in bs:
        n = int((S.t(b + d) - S.t(b) + .04) * SR)
        add(sub, S.t(b), np.sin(2 * np.pi * hz(m if m >= 33 else m + 12) * np.arange(n) / SR) * env(n, .004, .3, .6, .04), .5 * (v / 127))
    jobs = {
        'b1': (octave(bs, 0, 0, W, C), dict(d=.16, sus=.25, dark=420, bright=1800, bd=.05, square=True, gain=-3)),
        'b2': (octave(bs, 0, 0, C), dict(voices=2, det=9, d=.14, sus=.45, dark=480, bright=3200, bd=.09, gain=-1)),
        'm1': (octave(M, 1, 0, W, C, .7), dict(d=.12, sus=.12, r=.09, dark=1100, bright=5200, bd=.045, square=True, gain=-5)),
        'm1b': (octave(M, 2, -14, W + 32, C, .6), dict(d=.09, sus=.05, r=.09, dark=1500, bright=7000, bd=.04, square=True, gain=-9)),
        'm2': (octave(M, 1, 0, C, R, .85), dict(voices=3, det=11, d=.2, sus=.5, dark=1500, bright=7000, bd=.11, width=.4, gain=-4)),
        'm2b': (octave(M, 2, -8, C, R, .7), dict(d=.12, sus=.2, dark=1600, bright=7500, square=True, gain=-11)),
        'm3': (octave(M, 1, 4, R, 999, .92), dict(voices=5, det=16, d=.25, sus=.7, dark=1900, bright=9500, bd=.2, width=.7, gain=-4)),
        'm3b': (octave(M, 2, 0, R, 999, .92), dict(voices=5, det=18, d=.25, sus=.6, dark=2400, bright=11000, bd=.2, width=.9, gain=-7)),
        'm4': (octave(M, 3, -10, F, 999, .8), dict(voices=2, det=8, d=.2, sus=.4, dark=3000, bright=11000, gain=-14)),
        'k0': (STARS, dict(d=.3, sus=.05, r=.5, dark=2500, bright=8000, square=True, gain=-20)),
        'kp': ([(0, 15.8, n, 70) for n in (47, 54, 59)] + [(b, 1.95, n, 78) for b in range(W, E, 2) for n in S.chord_at(b)[1]] + hits((47, 54, 59, 62, 66)),
               dict(voices=3, det=14, a=.03, d=.6, sus=.8, r=.12, dark=700, bright=2400, bd=.6, width=.9, gain=-17)),
        'ka': ([(b + j * .25, .22, S.chord_at(b)[1][(j * 2 + j // 3) % 3] + (24 if j % 4 < 2 else 12), 80 if j % 4 == 0 else 62) for b in range(R, E, 2) for j in range(8)],
               dict(d=.08, sus=.1, r=.06, dark=1800, bright=8500, bd=.04, width=.5, gain=-17)),
    }
    with ProcessPoolExecutor(4) as ex:
        futs = {k: ex.submit(synth, n, **o) for k, (n, o) in jobs.items()}
        X = {k: f.result() for k, f in futs.items()}
    rise = np.zeros((N, 2))                    # 구간이 바뀌기 전 '쏴아아—' 올라가는 소리
    for z in (C, R, F, E):
        a = int(S.t(z - 8) * SR); n = int(S.t(z) * SR) - a; k = np.linspace(0, 1, n)[:, None]
        nz = rnd.standard_normal((n, 2))
        rise[a:a + n] += (filt(nz, 'bandpass', (600, 2200)) * (1 - k) + filt(nz, 'highpass', 3500) * k) * k ** 2 * .14
    ir = hall(1.6, 6500)
    mel = X['m1'] + X['m1b'] + X['m2'] + X['m2b'] + (X['m3'] + X['m3b'] + X['m4']) * (duck * .4 + .6)
    e8 = int(.27 * SR); dl = np.zeros_like(mel); dl[e8:] = mel[:-e8][:, ::-1] * .16
    drums = comp(wet(D + filt(D, 'highpass', 3000) * .5, ir, .05), -12, 2.5)
    bass = comp(filt((X['b1'] + X['b2'] + sub) * duck, 'highpass', 30), -18, 3)
    back = comp(wet((X['kp'] + X['ka']) * duck + X['k0'] + rise, ir, .3), -20, 2.5)
    return drums, bass, comp(wet(mel + dl, ir, .16), -16, 2.5), back


# ── 크기 맞추기: 파트마다 목표 크기(구간별로 점점 크게) → 네 개를 더한 꼭대기가 -1.5dB
TARGET = {'drums': -19.5, 'bass': -20.5, 'melody': -17.5, 'back': -24.5}   # 폭주 구간의 평균 크기(dB)
KBPS = {'drums': 96, 'bass': 56, 'melody': 96, 'back': 80}


def rms(x, a, z):
    y = x[int(S.t(a) * SR): int(S.t(z) * SR)]
    return 20 * np.log10(np.sqrt((y ** 2).mean()) + 1e-9)


SPANS = [(16, 80), (80, 144), (144, 208), (208, 272)]


def level(x, name):      # 네 구간의 크기를 재서 목표(점점 커지는 선)에 맞춤 — 악기가 바뀌어도 크기가 안 튀게
    want = [TARGET[name] + g for g in (-6.5, -3.2, -1.2, 0)]
    g = [w - rms(x, *s) for w, s in zip(want, SPANS)]
    pts = [(0, g[0])]
    for (a, z), v in zip(SPANS, g): pts += [(a, v), (z - .3, v)]
    return x * ramp(pts + [(272, g[-1]), (300, g[-1])])


def save(kind, parts):
    P = {k: level(x, k) for k, x in zip(('drums', 'bass', 'melody', 'back'), parts)}
    amb = sea() + wet(whales(), hall(3, 3000), .8)                      # 파도·고래: 편곡과 상관없이 같은 크기
    P['back'] = P['back'] + amb * db(-26 - rms(amb, 0, 16))
    fade = np.ones(N); k = int(1.2 * SR); fade[-k:] = np.linspace(1, 0, k)
    P = {k: sat(x * fade[:, None], .9) for k, x in P.items()}
    peak = np.abs(sum(P.values())).max()
    g = min(db(-1.5) / peak, 1.6)
    os.makedirs(OUT, exist_ok=True)
    def enc(kv):
        name, x = kv
        raw = (x * g).astype('<f4')
        if name == 'bass': raw = raw.mean(1).astype('<f4')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1' if name == 'bass' else '2', '-i', '-',
                        '-c:a', 'libmp3lame', '-b:a', f'{KBPS[name]}k', f'{OUT}/{kind}-{name}.mp3'], input=raw.tobytes(), check=True)
    with ThreadPoolExecutor(4) as ex: list(ex.map(enc, P.items()))
    mix = sum(P.values()) * g
    print(kind, '최고', round(float(20 * np.log10(np.abs(mix).max())), 1), 'dB · 구간 크기', [round(float(rms(mix, *s)), 1) for s in SPANS], '· 파트(폭주)', {k: round(float(rms(x * g, 208, 272)), 1) for k, x in P.items()})
    if os.environ.get('MIXDIR'): wavfile.write(f"{os.environ['MIXDIR']}/{kind}-mix.wav", SR, mix.astype('<f4')); [wavfile.write(f"{os.environ['MIXDIR']}/{kind}-{k}.wav", SR, (x * g).astype('<f4')) for k, x in P.items()]


def chart():
    r = lambda b: round(S.t(b), 4)
    return dict(title='산왕의 궁전에서', by='에드바르 그리그 (1875)', length=round(LEN, 3), sections=[dict(s, t=r(s['beat'])) for s in S.SECTIONS], hits=[r(h) for h in S.HITS],
                beats=[r(b) for b in range(S.END_BEAT + 1)],
                drums=[[r(b), n, v] for (b, _, n, v) in sorted(S.drums())], bass=[[r(b), round(S.t(b + d) - S.t(b), 3), n] for (b, d, n, _) in sorted(S.bass())],
                melody=[[r(b), round(S.t(b + d) - S.t(b), 3), n] for (b, d, n, _) in sorted(S.melody())])


if __name__ == '__main__':
    want = [a.lower() for a in sys.argv[1:]] or ['a', 'b']
    os.makedirs(OUT, exist_ok=True)
    json.dump(chart(), open(f'{OUT}/score.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('길이', round(LEN, 1), '초 · 구간 시작', [round(S.t(s['beat']), 1) for s in S.SECTIONS], '· 노트', {k: len(getattr(S, k)()) for k in ('drums', 'bass', 'melody')})
    for k in want: save(k, make_a() if k == 'a' else make_b())
