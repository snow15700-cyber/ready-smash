# 게임을 재미있게 만드는 장치 20가지

원본: *Game Mechanics That Make Games Fun* (@Aiazujeta, 그림 20장). 사용자가 준 그림을 글로 옮긴 **참고 자료**이며, 우리 게임에 넣기로 정한 목록이 아니다.
설명은 우리말로 옮겼고, 'AI에게 줄 문장'은 원문(영어) 그대로 두었다.

| # | 장치 | 한 줄 요약 | 예로 든 게임 |
|---|---|---|---|
| 1 | 위험과 보상 (Risk and Reward) | 위험한 선택이 안전한 선택보다 더 많이 준다 | Burnout |
| 2 | 한 번 더? (Press Your Luck) | 지금 챙기거나, 전부 걸고 한 걸음 더 | Tony Hawk's Pro Skater |
| 3 | 콤보 미터 (The Combo Meter) | 멈추지 않으면 보상 | Devil May Cry |
| 4 | 완벽한 타이밍 (Perfect Timing) | 딱 맞는 순간에 누르면 훨씬 큰 보상 | Sekiro |
| 5 | 셋 중 하나 고르기 (Pick One of Three) | 좋은 강화 셋 중 하나만 | Slay the Spire |
| 6 | 시너지 (Synergy) | 약한 것 둘이 합쳐져 엄청나게 | Balatro |
| 7 | 확실한 상성 (Hard Counters) | 강한 것마다 약점이 있다 | Pokémon |
| 8 | 자원 하나, 쓸 곳 둘 (One Resource, Two Uses) | 꼭 필요한 두 가지에 같은 자원을 쓴다 | Hollow Knight |
| 9 | 예고된 위험 (Telegraphed Danger) | 공격 전에 반드시 알려 준다 | Punch-Out!! |
| 10 | 폭발적으로 강해지는 순간 (The Power Spike) | 약하다가 몇 초 동안 무적 | Pac-Man |
| 11 | 역전 (The Comeback) | 지고 있는 사람을 돕는다 | Mario Kart |
| 12 | 좁아지는 공간 (The Closing Space) | 안전한 곳이 점점 줄어든다 | Fortnite |
| 13 | 아깝다! (So Close) | 졌을 때 얼마나 가까웠는지 보여 준다 | Cuphead |
| 14 | 바로 다시 하기 (Instant Retry) | 1초 안에 다시 게임으로 | Super Meat Boy |
| 15 | 깜짝 보상 (The Surprise Reward) | 대부분 작게, 가끔 아주 크게 | Vampire Survivors |
| 16 | 내 유령과 달리기 (Race Your Ghost) | 내 최고 기록과 겨룬다 | Trackmania |
| 17 | 숨은 지름길 (The Hidden Shortcut) | 더 빠른 길을 숨겨 둔다 | Super Mario Bros. |
| 18 | 긴장과 이완 (Tension and Release) | 격렬한 순간 뒤에 조용한 순간 | Left 4 Dead |
| 19 | 세상을 여는 도구 (Tools That Open the World) | 못 가는 곳을 먼저 보여 주고, 나중에 도구를 준다 | Metroid |
| 20 | 서로 부딪치는 규칙 (Systems That Collide) | 단순한 규칙끼리 영향을 주게 한다 | Breath of the Wild |

## 1. 위험과 보상 (Risk and Reward)
위험한 선택이 안전한 선택보다 더 많이 주게 한다. 플레이어는 스스로 겁을 먹고, 그걸 즐긴다.

**그림**: 같은 목표로 가는 두 길. 안전한 길은 느리고 동전 1개, 위험한 길(가시밭)은 빠르고 동전 3개. 아무도 용감해지라고 강요하지 않는다.

**만드는 법**
- **안전한 선택지를 준다.** 느린 길로는 누구나 끝낼 수 있어야 한다.
- **상을 위험 옆에 둔다.** 보상과 위험은 같은 자리에 있어야 한다.
- **고르기 전에 둘 다 보여 준다.** 미리 보고 고른 위험만 위험으로 친다.

**AI에게 줄 문장**
```text
Add a risky route beside every safe one. It should be faster and hold about three times the reward. Make the danger visible before the player commits.
```

