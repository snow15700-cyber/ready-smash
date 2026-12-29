// 오늘의 미션 v2 (사용자 확정 12/14, supabase/115_missions_v2.sql)
//  · 평소 3개: 🚗 09시 1개 + 🏓 탁구 1개 + 🎣 낚시 1개
//  · 크리스마스 기간(2026-12-14 ~ xmas_end): 🎄 크리스마스 전용 2개 추가 = 총 5개
//  · 사람마다 매일(한국 날짜) 다른 미션 (player_id + 날짜 FNV-1a 해시, SQL pingpong__missions_for와 100% 동일)
//  · 보상(B안): 개당 +30코인 · 기본 3개 올클 +50코인 · 🎄 2개 올클 +50코인
// ico = src/icons.js의 선 아이콘 이름
export const MISSIONS = {
  // 🚗 09시 (일반 + 네온 출근길)
  cm_run1:   { cat: 'cm', ico: 'play',   name: '09시 1판 달리기',         desc: '09시까지 출근하세요 아무 길이나 1판 달리기' },
  cm_run2:   { cat: 'cm', ico: 'play',   name: '09시 2판 달리기',         desc: '09시까지 출근하세요 아무 코스 2판 달리기', goal: 2 },
  cm_30s:    { cat: 'cm', ico: 'timer',  name: '09시 30초 버티기',        desc: '09시 아무 코스에서 한 판에 30초 이상 버티기' },
  cm_60s:    { cat: 'cm', ico: 'trophy', name: '09시 60초 버티기',        desc: '09시 아무 길에서 한 판에 60초 이상 버티기' },
  cm_neon1:  { cat: 'cm', ico: 'sparkle', name: '네온 출근길 1판 달리기',  desc: '네온 출근길 코스 1판 플레이하기' },
  cm_neon2:  { cat: 'cm', ico: 'sparkle', name: '네온 출근길 2판 달리기',  desc: '네온 출근길 코스 2판 플레이하기', goal: 2 },
  cm_neon30: { cat: 'cm', ico: 'timer',   name: '네온 출근길 30초 버티기', desc: '네온 출근길에서 한 판에 30초 이상 버티기' },
  cm_neon60: { cat: 'cm', ico: 'crown',   name: '네온 출근길 60초 버티기', desc: '네온 출근길에서 60초 버티기' },

  // 🏓 탁구
  new_opp: { cat: 'tt', ico: 'handshake', name: '오늘 새 상대와 1판', desc: '오늘 아직 안 붙어 본 사람과 경기' },
  duo:     { cat: 'tt', ico: 'users',     name: '2대2 한 판',         desc: '2대2 경기 끝까지 하기' },
  cheer3:  { cat: 'tt', ico: 'mega',      name: '관전하며 응원 3번',  desc: '다른 사람 경기를 보며 응원 버튼 3번', goal: 3 },
  rally10: { cat: 'tt', ico: 'paddle',    name: '랠리 10번 넘기기',   desc: '1대1·2대2 경기에서 랠리 10번' },
  opp3:    { cat: 'tt', ico: 'userPlus',  name: '오늘 상대 3명과 경기', desc: '오늘 서로 다른 상대 3명과 경기' },
  win1:    { cat: 'tt', ico: 'trophy',    name: '1번 이기기',         desc: '1대1이나 2대2에서 한 번 이기기' },
  perf3:   { cat: 'tt', ico: 'sparkle',   name: '퍼펙트 3연속',       desc: '경기에서 PERFECT 3번 연속' },

  // 🎣 낚시
  fish_3:    { cat: 'fish', ico: 'target',  name: '물고기 3마리 낚기',          desc: '선착장에서 물고기 3마리 잡기', goal: 3 },
  fish_5:    { cat: 'fish', ico: 'target',  name: '물고기 5마리 낚기',          desc: '선착장에서 물고기 5마리 잡기', goal: 5 },
  fish_sell: { cat: 'fish', ico: 'tag',     name: '물고기 팔기',                desc: '횟집(시세)이나 가방(도매가)에서 물고기 1번 이상 팔기' },
  bf_play:   { cat: 'fish', ico: 'users',   name: '대어잡이 1판 참여하기',      desc: '다 같이 대어잡이 출항 1판 끝내기' },
  fish_xmas: { cat: 'fish', ico: 'sparkle', name: '크리스마스 물고기 1마리 낚기', desc: '크리스마스 한정 물고기 1마리 잡기' },

  // 🎄 크리스마스 전용
  xm_snow2:    { cat: 'xmas', ico: 'target',  name: '눈덩이로 2명 동시 맞히기',      desc: '눈덩이 한 번으로 2명 이상 동시에 맞히기' },
  xm_snow3:    { cat: 'xmas', ico: 'crown',   name: '눈덩이로 3명 동시 맞히기',      desc: '눈덩이 한 번으로 3명 이상 동시에 맞히기' },
  xm_snow5:    { cat: 'xmas', ico: 'swords',  name: '눈덩이 5번 맞히기',             desc: '눈싸움에서 다른 사람 5번 맞히기', goal: 5 },
  xm_snowdown: { cat: 'xmas', ico: 'flame',   name: '눈덩이로 1명 쓰러뜨리기',       desc: '눈덩이를 꽉 모아 던져 1명 쓰러뜨리기' },
  xm_trail:    { cat: 'xmas', ico: 'trail',   name: '광장 둘레길 한 바퀴 돌기',      desc: '광장 바깥 둘레길 동·서·남·북 한 바퀴 산책하기' },
  xm_wish:     { cat: 'xmas', ico: 'sparkle', name: '트리 소원 달기 또는 공감 3번',  desc: '트리에 소원을 달거나 남의 소원에 공감 3번 누르기', goal: 3 },
  xm_photo:    { cat: 'xmas', ico: 'camera',  name: '광장에서 사진 1장 찍기',        desc: '카메라로 광장 사진 1장 찍기' },
  xm_campfire: { cat: 'xmas', ico: 'flame',   name: '모닥불 옆에서 잠깐 쉬기',       desc: '광장 모닥불 근처에서 잠시 불 쬐기' },
  xm_gift:     { cat: 'xmas', ico: 'gift',    name: '트리 아래 선물 상자 열기',      desc: '트리 아래 오늘의 선물 상자 열기' },
};

