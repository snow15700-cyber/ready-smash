# 🎵 '마지막 퇴근길' 노래 — Suno 프롬프트 (12/19)

> `lastride.md` 13장 ❓5(배경음악) 답. 사용자가 Suno로 직접 만들어서 mp3를 준다 → 4단계(소리)에서 게임에 넣는다.

## 정한 것 (12/19 사용자)
- 느낌 = **1960년대 올드팝 · 느긋함**. 레퍼런스 = SIENNA SPIRO 'The End Of The World'(분위기만, Suno에 가수 이름은 안 씀).
- 한 판이 약 7분 → **노래 3곡을 라디오처럼**. **영어 가사 · 여자 목소리.**
- 마지막 곡 = **가사 있는 버전 + 연주 버전 둘 다**(엔딩 자막과 가사가 겹치지 않게).
- **Suno 무료로 먼저.** ⚠️ 제가 아는 기준으로 무료로 만든 곡은 **상업 이용 불가 · 권리는 Suno**. 지금처럼 교육생끼리 무료로 쓰는 건 괜찮지만, 공개 출시(유료·광고) 전에는 Pro로 다시 만들거나 약관 확인(`docs/public-launch/`). 크레딧 위 공지에 'Music made with Suno' 적기(`principles.md` 8번).

## 곡 배치 (대본 `lastride-script.md` 기준)
| 곡 | 언제 | 어디서 들림 | 느낌 |
|---|---|---|---|
| 📻 1 `Saturday Plans` | 1구간 시내 | 차 라디오(사이사이 긴급 방송이 끊고 들어옴) | 밝은 60년대 걸그룹 — 바깥은 난리인데 노래는 해맑음(아이러니) |
| 📻 2 `Snow on the Windshield` | 2구간 외곽 ~ 3구간 다리 | 차 라디오, 다리에서 *지지직 — 끊김*(대본 3구간 끝) | 느린 컨트리팝, 쓸쓸하지만 다정 |
| 🎵 3 `Leave the Light On` (노래) | 4구간 마지막 길(약 40초) | 라디오가 죽은 뒤 조용 → **깨끗한 소리**로 시작(라디오 아님) | 메인 곡, 6/8 왈츠 발라드 |
| 🎵 3 `Leave the Light On` (연주) | 엔딩 컷씬(60~90초) | 깨끗한 소리 | 3번과 같은 느낌, 목소리 없음 |

- 라디오 느낌(작은 스피커·지지직)은 **게임 코드가 입힌다**(Web Audio 필터). 그래서 Suno에서는 **깨끗한 곡**으로 뽑는다(프롬프트에 lo-fi·radio 안 넣음).
- 곡이 구간보다 길면 게임에서 자연스럽게 줄이고 흐려짐.

## 🛠️ 만드는 방법
1. suno.com → 로그인 → 왼쪽 **Create** → 위쪽 **Custom** 켜기.
2. **Styles** 칸에 스타일 글, **Lyrics** 칸에 가사, **Title**에 제목 붙여넣기. (Exclude styles 칸이 있으면 '빼기' 글도.)
3. **Create** → 한 번에 2곡. 마음에 들 때까지 여러 번(무료는 하루 크레딧이 정해져 있어서 하루 약 5번 = 10곡 정도로 알고 있음).
4. 고른 곡 **⋯ → Download → MP3**.
5. **연주 버전(3번)**: 고른 노래의 ⋯ 메뉴에 **Cover**가 있으면 Instrumental을 켜고 Cover(멜로디가 비슷하게 나옴). 무료라 없으면 같은 Styles 글로 **Instrumental 켜고 새로 만들기**.
6. 파일 이름: `song1.mp3`, `song2.mp3`, `song3-vocal.mp3`, `song3-inst.mp3` → 다음 대화에서 주기.
- 메뉴 이름은 Suno가 자주 바꿈. 위치가 다르면 비슷한 이름을 찾기.
- 고르는 기준: 목소리가 너무 요즘 팝 같지 않은지 · 처음 10초가 좋은지(게임에선 앞부분이 제일 많이 들림) · 3번은 **앞 40초**에 후렴 전까지 분위기가 다 나오는지.

---

## 📻 1. Saturday Plans

