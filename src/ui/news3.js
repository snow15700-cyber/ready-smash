// 🌅 새해 맞이 대단장 (docs/dev/xmas.md 9-3장) — 대단장 2(내 집·겨울 마을) + 12/24 뒤 업데이트를 영상 카드로. 카드 24장 = 사용자 확정(12/27, 마을 탁구 쉼터를 빼고 고양이를 넣음)
// - 크리스마스 스위치와 상관없이 뜸 · 🚧 내 집을 닫으면(HOME_SWITCH) 안 뜸 · 시험: ?news3=1
// - 영상 = 실제 게임 3D → public/news3/<id>.mp4 + 먼저 보이는 그림 <id>.webp. 카드 24장 모두 있음 (다시 찍기 = scripts/news3/)
import { createNewsWin, openByUrl } from './newsWin.js';
import { addon, plazaApi } from './plazaAddons.js';
import { hud } from './hud.js';
import { koreaDay } from '../missions.js';
import { HOME_OPEN } from '../games/home/rules.js';
import { KIM_SPOT, PARKING, PIER } from '../campusLayout.js';

const pics = (id) => ({ pic: `/news3/${id}.webp`, vid: `/news3/${id}.mp4` });

// 쪽 이름 + 카드 3장씩: [id, 아이콘(사진이 없을 때), 제목, 설명, 바로 가기 글]
const PAGES = [
  ['새 세상', [
    ['isle', '🏝️', '광장이 새 섬이 되었어요', '눈 덮인 섬 안으로 잔잔한 바다가 들어와요. 가게와 탁구대, 낚시터가 물가를 따라 모여 있어요. 천천히 한 바퀴 걸어 보세요!', '섬 둘러보기'],
    ['drive', '🚗', '섬 드라이브', '내 차로 섬을 한 바퀴! 친구도 태우고, 다리를 건너 겨울 마을까지 가요. 휴대폰은 차가 알아서 돌아요.', '차 타러 가기'],
    ['village', '🏘️', '겨울 마을', '통나무 산장이 모인 눈 마을이에요. 집이 없어도, 손님이어도 놀러 올 수 있어요.', '마을 가기'],
  ]],
  ['자동차', [
    ['carup', '🔧', '강화하시고, 출발!', '놀면서 모은 부품으로 내 차를 13강까지 강화해요. 실패하면 단계가 떨어지니 조심! 옆 사람도 같이 구경해요.', '강화하러 가기'],
    ['carlook', '✨', '강화하면 이렇게 달라져요', '단계가 오를수록 차 모습이 바뀌어요. 9강은 부스터, 10강은 점프, 13강은 날개가 펴져요!', '내 차 보러 가기'],
    ['pet', '🐾', '09시에서도 내 강화 차로', '강화한 모습 그대로 출근길을 달려요. 반려동물은 조수석에 앉아 창밖으로 얼굴을 내밀어요.', '주차장 가기'],
  ]],
  ['새 놀거리', [
    ['npc', '🧭', '숨은 단골들을 찾아 주세요', '광장과 마을 어딘가에 단골들이 숨어 있어요. 부탁을 들어주면 코인과 칭호, 특별한 옷을 받아요. 시작은 김제빵에게!', '김제빵에게 가기'],
    ['gear', '🎣', '낚싯대 10종 · 찌 8종', '대파, 셀카봉, 마당 빗자루까지! 조건을 채우면 코인으로 살 수 있어요. 대어잡이 배에서도 그대로 보여요.', '낚싯대 구경하기'],
    ['legend', '🎸', '전설 낚싯대는 소리도 달라요', '전설부터는 낚시 노래의 악기가 바뀌고, 박자를 맞출 때마다 효과가 나와요. 사기 전에 들어 볼 수 있어요.', '소리 들어 보기'],
  ]],
  ['광장과 경기장', [
    ['museum', '🏛️', '역사관이 문을 열었어요', '첫날부터 오늘까지, 방 6개를 걸으며 구경해요. 옛날 광장과 첫날의 탁구는 컴퓨터에서 직접 해 볼 수 있어요.', '역사관 가기'],
    ['gacha', '🎰', '새 뽑기방', '동전을 넣고 손잡이를 돌리면 캡슐이 데굴데굴! 무엇이 나올지 직접 열어 보세요.', '뽑으러 가기'],
    ['arena', '🏓', '경기장 10곳 새 단장', '체육관, 교실, 빵집, 해변까지 빛과 바닥이 더 진짜 같아졌어요. 공과 타이밍 원에는 테두리가 생겨 더 잘 보여요.', '경기장 고르기'],
  ]],
  ['내 집', [
    ['home', '🏠', '내 집', '집 8채를 미리 둘러보고 골라요. 원룸은 2,980코인! 집을 사면 겨울 마을에 내 집이 생겨요.', '집 보러 가기'],
    ['furnish', '🛋️', '꾸미고 전시해요', '탁구장 세트, 겨울 오두막 세트까지! 내 탁구채와 트로피, 잡은 물고기도 집에 전시해요.', '가구점 가기'],
    ['cats', '🐱', '고양이를 집에 데려와요', '하트 6칸까지 친해진 고양이는 우리 집에서 같이 살 수 있어요. 몇 마리든 괜찮아요! 침대에서 자고, 쓰다듬어 줄 수도 있어요.', '내 고양이 보기'],
  ]],
  ['마을 놀거리', [
    ['rink', '🐧', '얼음 호수와 펭귄 클럽', '호수에 들어서면 저절로 스케이트를 신어요. DJ 펭귄 노래에 맞춰 춤추고, 퍽을 쳐서 골도 넣어요.', '스케이트 타기'],
    ['snow', '❄️', '마을에서도 눈싸움', '꾹 모아서 던져요. 스케이트 기차를 맞히면 느려지고, 크게 맞히면 기차가 끊어져요!', '눈싸움하러 가기'],
    ['door', '🚪', '친구 집에 놀러 가요', '친구 집 문을 직접 두드려 보세요. 집주인은 누구나 · 두드리기 · 잠금 중에 골라요.', '친구 집 찾아가기'],
  ]],
  ['더 즐기기', [
    ['fish', '🌊', '쉬워진 낚시와 횟집', '바다를 톡 누르면 걸어가고, 꾹 누르면 던져요. 횟집에선 시세를 보고 비쌀 때 한 마리씩 팔아요.', '낚시하러 가기'],
    ['lastride', '🌨️', '09시 새 코스 \'마지막 퇴근길\'', '눈폭풍이 오는 밤, 그 사람에게 가는 이야기예요. 10분 안팎이고 엔딩은 4개! 소리를 켜고 해 보세요.', '주차장 가기'],
    ['tele', '🎨', '빈 문서 — 텔레스트레이션', '3~8명이 그림을 그리고, 다음 사람이 맞히고, 그걸 또 그려요. 웃긴 스케치북은 저장해요. (로그인 필요)', '빈 문서 열기'],
  ]],
  ['달라진 화면', [
    ['quiet', '🌙', '깔끔해진 화면', '메뉴와 경기, 낚시 화면에서 상자를 걷어 냈어요. 게임이 더 넓게 보여요. 화질도 다섯 단계로 직접 골라요.', ''],
    ['mobile', '📱', '휴대폰 화면 새 단장', '자주 쓰는 단추를 엄지가 닿는 아래 한 줄로 모았어요. 눕혀서도 편하게 할 수 있어요.', ''],
    ['entry', '🌅', '새 접속 화면', '탁구공이 통통 튀며 광장을 깨워요. 집이 있으면 그날 첫 접속은 내 집에서 시작해요.', ''],
  ]],
];
const CARDS = PAGES.flatMap(([, list]) => list).map(([id, ico, t, d, go], i) => ({ id, ico, t, d, go, big: i === 0, ...pics(id) }));

