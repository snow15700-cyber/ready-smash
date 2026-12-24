// ❄️ 겨울 맞이 대단장 안내 창 (docs/dev/xmas.md 9장) — 크리스마스로 바뀐 것을 사진 카드로 넘겨 보기
// - PC 한 쪽에 카드 3장 / 폰(좁은 화면) 1장 · 좌우 ◀ ▶ · 아래 점 · 키보드 ←→ · 밀어 넘기기
// - 1단계(12/13) 창 · 2단계(12/13) 실제 게임 사진 + 영상 · 12/13 피드백: 15장(5쪽), 2쪽 = 🏓 탁구, 영상 4개(트리 소원 컷씬·경기장·랠리·눈싸움) · 뜨는 때·다시 보기·바로 가기는 3단계. 시험: ?xmasnews=1 → 광장이 보이면 한 번 열림 · __smash.xmasNews.open()
import { watchIcons } from '../emojiIcons.js';
import { playUI } from '../audio.js';
import { SEASON_XMAS } from './flag.js';
import { openLightbox } from '../ui/lightbox.js';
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

let el = null, page = 0, per = 3;
const pages = () => Math.ceil(NEWS.length / per);

function build() {
  el = document.createElement('div');
  el.id = 'xmas-news';
  el.className = 'howto-pop gx xn-pop hidden';
  el.innerHTML = `
  <div class="xn-win" role="dialog" aria-label="겨울 맞이 대단장">
    <button class="xn-x" type="button" aria-label="닫기">✕</button>
    <header class="xn-head">
      <b class="xn-title">❄️ 겨울 맞이 대단장</b>
      <span class="xn-sub">12.14 크리스마스 업데이트 · 바뀐 것 ${NEWS.length}가지</span>
    </header>
    <div class="xn-stage">
      <button class="xn-arr prev" type="button" aria-label="이전">◀</button>
      <div class="xn-view"><div class="xn-track">${NEWS.map(([ico, t, d, go, pic, vid], i) => `
        <article class="xn-card">
          <div class="xn-pic"><span class="xn-ph">${ico}</span><img alt="" data-src="${PIC(pic)}" />${vid ? `<video muted loop playsinline preload="none" data-src="${VID(pic)}"></video><b class="xn-play">▶ 움직이는 장면</b>` : ''}${OVER[pic] || ''}<i class="xn-num">${i + 1}</i></div>
          <div class="xn-txt"><b>${t}</b><p>${d}</p>${go ? `<button class="xn-go" type="button" data-go="${pic}">${go} →</button>` : ''}</div>
        </article>`).join('')}</div></div>
      <button class="xn-arr next" type="button" aria-label="다음">▶</button>
    </div>
    <footer class="xn-foot">
      <div class="xn-dots"></div>
      <button class="xn-done" type="button">광장으로 가기</button>
    </footer>
  </div>`;
  document.body.appendChild(el);
  const $q = (s) => el.querySelector(s);
  $q('.xn-x').onclick = () => { playUI('click'); close(); };
  $q('.xn-done').onclick = () => { playUI('click'); close(); };
  $q('.prev').onclick = () => go(page - 1);
  $q('.next').onclick = () => go(page + 1);
  el.addEventListener('click', (e) => {
    if (e.target === el) { close(); return; }
    const d = e.target.closest('.xn-dots i');
    if (d) { go(+d.dataset.p); return; }
    const b = e.target.closest('[data-go]');
    if (b) { playUI('click'); close(); onGo(b.dataset.go); }
  });
  for (const img of el.querySelectorAll('img')) img.addEventListener('load', () => img.classList.add('on'));
  for (const v of el.querySelectorAll('video')) v.addEventListener('playing', () => v.classList.add('on'));
  // 밀어 넘기기 (폰·터치패드 끌기)
  let sx = null, moved = false;
  const view = $q('.xn-view');
  view.addEventListener('pointerdown', (e) => { sx = e.clientX; moved = false; });
  view.addEventListener('pointermove', (e) => { if (sx != null && Math.abs(e.clientX - sx) > 10) moved = true; });
  view.addEventListener('pointerup', (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 40) go(page + (dx < 0 ? 1 : -1));
  });
  view.addEventListener('pointercancel', () => { sx = null; });
  view.addEventListener('click', (e) => {
    if (moved) return;
    const pic = e.target.closest('.xn-pic');
    if (!pic) return;
    const v = pic.querySelector('video'), img = pic.querySelector('img');
    const src = v ? (v.currentSrc || v.src || v.dataset.src) : (img?.currentSrc || img?.src || img?.dataset.src);
    if (!src) return;
    playUI('click');
    const title = pic.closest('.xn-card')?.querySelector('b')?.textContent?.trim() || '';
    openLightbox({ src, type: v ? 'video' : 'image', alt: title, caption: title });
  });
  window.addEventListener('keydown', (e) => {
    if (el.classList.contains('hidden')) return;
    if (e.key === 'ArrowRight') go(page + 1);
    else if (e.key === 'ArrowLeft') go(page - 1);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault(); e.stopPropagation();
  }, true); // 광장 키(←→ 걷기)보다 먼저
  window.addEventListener('resize', () => { if (!el.classList.contains('hidden')) layout(); });
  watchIcons(el);
}

