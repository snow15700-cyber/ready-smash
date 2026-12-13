# ❄️ 09시 5번째 코스 '마지막 퇴근길' (기획 중)

> `commute.md`의 장. 지금 모습만 적고, 바뀌면 그 자리를 고쳐 쓴다. **12/13 1단계 끝: 장면 7개 확정(사용자 '다음단계' = 지금 모습 그대로) + 장면 이음새 test(4-2장), 사용자 확인 전. 다음 = 2단계 새 요소(A 성에 · B 열차 · C 눈보라 · D 온도계).**

## 0. 새 대화에서 이어 가기
- 이 파일 + `lastride-prompts.md`만 읽으면 됨(09시 코드 구조는 네온 출근길 `gaiden.md`가 가장 가까운 본보기 — 코스 추가·장면 전환·곡 시계·서버 75가 모두 거기 있음).
- 레퍼런스 그림 7장 받음(12/13) = `img/lastride-ref-1~7.webp`(3장 프롬프트 번호 그대로). 1단계 시안 = 4-1장.
- 아직 사용자가 안 정한 것은 '남은 일'에 — 만들기 전에 그 단계에 필요한 것만 묻기.

## 1. 정한 것 (사용자 확정 12/13)
- **이야기**: 세상이 얼어붙는 날, 여자친구(플레이어)가 남자친구를 만나러 가는 **마지막 퇴근길**. 끝을 알면서도 간다.
- **분위기**: 프로스트펑크(얼음 도시·증기·추위 속 주황 불빛) + 검정치마 'Antifreeze'(담담하고 애틋한 정서) + 설국열차(끝없는 설원·나란히 달리는 열차). **분위기만** 가져옴 — 게임·영화의 디자인·이름을 그대로 쓰지 않고, **곡·가사는 쓰지 않음**(저작권, 대사에도 가사 인용 없음).
- **훨씬 비극적으로, 어두워도 됨**(12/13 사용자 — `principles.md` 2번 예외로 적음). 깊은 남색 어둠 + 얼음 하늘색 + **몇 안 남은 주황 불빛**이 유일한 온기. 대신 길·차·장애물은 헤드라이트·불빛·테두리로 또렷하게.
- **배경 5개, 주행 중 자연스럽게 바뀜**(네온 출근길 3-8장 방식 — 물체마다 '내 차가 닿는 박'의 장면일 때만 보임, 입구가 멀리서 다가옴, 안개 색 천천히):
  1. 🏢 마지막 퇴근 — 불이 하나둘 꺼지는 텅 빈 회사 거리
  2. 🏭 증기 도시 — 꺼져 가는 발전탑, 마지막 불가에 모인 사람들
  3. 🌉 얼어붙은 강 다리 — 얼음에 갇힌 배, 버려진 차들
  4. 🚂 설원의 열차 선로 — 옆을 거대한 열차가 같이 달림, 끝없는 들판
  5. 🏠 그의 집 — 눈보라 속 작은 불빛 하나
- **그림 방식**: 주행·컷신 모두 **게임 그림체(3D 낮은 폴리곤)**. AI 그림은 '목표 그림'으로만 — 3D로 만들어 나란히 비교(그림을 배경에 붙이지 않음).
- **새 요소 = 전부**:
  - **A ❄️ 성에**: 시간이 지나면 화면 가장자리부터 얼어붙음. 길가 🔥 화로·가로등 옆을 지나면 녹음.
  - **B 🚂 나란히 달리는 열차**: 4번 장면에서 옆 차선을 길게 차지, 점프로 못 넘음.
  - **C 🌨️ 눈보라 = 가시거리 감소**(차가 밀리지 않음): 앞이 눈에 묻히고 **다른 차의 헤드라이트 빛만 거의 보임**. 미리 알림 있음.
  - **D 🌡️ 온도계**: 시계 자리에 떨어지는 온도(예: −12°C → −40°C).
