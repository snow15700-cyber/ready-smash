// 🎨 텔레스트레이션 랜덤 제시어 (docs/dev/tele.md 1장)
//  - 내장 재미 상황 문장 + words.js 분류 동적 조합 · 모두 25자 이하
import { CATS } from './words.js';

const MAX_LEN = 25;

const PRESETS = [
  '치킨 먹는 고양이',
  '수업 중 졸고 있는 펭귄',
  '라면 불어서 우는 공룡',
  '탁구채로 파리 잡는 곰',
  '지하철에서 춤추는 로봇',
  '우산 거꾸로 쓴 거북이',
  '시험지 보고 기절한 토끼',
  '자전거 타는 붕어빵',
  '노트북에 커피 쏟은 사자',
  '별똥별을 낚는 고래',
  '버스 놓치고 뛰는 호랑이',
  '양말 짝짝이 신은 기린',
  '떡볶이 흘린 외계인',
  '선풍기 앞에서 노래하는 개',
  '비 오는 날 선글라스 쓴 오리',
  '엘리베이터에 낀 코끼리',
  '스케이트보드 타는 판다',
  '김밥 옆구리 터진 요리사',
  '눈사람이랑 가위바위보',
  '침대 위에서 낚시하는 사람',
  '마라탕 먹고 불 뿜는 닭',
  '키보드 위에서 자는 고양이',
  '모기 잡다 넘어진 소방관',
  '우주선 타고 가는 택배 기사',
  '핫팩 붙이고 땀 흘리는 펭귄',
  '휴대폰 찾으며 통화하는 곰',
  '케이크 위에 누운 햄스터',
  '노래방에서 조는 부엉이',
  '물놀이하는 선인장',
  '비행기 놓친 산타클로스',
  '치과 의자에서 우는 상어',
  '감자 튀김 훔치는 갈매기',
  '헬스장에서 떡 먹는 돼지',
  '지각해서 칫솔 물고 뛰는 학생',
  '머리 감다 거품 괴물 된 사자',
  '우산 타고 날아가는 원숭이',
  '수박 헬멧 쓴 다람쥐',
  '편의점 알바하는 문어',
  '줄넘기하다 엉킨 기린',
  '카페에서 졸고 있는 강아지',
  '불꽃놀이 보는 두더지',
  '로봇청소기 위에 탄 고양이',
  '이불 돌돌 말고 먹는 피자',
  '붕어빵 꼬리부터 먹는 물개',
  '시험 끝나고 날아가는 오리',
  '탁구공 줍다 책상 밑 낀 곰',
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const wordsOf = (id) => CATS.find((c) => c.id === id)?.words || [];

const ACTIONS = ['타는', '찾는', '그리는', '구경하는', '춤추는', '숨는', '노래하는'];

function makeCombo() {
  const foods = wordsOf('food');
  const animals = [...wordsOf('animal'), ...wordsOf('sea')];
  const places = wordsOf('place');
  const things = wordsOf('thing');
  if (!foods.length || !animals.length) return pick(PRESETS);
  const kind = Math.random();
  if (kind < 0.4) return `${pick(foods)} 먹는 ${pick(animals)}`;
  if (kind < 0.7 && places.length) return `${pick(places)}에서 ${pick(actionsForPlace())} ${pick(animals)}`;
  if (things.length) return `${pick(things)} 들고 ${pick(ACTIONS)} ${pick(animals)}`;
  return `${pick(foods)} 먹는 ${pick(animals)}`;
}
const actionsForPlace = () => pick(['조는', '뛰는', '먹는', '춤추는', '노래하는', '우는', '놀란']);

export function pickRandomPrompt(used = new Set()) {
  for (let i = 0; i < 40; i++) {
    const raw = i < 20 && Math.random() < 0.65 ? pick(PRESETS) : makeCombo();
    const tx = String(raw || '').trim().slice(0, MAX_LEN);
    if (tx && !used.has(tx)) {
      used.add(tx);
      return tx;
    }
  }
  const fallback = pick(PRESETS).slice(0, MAX_LEN);
  used.add(fallback);
  return fallback;
}