// 바로 가기: 카드 id → 할 일
const toVillage = (msg) => async () => { if (await addon('home')?.toVillage?.()) hud.toast(msg, 3600); };
const show = () => addon('home')?.spots.garage(); // 자동차 전시대 앞 [차 강화하기]·[섬 드라이브]·[겨울 마을 출발]
const dress = (...a) => () => import('./dress.js').then((m) => m.openDress(...a));
const park = (msg) => () => plazaApi.walkNear?.(PARKING.gate, () => hud.toast(msg, 3600));
const GO = {
  isle: () => {}, // 창만 닫힘
  drive: show, carup: show, carlook: show,
  pet: park('주차 빌딩에 도착! 건물을 누르면 출근길로 출발해요'),
  lastride: park('건물을 누르고, 코스에서 \'마지막 퇴근길\'을 골라요'),
  village: toVillage('겨울 마을에 왔어요 · 가운데 호수와 이웃집을 둘러보세요'),
  rink: toVillage('마을 가운데 호수로 걸어가면 저절로 스케이트를 신어요'),
  snow: toVillage('눈싸움을 켜고 꾹 눌러 모았다가 던져 보세요'),
  museum: () => addon('museum')?.spots.museum(),
  door: toVillage('창이 환한 집이 접속한 친구 집이에요 · 문 앞으로 가 보세요'),
  npc: () => plazaApi.walkNear?.([KIM_SPOT[0], KIM_SPOT[1] + 2.4], () => hud.toast('김제빵에게 말을 걸면 단골 수첩을 줘요', 3600)),
  gear: dress('closet', 'rod'), legend: dress('closet', 'rod'), arena: dress('closet', 'bg'), gacha: dress('gacha'),
  home: () => addon('realty')?.spots.realestate(),
  furnish: () => addon('furnshop')?.spots.furniture(),
  cats: () => import('../games/cats/myCats.js').then((m) => m.openMyCats()), // 손님이면 '로그인하면 친해질 수 있어요' 알림
  tele: () => { const acct = new URLSearchParams(location.search).get('acct'); window.open(`/memo.html?liar=1${acct ? `&acct=${encodeURIComponent(acct)}` : ''}`, '_blank'); }, // ⚡ 빠른 매치의 [열기]와 같은 곳
  fish: () => plazaApi.walkNear?.([11, (PIER.z0 + PIER.z1) / 2], () => hud.toast('선착장 도착! 바다를 톡 누르면 낚시해요', 3200)),
};

