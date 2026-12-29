# 🎵 09시 음악 — 제미나이로 새로 만들기 (12/29 사용자 결정)

> 원래 곡을 늘린 것은 사용자가 들어 보고 '별로'. 그래서 게임은 **원래 곡으로 되돌림**(12/30, main에 올리면서). 늘린 곡은 주소에 `?long=1`을 붙일 때만(`05-audio.js LONG_SONG`).

## 제미나이 프롬프트
- 전체 = NCS·지오메트리 대쉬 느낌의 멜로디 있는 EDM. 드롭 = 1:00(9시 정각). 딱 안 맞으면 Claude가 잘라 맞춤.

### 출근길 (긴박함)
```
Create a 2 minute 30 second instrumental track. No vocals, no spoken words, no vocal chops.
Style: melodic electro house, bright arcade-game EDM, 128 BPM, minor key, urgent and playful, like racing the clock.
Structure:
[0:00-0:30] Tight punchy kick, fast plucky synth arpeggio, short pulsing bass. Tense but groovy.
[0:30-0:52] Add claps, hi-hats and a hint of the main melody. The tension keeps rising.
[0:52-1:00] Drums thin out, rising synth and snare roll, one short beat of silence just before 1:00.
[1:00-2:30] Big melodic drop: driving bass, full drums, bold and catchy synth lead playing the main melody.
The drop must land exactly at 1:00. Keep one steady tempo from start to finish. Start on the beat with no intro silence. After 1:00 keep the energy up until the last second: no breakdown, no outro, no fade-out.
It is background music for an endless arcade driving game that players restart many times, so keep the lead melody simple and pleasant. No harsh dubstep growls, no piercing high leads, no sound effects.
```

### 퇴근길 (후련함)
```
Create a 2 minute 30 second instrumental track. No vocals, no spoken words, no vocal chops.
Style: uplifting melodic progressive house, 120 BPM, warm major key, relieved and free, like finally leaving work at sunset.
Structure:
[0:00-0:30] Soft kick, warm muted synth chords, gentle plucks, round bass. Slightly tired, moving forward.
[0:30-0:52] Chords slowly open up, add claps, shakers and a hint of the main melody.
[0:52-1:00] Kick drops out, chords swell wide, a rising synth, a short breath just before 1:00.
[1:00-2:30] Wide euphoric drop: big open chords, full drums, soaring but smooth synth lead. A huge feeling of release.
The drop must land exactly at 1:00. Keep one steady tempo from start to finish. Start on the beat with no intro silence. After 1:00 keep the energy up until the last second: no breakdown, no outro, no fade-out.
It is background music for an endless arcade driving game that players restart many times, so keep the lead melody simple and pleasant. No harsh dubstep growls, no piercing high leads, no sound effects.
```

### 여행길 (신남)
```
Create a 2 minute 30 second instrumental track. No vocals, no spoken words, no vocal chops.
Style: happy future house with light chiptune touches, 128 BPM, major key, sunny, bouncy and excited, like driving to the airport for a holiday.
Structure:
[0:00-0:30] Bouncy bass, light kick, cheerful plucky synths, finger snaps. Light and fun.
[0:30-0:52] Add claps, playful chiptune arpeggios and a hint of the main melody.
[0:52-1:00] Bass drops out, claps speed up, a rising synth, one short beat of silence just before 1:00.
[1:00-2:30] Joyful bouncy drop: groovy future house bass, full drums, bright and simple synth lead with chiptune sparkle.
The drop must land exactly at 1:00. Keep one steady tempo from start to finish. Start on the beat with no intro silence. After 1:00 keep the energy up until the last second: no breakdown, no outro, no fade-out.
It is background music for an endless arcade driving game that players restart many times, so keep the lead melody simple and pleasant. No harsh dubstep growls, no piercing high leads, no sound effects.
```

## 📻 로비 = 차 안 라디오 (test 12/29, 사용자 테스트 전)
- 첫 화면: 고른 길의 곡이 작은 라디오 소리로(9시 뒤 터진 구간). 길을 밀면 '치직' 하고 채널이 바뀜. 방송처럼 흐르고 있어 돌아오면 그만큼 지나가 있음.
- 출발: 3-2-1 동안 작아지고 출발과 함께 곡이 처음부터 트여서. 부딪히면 먹먹, 다시 달리면 트임, 첫 화면으로 가면 라디오.
- 코드 `05-audio.js`: 소리 값 = `TONES`(라디오 320~2600Hz · 먹먹 520Hz 아래), `setTone`·`playRadio`·`playHiss`. 곡 파일을 바꿔도 그대로 됨.
- 네온은 첫 화면에서 곡이 나와도 풍경 박자는 따로(`21-gaiden.js musicOn`). 이야기 길만 옛 로비 곡(`lobby.mp3`)이 라디오로.

## 지금 test에 있는 곡 (원래 곡을 늘린 것 · 사용자 '별로')
- 새 곡을 찾지 않고 **원래 곡을 재활용**: 앞부분을 더 반복해 **터지는 자리를 60초(9시 정각)**에 맞추고, 그 뒤는 터진 구간만 되풀이.
- 파일 `public/until09/audio/{morning,evening,night}-long.mp3`(약 2분). 원래 파일은 역사관의 옛 09시가 쓰므로 지우지 않기.
- 만드는 도구 `scripts/cm-music.py`(ffmpeg·numpy): 어느 박자를 몇 번 이을지 = 그 파일의 `SONG`. 바꾸면 출력된 loop 숫자를 `05-audio.js MUSIC_LOOP`에 옮겨 적기.

| 길 | 원래 터지던 때 | 앞에서 되풀이한 것 | 60초 뒤 되풀이 |
|---|---|---|---|
| 출근길 | 28초 | 경쾌한 앞부분 4마디쯤씩 3번 | 71초 |
| 퇴근길 | 18초 | 조용한 2마디 3번 · 드럼 들어온 2마디 6번 | 67초 |
| 여행길 | 36초(잠깐 멈춘 뒤) | 앞부분 8마디 · 4마디 | 56초 |

- 터지는 느낌이 나게 앞부분 소리를 조금 낮춤(퇴근길 맨 앞은 너무 작아서 올림). 빠르기는 0.5%까지만 바뀜.
- 게임(`05-audio.js syncMusicToClock`): 곡이 늦게 틀어지면 게임 시계에 맞춤. 9시에 1.1배 빨라지던 것과 뱃고동 때 음악을 줄이던 것은 세 길에서 뺌.
- 네온 출근길(차가 곡 박자에 맞춰 나옴, `gaiden.md`)은 그대로.

## 남은 일
- 원래 곡의 멜로디를 살리려면 곡 파일(`{morning,evening,night}.mp3`)을 Flow Music의 Cover나 제미나이(AI Ultra)에 같이 올림(12/29 사용자: 기존 버전을 최대한 살리고 싶음).
- 곡 받기(출근길 먼저) → 60초 맞추기·반복 자리 → `05-audio.js AUDIO_FILE`·`MUSIC_LOOP` 바꾸기 → 늘린 곡과 `scripts/cm-music.py` 지우기.
- 나중에 새 곡을 찾는다면(사용자 취향 = NCS·지오메트리 대쉬 느낌, 출근 긴박·퇴근 후련·여행 신남): `electro house`·`complextro` / `uplifting progressive house`·`melodic house` / `future house`·`happy edm`. Pixabay 먼저, 다른 곳은 CC0·CC BY만.

## 안 하기로 한 것
- 원래 곡을 늘려 쓰기 · 담백한 펑크·시티팝·서프 록 · 9시에 브라스가 터지는 축제 같은 곡(너무 튐)
