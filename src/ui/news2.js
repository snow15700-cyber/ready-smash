// ❄️ 겨울 맞이 대단장 2 (docs/dev/xmas.md 9-2장) — 12/24 업데이트(내 집·겨울 마을 등)를 영상 카드로(12/24 사용자: 전부 영상 · 사진은 불러오는 동안 먼저 보임). 첫 쪽 = B안 '마을 크게'(12/24 사용자 확정)
// - 크리스마스 스위치와 상관없이 뜸(연말이 끝나도 남음) · 🚧 내 집을 닫으면(HOME_SWITCH) 안 뜸 · 시험: ?news2=1
// - 사진·영상 = 실제 게임 3D를 scripts/news2/ 로 찍음 → public/news2/
import { createNewsWin, openByUrl } from './newsWin.js';
import { addon, plazaApi } from './plazaAddons.js';
import { hud } from './hud.js';
import { HOME_OPEN } from '../games/home/rules.js';
import { PARKING, PIER } from '../campusLayout.js';

const P = (n) => `/news2/${n}.webp`, V = (n) => `/news2/${n}.mp4`;
const CARDS = [
  // 1쪽: 마을 크게 + 작은 카드 둘
  { id: 'village', ico: '🏘️', t: '겨울 마을', d: '호수를 둘러싼 눈 마을이에요. 접속한 사람들의 집이 한 마을에 모여요. 집이 없어도, 손님이어도 놀러 올 수 있어요!', go: '마을 가기', big: true, pic: P('village'), vid: V('village'), picW: P('village-wide'), vidW: V('village-wide') },
  { id: 'rink', ico: '🐧', t: '얼음 호수와 펭귄 클럽', d: '호수에 들어서면 저절로 스케이트를 신어요. DJ 펭귄 노래에 맞춰 같이 춤추고, 퍽을 쳐서 골도 넣어요.', go: '스케이트 타기', pic: P('rink'), vid: V('rink'), picW: P('rink-wide'), vidW: V('rink-wide') },
  { id: 'home', ico: '🏠', t: '내 집이 생겼어요', d: '섬 부동산에서 집 8채를 둘러보고 골라요. 가구를 놓고 고양이도 데려와요. 원룸은 2,980코인!', go: '집 보러 가기', pic: P('home'), vid: V('home'), picW: P('home-wide'), vidW: V('home-wide') },
  // 2쪽: 집·마을에서 노는 법
  { id: 'furnish', ico: '🛋️', t: '내 맘대로 꾸미고 전시해요', d: '🏓 탁구장 세트, ❄️ 겨울 오두막 세트까지! 내 탁구채와 트로피, 기록도 벽과 장에 전시해요.', go: '가구점 가기', pic: P('furnish'), vid: V('furnish') },
  { id: 'door', ico: '🚪', t: '친구 집에 놀러 가요', d: '마을에서 친구 집 문을 직접 두드려 보세요. 집주인은 누구나 · 두드리기 · 잠금 중에 골라요.', go: '친구 집 찾아가기', pic: P('door'), vid: V('door') },
  { id: 'car', ico: '🚗', t: '내 차로 마을까지', d: '섬 전시대를 누르면 차를 타고 다리를 건너요. 마을에서는 직접 운전하고, 친구도 태울 수 있어요.', go: '차고로 가기', pic: P('car'), vid: V('car') },
  // 3쪽: 마을 밖 새 소식
  { id: 'lastride', ico: '❄️', t: '09시 새 코스 \'마지막 퇴근길\'', d: '눈폭풍이 오는 밤, 그 사람에게 가는 이야기예요. 10분 안팎이고 엔딩은 4개! 소리를 켜고 해 보세요.', go: '주차장 가기', pic: P('lastride'), vid: V('lastride') },
  { id: 'tele', ico: '🎨', t: '빈 문서 — 텔레스트레이션', d: '3~8명이 그림을 그리고, 다음 사람이 맞히고, 그걸 또 그려요. 웃긴 스케치북은 저장해요. (로그인 필요)', go: '빈 문서 열기', pic: P('tele'), vid: V('tele') },
  { id: 'fish', ico: '🎣', t: '낚시와 횟집이 편해졌어요', d: '바다를 톡 누르면 걸어가고, 꾹 누르면 던져요. 횟집에선 시세를 보고 비쌀 때 한 마리씩 팔아요.', go: '낚시하러 가기', pic: P('fish'), vid: V('fish') },
];

// 바로 가기: 카드 id → 할 일
const toVillage = async (msg) => { if (await addon('home')?.toVillage?.()) hud.toast(msg, 3600); };
const GO = {
  village: () => toVillage('🏘️ 겨울 마을에 왔어요 · 가운데 호수와 이웃집을 둘러보세요'),
  rink: () => toVillage('⛸️ 마을 가운데 호수로 걸어가면 저절로 스케이트를 신어요'),
  door: () => toVillage('🚪 창이 환한 집이 접속한 친구 집이에요 · 문 앞으로 가 보세요'),
  home: () => addon('realty')?.spots.realestate(),
  furnish: () => addon('furnshop')?.spots.furniture(),
  car: () => addon('home')?.spots.garage(),
  lastride: () => plazaApi.walkNear?.(PARKING.gate, () => hud.toast('🚗 건물을 누르고, 코스에서 \'마지막 퇴근길\'을 골라요', 3600)),
  tele: () => { const acct = new URLSearchParams(location.search).get('acct'); window.open(`/memo.html?liar=1${acct ? `&acct=${encodeURIComponent(acct)}` : ''}`, '_blank'); }, // ⚡ 빠른 매치의 [열기]와 같은 곳
  fish: () => plazaApi.walkNear?.([11, (PIER.z0 + PIER.z1) / 2], () => hud.toast('🎣 선착장 도착! 바다를 톡 누르면 낚시해요', 3200)),
};

const win = createNewsWin({
  id: 'news2', label: '겨울 맞이 대단장 2', cards: CARDS, hero: true, onGo: GO,
  head: '<span class="xn-name">❄️ 겨울 맞이 대단장 2</span><b class="xn-title">바다 건너에 우리 마을이 생겼어요</b>',
  seenKeys: ['smash-news2-seen', 'smash-xmas-news-seen'], // 2탄을 봤으면 1탄은 저절로 안 뜸 (두 창이 연달아 뜨지 않게)
});
export const openNews2 = win.open, news2Open = win.isOpen;
export const news2Due = (fresh) => HOME_OPEN && win.due(fresh); // 저절로 한 번 (ui/login.js autoUpdates)
// 📢 업데이트 창 맨 위 '다시 보기' 배너 (ui/login.js renderUpdates)
export const news2Card = () => (HOME_OPEN ? `
  <section class="upd-xmas-news">
    <div><b>❄️ 겨울 맞이 대단장 2</b><p>바다 건너 우리 마을! 새 소식 ${CARDS.length}가지를 영상으로</p></div>
    <button type="button" data-news="2">다시 보기 →</button>
  </section>` : '');
openByUrl('news2', win.open);
export const news2Debug = { ...win, GO, CARDS };