- **예**: *Burnout* — 마주 오는 차들 쪽으로 달리면 부스트가 찬다.
- **흔한 실수**: 위험의 보상이 너무 커서 안전한 길을 고를 이유가 없어지는 것.

## 2. 한 번 더? (Press Your Luck)
가진 것을 챙기거나, 그 전부를 걸고 한 걸음 더 가게 한다.

**그림**: 10 → 20 → 40 → 80 → 160으로 커지는 막대. 미끄러지면 전부 잃는다. 쌓인 것이 커질수록 잃는 아픔도 커진다.

**만드는 법**
- **판돈을 키운다.** 단계마다 앞 단계보다 값져야 한다.
- **언제든 챙길 수 있게 한다.** 단추 하나, 항상 누를 수 있게.
- **미끄러지면 전부 가져간다.** 잃는 게 아프지 않으면 내기가 아니다.

**AI에게 줄 문장**
```text
Add an unbanked score that grows faster with every success. Let the player bank it at any moment. If they get hit first, they lose all of it.
```

- **예**: *Tony Hawk's Pro Skater* — 콤보를 착지하면 점수가 되고, 넘어지면 사라진다.
- **흔한 실수**: 자동으로 챙겨 주는 것. 그러면 결정하는 재미가 없어진다.

## 3. 콤보 미터 (The Combo Meter)
멈추지 않는 플레이어에게 보상한다. 시간이 줄어들고, 맞힐 때마다 다시 찬다.

**그림**: 맞힐 때마다 시간이 다시 차며 ×1 → ×2 → ×3 → ×4. 못 맞히면 0이 되어 콤보가 끝난다. 미터가 한 방 한 방을 긴 연속으로 이어 준다.

**만드는 법**
- **짧은 타이머로 시작한다.** 2초에서 시작해 맞춰 간다.
- **맞힐 때마다 채운다.** 동시에 배수도 올린다.
- **연속을 요란하게 알린다.** 더 큰 숫자, 더 밝은 색, 더 높은 음.

**AI에게 줄 문장**
```text
Add a combo meter. Each hit raises the multiplier and refills a 2 second timer. When it runs out, the combo ends. Raise the pitch of the hit sound with each step.
```

- **예**: *Devil May Cry* — 다양하게 공격하면 스타일 등급이 오르고, 맞으면 떨어진다.
- **흔한 실수**: 같은 동작 하나만 반복해도 콤보가 영원히 이어지는 것.

## 4. 완벽한 타이밍 (Perfect Timing)
정확히 맞는 순간에 누르면 훨씬 큰 보상을 준다.

**그림**: 시간 순서대로 이르다(없음) → 좋음(1배) → **완벽(3배)** → 좋음(1배) → 늦다(없음). 같은 단추가 작은 구간 안에서는 세 배 값지다. (원문: Early / Good / Perfect / Good / Late)

**만드는 법**
- **보통 타이밍도 통하게 한다.** 초보자도 괜찮은 결과를 얻어야 한다.
- **작은 '완벽' 구간을 넣는다.** 80~120ms로 해 보고 직접 시험한다.
- **축하해 준다.** 번쩍임, 소리, 분명한 보너스.

**AI에게 줄 문장**
```text
Add a perfect window of 100 ms to the main action. Hitting it gives triple the effect, a flash and its own sound. Normal timing should still work.
```

- **예**: *Sekiro* — 칼날이 닿는 순간 튕겨 내면 적이 균형을 잃는다.
- **흔한 실수**: 신호를 숨기는 것. 보이지도 들리지도 않으면 타이밍을 맞출 수 없다.

## 5. 셋 중 하나 고르기 (Pick One of Three)
좋은 강화 셋을 내밀고 하나만 가져가게 한다. 매 판이 자기만의 판이 된다.

**그림**: 카드 세 장 — 더 빠르게(속도 +20%) / **더 세게(피해 +1)** / 더 운 좋게(처치마다 동전 +1). 하나를 고르면 나머지는 사라지고 되돌릴 수 없다.

