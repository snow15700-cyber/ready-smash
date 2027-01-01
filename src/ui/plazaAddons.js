// 광장 '콘텐츠 콘센트' (docs/dev/cleanup.md 12번): 낚시 같은 콘텐츠는 자기 파일에서 registerAddon({...}) 한 번으로 광장에 붙는다.
// 광장(ui/plaza.js)은 콘텐츠 이름을 모르고, 등록된 것을 돌면서 부른다. 콘텐츠는 ui/plaza.js를 직접 불러오지 않고 여기의 plazaApi를 쓴다.
//
// registerAddon(def) — def에 넣을 수 있는 것 (모두 골라서):
//   id            이름 ('fishing'). 콘텐츠끼리 addon(id)로 찾아 부름
//   order         부르는 순서 (작을수록 먼저, 기본 0 · 같으면 등록 순서). 파일 불러오는 순서에 기대지 않게
//   key           광장 상태 메시지(st)에 실을 칸 이름 ('fi') — ⚠️ 한 번 정하면 바꾸지 않기(다른 버전 사람과 메시지 모양이 같아야 함)
//   beat: true    여럿이 같이 하는 일(대어잡이·빠른 매치): state가 있는 동안은 안 바뀌어도 15초마다 다시 알림 (plaza.js beat)
//   state()       내 상태에 실을 값 (없으면 null). 다른 사람 쪽에서는 clean(v)를 거쳐 사람[key]에 들어감
//   clean(v)      받은 값 검사 (브라우저가 보낸 값은 믿지 않기). 없으면 null
//   msgKind       이 콘텐츠의 광장 메시지 종류 ('fish') → onMsg(m, 보낸 사람). 광장에 있는 사람이 보낸 것만 옴
//   onSay(사람, 글)  정해진 채팅이 왔을 때
//   spots         { 눌린 곳 id: (sp, at) => ... } 광장 3D에서 그곳을 눌렀을 때
//   camera()      잠깐 카메라를 맡을 때 { pos, look, rate, dur, now(true = 날아가지 않고 바로) } (광장 좌표, view.setFocus와 같은 모양) 또는 null — 그동안 걷기 입력도 멈춤 (🎬 소원 달기 컷씬)
//   ground([x, z])  광장 바닥(바다 포함)을 눌렀을 때 — true를 돌려주면 그쪽으로 걷지 않음 (🎣 바다 톡 = 낚시하러 가기) · hot([x, z]) = 거기서 손가락 커서
//   takesOver()   true면 광장 걷기 멈춤·내 캐릭터 숨김 (그 콘텐츠가 화면을 맡음) · showMe() = 그래도 내 캐릭터는 보이게 (🎣 걸어서 자리 옮기는 중)
//   noWalk()      true면 ⌨️ WASD 걷기만 막음 (화면·캐릭터는 그대로) — 매칭 성공 ~ 경기·출항 끝날 때까지 (클릭 막기 덮개와 같은 동안)
//   walkFine      true면 walkMul을 0.1 단위로 (빠르기가 몇 가지로 정해져 있을 때만 — 조금씩 바뀌면 소식이 많아짐)
//   noBrake()     true면 섬을 도는 보기용 차가 내 앞에서 안 멈춤 · noHold() = 내 손에 낚싯대를 안 들림 (📦 쉿, 낚시 금지)
//   noKeys()      true면 숫자 키로 빠른 채팅을 안 엶 (그 콘텐츠가 숫자 키를 씀)
//   noBubble()    true면 경기 중인 탁구대 원 안을 지나가도 관전으로 안 들어감 (📦 잠입 낚시)
//   nearE()       true면 이 콘텐츠의 'E ~하기' 안내가 떠 있음 → 광장 공용 E 안내(ui/plazaNearE.js)가 비킴 · seated() = 앉아 있음(안내 안 띄움)
//   things()      공용 E 안내(ui/plazaNearE.js)에 끼울 것 [{ id, txt, r(뜨는 거리 m), d(내 자리) = 떨어진 m, go() }] (🕵️ 예고 물건·경비원)
//   noRun()       true면 🏃 Shift 달리기 안 됨 (❄️ 눈싸움)
//   walkMul()     내 걷는 빠르기 배수(0.4~1) 또는 null — 광장이 0.2 단위로 끊어 걷기 구간에 v로 실어 보냄 (❄️ 눈덩이 모으기, snowball.md 2-1)
//   face(사람)     다른 사람이 볼 방향(라디안) 또는 null
//   noEmote(사람)  😀 감정표현을 못 하는 이유(글) 또는 null — 사람 = 다른 사람(없으면 나). 음식·의자·낚시 (ui/plazaEmote.js)
//   playMine(key) 😀 내 감정표현을 콘텐츠가 자기 캐릭터로 보여 줄 때 true (🎣 낚시 화면은 광장 캐릭터가 숨어 있음)
//   frame(now, 내 자리, 걷는 중)  광장이 보이는 동안 매 프레임 — order 순서대로 부름
//   hidden()      광장이 안 보일 때(경기·랭킹·꾸미기 창 등) 매 프레임
//   panelExtra(st)   탁구대 자리 판 아래 줄에 붙일 HTML (st = 내 탁구대 tableState). 버튼은 data-pzt="ad:<id>:<키>" → panelClick(키, st)
//   longAfk(t)    true면 그 탁구대 자리 비움이 2분 (기본 1분)
//   noAfk(t)      true면 내가 그 탁구대에서 자리 비움으로 내려오지 않음
//   whoRow(사람)   👥 광장 사람 목록에서 그 사람 줄을 콘텐츠가 정함: { where: '🐋 대어잡이 중', btn: '🚶 선착장 가기', go() } 또는 null (초대 버튼 없음)
//   away(사람)     true면 그 사람 캐릭터를 광장에 안 그림 (🏠 내 집에 있음 — 명단·사람 목록에는 남음)
//   yieldTo()     ⚡ 빠른 매치 GO처럼 광장이 나를 다른 자리로 옮길 때: 화면을 맡고 있던 콘텐츠가 스스로 닫기 (🏠 내 집)
//   roomEnd(r, why)  경기 채널(ui/room.js)이 끝나고 광장으로 돌아왔을 때 (why: 'end'·'gone'·'quit'·'timeout'·'error')
const list = [];
export function registerAddon(def) {
  if (list.some((a) => a.id === def.id)) throw new Error(`광장 콘텐츠 이름이 겹쳐요: ${def.id}`);
  list.push(def);
  list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0)); // 같은 order면 등록 순서 그대로 (sort는 안정 정렬)
  return def;
}
export const addons = () => list;
export const addon = (id) => list.find((a) => a.id === id) || null;

// 콘텐츠가 쓰는 광장 정보·기능 — ui/plaza.js가 불러올 때 채운다
//   view · people() · seat() · myId() · send(m) · sendInfo() · raining() · walkTo(pt, {then}) · pos() · walkNear(pt, f)
//   onSpot(sp, at) · onTable(t) · goShop(id) · kim() = 그것을 마우스로 누른 것과 같음 · canWalk() = 지금 걸을 수 있는 때
export const plazaApi = {};
