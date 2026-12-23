"""🎼 심해 합주 — '산왕의 궁전에서'(그리그, 1875) 악보. 숫자는 여기 한 곳 (docs/dev/bigfish-song.md)
음표 = (박, 길이(박), 음(미디 번호), 세기 0~127). 파트 = drums · bass · melody · back(늘 깔리는 반주).
render.py가 이 악보로 소리 파일과 score.json(페이지·나중에 게임 노트가 쓸 시각표)을 만든다."""
import math

# ── 빠르기: 구간 시작 박 · 빠르기. 각 구간 마지막 4박 동안 다음 빠르기로 서서히 빨라짐
SECTIONS = [
    dict(id='dive', name='잠수', beat=0, bpm=100),
    dict(id='whisper', name='속삭임', beat=16, bpm=110),
    dict(id='chase', name='추격', beat=80, bpm=130),
    dict(id='riot', name='소동', beat=144, bpm=150),
    dict(id='frenzy', name='폭주', beat=208, bpm=170),
    dict(id='end', name='쾅!', beat=272, bpm=170),
]
END_BEAT = 286      # 마지막 '쾅'은 284박
TAIL = 4.0          # 끝 울림(초)


def bpm_at(b):
    for i, s in enumerate(SECTIONS):
        nx = SECTIONS[i + 1] if i + 1 < len(SECTIONS) else None
        if nx is None or b < nx['beat']:
            if nx and b > nx['beat'] - 4:
                k = (b - (nx['beat'] - 4)) / 4
                return s['bpm'] + (nx['bpm'] - s['bpm']) * k
            return s['bpm']


STEP = 24           # 박 하나를 24칸으로 나눠 더함
_T = [0.0]
for _i in range((END_BEAT + 40) * STEP):
    _T.append(_T[-1] + 60 / bpm_at((_i + 0.5) / STEP) / STEP)


def t(b):           # 박 → 초
    x = max(0, b) * STEP
    i = int(x)
    return _T[i] + (_T[i + 1] - _T[i]) * (x - i)


# ── 멜로디: 4마디 가락 둘 (나 단조). 낮은 옥타브 기준
A = [(0, .5, 47), (.5, .5, 49), (1, .5, 50), (1.5, .5, 52), (2, .5, 54), (2.5, .5, 50), (3, 1, 54),
     (4, .5, 53), (4.5, .5, 49), (5, 1, 53), (6, .5, 52), (6.5, .5, 48), (7, 1, 52),
     (8, .5, 47), (8.5, .5, 49), (9, .5, 50), (9.5, .5, 52), (10, .5, 54), (10.5, .5, 50), (11, .5, 54), (11.5, .5, 59),
     (12, .5, 57), (12.5, .5, 54), (13, .5, 50), (13.5, .5, 54), (14, 2, 57)]
B = [(0, .5, 54), (.5, .5, 56), (1, .5, 58), (1.5, .5, 59), (2, .5, 61), (2.5, .5, 58), (3, 1, 61),
     (4, .5, 62), (4.5, .5, 58), (5, 1, 62), (6, .5, 61), (6.5, .5, 58), (7, 1, 61),
     (8, .5, 54), (8.5, .5, 56), (9, .5, 58), (9.5, .5, 59), (10, .5, 61), (10.5, .5, 58), (11, 1, 61),
     (12, .5, 62), (12.5, .5, 58), (13, 1, 62), (14, 2, 61)]
FORM = [A, A, B, A]                                   # 한 구간 16마디 = 가 가 나 가
# 반 마디(2박)마다 화음: (바탕음, 화음 음들) — 가락의 반음 내림(올림도 → 도)을 베이스가 같이 내려감
CH_A = [(35, (47, 50, 54)), (35, (47, 50, 54)), (37, (49, 53, 56)), (36, (48, 52, 55)),
        (35, (47, 50, 54)), (35, (47, 50, 54)), (38, (50, 54, 57)), (38, (50, 54, 57))]
CH_B = [(30, (49, 54, 58)), (30, (49, 54, 58)), (38, (50, 54, 58)), (30, (49, 54, 58)),
        (30, (49, 54, 58)), (30, (49, 54, 58)), (38, (50, 54, 58)), (30, (49, 54, 58))]
CHORDS = [CH_A, CH_A, CH_B, CH_A]


