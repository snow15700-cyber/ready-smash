// 세트 (머리 + 몸 = 세트, 세 번째 아이템까지 = 완전 세트). 기획: docs/dev/shop.md '머리·얼굴·세트'
// ⚠️ 서버 supabase/24_sets.sql의 pingpong__set_of·보너스 계산, 로컬 가짜 서버(localServer.js)와 같게 유지한다.
//
// 세트를 입으면(서버가 장착 정보 equip으로 판단): 칭호(업적 set_<id>), 완전 세트면 칭호 하나 더(setfull_<id>),
// 그리고 컨셉에 맞는 코인 보너스 (완전 세트 = 2배). 퍼센트는 그 판(그 상황)의 코인 합에 붙고 올림.
//   kind 'win'     이긴 판 코인 +pct%          'perfect' 퍼펙트 3연속이 나온 판 +pct%
//   kind 'lose'    진 판에도 +flat              'coin'    탁구 코인(1대1·2대2·혼자 하기) +pct% (12/14, 옛 'break' 쉬는 시간 보너스 폐기)
//   kind 'rally'   랠리 10회 넘긴 판 +pct%      'streak'  연승 보너스 받을 때 +flat
//   kind 'daily'   하루 첫 접속 +flat           'ai'      혼자 하기 코인 +pct%
//   kind 'mission' 미션 코인 +pct%
// 보기(이름표 알약·꾸미기)는 화면이, 코인·칭호는 서버가 정한다.

export const SETS = [
  { id: 'korea', name: '국가대표', head: 'head_band', body: 'body_uniform', third: 'face_glare', kind: 'win', pct: 15 },
  { id: 'chef', name: '오늘의 셰프', head: 'head_chef', body: 'body_apron', third: 'paddle_pan', kind: 'perfect', pct: 25 },
  { id: 'safety', name: '안전제일', head: 'head_hardhat', body: 'body_vest', third: 'face_sweat', kind: 'lose', flat: 8 },
  { id: 'vacation', name: '휴가 중', head: 'head_straw', body: 'body_hawaii', third: 'face_happy', kind: 'coin', pct: 25 }, // 12/14 사용자: 쉬는 시간 +75% → 코인 +25% (SQL 114)
  { id: 'exam', name: '수험생', head: 'head_pass', body: 'body_padding', third: 'paddle_book', kind: 'rally', pct: 15 },
  { id: 'hiker', name: '등산왕', head: 'head_hiking', body: 'body_hiking', third: 'face_mustache', kind: 'streak', flat: 15 },
  { id: 'granny', name: '동네 할매', head: 'head_scarf', body: 'body_monpe', third: 'paddle_scoop', kind: 'daily', flat: 15 },
  { id: 'sleepy', name: '꿀잠', head: 'head_nightcap', body: 'body_starpj', third: 'face_sleepy', kind: 'ai', pct: 15 },
  { id: 'knight', name: '원탁의 기사', head: 'head_helm', body: 'body_knight', third: 'paddle_board', kind: 'win', pct: 15 },
  { id: 'hero', name: '동네 히어로', head: 'head_mask', headCat: 'acc', body: 'body_cape', third: 'paddle_hammer', kind: 'win', pct: 15 },
  { id: 'bear', name: '곰돌이', head: 'head_bear', body: 'body_bear', third: 'paddle_duck', kind: 'mission', pct: 15 },
  { id: 'xmastree', name: '인간 트리', head: 'head_xmas_star', body: 'body_xmas_tree', third: 'paddle_xmas_gift', kind: 'daily', flat: 15 }, // 🎄 12/13 사용자 확정 (SQL 112)
  // ❄️·△·⚔️·🤠·🎣·🌃·☄️ 스매시·감정표현 시리즈 전용 칭호 세트 (코인 보너스 없음)
  { id: 'series_winter', name: '이터널 블리자드', head: 'head_series_winter', body: 'body_myth_winter', third: 'acc_series_winter', kind: 'title', noBonus: true },
  { id: 'series_triangle', name: '결계 : 삼위일체', head: 'head_series_triangle', body: 'body_myth_triangle', third: 'acc_series_triangle', kind: 'title', noBonus: true },
  { id: 'series_samurai', name: '천뢰일섬', head: 'head_series_samurai', body: 'body_series_samurai', third: 'acc_series_samurai', kind: 'title', noBonus: true },
  { id: 'series_western', name: '하이눈 매그넘', head: 'head_series_western', body: 'body_series_western', third: 'acc_series_western', kind: 'title', noBonus: true },
  { id: 'series_fishing', name: '고양이 토스 !', head: 'head_series_fishing', body: 'body_series_fishing', third: 'acc_series_fishing', kind: 'title', noBonus: true },
  { id: 'series_neon', name: '네온 러시', head: 'head_series_neon', body: 'body_series_neon', third: 'acc_series_neon', kind: 'title', noBonus: true },
  { id: 'series_meteor', name: '별의 심판', head: 'head_series_meteor', body: 'body_series_meteor', third: 'acc_series_meteor', kind: 'title', noBonus: true },
];

