// 🐋 대어잡이 보상 물고기 3마리 목록 (막 1~3) — 그림 없이 이름·보통 크기만 (models.js·광장 랭킹 창이 같이 씀)
//  📏 크기 = 혼자 낚시(fishing/rules.js cmOf · luckyU · SIZE_TIERS) 재활용: 보통 크기(s=50, 1.0배) × 배율
import { X_BASE, round1, sizeTier } from '../fishing/rules.js';

export const BIG_FISH = [
  { id: 'tuna', name: '참치', emoji: '🐟', title: '🐟 참치', grade: '대어', base: 350 },
  { id: 'sunfish', name: '개복치', emoji: '🐡', title: '🐡 개복치', grade: '초대어', base: 420 },
  { id: 'pingwhale', name: '핑퐁 고래', emoji: '🏓', title: '🏓 핑퐁 고래', grade: '전설급', base: 520 },
];
// 서버·로컬 가짜 서버 크기 범위 (s = 20 최소 ~ s = 999 파레토 상한, supabase/78_bigfish_size.sql과 같게)
export const BF_SIZE_BOUNDS = [
  [140, 7000],
  [168, 8400],
  [208, 10400],
];
// 혼자 낚시 점수 s(보통 50 = 1배) ↔ 대어 cm(정수) · 등급(🏆 월척 88↑ · 🐋 대물 110↑ · 👑 괴물 150↑)
export const bfCmOfScore = (act, s, base = BIG_FISH[act]?.base || 350) => Math.round((Math.round(s * 10) * base) / (X_BASE * 10));
export const bfScoreOfCm = (act, cm, base = BIG_FISH[act]?.base || 350) => round1((cm * X_BASE) / base);
export const bfTierOfCm = (act, cm, base = BIG_FISH[act]?.base || 350) => sizeTier(bfScoreOfCm(act, cm, base));
// 📏 크기 명예의 전당 한 칸의 이름 줄: '철수 · 영희 + 손님 1명' (supabase/74 pingpong_bf_fame 줄)
export const fameNames = (r, esc) => r.names.map(esc).join(' · ') + (r.guests ? ` <span class="guest" style="opacity:.6">+ 손님 ${r.guests}명</span>` : '');
export const fameDate = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`; };