- **남자친구 대사**(잔소리 대신): 애틋한 말 + 애써 미래를 외면하는 말. **휴대폰 문자 말풍선**, 갈수록 '📶 신호 약함'으로 끊김. 애써 밝은 말 → 조용히 받아들이는 말 순서. 반려동물은 대답 없이 기대어 있음. (부르는 이름은 아직)
- **모드**: 일반 모드 = **노래의 끝까지** → 엔딩(2장) · 무한모드 = **끝나지 않는 설원**(엔딩 없음).
- **열리는 조건**: 앞 4개 코스(출근길·퇴근길·소풍길·네온 출근길) 모두 클리어.
- **코스 키** `lastride`(정하면 바꾸지 않기).

## 2. 엔딩 3개 모으기 (12/13 사용자 확정: 갈림길·조건으로 ①②③을 모두 보게, 자유롭게 모으기, 에필로그. 갈림길 위치·성에 기준 숫자는 4단계에서 시험하며 정함)
- 엔딩 3개(사용자가 고름, 내용은 2-1장 콘티): **① 꺼진 불빛**(늦었다 — 불 꺼진 집, '읽지 않음') · **② 함께 얼어붙기**(제때 닿았다 — 함께 눈에 묻힘, '전송 실패') · **③ 닿지 않는 길**(지름길 얼음이 갈라짐 — 발자국이 지워짐).
- **제안: 갈림길 1번 + 조건 1개**
  - **갈림길**(4번 설원 끝, 곡의 마지막 터지는 부분 직전): 길이 둘로 갈라짐. 왼쪽 2차선 = '집으로 가는 길'(길게 돌아감) · 오른쪽 2차선 = '얼음 호수 지름길'(반쯤 묻힌 '통행 금지' 표지판). **갈라지는 순간 내 차가 있는 차선**으로 정해짐(조작은 그대로, 표지판으로 미리 알림). 지름길 → 얼음 호수 위를 달림(장면 5′) → **엔딩 ③**.
  - **조건 = 도착할 때의 성에(A)**: 집 길로 도착했을 때 화면이 많이 얼어 있으면 → **엔딩 ①**(너무 늦었다) · 화로를 많이 지나 성에가 적으면 → **엔딩 ②**(제때 닿았다). 따로 게이지를 더 만들지 않고 성에가 곧 '남은 온기'.
  - 어려움 순서: ① 그냥 끝까지 가면 봄 · ③ 갈림길에서 다른 길 · ② 화로를 챙기면서 버텨야.
  - 부딪혀서 판이 끝나면 엔딩 없음(곡 끝까지 가야 엔딩).
- **엔딩 모음**(사용자 확정 12/13: **자유롭게 모으기**): 로비 카드에 엔딩 칸 3개(본 것 = 컷신 첫 그림, 못 본 것 = 흐린 칸 + 힌트 한 줄). 본 엔딩은 다시 보기 가능. 서버에 본 엔딩 저장(5단계 SQL) · 업적과 엮기.
- **🚂 에필로그 '떠나는 열차'**(사용자 확정 12/13): 엔딩 3개를 다 보면 세 번째 엔딩 바로 뒤에 이어서 나오고, 그 뒤 엔딩 모음에서 다시 보기. 내용 = 제안(2-1장 ④).
- 갈림길은 하나(제안대로, 더 두지 않음 — 바꾸려면 사용자에게).

