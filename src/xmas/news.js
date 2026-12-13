// ❄️ 겨울 맞이 대단장 안내 창 (docs/dev/xmas.md 9장) — 크리스마스로 바뀐 것을 사진 카드로 넘겨 보기
// - PC 한 쪽에 카드 3장 / 폰(좁은 화면) 1장 · 좌우 ◀ ▶ · 아래 점 · 키보드 ←→ · 밀어 넘기기
// - 1단계(12/13): 창 시안만. 사진은 아직 자리만(2단계에서 실제 게임 화면을 찍어 public/xmas-news/에),
//   뜨는 때·다시 보기 버튼은 3단계. 시험: ?xmasnews=1 → 광장이 보이면 한 번 열림 · __smash.xmasNews.open()
import { watchIcons } from '../emojiIcons.js';
import { playUI } from '../audio.js';

// [아이콘, 제목, 설명, 바로 가기 글(없으면 ''), 사진 파일 이름]
export const NEWS = [
  ['🎄', '광장 한가운데 커다란 트리', '트리를 눌러 소원을 적어 걸어요. 📷 사진도 붙일 수 있고, 🌌 은하수에서 친구들 소원을 구경하며 공감해요.', '트리로 가기', 'tree'],
  ['🎁', '매일 선물 상자 (10일)', '트리 아래 선물 상자를 하루 한 번 열어요. N번째 날엔 N×100코인! 5번째·10번째 날엔 특별 선물이 있어요.', '선물 열기', 'advent'],
  ['🎅', '크리스마스 한정 뽑기', '산타·루돌프 머리, 크리스마스 옷·탁구채·경기장·감정표현까지. 이 기간에만 뽑을 수 있어요.', '뽑기 보러 가기', 'gacha'],
  ['🌨️', '눈 오는 밤 경기장 새 단장', '눈 덮인 마을 큰길에 오로라가 떴어요. 스매시로 점수를 내면 마을에 불이 켜지고 산타 썰매가 지나가요!', '', 'arena'],
  ['🚶', '광장 바깥 연말 둘레길', '광장을 한 바퀴 도는 눈길이 생겼어요. 줄전구 터널과 Merry Christmas 빛 글자 앞은 사진 명소!', '둘레길 걸어 보기', 'walk'],
  ['📸', '사진 찍기 · 네컷 사진', '광장 아래 📸 버튼으로 셀카·후면 사진을 찍고, 앨범에서 4장을 골라 네컷을 만들어요. 크리스마스 프레임도 있어요.', '사진 찍기', 'photo'],
  ['❄️', '눈싸움', '꾹 눌러 모았다가 던지면 큰 눈덩이! 맞은 친구는 휘청, 던진 나는 손맛이 느껴져요.', '', 'snow'],
  ['🎵', '캐럴 · 푸드트럭 · 모닥불', '트리 주변에 캐럴이 흐르고, 푸드트럭엔 연말 메뉴, 모닥불 앞엔 쉬어 갈 자리가 생겼어요.', '', 'cozy'],
  ['🎣', '낚시 한정 물고기', '크리스마스 동안만 잡히는 물고기 6종과 잡동사니 2종. 횟집에선 정해진 값에 팔려요.', '낚시하러 가기', 'fish'],
  ['🛷', '09시 루돌프 눈썰매', '09시 출근길에 하늘을 나는 루돌프 눈썰매(코인 +20%)! 반려동물 🦌 루돌프도 데려갈 수 있어요.', '주차장 가기', 'sled'],
  ['🗂️', '옷장 · 뽑기 정리', '꾸미기가 👤 캐릭터와 🏓 탁구로 나뉘었어요. 크리스마스 아이템은 각 칸 맨 위에 모여 있어요.', '옷장 열기', 'dress'],
  ['🔥', '랠리가 길수록 더 짜릿하게', '랠리 10·20·30회마다 GOOD 타이밍이 좁아져요. 스매시를 놓치면 친 대로 네트·길게·하늘로!', '', 'rally'],
];

const PIC = (id) => `/xmas-news/${id}.webp`; // 2단계에서 채움 — 없으면 자리 그림(아이콘)이 보임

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
      <div class="xn-view"><div class="xn-track">${NEWS.map(([ico, t, d, go, pic], i) => `
        <article class="xn-card">
          <div class="xn-pic"><span class="xn-ph">${ico}<small>사진 자리</small></span><img alt="" loading="lazy" data-src="${PIC(pic)}" /><i class="xn-num">${i + 1}</i></div>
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
  // 밀어 넘기기 (폰·터치패드 끌기)
  let sx = null;
  const view = $q('.xn-view');
  view.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  view.addEventListener('pointerup', (e) => {
    if (sx == null) return;
    const dx = e.clientX - sx; sx = null;
    if (Math.abs(dx) > 40) go(page + (dx < 0 ? 1 : -1));
  });
  view.addEventListener('pointercancel', () => { sx = null; });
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
  // 보이는 쪽(+다음 쪽) 사진만 그때 불러오기 (노트북 저사양 규칙)
  const cards = el.querySelectorAll('.xn-card');
  for (let i = page * per; i < Math.min(cards.length, (page + 2) * per); i++) {
    const img = cards[i].querySelector('img');
    if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
  }
}

let onGo = () => {}; // 3단계: 바로 가기(트리로 걸어가기 등) — 지금은 닫기만
export function setNewsGo(fn) { onGo = fn; }

export function openNews(startPage = 0) {
  if (!el) build();
  page = startPage;
  el.classList.remove('hidden');
  layout();
}
export function close() { el?.classList.add('hidden'); }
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
