# 🎵 '마지막 퇴근길' 노래 — AI 음악 프롬프트 (12/19)

> `lastride.md` 13장 ❓5(배경음악) 답. 사용자가 AI 음악 도구로 직접 만들어서 파일을 준다 → 4단계(소리)에서 게임에 넣는다.

## 정한 것 (12/19 사용자)
- 도구 = **Google Flow Music(무료)** — Suno 무료는 다운로드가 안 돼서 바꿈. ⚠️ Google 약관(상업 이용·출처 표기)은 사용자가 만들 때 확인 → 여기에 적기. 크레딧 위 공지에 'Music made with Google Flow Music' 적기(`principles.md` 8번).
- 느낌 = **올드팝 · 느긋함 · 전체적으로 슬프게**. 레퍼런스(분위기만, 도구에 가수·곡 이름은 안 씀):
  - SIENNA SPIRO 'The End Of The World' — 느린 60년대 발라드, 깊은 여자 목소리
  - Coldplay 'All My Love' — 피아노 하나로 조용히 시작하는 다정한 이별 발라드, 현악이 천천히 차오름
  - Harry James & His Orchestra 'It's Been a Long, Long Time' — 1940년대 빅밴드 느린 발라드, 약음기 트럼펫, 기다림·그리움
- 한 판이 약 7분 → **노래 3곡을 라디오처럼**. **영어 가사 · 여자 목소리.** 마지막 곡 = **가사 있는 버전 + 연주 버전 둘 다**(엔딩 자막과 가사가 겹치지 않게).
- 슬픔이 갈수록 짙어지게: 1번 1940년대 빅밴드(그리움) → 2번 1950년대 토치 발라드(후회) → 3번 피아노 발라드(작별).

## 곡 배치 (대본 `lastride-script.md` 기준)
| 곡 | 언제 | 어디서 들림 | 느낌 |
|---|---|---|---|
| 📻 1 `Seven-Thirty` | 1구간 시내 | 차 라디오(사이사이 긴급 방송이 끊고 들어옴) | 1940년대 빅밴드 느린 발라드, 약음기 트럼펫 — 오지 않을 약속을 기다리는 그리움 |
| 📻 2 `Snow on the Windshield` | 2구간 외곽 ~ 3구간 다리 | 차 라디오, 다리에서 *지지직 — 끊김*(대본 3구간 끝) | 1950년대 토치 발라드, 단조 — 못 한 말에 대한 후회 |
| 🎵 3 `Leave the Light On` (노래) | 4구간 마지막 길(약 40초) | 라디오가 죽은 뒤 조용 → **깨끗한 소리**로 시작(라디오 아님) | 메인 곡. 피아노 하나로 시작하는 작별 발라드, 현악이 천천히 차오름 |
| 🎵 3 `Leave the Light On` (연주) | 엔딩 컷씬(60~90초) | 깨끗한 소리 | 3번과 같은 느낌, 목소리 없음 |

- 라디오 느낌(작은 스피커·지지직)은 **게임 코드가 입힌다**(Web Audio 필터). 그래서 AI에서는 **깨끗한 곡**으로 뽑는다(프롬프트에 lo-fi·radio 안 넣음).
- 곡이 구간보다 길면 게임에서 자연스럽게 줄이고 흐려짐.

## 🛠️ 만드는 방법 (Google Flow Music)
1. 스타일 칸(이름은 Style·Prompt·Describe 등)에 **Style** 글, 가사 칸에 **Lyrics**, 제목 칸에 제목. '빼기' 칸이 있으면 **Avoid** 글도(없으면 안 넣어도 됨).
2. 가사 칸이 따로 없으면 Style 글 뒤에 한 줄 띄우고 가사를 이어 붙이기.
3. 여러 번 뽑아서 고르고 다운로드(MP3 또는 WAV).
4. **연주 버전(3번)**: 연주용 Style 글로 Instrumental(가사 없음)을 켜고 만들기. 고른 노래로 '연주만'·'stems(악기 따로)'를 받을 수 있으면 그게 제일 좋음(멜로디가 똑같음).
5. 파일 이름: `song1`, `song2`, `song3-vocal`, `song3-inst` (+ .mp3 또는 .wav) → 다음 대화에서 주기.
- 고르는 기준: 목소리가 요즘 팝 같지 않은지 · **처음 10초**가 좋은지(게임에선 앞부분이 제일 많이 들림) · 3번은 **앞 40초**에 피아노와 목소리만으로 슬픔이 다 나오는지.
- 너무 밝게 나오면 Style 맨 앞에 `heartbreaking, ` 를 붙이거나 bpm을 5 낮춰서 다시.

---

## 📻 1. Seven-Thirty

