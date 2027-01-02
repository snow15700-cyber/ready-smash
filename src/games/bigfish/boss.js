// 🐋 대어잡이 CPU = 🍣 횟집 사장님 모습 (bigfish.md 2d) — 후보 3개, 사용자가 고르면 하나만 남김
// 옷·머리 부품은 outfits.js / hats.js 맨 아래 'boss_' (상점 목록엔 없음). 얼굴 = 콧수염(faces.js mustache)
import { makeOutfit } from '../../outfits.js';
import { makeHat } from '../../hats.js';
import { makeFace } from '../../faces.js';
import { fineBeard } from '../npc/fine/index.js';

export const BOSSES = [
  { id: 'a', name: '🍣 스시 장인', desc: '흰 조리복 · 꽈배기 머리띠', outfit: 'boss_sushi', hat: 'boss_hachi', hand: '#f6f5f1' },
  { id: 'b', name: '🐟 수산시장 사장님', desc: '주황 고무 앞치마 · 노란 장화 · 파란 고무장갑 · 수건 머리띠', outfit: 'boss_market', hat: 'boss_towel', hand: '#3d7fd6' },
  { id: 'c', name: '🍶 동네 횟집 아저씨', desc: '런닝 + 남색 앞치마 · 검정 장화 · 물결 두건', outfit: 'boss_uncle', hat: 'boss_bandana', hand: '#f6f5f1' },
];
// 🎣 낚시 영감 (혼자 출항하기 배의 왼쪽 칸 — 🧭 숨은 단골과 같은 모습 npc/fine, bigfish.md 9장)
export const ANGLER = { id: 'angler', name: '낚시 영감', title: '물때를 아는 사람', outfit: 'npcf_angler', hat: 'npcf_angler', face: 'happy', hand: '#f6f5f1' };
export const bossOf = (id) => (id === 'angler' ? ANGLER : BOSSES.find((b) => b.id === id) || BOSSES[0]);
// 영감 한마디 (자리·부탁 이야기는 안 함). 판정과 상관없는 말풍선이라 아무거나
export const ANGLER_SAY = {
  start: ['물때가 좋구먼. 가 보세.', '서두르지 말게. 박자야, 박자.', '이번엔 큰 놈 냄새가 나는구먼.'],
  deep: ['허, 더 내려간다고? 배짱 좋구먼.', '깊은 물이야. 꽉 잡게.'],
  good: ['옳지, 그거야!', '손맛을 아는구먼.', '허, 제법이네.'],
  miss: ['허허, 물은 따뜻한가?', '괜찮네. 다음 박을 보게.', '나도 젊을 땐 많이 빠졌네.'],
};

// 수염은 얼굴 부품이 아니라 따로 붙인 것 → 다른 모습으로 갈아입을 때 떼기
export function undressBeard(ch) { ch.beard?.removeFromParent(); ch.beard = null; }
// 캐릭터(scene.js makeCharacter)에 사장님 옷·머리·얼굴·손 색 입히기
export function dressBoss(ch, id) {
  const b = bossOf(id);
  ch.setOutfit(makeOutfit(b.outfit, ch));
  ch.setHat(makeHat(b.hat, ch));
  ch.setFace(makeFace(b.face || 'mustache'));
  undressBeard(ch);
  if (id === 'angler') ch.beard = fineBeard(ch.body);
  for (const h of [ch.hands.paddle, ch.hands.off]) h.material.color.set(b.hand);
  return b;
}