**만드는 법**
- **셋을 주고 하나만 갖게 한다.** 셋이 넘으면 게임이 느려진다.
- **플레이가 바뀌게 한다.** 숫자를 조금 올리는 것보다 새로운 행동이 낫다.
- **진행을 멈춘다.** 생각할 시간을 준다.

**AI에게 줄 문장**
```text
After each level, pause and show three random upgrades. The player keeps one. Each should change how they play. Never show three of the same type.
```

- **예**: *Slay the Spire* — 대부분의 전투가 카드 세 장 중 하나를 고르며 끝난다.
- **흔한 실수**: 언제나 가장 좋은 선택지가 하나 있는 것. 그러면 선택이 아니다.

## 6. 시너지 (Synergy)
약한 것 둘이 합쳐져 말도 안 되게 강해지게 한다. 플레이어는 자기가 게임을 뚫어 버린 기분이 든다.

**그림**: 피해량이 기름만 10, 불만 15인데 **기름 + 불은 80**(그냥 더하면 25). 부분의 합보다 훨씬 크다.

**만드는 법**
- **모든 아이템에 꼬리표를 단다.** 불, 기름, 동전, 속도.
- **아이템이 꼬리표에 반응하게 한다.** "불은 기름 묻은 것에 더 세다."
- **몇몇 조합은 날뛰게 둔다.** 가장 재미있는 이야기는 여기서 나온다.

**AI에게 줄 문장**
```text
Give every upgrade one or two tags. Make at least a third of the upgrades react to other tags. Multiply some effects instead of only adding them.
```

- **예**: *Balatro* — 어떤 조커는 점수를 더하고, 어떤 조커는 곱한다.
- **흔한 실수**: 지나치게 강한 것이 하나도 없을 때까지 균형을 맞추는 것.

## 7. 확실한 상성 (Hard Counters)
강한 것마다 다른 무언가에 약하게 만들어, 플레이어가 계속 맞춰 가게 한다.

**그림**: 가위바위보 같은 고리. 빠른 쪽은 원거리에게 파고들고, 원거리는 무거운 쪽보다 멀리서 때리고, 무거운 쪽은 빠른 쪽의 공격을 버틴다. 어디서나 이기는 유닛이 없어서 셋 다 쓸모 있다.

**만드는 법**
- **세 종류로 시작한다.** 각각 하나를 이기고 하나에 진다.
- **상성이 바로 보이게 한다.** 모양과 색만 봐도 알아야 한다.
- **섞어 놓는다.** 한 종류만 있으면 답이 뻔하고, 둘이면 퍼즐이 된다.

**AI에게 줄 문장**
```text
Create three enemy types that counter each other in a loop. Give each a clear shape. Then spawn mixed groups, so no single weapon solves every fight.
```

- **예**: *Pokémon* — 물은 불을, 불은 풀을, 풀은 물을 이긴다.
- **흔한 실수**: 상성이 너무 강해서 시작도 전에 승부가 정해지는 것.

## 8. 자원 하나, 쓸 곳 둘 (One Resource, Two Uses)
간절히 필요한 두 가지에 같은 자원을 쓰게 한다.

**그림**: 에너지 통 하나가 회복(살아남기)과 공격(더 빨리 끝내기) 양쪽으로 이어진다. 둘 다 하기엔 늘 모자란다.

**만드는 법**
- **자원 두 개를 하나로 합친다.** 회복과 특수 공격이 잘 어울린다.
- **모자라게 유지한다.** 둘 다 할 수 있는 때가 드물어야 한다.
- **잘해서 벌게 한다.** 기다리는 것보다 적을 맞혀서 얻는 게 낫다.

**AI에게 줄 문장**
```text
Use one energy bar for both healing and special attacks. Hitting enemies refills it. Tune it so the player can usually afford only one of the two.
```

- **예**: *Hollow Knight* — 영혼으로 회복하거나 주문을 쓴다. 영혼은 공격해서 얻는다.
- **흔한 실수**: 시간이 지나면 공짜로 채워 주는 것. 플레이어는 숨어서 기다리기만 한다.

## 9. 예고된 위험 (Telegraphed Danger)
모든 공격 전에 경고한다. 맞아도 자기 탓이라 여기고 다시 도전한다.

