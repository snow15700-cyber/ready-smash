// ❄️ 겨울 맞이 대단장 안내 창 (docs/dev/xmas.md 9장) — 크리스마스로 바뀐 것을 사진 카드로 넘겨 보기
// - PC 한 쪽에 카드 3장 / 폰(좁은 화면) 1장 · 좌우 ◀ ▶ · 아래 점 · 키보드 ←→ · 밀어 넘기기
// - 1단계(12/13) 창 · 2단계(12/13) 실제 게임 사진 + 영상 · 12/13 피드백: 15장(5쪽), 2쪽 = 🏓 탁구, 영상 4개(트리 소원 컷씬·경기장·랠리·눈싸움) · 뜨는 때·다시 보기·바로 가기는 3단계. 시험: ?xmasnews=1 → 광장이 보이면 한 번 열림 · __smash.xmasNews.open()
import { SEASON_XMAS } from './flag.js';
import { createNewsWin, openByUrl } from '../ui/newsWin.js'; // 창 틀 (2탄 ui/news2.js와 같이 씀)
import { plazaApi } from '../ui/plazaAddons.js';
import { hud } from '../ui/hud.js';
import { BF_DOCK, PARKING, PIER } from '../campusLayout.js';

// [아이콘, 제목, 설명, 바로 가기 글(없으면 ''), id(= public/xmas-news/<id>.webp, 영상이면 <id>.mp4도), 영상?]
// 사진·영상은 실제 게임 화면 (12/13, 영상 = 🎬 촬영 모드 src/dev/film.js)
export const NEWS = [
  // 1쪽: 크리스마스 큰 것
  ['🎄', '광장 한가운데 커다란 트리', '트리를 눌러 소원을 적어 걸면, 내 오너먼트가 반짝이며 트리로 날아가 붙어요! 📷 사진도 붙이고, 🌌 은하수에서 친구들 소원에 공감해요.', '트리로 가기', 'tree', true],
  ['🎁', '매일 선물 상자 (10일)', '트리 아래 선물 상자를 하루 한 번 열어요. N번째 날엔 N×100코인! 5번째·10번째 날엔 특별 선물이 있어요.', '선물 열기', 'advent'],
  ['🎅', '크리스마스 한정 뽑기', '산타·루돌프 머리, 크리스마스 옷·탁구채·경기장·감정표현까지. 이 기간에만 뽑을 수 있어요.', '뽑기 보러 가기', 'gacha'],
  // 2쪽: 🏓 탁구 (12/13 사용자 요청: 4·5·6번)
  ['🌨️', '눈 오는 밤 경기장 새 단장', '눈 덮인 마을 큰길에 오로라가 떴어요. 스매시로 점수를 내면 마을에 불이 켜지고 산타 썰매가 지나가요!', '', 'arena', true],
  ['💥', '스매시 · 더 빨라진 템포', '긴 랠리에 지치셨죠? 이제 랠리 10·20·30회마다 GOOD 타이밍이 좁아져서 승부가 더 빨리 나요. 찬스볼이 오면 스매시로 시원하게 끝내세요!', '', 'rally', true],
  ['🪙', '탁구·09시 코인이 늘었어요', '탁구 경기는 참여 30 · 이기면 +50 · 져도 +30! 퍼펙트·긴 랠리·연승엔 덤도 있어요. 김제빵은 2번 칠 때마다 1, 🚗 09시는 1.5초마다 1코인.', '', 'coin'],
  // 3쪽: 광장 놀거리
  ['❄️', '꾹 모아 던지는 눈싸움', '❄️ 눈싸움을 켜고 꾹 누르면 눈덩이가 커지며 화면이 당겨져요. 크게 맞히면 친구가 벌러덩! 눈싸움 업적도 5개 생겼어요.', '눈싸움 켜기', 'snow', true],
  ['🎵', '광장 겨울 놀거리', '트리 주변 캐럴 오르골, 푸드트럭 연말 메뉴와 모닥불, 정각마다 울리는 시계탑 캐럴 종. 크리스마스엔 비 대신 눈이 내려요.', '', 'cozy'],
  ['⌨️', '키보드로 걷기 (WASD)', 'PC에선 W·A·S·D(방향키도)로 걸어요. 마우스로 돌린 화면 앞이 W, A·D는 옆으로, S는 돌아서 걸어와요. 클릭 걷기도 그대로!', '', 'wasd'],
  // 4쪽: 광장 바깥·사진·낚시
  ['🚶', '광장 바깥 연말 둘레길', '광장을 한 바퀴 도는 눈길이 생겼어요. 줄전구 터널과 Merry Christmas 빛 글자 앞은 사진 명소!', '둘레길 걸어 보기', 'walk'],
  ['📸', '사진 찍기 · 네컷 사진', '광장 아래 📸 버튼으로 셀카·후면 사진을 찍고, 앨범에서 4장을 골라 네컷을 만들어요. 크리스마스 프레임도 있어요.', '사진 찍기', 'photo'],
  ['🎣', '낚시 한정 물고기', '크리스마스 동안만 잡히는 물고기 6종과 잡동사니 2종. 도감에 따로 모이고, 횟집에선 정해진 값에 팔려요.', '낚시하러 가기', 'fish'],
  // 5쪽: 09시·꾸미기·대어잡이
  ['🛷', '09시 루돌프 눈썰매', '09시 출근길에 하늘을 나는 루돌프 눈썰매(코인 +20%)! 반려동물 🦌 루돌프도 데려갈 수 있어요.', '주차장 가기', 'sled'],
  ['🗂️', '옷장 · 뽑기 정리', '꾸미기가 👤 캐릭터와 🏓 탁구로 나뉘었어요. 크리스마스 아이템은 각 칸 맨 위에 모여 있어요.', '옷장 열기', 'dress'],
  ['🐋', '대어잡이도 코인 · 업적', '항구 배에서 2~3명이 대어를 낚으면 판마다 코인(귀항 80·180·320 + 크기 덤, 놓쳐도 50)! 대어잡이 업적 8개와 칭호도 생겼어요.', '항구로 가기', 'bigfish'],
];