// 장착 정보로 세트 찾기: { set, full } 또는 null (머리와 몸이 둘 다 맞아야 세트)
export function setOf(equip) {
  const e = equip || {};
  const s = SETS.find((x) => e[x.headCat || 'head'] === x.head && e.body === x.body); // headCat: 영웅 가면은 악세사리 칸 (12/12)
  if (!s) return null;
  const cat = s.third.split('_')[0];
  return { set: s, full: e[cat] === s.third };
}

// 보너스 크기 (완전 세트 = 2배, 전용 칭호 세트는 0)
export const setAmount = (s, full) => (s.noBonus ? 0 : (s.pct || s.flat || 0) * (full ? 2 : 1));

// 보너스 설명 글자
export function setBonusText(s, full = false) {
  if (s.noBonus) return '전용 칭호 해금';
  const n = setAmount(s, full);
  return {
    win: `이긴 판 코인 +${n}%`,
    perfect: `퍼펙트 3연속이 나온 판 코인 +${n}%`,
    lose: `진 판에도 코인 +${n}`,
    coin: `탁구 코인 +${n}% (1대1·2대2·혼자 하기)`,
    rally: `랠리 10회 넘긴 판 코인 +${n}%`,
    streak: `연승 보너스 받을 때 +${n}`,
    daily: `하루 첫 접속 코인 +${n}`,
    ai: `혼자 하기 코인 +${n}%`,
    mission: `미션 코인 +${n}%`,
  }[s.kind];
}

// 이 아이템이 들어 있는 세트들 (꾸미기 크게 보기 카드에 안내)
export const setsWith = (itemId) => SETS.filter((s) => s.head === itemId || s.body === itemId || s.third === itemId);

// 코인 내역 글자 (서버와 같게)
export const setLabel = (s, full) => `✨ 세트 「${s.name}」${full ? ' 완전' : ''}`;

// 🧩 신화 시리즈 8개 (docs/dev/cosmetics-series.md 6장): 이 중 아무거나 SERIES_NEED개를 가지면(안 입어도 됨) ★★★ '시리즈 완성' 업적 done_series_<k>
// set = ★·★★ 칭호를 주는 위의 세트. ⚠️ 서버 supabase/207의 pingpong__series_done과 같게. 새 아이템은 여기 한 줄 + SQL
export const SERIES_NEED = 5;
export const SERIES = [
  { k: 'winter', name: '이터널 블리자드', set: 'series_winter', items: ['smash_winter', 'emote_myth_winter', 'body_myth_winter', 'head_series_winter', 'acc_series_winter'] },
  { k: 'triangle', name: '결계 : 삼위일체', set: 'series_triangle', items: ['smash_triangle', 'emote_myth_triangle', 'body_myth_triangle', 'head_series_triangle', 'acc_series_triangle'] },
  { k: 'samurai', name: '천뢰일섬', set: 'series_samurai', items: ['smash_samurai', 'paddle_katana', 'emote_myth_samurai', 'body_series_samurai', 'head_series_samurai', 'acc_series_samurai'] },
  { k: 'western', name: '하이눈 매그넘', set: 'series_western', items: ['smash_western', 'paddle_revolver', 'emote_myth_western', 'body_series_western', 'head_series_western', 'acc_series_western'] },
  { k: 'bakery', name: '반숙 후라이', set: 'chef', items: ['smash_bakery', 'paddle_pan', 'emote_myth_bakery', 'body_apron', 'head_chef'] },
  { k: 'fishing', name: '고양이 토스 !', set: 'series_fishing', items: ['smash_fishing', 'emote_myth_fishing', 'body_series_fishing', 'head_series_fishing', 'acc_series_fishing'] },
  { k: 'neon', name: '네온 러시', set: 'series_neon', items: ['smash_neon', 'paddle_keytar', 'emote_myth_neon', 'body_series_neon', 'head_series_neon', 'acc_series_neon'] },
  { k: 'meteor', name: '별의 심판', set: 'series_meteor', items: ['smash_meteor', 'paddle_gauntlet', 'emote_myth_meteor', 'body_series_meteor', 'head_series_meteor', 'acc_series_meteor'] },
];
export const seriesOf = (itemId) => SERIES.find((x) => x.items.includes(itemId)) || null;
export const seriesHave = (x, owned) => x.items.filter((i) => owned?.has(i)).length; // owned = 가진 아이템 Set