## 2-1. 🎬 엔딩 = 그림 컷신 (12/13 사용자 확정: 그림의 연속·퀄리티 높게 · 에필로그 반전 OK · **사람은 안 나옴**. 컷 프롬프트 = `lastride-prompts.md`)
- **사람 없이 흔적으로만**(12/13 사용자: AI 사람이든 광장 캐릭터든 몰입이 깨짐): 발자국 · 머그컵 두 개 · 빨간 목도리 · 그녀의 작은 빨간 차 · 창 불빛 · 그림자. 두 사람의 '목소리'는 **휴대폰 문자뿐**(게임 중 문자 말풍선과 같은 모습).
- **형식**: 엔딩마다 6~7컷, 30~45초. 3D 주행 끝 → 화면이 성에로 얼어붙으며 첫 컷. 그림은 천천히 움직임(줌·옆으로 흐름) · 눈·성에·불빛 깜빡임·문자는 코드로 위에 · 그림엔 글자 없음 · 곡의 마지막 부분이 이어짐. 첫 번째는 끝까지, 두 번째부터 건너뛰기.
- **그림 방식 = (나) 게임 3D 장면을 엔진 안에서 찍기 + 유화 느낌 필터**(사용자 확정 12/13). 코스의 3D 배경(그의 집·얼음 호수·열차·플랫폼)에 소품(빨간 차·목도리·머그컵·발자국·표·휴대폰)만 놓고 컷마다 카메라 자리를 정해 찍음 → 주행 마지막 장면이 끊김 없이 컷신으로 이어짐. 필터 = 붓 자국처럼 뭉개는 화면 효과(예: 쿠와하라 필터, THREE r128 셰이더 하나)를 **컷신 동안만**. 멈춘 장면이라 무거워도 됨(필요하면 컷마다 한 번 그려 두고 그 그림을 움직임). AI 유화 그림(`lastride-prompts.md`)은 **구도·분위기 목표 그림**으로만 씀.
- 방(①·에필로그 실내)·플랫폼은 주행 배경에 없으니 컷신용으로 작은 무대를 따로 만듦.
- **콘티**
  - **① 꺼진 불빛**: 1 멈춘 빨간 차, 헤드라이트 속 눈, 창 불빛이 깜빡이다 꺼짐 · 2 현관까지 그의 발자국, 눈에 거의 덮임 · 3 살짝 열린 문, 눈이 안으로 들이침, 문고리에 걸린 빨간 목도리 · 4 어두운 방, 식은 머그컵 두 개, 꺼진 난로 · 5 창 성에에 손가락으로 쓴 그녀 이름(글자는 코드) · 6 탁자 위 휴대폰: "도착하면 손부터 녹여 줄게" 아래 답장 '읽지 않음' → 얼어붙음.
  - **② 함께 얼어붙기**: 1 멈춘 차, 창 불빛 아직 켜짐 · 2 활짝 열린 문, 눈 위로 쏟아지는 빛 속에 겹친 그림자 둘 · 3 계단을 함께 오른 발자국 두 줄, 맨 위 계단에 담요와 빨간 목도리 · 4 계단 위 김 나는 머그컵 두 개, 오로라 · 5 머그 위로 눈이 쌓이고 김이 옅어짐 · 6 머그가 묻히고 오로라·창 불빛이 꺼져 감 · 7 눈에 묻힌 집과 빨간 차, 헤드라이트가 천천히 꺼짐, 눈 밖으로 목도리 끝만, 휴대폰 '전송 실패' → 하얗게.
  - **③ 닿지 않는 길**: 1 얼음 호수 위 빨간 차, 멀리 집 불빛 · 2 바퀴 아래 파랗게 금 가는 얼음 · 3 기운 차, 열린 운전석 문, 얼음 위 빨간 목도리 · 4 차에서 불빛 쪽으로 이어진 발자국 한 줄, 눈보라 · 5 발자국이 눈에 지워짐 · 6 차 헤드라이트가 꺼짐, 멀리 창 불빛이 한 번 깜빡.
  - **④ 에필로그 떠나는 열차**(그의 이야기): 1 아침, 탁자 위 열차 표 두 장 · 2 사람 없이 짐과 발자국만 열차로 이어진 플랫폼, 열린 문·김 · 3 벤치 위 휴대폰: 그녀에게 "오늘 일찍 와?" · 4 문이 닫히는 열차, 발자국 한 쌍만 열차 반대쪽 출구로 · 5 떠나는 열차, 텅 빈 플랫폼, 벤치 위 표 두 장에 눈이 쌓임(= 4번 장면에서 그녀 옆을 달리던 그 열차) · 6 집, 막 피운 난로 불, 머그컵 두 개, 창 성에에 저절로 써지는 이름(엔딩 ①과 이어짐) · 7 그가 보낸 첫 문자 "춥지? 히터 세게 틀어. 난 여기 있을게." → 게임 첫 문자로 돌아감. ⇒ 그가 미래 이야기를 피하던 이유 = 살 수 있는 표를 두고 그녀를 기다리기로 해서.

