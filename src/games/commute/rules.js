// 🚗 09시 → 탁구 코인 규칙 (docs/dev/commute.md 6장, 사용자 확정 11/29) — 서버 supabase/51_commute_coins.sql과 같게
export const CM_COURSES = ['morning', 'evening', 'night'];   // 출근길 · 퇴근길 · 소풍길
export const CM_COURSE_NAME = { morning: '출근길', evening: '퇴근길', night: '소풍길' };
export const CM_MODES = ['normal', 'endless'];
export const CM_CARS = ['roadster', 'suv', 'light', 'drift', 'time'];
export const CM_DAY_MAX = 1000;   // 하루(한국 날짜) 09시 코인 상한
export const CM_SLACK = 2;        // 버틴 초는 '실제로 흐른 시간 + 2초'까지만
// 2초에 1코인, 60초까지만(무한모드도) = 최대 30 · 기본 로드스터 +20%(내림, 최대 36)
export function cmCoins(secs, car) {
  const base = Math.floor(Math.min(Math.max(secs, 0), 60) / 2);
  return car === 'roadster' ? Math.floor(base * 1.2) : base;
}

// 52 🚗 차·반려동물 (2-2, 값은 원래의 절반) — 서버 supabase/52_commute_garage.sql과 같게
export const CM_GACHA = 25, CM_REFUND = 10;
export const CM_PETS = ['corgi', 'cat', 'hamster', 'rabbit', 'parrot', 'turtle'];
// 조건 달성 할인가 / 바로 입양가 — 조건은 서버가 쌓은 기록 st로
export const CM_PET_PRICE = {
  cat:     { deal: 300, direct: 600, met: (st) => !!st.mclear },
  hamster: { deal: 190, direct: 375, met: (st) => st.ee >= 1 },
  rabbit:  { deal: 190, direct: 375, met: (st) => st.jumps >= 30 },
  parrot:  { deal: 225, direct: 450, met: (st) => st.quotes >= 20 },
  turtle:  { deal: 375, direct: 750, met: (st) => st.slows >= 20 },
};
export const cmPetPrice = (st, pet) => { const p = CM_PET_PRICE[pet]; return p ? (p.met(st) ? p.deal : p.direct) : null; };
// 판마다 상한: 점프 3 · 감속 2(타임 컨트롤러만) · 새로 본 대사 1 + 3초마다 1 (60까지)
export function cmRunStat(stat, secs, car) {
  const n = (v) => Math.max(0, Math.floor(+v || 0));
  return { j: Math.min(n(stat?.j), 3), sl: car === 'time' ? Math.min(n(stat?.sl), 2) : 0, q: Math.min(n(stat?.q), 1 + Math.floor(secs / 3), 60) };
}
export const cmCleanName = (s) => String(s || '').replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 10);

// 53 업적 (판 하나에 달린 것은 cmRunAch, 저장 칸으로 보는 것은 cmSaveAch) — 서버 pingpong__cm_ach와 같게
export const cmRunAch = (secs, mode) => [...(mode === 'endless' && secs >= 120 ? ['cm_endless'] : []), ...(secs < 3 ? ['cm_quit3'] : [])];
export function cmSaveAch(sv) {
  const ok = [];
  for (const [c, id] of [['morning', 'cm_morning'], ['evening', 'cm_evening'], ['night', 'cm_night']]) if (sv.clears?.includes(c)) ok.push(id);
  if ((sv.runs || 0) >= 50) ok.push('cm_runs50');
  if (sv.cars.length >= 5) ok.push('cm_cars');
  if (sv.pets.length >= 6) ok.push('cm_pets');
  return ok;
}
