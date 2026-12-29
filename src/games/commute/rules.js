// 🚗 09시 → 탁구 코인 규칙 (docs/dev/commute.md 6장, 사용자 확정 11/29) — 서버 supabase/51_commute_coins.sql과 같게
export const CM_COURSES = ['morning', 'evening', 'night', 'gaiden'];   // 출근길 · 퇴근길 · 여행길 · 네온 출근길(75, 무한모드만·출근길 클리어하면)
export const CM_COURSE_NAME = { morning: '출근길', evening: '퇴근길', night: '여행길', gaiden: '네온 출근길' };
// 75 네온 출근길: 무한모드만 · 출근길을 클리어해야 시작할 수 있음(옛 규칙 '다른 코스 2개'로 연 사람도 그대로) — 서버 supabase/178_neon_after_morning.sql과 같게
export const cmNeonOpen = (clears) => (clears || []).includes('morning') || ['morning', 'evening', 'night'].filter((c) => (clears || []).includes(c)).length >= 2;
export const cmTopRun = (s) => s >= 0.1 && s < 60;   // 60초 전에 끝난 판 (서버 표 pingpong_commute_top). 180부터 끝없이 달리는 판도
export const CM_MODES = ['normal', 'endless'];
export const CM_BASE_CARS = ['roadster', 'suv', 'light', 'drift', 'time'];   // 원래 5대 ('차고 완성' 기준)
export const CM_CARS = [...CM_BASE_CARS, 'sleigh'];                          // + 🎄 83: 루돌프 눈썰매
// 181 이상한 기록 보류. 로컬 가짜 서버는 자취가 없거나 초가 안 맞는 것만 봄 (길을 다시 달려 보는 것은 진짜 서버 pingpong__cm_doubt)
export function cmDoubt(course, secs, stat) {
  const tr = stat?.trail;
  if (!tr) return course !== 'gaiden' && secs >= 180 ? 'no_trail' : null;
  if (/^[013-9a-z][A-Z]/.test(tr)) return null;
  if (!/^2(?:[LRJDST][0-9a-z]{1,5})*X[0-9a-z]{1,6}$/.test(tr)) return 'bad_trail';
  return secs > tr.slice(1).match(/[A-Z][0-9a-z]+/g).reduce((t, m) => t + parseInt(m.slice(1), 36), 0) / 100 + 8 + secs * 0.05 ? 'time' : null;
}
export const CM_SLACK = 2;        // 버틴 초는 '실제로 흐른 시간 + 2초'까지만
// 107: 1.5초에 1코인 · 일반 모드는 60초까지(최대 40) · 무한모드는 60초 넘어도 계속(76) · 기본 로드스터·루돌프 눈썰매 +20%(내림)
// 77: boost = 이벤트 % (🎉 이번 주 150, 아니면 0) → 판 코인 + 올림(판 코인 × %)
export function cmCoins(secs, car, mode = 'normal', boost = 0) {
  const s = Math.max(secs, 0), b0 = Math.floor(Math.round((mode === 'endless' ? s : Math.min(s, 60)) * 10) / 15);   // 1.5로 나누기 (소수 오차 없게 10배로)
  const base = (car === 'roadster' || car === 'sleigh') ? Math.floor(b0 * 1.2) : b0;
  return base + Math.ceil((base * boost) / 100);
}

// 52 🚗 차·반려동물 (2-2, 값은 원래의 절반) — 서버 supabase/52_commute_garage.sql · 83_xmas_commute.sql과 같게
export const CM_CAR_PRICE = { suv: 300, light: 350, drift: 400, time: 500 };   // 180: 정가 (12/29 사용자 확정, 옛 뽑기 200코인은 없앰) — public/until09/js/01-data.js CAR_PRICE와 같게
export const CM_BASE_PETS = ['corgi', 'cat', 'hamster', 'rabbit', 'parrot', 'turtle'];   // 원래 6마리 ('동물 농장' 기준)
export const CM_PETS = [...CM_BASE_PETS, 'rudolph'];                                     // + 🎄 83: 반려동물 루돌프
// 조건 달성 할인가 / 바로 입양가 — 조건은 서버가 쌓은 기록 st로
export const CM_PET_PRICE = {
  cat:     { deal: 300, direct: 600, met: (st) => !!st.mclear },
  hamster: { deal: 190, direct: 375, met: (st) => st.ee >= 1 },
  rabbit:  { deal: 190, direct: 375, met: (st) => st.jumps >= 30 },
  parrot:  { deal: 225, direct: 450, met: (st) => st.quotes >= 20 },
  turtle:  { deal: 375, direct: 750, met: (st) => st.slows >= 20 },
  rudolph: { deal: 250, direct: 500, met: (_st, sv) => !!sv?.cars?.includes('sleigh'), seasonal: 'xmas' },
};
export const cmPetPrice = (st, pet, sv, xmasOn = true) => {
  const p = CM_PET_PRICE[pet];
  if (!p) return null;
  if (p.seasonal === 'xmas' && !xmasOn) return null;
  return p.met(st, sv) ? p.deal : p.direct;
};
// 판마다 상한: 점프 3 · 감속 2(타임 컨트롤러만) · 새로 본 대사 1 + 3초마다 1 (60까지)
export function cmRunStat(stat, secs, car) {
  const n = (v) => Math.max(0, Math.floor(+v || 0));
  return { j: Math.min(n(stat?.j), 3), sl: car === 'time' ? Math.min(n(stat?.sl), 2) : 0, q: Math.min(n(stat?.q), 1 + Math.floor(secs / 3), 60) };
}
export const cmCleanName = (s) => String(s || '').replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 10);