**그림**: 준비(0.6초, 느낌표) → **공격(0.1초)** → 회복(0.8초). 각 동작이 플레이어에게 할 일을 알려 준다.

**만드는 법**
- **준비 동작.** 약 0.5초 동안 분명한 자세를 보여 준다.
- **빠른 공격.** 공격 자체는 빨라도 된다.
- **빈틈을 남긴다.** 회복하는 동안이 플레이어 차례다.

**AI에게 줄 문장**
```text
Give every enemy attack three parts: a wind-up of about 0.6 s with its own pose and sound, a fast strike, then a recovery where the enemy is open to attack.
```

- **예**: *Punch-Out!!* — 모든 상대가 주먹을 날리기 전에 티를 낸다.
- **흔한 실수**: 너무 이른 단계부터 서로 다른 두 공격에 같은 준비 동작을 쓰는 것.

## 10. 폭발적으로 강해지는 순간 (The Power Spike)
약하다고 느끼게 한 뒤, 몇 초 동안 아무도 못 막게 해 준다.

**그림**: 쫓기는 동안 힘이 낮게 이어지다가 '영광의 10초' 동안 사냥꾼이 되고, 다시 쫓긴다. 나머지가 낮기 때문에 그 순간이 크게 느껴진다.

**만드는 법**
- **먼저 압박한다.** 적이 플레이어를 쫓게 한다.
- **처지를 뒤집는다.** 쫓던 것들이 이제 도망쳐야 한다.
- **카운트다운으로 끝낸다.** 끝나기 전에 알려 준다.

**AI에게 줄 문장**
```text
Add a rare power-up that makes the player unstoppable for 10 seconds. Enemies turn and run. Change the music, and flash a warning in the last 3 seconds.
```

- **예**: *Pac-Man* — 알약 하나에 유령들이 도망치기 시작한다.
- **흔한 실수**: 너무 자주 줘서 강한 상태가 평범해지는 것.

## 11. 역전 (The Comeback)
지고 있는 사람을 도와, 모두가 아직 이길 수 있다고 믿게 한다.

**그림**: 꼴찌는 로켓, 3등은 부스트, 2등은 방패, 1등은 바나나. 뒤처질수록 운이 좋아진다.

**만드는 법**
- **차이를 잰다.** 거리, 점수, 목숨으로.
- **승리가 아니라 기회를 준다.** 잘 써야 효과가 나게 한다.
- **따라잡을수록 줄인다.** 접전이 되면 도움은 없다.

**AI에게 줄 문장**
```text
Give better items to players who are further behind, based on distance to the leader. Reduce the help as they catch up. Never let it guarantee a win.
```

- **예**: *Mario Kart* — 꼴찌는 가장 좋은 아이템을, 1등은 바나나를 받는다.
- **흔한 실수**: 보이는 이유 없이 1등을 느리게 만드는 것. 속임수처럼 느껴진다.

## 12. 좁아지는 공간 (The Closing Space)
시간이 갈수록 안전한 곳을 줄인다. 플레이어들이 서로 가까워지고, 매 판이 결말로 치닫는다.

**그림**: 줄어드는 원 세 개. 1분: 탐험 → 5분: 사람들과 마주침 → **10분: 숨을 곳 없음**. 지도가 알아서 해 주므로 끝까지 숨을 수 없다.

**만드는 법**
- **넓게 시작한다.** 둘러볼 시간을 준다.
- **단계별로 줄인다.** 움직이기 전에 매번 알린다.
- **아주 좁은 곳에서 끝낸다.** 마지막 1분은 난장판이어야 한다.

**AI에게 줄 문장**
```text
Add a safe zone that shrinks in five steps. Show the next zone on the map 30 seconds early. Damage anyone outside, and increase it with each step.
```

- **예**: *Fortnite* — 폭풍이 거대한 섬을 작은 싸움터 하나로 바꾼다.
- **흔한 실수**: 너무 빨리 좁혀서 서로가 아니라 구역 때문에 죽는 것.

## 13. 아깝다! (So Close)
졌을 때 얼마나 가까웠는지 보여 준다. '거의 다 됐는데'가 다시 하기를 누르는 이유다.

