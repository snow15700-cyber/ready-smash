// 🏘️ AI 주민 여덟 명 (docs/dev/residents.md 2장). 이름·옷 색은 사용자 확정(2027-01-02)
// color = 옷 색(0 = 가, 1 = 나) · v = 걷는 빠르기(m/s) · acts = 하는 일 두 가지 · lines = 말투 보기
export const RESIDENTS = [
  { id: 'caster', place: 'plaza', job: '자칭 해설위원', name: '마이크 박', color: 0, v: 0.95, acts: ['경기 중계', '혼자 환호'],
    lines: ['아~ 지금 걸어옵니다! 걸어와요!', '이 선수, 오늘 신발 끈이 아주 좋아요!', '말씀드리는 순간, 가만히 서 있습니다!'] },
  { id: 'master', place: 'plaza', job: '탁구 도사', name: '공도사', color: 0, v: 0.45, acts: ['떠서 명상', '허공 스윙'],
    lines: ['공은… 둥글다네. 그래서 구르지.', '이기고 싶은가? 그럼 지지 말게.', '나는 30년째 서브를 준비 중이라네.'] },
  { id: 'sleuth', place: 'plaza', job: '어설픈 탐정', name: '명탐정 허당', color: 1, v: 0.55, acts: ['돋보기 조사', '풀숲 잠복'],
    lines: ['수상하군. 신발이 두 짝이라니.', '범인은… 이 광장 어딘가에 있거나, 없어!', '쉿. 저 벤치, 아까부터 꼼짝을 안 해.'] },
  { id: 'courier', place: 'plaza', job: '길 잃은 택배 기사', name: '오배송', color: 0, v: 2.1, acts: ['주소 확인', '여기가 아니라고요?!'],
    lines: ['여기가 아니라고요?!', '혹시 섬마을 3번지 아세요? 산인가?', '늦었다 늦었다! 근데 어디로 늦었지?'] },
  { id: 'granny', place: 'village', job: '핫초코 할머니', name: '코코 할머니', color: 0, v: 0.4, acts: ['호호 불어 마시기', '불 쬐기'],
    lines: ['아이고, 오늘도 애썼다.', '춥지? 이리 와서 불 좀 쬐어.', '져도 괜찮아. 밥은 먹었고?'] },
  { id: 'singer', place: 'village', job: '무명 가수', name: '기타등등', color: 0, v: 0.7, acts: ['호숫가 공연', '가사가 안 떠올라'],
    lines: ['눈이 오네~ 네가 오네~ 둘 다 미끄럽네~', '방금 그 말, 노래로 만들어도 돼요?', '제 팬이세요? 아, 길 물어보시는 거구나.'] },
  { id: 'reporter', place: 'village', job: '소문 기자', name: '소문난', color: 0, v: 1.25, acts: ['받아 적기', '특종 사진'],
    lines: ['특종! 눈사람, 어제와 같은 자리에서 발견!', '한 말씀만요! 방금 왜 걸으셨죠?', '제보자에 따르면… 아, 제보자가 저예요.'] },
  { id: 'poet', place: 'village', job: '늘 졸린 시인', name: '나른해', color: 0, v: 0.3, acts: ['서서 졸기', '시 읊기'],
    lines: ['눈은… 하늘의… 쿨…', '제목, 이불. …이상입니다.', '안 잤어요. 눈꺼풀로 생각한 거예요.'] },
];
export const RES = Object.fromEntries(RESIDENTS.map((r) => [r.id, r]));
// 🍞 김제빵: 주민은 아니지만 같은 대화 창으로 이야기함 (npcChat.js, residents.md 7-8). 돌아다니는 사람 목록(RESIDENTS)에는 안 넣음
RES.baker = { id: 'baker', place: 'plaza', job: '빵집 주인', tag: '빵집 주인', name: '김제빵', lines: ['반죽은 서두르면 안 돼요. 저도 그렇고요.', '빵 냄새가 나면 거의 다 온 거예요.', '탁구채로는 빵을 못 구워요. 해 봤어요.'] };
// 🧭 다섯 번째 부탁까지 끝낸 단골 (npcChat.js, residents.md 7-9). lines = 대화를 못 할 때 하는 말
for (const [id, name, lines] of [
  ['late', '지각 대리', ['산책이에요. 출근 아니에요.', '이 동네는 좋아요. 지각할 데가 없거든요.']],
  ['angler', '낚시 영감', ['쉿. 물고기가 듣고 있어.']],
  ['butler', '고양이 집사', ['목소리를 낮춰 주십시오. 위에서 주무십니다.']],
  ['penguin', '가짜 펭귄', ['꽥? …아니, 펭귄은 뭐라고 울더라.', '걸음걸이 어때요? 뒤뚱, 뒤뚱.']],
  ['snowkid', '눈사람 아이', ['에취!']],
  ['star', '별 보는 사람', ['만 삼백이십… 아, 어디까지 셌더라.', '걸으면서 세면 자꾸 틀려요.']],
]) RES[id] = { id, place: 'village', job: '이웃', tag: '이웃', name, lines };