## 3. 레퍼런스 그림 프롬프트 (12/13 2차 — 비극적·어둡게)
- 모든 장면에 **같은 길·같은 시점**(차 뒤 조금 위에서, 4차선 도로가 멀리) + 같은 그림체 꼬리말. 게임·영화 이름은 안 넣음(그대로 베낀 모양이 나오지 않게). 받으면 `img/lastride-ref-N.webp`.
- 공통 꼬리말: `, stylized low-poly 3D game art, soft rounded shapes, third-person chase camera slightly above and behind a small lone car with warm headlights driving on a four-lane road leading to the horizon, dark and tragic atmosphere, deep navy darkness and icy blue cold, the only warmth coming from a few small amber lights, heavy silence, cinematic lighting, no text, 16:9`
1. 🏢 `The last evening of a dying world, an empty office district at nightfall, towering dark office buildings with their final window lights going out one by one, abandoned cars frozen along the roadside with doors left open, a dead traffic light hanging over the road, snow falling through the beam of a single flickering street lamp, a blood-red last sunset sinking behind the skyline as cold darkness swallows the city`
2. 🏭 `A freezing industrial city where the great heat tower on the horizon is failing, its last orange glow sputtering, rusted brass steam pipes cracked and leaking frozen vapor along the road, a few hunched silhouettes huddled around dying fires in iron braziers, shuttered market stalls buried in snow, windows of empty homes dark, ash and snow drifting together`
3. 🌉 `A long bridge over a completely frozen black river at night, ships and ferries trapped and tilted in thick ice below, frost-covered bridge towers disappearing into a starless sky, abandoned cars buried in snow along the bridge lanes, only every third street lamp still lit, cracks glowing faintly blue in the ice, the city behind fully dark`
4. 🚂 `An endless dark snowfield under a heavy black sky, a colossal armored train with countless carriages roaring alongside the road, its small warm windows the last lights in the world, snow torn into storms by its passing, power line poles leaning and half buried, frozen shapes of things left behind scattered in the snow, nothing ahead but darkness`
5. 🏠 `At the end of a snow-buried road, a small lonely house in a raging blizzard at night, a single faint golden window light barely holding on, snow drifts swallowing the porch and fence, a pale cold aurora bleeding across the black sky, the road ahead almost gone, tender, heartbreaking and final`
6. 🌨️ (눈보라 C) `A sudden blizzard at night on a dark snowy road, visibility almost zero, everything swallowed by roaring snow and darkness, only the glowing headlights and red taillights of other cars visible as soft blurred lights ahead, oppressive and frightening`
7. 🧊 (갈림길 → 엔딩 ③ 얼음 호수 지름길) `A road splitting in two in a dark snowfield, a half-buried 'road closed' sign pointing to a shortcut across a vast frozen lake, black ice with deep blue cracks spreading under the car, a tiny warm house light visible across the lake, so close yet unreachable`