**그림**: 보스 처치까지 94%에서 멈춘 막대. "거의 잡았는데. 한 판 더." 94%에서 진 것은 약속처럼 느껴진다.

**만드는 법**
- **진행도를 기록한다.** 거리, 보스 체력, 시간.
- **졌을 때 보여 준다.** 막대 하나, 표시 하나, 어지럽지 않게.
- **최고 기록을 표시한다.** 넘을 선을 준다.

**AI에게 줄 문장**
```text
On the lose screen, show one progress bar with where the player died, their best attempt and the goal. Put the retry button directly under it.
```

- **예**: *Cuphead* — 보스에게 지면 어디까지 갔는지 보여 준다.
- **흔한 실수**: 아까운 척 꾸미는 것. 플레이어는 알아채고, 더는 믿지 않는다.

## 14. 바로 다시 하기 (Instant Retry)
1초 안에 다시 게임으로 돌려보낸다. 실패가 빨리 지나가면 어려운 게임도 계속 재미있다.

**그림**: 플레이 → (무언가 배움) → 실패 → **1초 안에 복귀** → 플레이. 메뉴는 없다. 고리가 짧을수록 더 자주 돈다.

**만드는 법**
- **화면을 모두 없앤다.** 메뉴도, 로딩도, 확인창도 없이.
- **가까운 곳에서 다시 시작한다.** 쉬운 부분을 또 하게 하지 않는다.
- **깨끗하게 되돌린다.** 매번 같은 판, 같은 출발.

**AI에게 줄 문장**
```text
When the player dies, restart the attempt in under one second with a single button. Don't reload the scene. Reset positions and state in memory.
```

- **예**: *Super Meat Boy* — 짜증 낼 틈도 없이 다시 달리고 있다.
- **흔한 실수**: 건너뛸 수 없는 느린 죽음 장면.

## 15. 깜짝 보상 (The Surprise Reward)
보상은 대부분 작게, 몇 개만 아주 크게 한다. 모르는 것이 재미다.

**그림**: 상자 다섯 개 중 넷은 작은 보상, 하나는 **대박**. 어느 상자인지는 절대 모른다. 대부분은 그럭저럭 괜찮고, 하나가 그날 전체를 살린다.

**만드는 법**
- **항상 무언가는 준다.** 빈 상자는 기분만 나쁘다.
- **큰 것은 드물게 한다.** 20번에 1번 정도로 시작한다.
- **공개 순간을 끌어올린다.** 상이 나오기 전 2초의 긴장.

**AI에게 줄 문장**
```text
Make chests drop a small reward most of the time and a huge one about 5% of the time. Guarantee a huge one after 30 chests. Add a short reveal.
```

- **예**: *Vampire Survivors* — 상자 하나에 강화가 1개, 3개, 또는 5개 들어 있다.
- **흔한 실수**: 깜짝 보상을 진짜 돈 받고 파는 것. 그건 재미가 아니라 도박이다.

## 16. 내 유령과 달리기 (Race Your Ghost)
자기 최고 기록과 겨루게 한다. 상대의 실력이 언제나 나와 딱 맞는다.

**그림**: 반투명한 '내 최고 기록' 앞을 달리는 '지금의 나'. "나보다 0.4초 앞섬." 나와 똑같이 플레이하는 누군가와 달리는 셈이다.

**만드는 법**
- **최고 기록을 저장한다.** 시간에 따른 위치와 회전.
- **반투명하게 다시 보여 준다.** 절대 막거나 방해하면 안 된다.
- **차이를 실시간으로 보여 준다.** "0.4초 앞섬"이면 충분하다.

**AI에게 줄 문장**
```text
Record the player's best run as position and rotation 20 times per second. Replay it as a see-through ghost with no collision. Show the time gap live.
```

- **예**: *Trackmania* — 유령을 간발의 차로 이기려고 다시, 또다시 시작한다.
- **흔한 실수**: 세계 기록만 보여 주는 것. 대부분은 근처에도 못 간다.

## 17. 숨은 지름길 (The Hidden Shortcut)
더 빠른 길을 숨긴다. 찾아낸 플레이어는 게임보다 똑똑해진 기분이 든다.

