# 🎵 09시 새 음악 — 방향과 AI 프롬프트 (12/29 사용자 확정: '유쾌하게 다급한 쪽')

## 방향
- 분위기 = **유쾌하게 다급하다가, 9시가 넘으면 '에라 모르겠다' 하고 신나짐**. 진지한 추격전 음악은 아님.
- 한 곡을 앞뒤로: **0~60초 점점 조임 → 60초(9시 정각, 뱃고동)에 후렴이 터짐 → 신나는 구간만 반복**(90초 이상).
- 새 곡 = 출근길·퇴근길·여행길 **3곡**. 네온 출근길은 지금 곡 유지(차가 곡 박자에 맞춰 나옴, `gaiden.md`).
- 로비 = 새 곡 없이 **'차 안 라디오'**(Claude 안, 들어 보고 정함): 고른 길의 곡이 먹먹하게 → 출발하면 트임 → 부딪히면 다시 먹먹.
- 순서: 출근길 한 곡을 먼저 넣어 들어 봄 → 나머지 두 곡.

## Pixabay에서 찾기 (12/29 사용자: AI로 뽑는 대신 직접 찾음)
| 길 | 느낌 | 검색어 | 빠르기 |
|---|---|---|---|
| 출근길 | 허둥지둥 웃긴 펑크, 베이스·박수·브라스 | `funky upbeat brass`, `quirky funk`, `comedy chase` | 120~135 |
| 퇴근길 | 노을 시티팝, 살짝 지쳤지만 신남 | `city pop`, `nu disco`, `retro funk groove` | 105~120 |
| 여행길 | 햇살 서프 록, 기타·휘파람 | `surf rock`, `upbeat ska`, `happy whistle rock` | 135~160 |
- 가사 없음 · 드럼 또렷 · 1분 30초 이상 · 조용한 앞부분과 터지는 후렴이 둘 다 있는 곡.
- 9시에 딱 안 터져도 됨: Claude가 조용한 부분을 60초까지 잇고 후렴으로 넘김. 곡 주소를 여기에 적기.

## AI로 뽑는 법 (Pixabay에서 못 찾을 때)
- 노래 없는 연주곡(Instrumental)으로. 길이 **2분 30초 이상**. 길마다 2~4개 뽑아 제일 좋은 것.
- 고르는 기준: ① 앞은 급하고 뒤는 확 신나는지 ② 터지는 순간이 또렷한지 ③ 여러 번 들어도 안 질리는지.
- 터지는 때가 딱 60초가 아니어도 됨(45~80초면 Claude가 잘라 맞춤). 자르기·반복 자리·소리 크기도 Claude가.
- 파일은 `public/until09/audio/new/`에 `morning-1.mp3`, `evening-1.mp3`, `night-1.mp3`(여행길)처럼. 만든 도구와 게임에 써도 되는지(요금제 조건)를 같이 적기.
- 빠르기는 모두 60초가 마디 끝에 딱 떨어지는 값(128 = 32마디, 112 = 28마디, 144 = 36마디).

## 공통 꼬리말 (아래 프롬프트에 이미 들어 있음)
> Instrumental only, no vocals. Steady tempo, no tempo changes. Clear drum beat. First minute builds tension, then one big obvious drop into a joyful full-band chorus that keeps its energy to the end. No long intro, no slow breakdown, no fade-out.

## 1. 출근길 (`morning`)
```
Playful, frantic funk-pop for a comedic "late for work" driving game. 128 BPM, major key. Bouncy slap bass, tight drums, handclaps, clipped rhythm guitar, and a catchy marimba hook that sounds like a phone alarm. It starts tight and nervous, adding a layer every 8 bars, then explodes into a triumphant brass-section party, as if the driver has given up on being on time and is loving it. Instrumental only, no vocals. Steady tempo, no tempo changes. Clear drum beat. First minute builds tension, then one big obvious drop into a joyful full-band chorus that keeps its energy to the end. No long intro, no slow breakdown, no fade-out.
```

## 2. 퇴근길 (`evening`)
```
Upbeat city pop with a comedic rush, for a driving game about racing home at sunset. 112 BPM, warm jazzy chords. Groovy electric bass, glossy electric piano, muted funk guitar, crisp drums, and a slightly tired but hopeful synth melody. It starts laid-back but impatient, adding a layer every 8 bars, then bursts into a wide, sparkling chorus with bigger drums, bright synth brass and a soaring sax lead. Instrumental only, no vocals. Steady tempo, no tempo changes. Clear drum beat. First minute builds tension, then one big obvious drop into a joyful full-band chorus that keeps its energy to the end. No long intro, no slow breakdown, no fade-out.
```

## 3. 여행길 (`night`, 낮 풍경)
```
Sunny, hurried surf rock for a comedic driving game about racing to catch a holiday flight. 144 BPM, major key. Twangy spring-reverb guitar, bouncing bass, fast light drums, tambourine, and a cheerful whistled melody. It starts light and hasty, adding a layer every 8 bars, then opens into a huge beach-party chorus with doubled guitars, handclaps, organ and trumpets. Instrumental only, no vocals. Steady tempo, no tempo changes. Clear drum beat. First minute builds tension, then one big obvious drop into a joyful full-band chorus that keeps its energy to the end. No long intro, no slow breakdown, no fade-out.
```

## 남은 일
- 출근길 곡 받기 → 자르기·60초 맞추기·라디오 소리 → 사용자 듣기 → 퇴근길·여행길.
- 넣을 때: 9시부터 1.1배 빨라지는 것(`14-race-intro.js setMusicRate`)은 빼고, 반복 자리는 `05-audio.js MUSIC_LOOP`를 후렴 구간으로.

## 안 하기로 한 것
- 편안한 시티팝·로파이로 통일 · 진지한 추격전 전자음악