## 4-1. 1단계 장면 시안 (12/13 사용자 확정 — 지금 모습 그대로)
- 주소 **`/until09/lastride.html`** `?scene=office|steam|bridge|train|house|blizzard|lake` `&cam=game|ref`(게임 시점 = 원래 09시 카메라 높이 8 · 참고 그림 시점 = 조금 더 위에서) `&clean=1`(버튼 숨김, 스크린샷용).
- 파일 `public/until09/js/27-lastride-scenes.js` `buildLastride(scene, kind)` → `{ update(dt, speed), carLight(차), trafficLight(차), traffic }` (THREE r128만, 게임에서도 그대로 쓸 것). 시안 페이지는 차 모델(07)만 더 불러옴.
- 공통: 하늘 판(안개 안 받음) + 눈밭 땅 + 도로(아스팔트·가장자리 눈 둔덕·바퀴 자국·차선, 눈 정도 clear/snowy/buried) + 내리는 눈(점, 눈보라는 선) · 내 차 = 작은 빨간 차 + 길에 비치는 헤드라이트 부채꼴 + 빨간 미등 번짐 · 다른 차도 미등 번짐(어둠 속에서 보이게) · 가로등 = 빛 원뿔 + 땅 빛 웅덩이(꺼진 것·깜빡이는 것 섞음). 흐르는 물체는 520m 한 바퀴.
- 장면: 🏢 회사 거리(창 몇 개만 켜진 빌딩 · 교차로·횡단보도·빨간불 하나 남은 신호등 · 문 열린 버려진 차 · 핏빛 노을) · 🏭 증기 도시(벽돌 건물·굴뚝 연기 · 길 건너는 녹슨 증기 관 + 새는 김 · 화로 + 웅크린 사람 · 눈 덮인 가판대 · 지평선의 꺼질 듯 깜빡이는 발전탑) · 🌉 다리(아래 얼음 강 + 파랗게 빛나는 금 · 주탑·늘어진 줄 · 셋 중 하나만 켜진 가로등 · 묻힌 차 · 얼음에 갇혀 기운 배 · 꺼진 도시) · 🚂 열차(왼쪽 선로를 같이 달리는 기관차 + 객차 20칸, 창 불빛·연기 · 오른쪽 기운 전봇대·늘어진 전선·고드름 · 버려진 차·상자·가방) · 🏠 그의 집(차선 안 보이는 눈길 · 부러진 울타리·반사 기둥 · 길 끝 통나무집 노란 창 하나·굴뚝 연기 · 오로라 · 차 안 나옴) · 🌨️ 눈보라(안개 2~62m · 눈이 줄처럼 · 반대편 차 불빛과 앞차 미등만 안개를 뚫음) · 🧊 갈림길(오른쪽 얼음 호수 · 빠지는 길 + 기운 표지판 + 줄무늬 막대 · 왼쪽 멀리 돌아가는 길 · 호수 건너 작은 집 불빛).
- 비교 스크린샷 = 참고 그림 | 시안(참고 그림 시점) | 시안(게임 시점).

