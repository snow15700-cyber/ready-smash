// 🐋 대어잡이 CPU = 🍣 횟집 사장님 모습 (bigfish.md 2d) — 후보 3개, 사용자가 고르면 하나만 남김
// 옷·머리 부품은 outfits.js / hats.js 맨 아래 'boss_' (상점 목록엔 없음). 얼굴 = 콧수염(faces.js mustache)
import { makeOutfit } from '../../outfits.js';
import { makeHat } from '../../hats.js';
import { makeFace } from '../../faces.js';

export const BOSSES = [
  { id: 'a', name: '🍣 스시 장인', desc: '흰 조리복 · 꽈배기 머리띠', outfit: 'boss_sushi', hat: 'boss_hachi', hand: '#f6f5f1' },
  { id: 'b', name: '🐟 수산시장 사장님', desc: '주황 고무 앞치마 · 노란 장화 · 파란 고무장갑 · 수건 머리띠', outfit: 'boss_market', hat: 'boss_towel', hand: '#3d7fd6' },
  { id: 'c', name: '🍶 동네 횟집 아저씨', desc: '런닝 + 남색 앞치마 · 검정 장화 · 물결 두건', outfit: 'boss_uncle', hat: 'boss_bandana', hand: '#f6f5f1' },
];
export const bossOf = (id) => BOSSES.find((b) => b.id === id) || BOSSES[0];

// 캐릭터(scene.js makeCharacter)에 사장님 옷·머리·얼굴·손 색 입히기
export function dressBoss(ch, id) {
  const b = bossOf(id);
  ch.setOutfit(makeOutfit(b.outfit, ch));
  ch.setHat(makeHat(b.hat, ch));
  ch.setFace(makeFace('mustache'));
  for (const h of [ch.hands.paddle, ch.hands.off]) h.material.color.set(b.hand);
  return b;
}