function layout() {
  const n = innerWidth < 760 ? 1 : 3;
  if (n !== per) { page = Math.floor((page * per) / n); per = n; }
  el.style.setProperty('--xn-per', per);
  el.querySelector('.xn-dots').innerHTML = Array.from({ length: pages() }, (_, i) => `<i data-p="${i}"></i>`).join('');
  go(page, true);
}

function go(p, quiet = false) {
  p = Math.max(0, Math.min(pages() - 1, p));
  if (p !== page && !quiet) playUI('click');
  page = p;
  el.querySelector('.xn-track').style.transform = `translateX(${-100 * page}%)`;
  el.querySelectorAll('.xn-dots i').forEach((d, i) => d.classList.toggle('on', i === page));
  el.querySelector('.prev').disabled = page === 0;
  el.querySelector('.next').disabled = page === pages() - 1;
  el.querySelector('.xn-done').classList.toggle('last', page === pages() - 1);
  // 보이는 쪽(+다음 쪽) 사진만 그때 불러오기 · 영상은 보이는 쪽에서만 재생 (노트북 저사양 규칙)
  const cards = el.querySelectorAll('.xn-card');
  cards.forEach((c, i) => {
    const vis = i >= page * per && i < (page + 1) * per;
    if (i < (page + 2) * per) { const img = c.querySelector('img'); if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; } }
    const v = c.querySelector('video');
    if (!v) return;
    if (vis) { if (v.dataset.src) { v.src = v.dataset.src; delete v.dataset.src; } v.play().catch(() => {}); } else v.pause();
  });
}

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
const onGo = (id) => { try { GO[id]?.()?.catch?.((e) => console.warn('[xmas-news]', e)); } catch (e) { console.warn('[xmas-news]', e); } };

// 저절로 한 번 (ui/login.js autoUpdates): 연말이 켜진 뒤, 이 브라우저에서 아직 안 본 '원래 하던 사람'만
const SEEN_KEY = 'smash-xmas-news-seen';
export function newsDue(fresh) {
  if (!SEASON_XMAS) return false;
  try {
    if (localStorage.getItem(SEEN_KEY)) return false;
    if (fresh) { localStorage.setItem(SEEN_KEY, '1'); return false; } // 처음 하는 사람은 안 띄움(바뀐 것을 알릴 대상이 아님) — 📢 다시 보기로는 볼 수 있음
    return true;
  } catch { return false; }
}
const markSeen = () => { try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* 무시 */ } };
// 📢 업데이트 창 맨 위 '다시 보기' 배너 (ui/login.js renderUpdates)
export const newsCard = () => (SEASON_XMAS ? `
  <section class="upd-xmas-news">
    <div><b>❄️ 겨울 맞이 대단장</b><p>크리스마스로 바뀐 ${NEWS.length}가지를 사진과 영상으로 한눈에!</p></div>
    <button type="button" data-news="1">다시 보기 →</button>
  </section>` : '');

export function openNews(startPage = 0) {
  if (!el) build();
  page = startPage;
  el.classList.remove('hidden');
  document.body.classList.add('news-cover'); // 창이 떠 있는 동안 광장 3D 쉬기 (main.js 루프, 12/14 약한 노트북)
  layout();
}
// '봤다'는 창을 직접 닫을 때 적음 — 열자마자 게임이 팅기면(3D 못 그림 등) 다음 접속에 다시 뜨게 (사용자 요청 12/14)
export function close() { if (el && !el.classList.contains('hidden')) markSeen(); document.body.classList.remove('news-cover'); el?.classList.add('hidden'); el?.querySelectorAll('video').forEach((v) => v.pause()); }
export const newsOpen = () => !!el && !el.classList.contains('hidden');

// 시험: ?xmasnews=1 → 광장(로비)이 보이고 다른 창이 없을 때 한 번
if (new URLSearchParams(location.search).get('xmasnews') === '1') {
  const t = setInterval(() => {
    const lobby = document.getElementById('lobby');
    if (!lobby || lobby.classList.contains('hidden') || document.querySelector('.howto-pop:not(.hidden)')) return;
    clearInterval(t);
    setTimeout(() => openNews(), 600);
  }, 300);
}
export const xmasNewsDebug = { open: openNews, close, NEWS };