## 4-2. 장면 이음새 (test, 12/13 — 사용자 확인 전)
- 같은 페이지 **`/until09/lastride.html?scene=home`**(기본, ▶ 이어 달리기(집)) · `?scene=lake`(▶ 이어 달리기(얼음 호수)) · `&t=초`(그 시간 2초 전부터 달려 멈춤, 스크린샷용). 오른쪽 위에 지금 장면·시간.
- 순서(시안, 초): 🏢 회사 20 → 🏭 증기 16 → 🏢 회사 12 → 🌉 다리 20 → 🏭 증기 12 → 🚂 열차 22 → 🌉 다리 12 → 🚂 열차 20 → 🏠 집 34.6(home) 또는 🧊 얼음 호수 34.6(lake) = 한 바퀴 168.6초(곡 길이), 집엔 약 142초에 닿음, 끝나면 잠깐 깜깜해졌다 처음부터. **같은 장면이 다시 나와도 됨**(12/13 사용자) — 도시 → 다리 → 설원으로 갈수록 황량해지되 사이사이 앞 장면이 한 번 더. 열차는 열차 장면마다 뒤에서 따라옴. **곡이 정해지면(3단계) 곡이 바뀌는 마디에 맞춰 다시 정함.** 눈보라는 장면이 아니라 2단계 새 요소 C라 순서에 없음(장면 하나 보기로는 그대로 볼 수 있음).
- 방식 = 네온 출근길 3-8장과 같음: 길게 뻗은 것(도로·눈밭·인도·난간·다리 바닥·얼음 강·선로)도 **40m 조각**으로 나눠, 물체·조각마다 '내 차가 그 자리에 닿는 때'의 장면일 때만 보임 → 다음 장면 입구(다리 시작·선로·눈길)가 멀리서 다가오고, 지나온 뒤쪽엔 앞 장면이 남음.
- 멀리 있는 것(빌딩 실루엣·발전탑·꺼진 도시·오로라·호수 건너 불빛)과 하늘은 지평선(약 3.5초 앞)이 그 장면이 되면 투명도로 천천히 나타나고 사라짐. 안개 색·거리·하늘빛·달빛·눈(양·바람)은 1.2초 앞 장면 쪽으로 약 4초에 걸쳐 바뀜.
- 🚂 열차: 장면이 시작되면 **뒤에서 따라와 8초에 걸쳐 옆에 붙고**, 끝나기 6초 전부터 앞으로 멀어져 어둠 속으로 사라짐. 🏠 집: 장면이 시작되면 멀리서 다가와 8초 뒤 길 끝에 멈춤(도착). 집 장면엔 다른 차 안 나옴.
- **굽은 길**(12/13 사용자: 일직선은 심심함 → 꼭 곡선): 네온 출근길 `19-curve-road.js` 그대로 씀(판정·조작은 곧은 길, 그릴 때만 굽힘 · 굽이가 멀리서 다가와 지나가면 펴짐). 페이지 아래 줄 `&curve=0|1|2|3`(없음·A 살짝·B 중간·**C 크게 = 사용자 확정 12/13, 기본**). 곡 89.1 BPM 기준 32박(약 21.5초)마다 왼쪽 ↔ 오른쪽. **멀리 있는 것(실루엣·탑·오로라·먼 불빛)은 굽힘에서 뺌** — 지평선 그 자리에 가만히 있고 길이 그쪽으로 휘어 감(12/13 사용자: '정면에 있다가 갑자기 치우침'). 하늘·눈은 굽힘에서 뺌(`userData.curved = true`), 빛 번짐은 `CURVE_SPRITES_ON`.
- 코드: `27-lastride-scenes.js` `LASTRIDE_TOURS` · `makeTimeline` · `buildLastride(scene, 'home' | 'lake' | 장면 하나)` → `{ update, sceneNow(), trafficAhead(), loopDark(), time }`. 장면 함수 `update(t, dz, info)` 의 `info = { active, tIn, tLeft, tNext, speed }`.