export const CM_GENERAL_POOL = ['cm_run1', 'cm_run2', 'cm_30s', 'cm_60s'];
export const CM_NEON_POOL = ['cm_neon1', 'cm_neon2', 'cm_neon30', 'cm_neon60'];
export const TT_POOL = ['new_opp', 'duo', 'win1', 'rally10', 'perf3', 'cheer3'];
export const FISH_POOL = ['fish_3', 'fish_5', 'fish_sell', 'bf_play'];
export const FISH_XMAS_POOL = ['fish_3', 'fish_5', 'fish_sell', 'bf_play', 'fish_xmas'];
export const XMAS_POOL = ['xm_snow2', 'xm_snow3', 'xm_snow5', 'xm_snowdown', 'xm_trail', 'xm_wish', 'xm_photo', 'xm_campfire', 'xm_gift'];

export const MISSION_COIN = 30;     // 미션 하나
export const MISSION_ALL = 50;      // 기본 3개 다 깨면 더
export const MISSION_XMAS_ALL = 50; // 🎄 크리스마스 2개 다 깨면 더

export const koreaDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// 31비트 FNV-1a 해시 (SQL pingpong__mission_hash와 비트 단위 동일)
export function missionHash(key) {
  const s = String(key || '');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul((h ^ s.charCodeAt(i)) >>> 0, 16777619) >>> 0;
  return h & 0x7fffffff;
}

export const xmasMissionsOn = (day) => day >= '2026-12-14';

// 개인별 오늘의 미션 목록 (SQL pingpong__missions_for와 동일)
export function missionsFor(playerId, day, hasNeon = false, xmasOn = xmasMissionsOn(day)) {
  const seed = `${playerId || 'guest'}:${day}`;
  const cmPool = hasNeon ? [...CM_NEON_POOL, ...CM_NEON_POOL, ...CM_GENERAL_POOL] : CM_GENERAL_POOL;
  const mCm = cmPool[missionHash(seed + ':cm') % cmPool.length];
  const mTt = TT_POOL[missionHash(seed + ':tt') % TT_POOL.length];
  const fPool = xmasOn ? FISH_XMAS_POOL : FISH_POOL;
  const mFish = fPool[missionHash(seed + ':fish') % fPool.length];
  if (!xmasOn) return [mCm, mTt, mFish];

  const i = missionHash(seed + ':xm1') % XMAS_POOL.length;
  let j = missionHash(seed + ':xm2') % (XMAS_POOL.length - 1);
  if (j >= i) j += 1;
  if ((i === 0 && j === 1) || (i === 1 && j === 0)) j = 2;
  return [mCm, mTt, mFish, XMAS_POOL[i], XMAS_POOL[j]];
}

// 호환용 (손님 미리보기·날짜 기준 기본 목록)
export function missionsOf(day, xmasOn = xmasMissionsOn(day)) {
  return missionsFor(null, day, false, xmasOn);
}