const PIC = (id) => `/xmas-news/${id}.webp`;
const VID = (id) => `/xmas-news/${id}.mp4`;
// 사진 위에 얹는 그림 (글자는 게임 글꼴로): ⌨️ 키 · 🪙 코인 숫자
const OVER = {
  wasd: '<span class="xn-keys"><i class="w">W</i><i>A</i><i>S</i><i>D</i></span>',
  coin: '<span class="xn-coins"><i><b>+50</b>이기면</i><i><b>+30</b>져도</i><i><b>1.5초</b>09시 1코인</i></span>',
};

// 바로 가기 (3단계, 12/13): 카드 id → 할 일. 모듈은 누를 때 불러옴(창을 열 때 무거운 것까지 안 불러오게)
const walk = (pt, msg) => plazaApi.walkNear?.(pt, () => msg && hud.toast(msg, 3200));
const GO = {
  tree: () => import('./wishes.js').then((m) => m.onTreeClick()),
  advent: () => import('./advent.js').then((m) => m.openGiftPop(m.giftFocus())),
  gacha: () => import('../ui/dress.js').then(async (m) => { await m.openDress('gacha'); document.getElementById('shop-tab-xmas')?.click(); }),
  walk: () => walk([29.6, 22.5], '🎄 Merry Christmas 앞이에요! 📸 사진 한 장 어때요?'),
  photo: () => import('../ui/photoCam.js').then((m) => m.photoDebug.open()),
  fish: () => walk([11, (PIER.z0 + PIER.z1) / 2], "🎣 선착장 도착! 바다를 톡 누르면 낚시해요"),
  sled: () => walk(PARKING.gate, '🚗 주차 빌딩에 도착! 건물을 누르면 출근길로 출발해요'),
  dress: () => import('../ui/dress.js').then((m) => m.openDress('closet')),
  snow: () => { const b = document.getElementById('btn-xmas-snow'); if (b && !b.classList.contains('on')) b.click(); },
  bigfish: () => walk([BF_DOCK[1].x0 + 2, 51.5], '🐋 항구 도착! 배에 올라 친구들과 대어잡이를 시작해요'),
};
const win = createNewsWin({
  id: 'xmas-news', label: '겨울 맞이 대단장', onGo: GO, seenKeys: ['smash-xmas-news-seen'],
  head: `<b class="xn-title">❄️ 겨울 맞이 대단장</b><span class="xn-sub">12.14 크리스마스 업데이트 · 바뀐 것 ${NEWS.length}가지</span>`,
  cards: NEWS.map(([ico, t, d, go, id, vid]) => ({ ico, t, d, go, id, pic: PIC(id), vid: vid ? VID(id) : '', over: OVER[id] })),
});

// 저절로 한 번 (ui/login.js autoUpdates): 연말이 켜진 뒤, 이 브라우저에서 아직 안 본 '원래 하던 사람'만
export const newsDue = (fresh) => SEASON_XMAS && win.due(fresh);
// 📢 업데이트 창 맨 위 '다시 보기' 배너 (ui/login.js renderUpdates)
export const newsCard = () => (SEASON_XMAS ? `
  <section class="upd-xmas-news">
    <div><b>❄️ 겨울 맞이 대단장</b><p>크리스마스로 바뀐 ${NEWS.length}가지를 사진과 영상으로 한눈에!</p></div>
    <button type="button" data-news="1">다시 보기 →</button>
  </section>` : '');

export const openNews = win.open, close = win.close, newsOpen = win.isOpen;
openByUrl('xmasnews', win.open);
export const xmasNewsDebug = { open: openNews, close, NEWS };