## 4-3. 📻 라디오 소리 (시안, 12/13)
- 사용자 요청: 노래를 **저용량 + 차 라디오에서 들리는 것처럼**. → 파일을 미리 망가뜨리지 않고 **재생할 때 Web Audio로** 바꿈(어떤 곡이든 같은 느낌, 원래 소리와 바로 비교 가능): 좁은 대역(약 280~3800Hz) + 가운데(1.4kHz) 살짝 올림 + 약한 찌그러짐 + 압축 + 지지직(잡음·톡톡, 숨 쉬듯 출렁).
- 파일 `public/until09/js/28-lastride-radio.js` `makeRadio(audio)` → `{ setOn, setStatic(0~1), resume }`. **`setStatic`은 3단계에서 남자친구 문자가 '📶 신호 약함'으로 끊길수록 지지직을 키우는 데 씀.**
- 시안 페이지 가운데 줄: '🎵 내 컴퓨터 노래 고르기'(파일은 그 브라우저 안에서만 재생 — 서버·저장소에 안 올림) · 📻 라디오 켬/원래 소리 · 지지직 없음·조금·중간·많이.
- 저용량: 곡이 정해지면 mono 64kbps mp3로 줄여 넣음(라디오 소리라 음질 손해가 안 들림, 3분이면 약 1.4MB).
- 🎵 곡 = Lauv 'Hey Ari'(사용자가 준 파일, 12/13) — **시판 곡: 사용자 결정으로 공개 배포 전까지만 임시로 씀, 공개 배포 전에 반드시 빼고 다른 곡으로**. ⚠️ GitHub 저장소가 **공개(public)**라 파일을 올리면 누구나 받을 수 있고 기록에서도 안 지워짐 → 저장소를 비공개로 바꿀지 사용자에게 물어봄(12/13, 답 전엔 안 올림).
  - 분석(librosa, 12/13): **89.1 BPM, 첫 박 약 0.43초**, 처음부터 끝까지 빠르기 일정 · 0~12초 조용한 도입 · 12초~ 들어옴 · 36초~ 커짐 · 84~144초 가장 셈 · 150초부터 사라짐(168.6초 끝).
  - 파일 `public/until09/audio/lastride.mp3`(mono 64kbps, 1.3MB). 시안 페이지 '▶ 노래 + 처음부터' = 라디오 소리로 틀고 이어 달리기 시계 = 곡 위치. 소리 크기 60%(12/13 사용자, 라디오 출력 0.9 → 0.54).

## 4. 단계 (단계마다 사용자 테스트)
1. 장면 시안 5개 + 5′ 얼음 호수(레퍼런스와 나란히 스크린샷 → 하나씩 확정) + 장면 이음새
2. 새 요소 A 성에 · B 열차 · C 눈보라 · D 온도계 시안
3. 대사·문자 말풍선·음악(사용자가 곡을 찾으면 BPM 재서 장면 전환을 곡에 맞춤)
4. 코스 연결: 로비 카드 · 열림 조건 · 일반 모드 길이 = 곡 끝 · 갈림길 · 엔딩 조건(성에) · 결과 화면
5. 🎬 컷신: 유화 필터 시안(한 컷으로 고르기) → 엔딩 하나씩(① → ② → ③ → 에필로그) 무대·소품·카메라·움직임·문자·소리 → 엔딩 모음(로비 카드 칸 3개 + 다시 보기)
6. 서버(코인·랭킹·업적·본 엔딩, SQL 그때의 다음 번호) + 가짜 서버·`rules.js` + 업데이트 내역

## 남은 일
- 사용자: 장면 이음새·굽은 길 세기 확인(4-2장) · 📻 라디오 소리 확인(4-3장) · 컷신 목표 그림(`lastride-prompts.md`, 5단계 전까지, 선택) · 그를 부르는 이름 · 음악 찾기(잔잔한 인디 기타·쓸쓸함, 'Hey Ari' 같은 느낌, BPM 일정, **게임에 써도 되는 라이선스**(예: Pixabay 음악), 2~3분).
- 정할 것: 일반 모드가 60초보다 길어서 **코인·'클리어' 기준**(지금 서버는 일반 모드 60초까지 코인) — 6단계 전에 사용자와.

## 안 하기로 한 것
- 눈보라 돌풍으로 차가 옆으로 밀리기(→ 가시거리 감소로) · 밝은 화면 유지(→ 이 코스는 어둡게, 12/13) · 컷신에 사람(AI 인물·광장 캐릭터·손) 보이기(→ 흔적으로만, 12/13) · 컷신을 AI 유화 그림으로(→ 게임 3D + 유화 필터, 그림체 하나로, 12/13) · 엔딩 ④ 떠나는 열차를 엔딩으로(→ 에필로그로) · 일직선 길(→ 굽은 길, 12/13) · 시판 곡 Lauv 'Hey Ari' 넣기(→ 저작권, 라이선스 있는 비슷한 곡을 찾기로, 12/13)
