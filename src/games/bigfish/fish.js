// 🐋 대어잡이 보상 물고기 3마리 목록 (막 1~3) — 그림 없이 이름만 (models.js·광장 랭킹 창이 같이 씀)
export const BIG_FISH = [
  { id: 'tuna', name: '참치', emoji: '🐟', title: '🐟 참치', grade: '대어' },
  { id: 'sunfish', name: '개복치', emoji: '🐡', title: '🐡 개복치', grade: '초대어' },
  { id: 'pingwhale', name: '핑퐁 고래', emoji: '🏓', title: '🏓 핑퐁 고래', grade: '전설급' },
];
// 📏 크기 명예의 전당 한 칸의 이름 줄: '철수 · 영희 + 손님 1명' (supabase/74 pingpong_bf_fame 줄)
export const fameNames = (r, esc) => r.names.map(esc).join(' · ') + (r.guests ? ` <span class="guest" style="opacity:.6">+ 손님 ${r.guests}명</span>` : '');
export const fameDate = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`; };