const win = createNewsWin({
  id: 'news3', label: '새해 맞이 대단장', cards: CARDS, hero: true, onGo: GO, pageNames: PAGES.map(([n]) => n),
  head: '<span class="xn-name">새해 맞이 대단장</span><b class="xn-title">광장이 통째로 새로워졌어요</b>',
});
export const openNews3 = win.open, news3Open = win.isOpen;
// 접속할 때마다 저절로, 이 브라우저에서 하루(한국 날짜) 5번까지 (12/27 사용자 확정, ui/login.js autoNews) · 다시 보기로 연 것은 안 셈
const DAY_KEY = 'smash-news3-day', DAY_MAX = 5; // 값 '2026-12-27:3' · 'off' = 자동 점검용(안 뜸)
export function news3Auto() { // 오늘 더 띄울 수 있으면 한 번 세고 엶 → 열었나
  if (!HOME_OPEN) return false;
  try {
    const v = localStorage.getItem(DAY_KEY) || '', [d, c] = v.split(':'), day = koreaDay();
    const n = d === day ? +c || 0 : 0;
    if (v === 'off' || n >= DAY_MAX) return false;
    localStorage.setItem(DAY_KEY, `${day}:${n + 1}`);
  } catch { return false; } // 저장이 막힌 브라우저는 셀 수 없으니 안 띄움
  win.open();
  return true;
}
// 📢 업데이트 창 맨 위 '다시 보기' 배너 (ui/login.js renderUpdates)
export const news3Card = () => (HOME_OPEN ? `
  <section class="upd-xmas-news">
    <div><b>새해 맞이 대단장</b><p>새 섬부터 자동차 강화까지, 새 소식 ${CARDS.length}가지를 영상으로</p></div>
    <button type="button" data-news="3">다시 보기 →</button>
  </section>` : '');
openByUrl('news3', win.open);
export const news3Debug = { ...win, GO, CARDS };
