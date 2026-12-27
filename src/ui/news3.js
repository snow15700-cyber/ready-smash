// 🌅 새해 맞이 대단장 (docs/dev/xmas.md 9-3장) — 대단장 2(내 집·겨울 마을) + 12/24 뒤 업데이트를 영상 카드로. 카드 24장(8쪽): 많이 달라진 것부터, 같은 놀이끼리 한 쪽 (12/28 사용자)
// - 크리스마스 스위치와 상관없이 뜸 · 🚧 내 집을 닫으면(HOME_SWITCH) 안 뜸 · 시험: ?news3=1
// - 영상 = 실제 게임 3D → public/news3/<id>.mp4 + 먼저 보이는 그림 <id>.webp. 카드마다 모두 있음 (다시 찍기 = scripts/news3/)
import { createNewsWin, openByUrl } from './newsWin.js';
import { addon, plazaApi } from './plazaAddons.js';
import { hud } from './hud.js';
import { HOME_OPEN } from '../games/home/rules.js';
import { KIM_SPOT, PARKING, PIER } from '../campusLayout.js';
import { openBook } from '../games/tips/plazaTips.js';

const pics = (id) => ({ pic: `/news3/${id}.webp`, vid: `/news3/${id}.mp4` });

// 쪽 이름 + 카드 3장씩: [id, 아이콘(사진이 없을 때), 제목, 설명, 바로 가기 글]
const PAGES = [
  ['새로 그린 세상', [ // 첫 쪽 = 누구나 바로 느끼는 그래픽 (12/28 사용자: 09시 그래픽을 꼭, 광장과 한 쪽에)
    ['isle', '🏝️', '광장이 새 섬이 되었어요', '가게와 탁구대, 낚시터가 안쪽 바다를 따라 모여 있어요. 빛과 그림자, 눈과 나무까지 새로 그렸어요. 컴퓨터가 느리면 설정에서 화질을 다섯 단계로 고를 수 있어요.', '섬 둘러보기'],
    ['roads', '🛣️', '09시 길도 모두 새로 그렸어요', '소풍길, 비 오는 출근길, 노을 진 퇴근길, 네온 출근길까지! 하늘과 건물, 젖은 도로가 더 또렷해요. 느리면 첫 화면 오른쪽 위 [그래픽]을 낮춰요.', '달리러 가기'],
    ['arena', '🏓', '경기장 10곳 새 단장', '체육관부터 해변까지 빛과 바닥이 더 진짜 같아졌어요. 공과 타이밍 원도 더 잘 보여요.', '경기장 고르기'],
  ]],
  ['자동차', [
    ['drive', '🚗', '섬 드라이브', '내 차로 섬을 한 바퀴! 친구도 태우고, 다리를 건너 겨울 마을까지 가요. 휴대폰은 차가 알아서 돌아요.', '차 타러 가기'],
    ['carup', '🔧', '강화하시고, 출발!', '놀면서 모은 부품으로 내 차를 13강까지 강화해요. 실패하면 단계가 떨어지지만, 5강부터는 코인으로 지킬 수 있어요.', '강화하러 가기'],
    ['carlook', '✨', '강화하면 이렇게 달라져요', '9강은 부스터, 10강은 점프, 13강은 날개가 펴져요! 섬과 마을, 09시에서도 그 모습 그대로 달려요.', '내 차 보러 가기'],
  ]],
  ['겨울 마을', [
    ['village', '🏘️', '겨울 마을', '통나무 산장이 모인 눈 마을이에요. 집이 없어도, 손님이어도 놀러 올 수 있어요.', '마을 가기'],
    ['rink', '🐧', '얼음 호수와 펭귄 클럽', '호수에 들어서면 저절로 스케이트를 신어요. DJ 펭귄 노래에 맞춰 춤추고, 퍽을 쳐서 골도 넣어요.', '스케이트 타기'],
    ['snow', '❄️', '마을에서도 눈싸움', '꾹 모아서 던져요. 스케이트 기차를 맞히면 느려지고, 크게 맞히면 기차가 끊어져요!', '눈싸움하러 가기'],
  ]],
  ['내 집', [
    ['home', '🏠', '내 집', '집 8채를 미리 둘러보고 골라요. 원룸은 2,980코인! 집을 사면 겨울 마을에 내 집이 생겨요.', '집 보러 가기'],
    ['furnish', '🛋️', '꾸미고 전시해요', '탁구장 세트, 겨울 오두막 세트까지! 내 탁구채와 트로피, 잡은 물고기도 집에 전시해요.', '가구점 가기'],
    ['door', '🚪', '친구 집에 놀러 가요', '친구 집 문을 직접 두드려 보세요. 집주인은 누구나 · 두드리기 · 잠금 중에 골라요.', '친구 집 찾아가기'],
  ]],
  ['새 이야기', [
    ['npc', '🧭', '숨은 단골들을 찾아 주세요', '광장과 마을 어딘가에 단골들이 숨어 있어요. 부탁을 들어주면 코인과 칭호, 특별한 옷을 받아요. 시작은 김제빵에게!', '김제빵에게 가기'],
    ['lastride', '🌨️', '09시 새 코스 \'마지막 퇴근길\'', '눈폭풍이 오는 밤, 그 사람에게 가는 이야기예요. 10분 안팎이고 엔딩은 4개! 소리를 켜고 해 보세요.', '주차장 가기'],
    ['museum', '🏛️', '역사관이 문을 열었어요', '첫날부터 오늘까지, 방 6개를 걸으며 구경해요. 옛날 광장과 첫날의 탁구는 컴퓨터에서 직접 해 볼 수 있어요.', '역사관 가기'],
  ]],
  ['낚시', [
    ['fish', '🌊', '쉬워진 낚시와 횟집', '바다를 톡 누르면 걸어가고, 꾹 누르면 던져요. 횟집에선 시세를 보고 비쌀 때 한 마리씩 팔아요.', '낚시하러 가기'],
    ['gear', '🎣', '낚싯대 10종 · 찌 8종', '대파, 셀카봉, 마당 빗자루까지! 조건을 채우면 코인으로 살 수 있어요. 대어잡이 배에서도 그대로 보여요.', '낚싯대 구경하기'],
    ['legend', '🎸', '전설 낚싯대는 소리도 달라요', '전설부터는 낚시 노래의 악기가 바뀌고, 박자를 맞출 때마다 효과가 나와요. 사기 전에 들어 볼 수 있어요.', '소리 들어 보기'],
  ]],
  ['뽑기와 친구', [
    ['gacha', '🎰', '새 뽑기방', '동전을 넣고 손잡이를 돌리면 캡슐이 데굴데굴! 첫 신화는 2%, 신화를 가진 뒤엔 0.5% 확률이에요.', '뽑으러 가기'],
    ['cats', '🐱', '고양이를 집에 데려와요', '하트 6칸까지 친해진 고양이는 우리 집에서 같이 살 수 있어요. 몇 마리든 괜찮아요! 침대에서 자고, 쓰다듬어 줄 수도 있어요.', '내 고양이 보기'],
    ['tele', '🎨', '빈 문서 — 텔레스트레이션', '3~8명이 그림을 그리고, 다음 사람이 맞히고, 그걸 또 그려요. 웃긴 스케치북은 저장해요. (로그인 필요)', '빈 문서 열기'],
  ]],
  ['편해진 점', [
    ['tips', '📖', '놀이마다 길잡이 책', '탁구대, 주차장, 얼음 호수까지 10곳에 커다란 책이 펼쳐져 있어요. 초급, 중급, 고급 팁을 그림으로 봐요.', '탁구 책 보러 가기'],
    ['carry', '✋', '손에 드는 것을 골라요', '걸어 다닐 때 탁구채, 내 낚싯대, 맨손 중에 골라요. 친구들 화면에도 그대로 보여요.', '옷장에서 고르기'],
    ['quiet', '🌙', '깔끔해진 화면', '메뉴와 경기, 낚시 화면에서 상자를 걷어 내 게임이 더 넓게 보여요. 휴대폰은 엄지가 닿는 아래 한 줄로 모았어요.', ''],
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
  roads: park('건물을 누르면 새로워진 길로 출발해요'),
  lastride: park('건물을 누르고, 코스에서 \'마지막 퇴근길\'을 골라요'),
  village: toVillage('겨울 마을에 왔어요 · 가운데 호수와 이웃집을 둘러보세요'),
  rink: toVillage('마을 가운데 호수로 걸어가면 저절로 스케이트를 신어요'),
  snow: toVillage('눈싸움을 켜고 꾹 눌러 모았다가 던져 보세요'),
  museum: () => addon('museum')?.spots.museum(),
  door: toVillage('창이 환한 집이 접속한 친구 집이에요 · 문 앞으로 가 보세요'),
  npc: () => plazaApi.walkNear?.([KIM_SPOT[0], KIM_SPOT[1] + 2.4], () => hud.toast('김제빵에게 말을 걸면 단골 수첩을 줘요', 3600)),
  tips: async () => { const sp = (await import('../arena-plaza.js')).PLAZA.spots.find((x) => x.id === 'tipTable'); if (sp) plazaApi.walkNear?.(sp.door, () => openBook('table')); else openBook('table'); }, carry: dress('closet', 'paddle'),
  gear: dress('closet', 'rod'), legend: dress('closet', 'rod'), arena: dress('closet', 'bg'), gacha: dress('gacha'),
  home: () => addon('realty')?.spots.realestate(),
  furnish: () => addon('furnshop')?.spots.furniture(),
  cats: () => import('../games/cats/myCats.js').then((m) => m.openMyCats()), // 손님이면 '로그인하면 친해질 수 있어요' 알림
  tele: () => { const acct = new URLSearchParams(location.search).get('acct'); window.open(`/memo.html?liar=1${acct ? `&acct=${encodeURIComponent(acct)}` : ''}`, '_blank'); }, // ⚡ 빠른 매치의 [열기]와 같은 곳
  fish: () => plazaApi.walkNear?.([11, (PIER.z0 + PIER.z1) / 2], () => hud.toast('선착장 도착! 바다를 톡 누르면 낚시해요', 3200)),
};

// 🏠 내 집·마을에서 누르면: 마을 카드는 그대로, 나머지는 광장으로 나간 뒤 (빈 문서는 새 탭 · 고양이 창은 어디서나)
const HERE = new Set(['village', 'rink', 'snow', 'door', 'tele', 'cats']);
const GO_ANY = Object.fromEntries(Object.entries(GO).map(([k, f]) => [k, HERE.has(k) ? f : async () => {
  if (document.body.classList.contains('home-on')) { await addon('home')?.leave?.(); if (document.body.classList.contains('home-on')) return; }
  return f();
}]));

const win = createNewsWin({
  id: 'news3', label: '새해 맞이 대단장', cards: CARDS, hero: true, onGo: GO_ANY, onSee: markSeen, pageNames: PAGES.map(([n]) => n),
  head: '<span class="xn-name">새해 맞이 대단장</span><b class="xn-title">광장도 09시도 새로워졌어요</b>',
});
export const openNews3 = () => win.open(), news3Open = win.isOpen;
// 접속할 때마다 저절로 (광장·내 집·마을 어디서든, ui/login.js autoNews). 카드를 다 보면 이 브라우저에선 더 안 뜸 (12/27 사용자 확정, 전의 '하루 5번'은 없앰)
//  중간에 닫으면 다음엔 아직 안 본 첫 쪽부터. 다시 보기로 넘겨 본 쪽도 같이 셈
//  본 카드는 이름으로 기억(12/28) → 순서를 바꾸거나 카드를 더해도 됨: 새로 생긴 카드가 있는 쪽만 한 번 더 뜸
const SEEN_KEY = 'smash-news3-seen'; // 'isle,roads,…' · 예전 값 = 번호 '0,1,2' / 'all'(24장 다 봄) / 'all25'(09시 길까지 다 봄)
const OLD = 'isle drive village carup carlook pet npc gear legend museum gacha arena home furnish cats rink snow door fish lastride tele quiet mobile entry roads'.split(' ');
const readSeen = () => { // → 본 카드 이름들
  try {
    const v = localStorage.getItem(SEEN_KEY) || '';
    return new Set(v === 'all25' ? OLD : v === 'all' ? OLD.slice(0, 24) : v.split(',').filter(Boolean).map((k) => OLD[k] || k)); // 번호면 옛 순서의 이름으로
  } catch { return new Set(CARDS.map((c) => c.id)); } // 저장이 막힌 브라우저는 기억할 수 없으니 안 띄움
};
const left = (s) => CARDS.findIndex((c) => !s.has(c.id)); // 아직 안 본 첫 카드 (-1 = 다 봄)
function markSeen(list) {
  const s = readSeen(), was = left(s);
  if (was < 0) return;
  for (const i of list) if (CARDS[i]) s.add(CARDS[i].id);
  try { localStorage.setItem(SEEN_KEY, [...s].join(',')); } catch { /* 무시 */ }
  if (left(s) < 0) dispatchEvent(new Event('news3:seen')); // 점 끄기 (ui/login.js)
}
export const news3Unseen = () => HOME_OPEN && left(readSeen()) >= 0;
export function news3Auto() { // → 열었나
  const i = left(readSeen());
  if (!HOME_OPEN || i < 0) return false;
  win.open(i);
  return true;
}
// 📢 업데이트 창 맨 위 '다시 보기' 배너 (ui/login.js renderUpdates)
export const news3Card = () => (HOME_OPEN ? '<button type="button" class="un-link" id="upd-news3" data-news="3"><span class="nm">새해 맞이 대단장 다시 보기</span></button>' : '');
openByUrl('news3', () => win.open());
export const news3Debug = { ...win, GO, CARDS };