**Styles**
```
early 1960s girl group pop, upbeat shuffle, 118 bpm, bright sweet female lead vocal, doo-wop backing vocals, handclaps, tambourine, jangly clean guitar, warm saxophone, bouncy upright bass, carefree and romantic, vintage 1960s production
```
**Exclude styles**
```
EDM, trap, rap, autotune, modern pop production, distorted guitar
```
**Lyrics**
```
[Intro]
(handclaps, backing vocals: shoo-bop, shoo-bop)

[Verse 1]
I bought a dress the color of the sky
I've got a table waiting, set for eight
You said you'd pick me up at seven-thirty
Oh honey, please don't make me wait

[Chorus]
Saturday plans, Saturday plans
Dancing till the jukebox runs out of songs
Saturday plans, hold my hand
Nothing in the world could go wrong

[Verse 2]
We'll share a soda with a pair of straws
And drive along the river after dark
You'll carve our letters on the oldest tree
Right in the middle of the park

[Chorus]
Saturday plans, Saturday plans
Dancing till the jukebox runs out of songs
Saturday plans, hold my hand
Nothing in the world could go wrong

[Bridge]
Monday can wait, Monday can wait
Let the whole wide world stay out of our way

[Final Chorus]
Saturday plans, Saturday plans
Nothing in the world could go wrong

[Outro]
(backing vocals: shoo-bop, shoo-bop, fade out)
```

---

## 📻 2. Snow on the Windshield

**Styles**
```
early 1960s country pop ballad, slow 4/4, 80 bpm, gentle lonely female vocal, clean twangy electric guitar with tremolo, pedal steel guitar, soft piano, light strings, brushed snare, bittersweet and warm, late night drive, vintage 1960s production
```
**Exclude styles**
```
EDM, trap, rap, autotune, modern pop production, heavy drums
```
**Lyrics**
```
[Intro]
(tremolo guitar, pedal steel)

[Verse 1]
Snow on the windshield, wipers keeping time
Counting the mile markers, one line at a time
Somewhere a porch light, somewhere a phone
Everyone's hurrying, everyone's going home

[Chorus]
And I don't mind the long way
I don't mind the cold
Some roads are worth the driving
Wherever they go

[Verse 2]
Fields under silver, the river turning still
One little light still burning on the far side of the hill
I keep my eyes on it, I keep my hands on the wheel
Funny how the quiet is the only thing that's real

[Chorus]
And I don't mind the long way
I don't mind the cold
Some roads are worth the driving
Wherever they go

[Outro]
(guitar slowly fades into silence)
```

---

## 🎵 3. Leave the Light On — 노래 버전

**Styles**
```
1960s vintage pop ballad, slow 6/8 waltz, 66 bpm, warm soulful female vocal, intimate and tender, soft felt piano, brushed drums, upright bass, lush sweeping strings, gentle doo-wop backing harmonies, analog tape warmth, plate reverb, melancholic yet comforting, snowy winter night, cinematic
```
**Exclude styles**
```
EDM, trap, rap, autotune, heavy drums, distorted guitar, modern pop production
```
**Lyrics**
```
[Intro]
(soft piano, strings rising)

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
Let the snow fall soft and slow
The world can close its eyes tonight
'Cause I made it home

[Outro]
(humming, strings fade)
```
- 브리지 'nine a.m.' = "내일 9시까지 출근하세요"의 작은 메아리.

## 🎵 3. Leave the Light On — 연주 버전
- **Instrumental 켜기**, 가사 칸 없음. Styles는 위 3번 글에서 `warm soulful female vocal, ` 와 `gentle doo-wop backing harmonies, ` 를 빼고 끝에 `, instrumental, piano and strings lead the melody` 붙이기:
```
1960s vintage pop ballad, slow 6/8 waltz, 66 bpm, intimate and tender, soft felt piano, brushed drums, upright bass, lush sweeping strings, analog tape warmth, plate reverb, melancholic yet comforting, snowy winter night, cinematic, instrumental, piano and strings lead the melody
```

## 남은 일
- 사용자가 4개 파일 뽑아서 주기 → 4단계에서 라디오 필터·끊김·곡 바꾸기와 함께 넣기.

## 안 하기로 한 것
- Suno에 가수·곡 이름 쓰기(막혀 있음, 베끼기 피함) · 원곡 가사·멜로디 따라 하기