**Style**
```
heartbreaking 1940s big band ballad, slow swing, 68 bpm, minor key, soft wistful female crooner vocal, lonely muted trumpet solo, warm saxophone section, gentle brushed drums, upright bass, soft piano, faraway dance hall at night, longing and waiting, vintage 1940s recording warmth
```
**Avoid**
```
EDM, trap, rap, autotune, modern pop production, distorted guitar, upbeat
```
**Lyrics**
```
[Intro]
(muted trumpet, soft saxophones)

[Verse 1]
You said you'd come by seven-thirty
I wore the dress you used to like
I set two cups beside the window
And watched the snow fall through the night

[Chorus]
Seven-thirty came and went, dear
And still I'm by the door
I'll keep our record playing
Like the night before

[Verse 2]
The dance hall lights are dimming
The band has packed away
But I can hear a trumpet
From a far-off yesterday

[Instrumental]
(slow muted trumpet solo)

[Final Chorus]
Seven-thirty came and went, dear
And still I'm by the door
I'll keep our record playing
Just one song more

[Outro]
(muted trumpet fades away)
```

---

## 📻 2. Snow on the Windshield

**Style**
```
sad 1950s torch song ballad, slow 4/4, 72 bpm, minor key, smoky aching female vocal, lonely muted trumpet, sparse piano, soft melancholic strings, gentle brushed snare, upright bass, late night drive, regret and longing, vintage 1950s recording warmth
```
**Avoid**
```
EDM, trap, rap, autotune, modern pop production, heavy drums, upbeat
```
**Lyrics**
```
[Intro]
(sparse piano, muted trumpet)

[Verse 1]
Snow on the windshield, wipers keeping time
Counting the mile markers, one line at a time
Somewhere a porch light, somewhere a phone
Everyone's hurrying, everyone's going home

[Chorus]
And I don't mind the long way
I don't mind the cold
I only mind the time I lost
And every word I never told

[Verse 2]
Fields under silver, the river turning still
One little light still burning on the far side of the hill
I should have called you sooner, I should have said it more
Funny how you count the days when there are no days more

[Chorus]
And I don't mind the long way
I don't mind the cold
I only mind the time I lost
And every word I never told

[Outro]
(trumpet slowly fades into silence)
```

---

## 🎵 3. Leave the Light On — 노래 버전

**Style**
```
heartbreaking slow piano ballad, 70 bpm, minor key with a gentle hopeful lift in the chorus, sparse intimate felt piano, soft breathy female vocal, close and tender, strings slowly swelling, faint muted trumpet in the distance, subtle vintage warmth, quiet farewell, snowy winter night, cinematic
```
**Avoid**
```
EDM, trap, rap, autotune, heavy drums, distorted guitar, modern pop production, upbeat
```
**Lyrics**
```
[Intro]
(solo felt piano)

[Verse 1]
The radio is fading out
The highway's turning white
Everyone is running somewhere
I'm just driving home tonight

[Chorus]
Leave the light on, darling
I'm coming through the snow
The world can close its eyes tonight
As long as I get home

[Verse 2]
The city lights go one by one
The bridge is cold and clear
I passed a hundred empty cars
Hold on, I'm almost here

[Chorus]
Leave the light on, darling
I'm coming through the snow
The world can close its eyes tonight
As long as I get home

[Bridge]
There's a meeting set for nine a.m.
A day that won't come true
Of all the things I meant to do
The only one left is you

[Final Chorus]
Leave the light on, darling
And if I'm running slow
Just know that I was coming
Through all the falling snow

[Outro]
(piano alone, softly)
Leave the light on...
```
- 브리지 'nine a.m.' = "내일 9시까지 출근하세요"의 작은 메아리.
- 마지막 후렴은 '늦더라도 가고 있었다는 것만 알아 줘' — 못 닿는 엔딩(③)에도 맞게.

## 🎵 3. Leave the Light On — 연주 버전
- **Instrumental(가사 없음)** 켜기.
```
heartbreaking slow piano ballad, 70 bpm, minor key with a gentle hopeful lift, sparse intimate felt piano leading the melody, strings slowly swelling, faint muted trumpet in the distance, subtle vintage warmth, quiet farewell, snowy winter night, cinematic, instrumental, no vocals
```

## 남은 일
- 사용자가 4개 파일 뽑아서 주기 → 4단계에서 라디오 필터·끊김·곡 바꾸기와 함께 넣기.

## 안 하기로 한 것
- (12/19) Suno 무료 — 다운로드가 안 됨 → Google Flow Music으로
- (12/19) 밝은 60년대 걸그룹·컨트리팝 곡 — "전체적으로 슬프게"로 바꿈
- 도구에 가수·곡 이름 쓰기(막혀 있음, 베끼기 피함) · 원곡 가사·멜로디 따라 하기