**그림**: 모두에게 보이는 꺾인 길과, 한 사람이 알아챈 틈으로 가로지르는 점선. 출발과 도착은 같고, 호기심 많은 사람만 아는 길이 하나 있다.

**만드는 법**
- **작은 단서를 남긴다.** 틈, 동전, 벽의 금.
- **실력이 필요하게 한다.** 찾기가 1단계, 써먹기가 2단계.
- **시간을 정말로 아껴 준다.** 친구에게 말할 만큼 값져야 한다.

**AI에게 줄 문장**
```text
Add one hidden shortcut to each level. Hint at it with a small visual clue. It should take skill to use, and save 10 to 15% of the level time.
```

- **예**: *Super Mario Bros.* — 천장 위를 달리면 워프 존이 나온다.
- **흔한 실수**: 너무 잘 숨겨서 아무도 못 찾는 것.

## 18. 긴장과 이완 (Tension and Release)
격렬한 순간 뒤에는 조용한 순간을 둔다. 쉼이 없으면 아무것도 격렬하게 느껴지지 않는다.

**그림**: 싸움 → 숨 고르기 → 더 큰 싸움 → 숨 고르기 → **보스**로 이어지는 물결. 봉우리가 갈수록 높아지고, 사이사이 숨 쉴 틈이 있다.

**만드는 법**
- **봉우리를 계획한다.** 판을 만들기 전에 곡선부터 그린다.
- **진짜 휴식을 준다.** 적은 없고, 음악은 부드럽고, 경치는 좋게.
- **가장 높은 것은 마지막에.** 봉우리마다 앞의 것을 넘어야 한다.

**AI에게 줄 문장**
```text
Pace each level as peaks and rests. After a big fight, give 20 to 30 seconds with no enemies and calmer music. Make every new peak harder than the last.
```

- **예**: *Left 4 Dead* — 숨은 감독이 압박을 쌓았다가 숨 돌릴 틈을 준다.
- **흔한 실수**: 쉬지 않는 액션. 5분만 지나면 소음일 뿐이다.

## 19. 세상을 여는 도구 (Tools That Open the World)
아직 못 가는 곳을 보여 준다. 나중에 그곳에 데려다줄 도구를 준다.

**그림**: 1시간째엔 너무 높아 못 오르던 언덕을, 3시간째엔 갈고리를 얻어 오른다. 세상은 그대로인데 플레이어가 달라졌다.

**만드는 법**
- **잠긴 곳을 일찍 보여 준다.** 기억하고 있어야 한다.
- **열쇠가 아니라 도구를 준다.** 다른 곳에서도 재미있어야 한다.
- **다시 데려온다.** 도구를 얻고 얼마 안 돼 그 자리를 지나게 한다.

**AI에게 줄 문장**
```text
Place three areas the player can see but not reach. Later, give them a movement tool that opens all three. The tool must also be useful in normal play.
```

- **예**: *Metroid* — 모프 볼이 작은 틈을 새 길로 바꾼다.
- **흔한 실수**: 문 하나에만 쓰고 다시는 안 쓰는 도구.

## 20. 서로 부딪치는 규칙 (Systems That Collide)
서로 영향을 주는 단순한 규칙을 만든다. 플레이어가 계획에 없던 일을 발명한다.

**그림**: 불은 풀을 태우고, 풀은 나를 숨겨 주고, 나는 바람을 타고, 바람은 불을 퍼뜨린다. 단순한 것 네 개로 열두 가지 일이 벌어진다.

**만드는 법**
- **각본 말고 규칙을 쓴다.** "불은 풀을 태운다", 어디서나, 언제나.
- **새로 넣는 것은 모두 연결한다.** 각각 최소 두 가지와 영향을 주고받아야 한다.
- **꼼수를 남겨 둔다.** 재미있고 공평하면 그건 기능이다.

**AI에게 줄 문장**
```text
Define global rules between elements: fire burns grass, wind spreads fire, water puts it out. Apply them to every object, the player and enemies too.
```

- **예**: *Breath of the Wild* — 풀을 태우면 상승 기류가 글라이더를 띄워 준다.
- **흔한 실수**: 기발한 해법을 다 막아서 만든 사람의 답만 통하게 하는 것.