def chord_at(b):    # 16~272박 사이의 화음
    r = (b - 16) % 64
    return CHORDS[int(r // 16)][int((r % 16) // 2)]


def accent(b):      # 박 세기: 마디 첫 박 > 셋째 박 > 나머지 > 반 박
    x = b % 4
    return 10 if x == 0 else 5 if x == 2 else 0 if x == int(x) else -8


def melody():
    """[(박, 길이, 음, 세기)] — 음높이는 낮은 옥타브. 옥타브·악기는 편곡(render)이 정함"""
    out = []
    for s in SECTIONS[1:5]:
        for k, ph in enumerate(FORM):
            for (o, d, n) in ph:
                b = s['beat'] + k * 16 + o
                out.append((b, d, n, 88 + accent(b)))
    # 끝: 쾅(0) · 달려 올라감 · 쾅(4) · 달려 올라감 · 쾅(8) 쾅(9) 쾅(10) · 쾅(12)
    e = 272
    up = [47, 49, 50, 52, 54, 55, 58, 59]
    out.append((e, 1, 59, 110))
    out += [(e + 2 + i * .25, .25, n, 90 + i * 2) for i, n in enumerate(up)]
    out.append((e + 4, 1, 59, 112))
    out += [(e + 6 + i * .25, .25, n + 12, 94 + i * 2) for i, n in enumerate(up)]
    out += [(e + 8, .5, 59, 114), (e + 9, .5, 54, 108), (e + 10, .5, 59, 116), (e + 12, 4, 59, 124)]
    return out


HITS = [272, 276, 280, 281, 282, 284]                 # 💥 다 같이 쾅


def bass():
    out = []
    for si, s in enumerate(SECTIONS[1:5]):
        for i in range(32):
            b = s['beat'] + i * 2
            r = chord_at(b)[0]
            fifth = r + 7 if r + 7 <= 42 else r - 5
            ph_end = i % 8 == 7
            if si == 0:                                # 속삭임: 둥 · 둥 (바탕음 · 다섯째 음)
                out += [(b, .8, r, 84 + accent(b)), (b + 1, .7, fifth, 74)]
            elif si == 1:                              # 추격: 둥 둥둥 둥
                out += [(b, .5, r, 92), (b + .5, .4, r, 76), (b + 1, .5, fifth, 86), (b + 1.5, .4, r + 12 if ph_end else r, 78)]
            elif si == 2:                              # 소동: 여덟 개로 달리기
                p = [r, r, r + 12, r] if i % 2 == 0 else [r, fifth, r + 12, fifth]
                out += [(b + j * .5, .45, n, 98 if j % 2 == 0 else 84) for j, n in enumerate(p)]
            else:                                      # 폭주: 옥타브 쿵짝
                out += [(b + j * .5, .42, r if j % 2 == 0 else r + 12, 104 if j % 2 == 0 else 92) for j in range(4)]
                if ph_end:
                    out += [(b + 1.75, .25, r + 10, 96)]
    out += [(h, .9 if h != 284 else 4, 35 if h != 281 else 30, 116) for h in HITS]
    return out


# 드럼 이름 → 미디 번호
K, SN, SS, CH, OH, CR, CR2, RD, TB, CP = 36, 38, 37, 42, 46, 49, 57, 51, 54, 39
T1, T2, T3, T4 = 50, 47, 45, 41


def fill(b, big):   # 구절 끝 마지막 2박 채우기
    seq = [SN, SN, T1, T1, T2, T2, T3, T4] if big else [None, None, SN, SN, T1, T2, T3, T4]
    return [(b + i * .25, .2, n, 82 + i * 5) for i, n in enumerate(seq) if n]


def drums():
    o = []
    for si, s in enumerate(SECTIONS[1:5]):
        b0 = s['beat']
        for bar in range(16):
            b = b0 + bar * 4
            last = bar % 4 == 3
            if si == 0:
                o += [(b, .2, K, 74), (b + 2, .2, K, 66), (b + 1, .2, SS, 62), (b + 3, .2, SS, 66)]
                o += [(b + i * .5, .1, CH, 46 if i % 2 == 0 else 34) for i in range(8)]
                if bar >= 8:
                    o += [(b + i + .5, .1, TB, 44) for i in range(4)]
                if bar == 15:                          # 작은북 굴림이 점점 커짐 → 추격
                    o += [(b + 2 + i * .25, .1, SN, 44 + i * 8) for i in range(8)]
            elif si == 1:
                o += [(b, .2, K, 98), (b + 1.5, .2, K, 78), (b + 2, .2, K, 92), (b + 1, .2, SN, 90), (b + 3, .2, SN, 94)]
                o += [(b + i * .5, .1, CH, 66 if i % 2 == 0 else 48) for i in range(8)]
            elif si == 2:
                o += [(b + x, .2, K, 104) for x in (0, .5, 2, 2.5)] + [(b + 1, .2, SN, 102), (b + 3, .2, SN, 106)]
                o += [(b + i, .3, OH, 72) for i in range(4)] + [(b + i + .5, .1, CH, 58) for i in range(4)]
            else:
                o += [(b + i, .2, K, 110) for i in range(4)] + [(b + i + .5, .2, SN, 98 + (i % 2) * 6) for i in range(4)]
                o += [(b + i * .5, .1, RD if bar < 8 else OH, 74 if i % 2 == 0 else 56) for i in range(8)]
                if bar >= 12:
                    o += [(b + i + .75, .1, SN, 76) for i in range(4)]
            if si > 0 and bar % 4 == 0:
                o.append((b, 2, CR if bar % 8 == 0 else CR2, 96 + si * 5))
            if si == 3 and bar % 2 == 0 and bar % 4:
                o.append((b, 1, CR2, 88))
            if si > 0 and last:
                o = [n for n in o if not (n[0] >= b + 2 and n[2] in (SN, CH, OH, RD))]   # 채우기 자리를 비움
                o += fill(b + 2, bar == 15 or si == 3)
    for h in HITS:
        o += [(h, .3, K, 122), (h, 2, CR, 118), (h, .3, SN, 108), (h, .3, T4, 112)]
    o += [(284, 3, CR2, 122)] + [(274 + i * .25, .1, SN, 60 + i * 7) for i in range(8)] + [(278 + i * .25, .1, SN, 66 + i * 7) for i in range(8)]
    return o