// 53 업적 (판 하나에 달린 것은 cmRunAch, 저장 칸으로 보는 것은 cmSaveAch) — 서버 pingpong__cm_ach와 같게
// 75: 네온 출근길 곡 바퀴 — 2바퀴째 163.4초 · 1.3배(4바퀴째) 436.8초
export const CM_NEON_LAP = 163.4, CM_NEON_MAX = 436.8;
export const cmRunAch = (secs, mode, course) => [...(mode === 'endless' && secs >= 120 ? ['cm_endless'] : []), ...(secs < 3 ? ['cm_quit3'] : []),
  ...(course === 'gaiden' && secs >= CM_NEON_LAP ? ['cm_neon_lap'] : []), ...(course === 'gaiden' && secs >= CM_NEON_MAX ? ['cm_neon_max'] : [])];
export function cmSaveAch(sv) {
  const ok = [];
  for (const [c, id] of [['morning', 'cm_morning'], ['evening', 'cm_evening'], ['night', 'cm_night'], ['gaiden', 'cm_neon']]) if (sv.clears?.includes(c)) ok.push(id);
  if ((sv.runs || 0) >= 50) ok.push('cm_runs50');
  if (CM_BASE_CARS.every((c) => sv.cars.includes(c))) ok.push('cm_cars');
  if (CM_BASE_PETS.every((p) => sv.pets.includes(p))) ok.push('cm_pets');
  return ok;
}

// 152 ❄️ 마지막 퇴근길 (이야기 코스, 12/22 사용자 확정) — 서버 supabase/152_lastride.sql과 같게: 엔딩마다 처음 한 번 200 · 4분은 지나야 인정
export const CM_STORY_COIN = 200, CM_STORY_MIN = 240;
export const cmStoryAch = (ending, hits, ends) => ['cm_last_first', 'cm_last_' + ending, ...(ends.length >= 4 ? ['cm_last_all'] : []), ...(hits === 0 ? ['cm_last_clean'] : [])];

// 54 랭킹·명예의 전당 (2-4) — 서버 supabase/54_commute_rank.sql과 같게
// 명예의 전당 이름: 2~10자, 한글·영문·숫자·공백·_.- 만, 기본 금칙어 (09시 원래 규칙) → 통과하면 다듬은 이름, 아니면 null
const CM_BAD = ['시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새', '새끼', '미친놈', '미친년', '지랄', '닥쳐', '꺼져', '섹스', '보지', '자지', 'fuck', 'shit', 'bitch', 'sex', 'admin', '운영자', '관리자'];
export function cmFameName(raw) {
  const n = String(raw || '').trim().replace(/\s+/g, ' ');
  if (n.length < 2 || n.length > 10 || !/^[가-힣A-Za-z0-9 _.\-]+$/.test(n)) return null;
  const flat = n.toLowerCase().replace(/[\s_.\-0-9]/g, '');
  return CM_BAD.some((w) => flat.includes(w)) ? null : n;
}
export const CM_RENAME_MS = 30 * 60e3; // 이름을 남긴 뒤·무한 신기록 뒤 30분 동안 이름 바꾸기

// 55 📦 이사 링크 (2-5) — 서버 supabase/55_commute_move.sql과 같게
// 옛 09시 데이터 다듬기: 모르는 차·반려동물·코스는 버리고, 숫자는 상한. 클리어 = 최고 60초 · 무한 60초 이상 · clears에 있음
export const CM_MOVE_DEVICES = 3; // 56: 탁구 계정 하나에 옮길 수 있는 옛 기기 수 (같은 기기는 몇 번이든 다시)
// 56 💰 옛 크레딧 반값 환전: min(링크 크레딧, 옛 서버 크레딧) × 50% 중 이 기기로 아직 안 받은 만큼 · 계정 합쳐 1000까지
export const CM_MOVE_COIN_MAX = 1000;
export const cmMoveCoins = (link, srv, devPaid, acctPaid) =>
  Math.max(Math.min(Math.floor(Math.min(link, srv || 0) * 0.5) - devPaid, CM_MOVE_COIN_MAX - acctPaid), 0);
const cmNum = (v, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, 0), hi) : 0);
export const cmDevOk = (d) => typeof d === 'string' && /^[0-9a-f]{16,64}$/i.test(d);
export function cmMoveClean(d) {
  const arr = (x) => (Array.isArray(x) ? x : []);
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const cars = [...new Set(arr(d?.cars).filter((x) => CM_CARS.includes(x)))];
  const pets = [...new Set(arr(d?.pets).filter((x) => CM_PETS.includes(x)))];
  const names = {}, time = {}, best = {}, eb = {}, clears = [];
  for (const [k, v] of Object.entries(obj(d?.names))) { const n = cmCleanName(v); if (pets.includes(k) && n.length >= 2) names[k] = n; }
  for (const [k, v] of Object.entries(obj(d?.time))) { const t = Math.round(cmNum(v, 1e6) * 10) / 10; if (pets.includes(k) && t > 0) time[k] = t; }
  for (const c of CM_COURSES) {
    const b = Math.floor(cmNum(obj(d?.best)[c], 60) * 10) / 10, e = Math.floor(cmNum(obj(d?.eb)[c], 3600) * 10) / 10;
    if (b > 0) best[c] = b;
    if (e >= 60) eb[c] = e;
    if (e >= 60 || b >= 60 || arr(d?.clears).includes(c)) { clears.push(c); best[c] = 60; }
  }
  const st = obj(d?.st), n = (v, hi) => Math.floor(cmNum(v, hi));
  return { cars, pets, names, time, best, eb, clears, cr: Math.floor(cmNum(d?.cr, 1e8)),
    st: { runs: n(st.runs, 1e5), jumps: n(st.jumps, 1e5), quotes: n(st.quotes, 999), slows: n(st.slows, 1e5), ee: n(st.ee, 1e5) } };
}
