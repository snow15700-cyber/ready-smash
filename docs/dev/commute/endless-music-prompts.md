# 🎵 09시 새 음악 — 방향과 AI 프롬프트 (12/29 사용자 확정: '유쾌하게 다급한 쪽')

## 방향
- 분위기 = 유쾌하게 다급함. 단 **튀지 않게**(12/29 사용자: 계속 플레이하니 너무 튀면 안 됨) — 금방 부딪히고 다시 하는 게임이라 앞 1분을 수십 번 들음.
- **0~60초 = 베이스와 드럼이 끄는 담백한 그루브 → 9시 뒤 = 같은 느낌에 악기 한두 개만 더함**, 그 구간을 반복. 웃긴 것은 잔소리·문자가 맡음.
- 새 곡 = 출근길·퇴근길·여행길 3곡, 진짜 악기 느낌으로 통일. 네온 출근길은 지금 곡 유지(차가 곡 박자에 맞춰 나옴, `gaiden.md`).
- 로비 = 새 곡 없이 '차 안 라디오'(Claude 안, 들어 보고 정함): 고른 길의 곡이 먹먹하게 → 출발하면 트임 → 부딪히면 다시 먹먹.
- 덜 질리게(Claude 안): 효과음보다 작게 · 다시 달릴 때마다 다른 자리에서 시작.
- 출근길 한 곡을 먼저 넣어 들어 봄 → 나머지 두 곡. Pixabay와 AI 둘 다 후보로 비교.

## 고르는 기준
- **앞 1분을 연달아 다섯 번** 들어 멜로디가 안 거슬리는 곡. 가사 없음 · 드럼 또렷 · 1분 30초 이상.
- 9시에 딱 안 바뀌어도 됨: 자르기·60초 맞추기·반복 자리·소리 크기는 Claude가.
- 곡과 함께 Pixabay 주소, 또는 AI 도구 이름과 요금제(게임에 써도 되는 조건인지)를 적기.

## Pixabay 검색어
| 길 | 검색어 |
|---|---|
| 출근길 | `funk groove`, `minimal funk`, `funky bass` |
| 퇴근길 | `city pop`, `chill nu disco`, `smooth funk` |
| 여행길 | `chill surf rock`, `indie surf`, `laid back guitar groove` |

## AI 프롬프트 (연주곡 설정, 2분 30초 이상, 길마다 2~4개)
### 1. 출근길 (`morning`)
```
Laid-back but urgent minimal funk for an endless driving game about being late for work. 120 BPM. Round, driving electric bass up front, tight dry drums, soft muted rhythm guitar, a little warm electric piano. Dry, sly, slightly mischievous mood. Short, simple motifs instead of a big melody. After the first minute, add light congas and a soft organ. Understated background groove for long, repeated play: no flashy solos, no loud hits, no sound effects. Instrumental only, no vocals. Steady tempo. Starts right on the beat with no intro. The first minute stays lean, then the same groove opens up slightly with one or two extra instruments and stays there. No breakdown, no fade-out.
```

### 2. 퇴근길 (`evening`)
```
Smooth instrumental city pop for an endless driving game about heading home at sunset. 112 BPM. Warm electric bass groove, crisp soft drums, mellow electric piano chords, gentle clean guitar. Relaxed but always moving forward, a little tired and quietly happy. Short, simple motifs instead of a big melody. After the first minute, add a soft analog synth pad and light shaker. Understated background groove for long, repeated play: no flashy solos, no loud hits, no sound effects. Instrumental only, no vocals. Steady tempo. Starts right on the beat with no intro. The first minute stays lean, then the same groove opens up slightly with one or two extra instruments and stays there. No breakdown, no fade-out.
```

### 3. 여행길 (`night`, 낮 풍경)
```
Breezy instrumental indie surf for an endless driving game about heading to the airport for a holiday. 132 BPM. Clean guitar with light spring reverb, steady round bass, light brushed drums, soft tambourine. Sunny, easygoing, gently hurried. Short, simple motifs instead of a big melody. After the first minute, add a second guitar and a soft organ. Understated background groove for long, repeated play: no flashy solos, no loud hits, no sound effects. Instrumental only, no vocals. Steady tempo. Starts right on the beat with no intro. The first minute stays lean, then the same groove opens up slightly with one or two extra instruments and stays there. No breakdown, no fade-out.
```

## 남은 일
- 출근길 곡 받기 → 자르기·60초 맞추기·라디오 소리 → 사용자 듣기 → 퇴근길·여행길.
- 넣을 때: 9시부터 1.1배 빨라지는 것(`14-race-intro.js setMusicRate`)은 빼고, 반복 자리는 `05-audio.js MUSIC_LOOP`를 9시 뒤 구간으로.

## 안 하기로 한 것
- 편안한 시티팝·로파이로 통일 · 진지한 추격전 전자음악 · 9시에 브라스가 터지는 축제 같은 곡(너무 튐)
