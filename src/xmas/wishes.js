// 🎄 광장 중앙 크리스마스 트리 — 소원 달기 · 보기 · 공감 (docs/dev/xmas.md 2단계)
// SEASON_XMAS=false면 아무것도 등록하지 않고 DOM·네트워크 부하 0.
import { SEASON_XMAS } from './flag.js';
import { XMAS_GIFTS, giftName, giftKind } from './rewards.js';
import { account, xmasWishLike, xmasWishPhoto, xmasWishPhotoAdd, xmasWishReport, xmasWishSave, xmasWishesList } from '../account.js';
import { listShots } from '../ui/photoAlbum.js';
import { playUI } from '../audio.js';
import { FOUNTAIN } from '../campusLayout.js';
import { watchIcons } from '../emojiIcons.js';
import { hud } from '../ui/hud.js';
import { registerAddon, plazaApi } from '../ui/plazaAddons.js';
import { logNews } from '../ui/plazaLog.js';
import { playWishCut, stopWishCut, tickWishCut, wishCutCam, wishCutPlaying } from './wishCut.js';
import { renderMe } from '../ui/login.js';
import { IS_MOBILE, esc, world } from '../ui/state.js';
import { createWishMap } from './wishMap.js';

const ORNAMENTS = [
  { id: 'ball', icon: '🔴', label: '빨간 방울' },
  { id: 'star', icon: '⭐', label: '황금 별' },
  { id: 'cane', icon: '🍬', label: '지팡이' },
  { id: 'gift', icon: '🎁', label: '미니 선물' },
];
const ORN_MAP = Object.fromEntries(ORNAMENTS.map((o) => [o.id, o]));
const TREE = { x: FOUNTAIN[0], z: FOUNTAIN[1], stand: 4.45 };

let wishes = [];
let mine = null;
// 103: 한 사람 여러 개 (고치기 없음, 운영자만) — 오늘 단 개수·하루 최대·다음까지 기다릴 때·숨겨진 내 소원 수·내 소원 수
let my = { today: 0, max: 5, waitUntil: 0, hidden: 0, count: 0 };
const WISH_GAP = 30; // 초 — 서버(supabase/103)와 같게
let loaded = false;
let loading = false;
let lastRefresh = 0;
let modal = null;
let isOpen = false;
let tab = 'browse'; // 'browse' | 'write' (12/13: 🎁 오늘의 선물은 화면 위 버튼 + 따로 창 — advent.js)
let sortBy = 'recent'; // 'recent' | 'likes'
// 🌌 소원 구경 = 밤하늘 은하수(옛 이름 마인드맵)(12/13 사용자 확정 A ✨ 별자리) · '☰ 목록으로 보기'로 예전 목록
let view = (() => { try { return localStorage.getItem('smash-wish-view') === 'list' ? 'list' : 'map'; } catch { return 'map'; } })();
let stage = null; // 캔버스·버튼·카드가 든 덩어리 (다시 그려도 그대로 두고 옮겨 붙임 → 그물 자리 유지)
let wmap = null;
let mapKey = '';
let pickId = null; // 은하수에서 누른 소원
let freshId = null; // 방금 단 소원 (은하수에서 반짝 + 거기로)
let mineIdx = 0;
let formOrn = 'ball';
let formText = '';
let formAnon = false;
// 📷 109: 소원에 붙일 앨범 사진 (선택) — 앨범은 이 기기 브라우저에만 있고, 소원에 붙인 사진만 서버로 (480px 안으로 줄여서)
let formPhoto = null; // { id, url, blob }
let photoPick = false; // 앨범 고르는 칸 열림
let albumShots = null; // [{ id, url, blob }] (창을 열 때 한 번 불러옴)
const shotUrls = new Map(); // 앨범 사진 id → objectURL
const photoCache = new Map(); // 소원 id → Promise<data URL | null>
let bigPhoto = null; // 크게 보는 사진 data URL
let saving = false;
let lastDir = [0, 1]; // 트리 → 나 방향 (창을 열 때 자리)
let ended = false; // 90: 크리스마스 끝난 뒤(xmas_end 다음 날) — 보기·신고만, 달기·공감 X
let askRep = null; // 🚩 지금 '신고할까요?'를 묻고 있는 소원 id
let reporting = false;
const REP_MSG = {
  ok: '🚩 신고했어요. 여러 명이 신고하면 이 소원은 숨겨져요',
  hidden: '🚩 신고했어요. 신고가 많아 이 소원은 이제 숨겨져요',
  already: '이미 신고한 소원이에요',
  own: '내 소원은 신고할 수 없어요',
  not_found: '이미 지워진 소원이에요',
  no_session: '🔒 로그인이 풀렸어요. 다시 로그인한 뒤 신고해 주세요',
  guest: '🔒 신고는 로그인한 사람만 할 수 있어요',
};
const ENDED_MSG = '🎄 크리스마스가 끝나서 소원 달기·공감은 닫혔어요. 구경은 계속할 수 있어요';

function syncTree(highlightId = null, opts) {
  world.plaza?.xmasTree?.setWishes(wishes, highlightId, opts);
}

async function loadWishes(highlightId = null) {
  if (loading) return;
  loading = true;
  try {
    const r = await xmasWishesList();
    if (r) {
      wishes = Array.isArray(r.wishes) ? r.wishes : [];
      mine = r.mine || null;
      ended = !!r.ended;
      loaded = true;
      lastRefresh = performance.now();
      my = {
        today: r.my_today ?? (mine ? 1 : 0),
        max: r.my_max || 5,
        waitUntil: r.my_wait ? Date.now() + r.my_wait * 1000 : my.waitUntil,
        hidden: r.my_hidden ?? (mine?.hidden ? 1 : 0),
        count: r.my_count ?? (mine ? 1 : 0),
      };
      syncTree(highlightId);
      if (isOpen) render();
    }
  } finally {
    loading = false;
  }
}

function ensureModal() {
  if (modal) return modal;
  modal = document.createElement('div');
  modal.id = 'xmas-wish-pop';
  modal.className = 'xw-backdrop hidden';
  modal.innerHTML = `<div class="xw-card" role="dialog" aria-label="크리스마스 트리 소원"></div>`;
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  document.body.appendChild(modal);
  watchIcons(modal);
  return modal;
}

function openModal(dir = [0, 1], startTab = 'browse') {
  ensureModal();
  isOpen = true;
  tab = startTab;
  lastDir = dir;
  askRep = null;
  albumShots = null; // 📷 앨범은 열 때마다 새로 (그 사이 찍은 사진)
  photoPick = false;
  bigPhoto = null;
  // 103: 쓰기 칸은 늘 새 소원 (쓰다 만 글·고른 오너먼트는 그대로 둠)

  // 트리가 왼쪽에 멋지게 보이고 오른쪽에 소원 유리 창이 뜨도록 카메라 포커스
  const ux = dir[0], uz = dir[1];
  const rx = -uz, rz = ux; // 화면 오른쪽 방향
  const shift = IS_MOBILE ? 0 : 2.8;
  plazaApi.view?.setInput(false);
  plazaApi.view?.setFocus({
    pos: [TREE.x + ux * 14.5, 5.6, TREE.z + uz * 14.5],
    look: [TREE.x + rx * shift, 5.4, TREE.z + rz * shift],
    rate: 4.5,
    dur: 0.45,
  });

  modal.classList.remove('hidden');
  render();
  loadWishes();
}

function closeModal() {
  if (!isOpen) return;
  isOpen = false;
  modal?.classList.add('hidden');
  wmap?.stop();
  plazaApi.view?.setFocus(null);
  plazaApi.view?.setInput(true);
}

function sortedWishes() {
  const arr = [...wishes];
  if (sortBy === 'likes') {
    arr.sort((a, b) => (b.likes || 0) - (a.likes || 0) || String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  } else {
    arr.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  }
  return arr;
}

function render() {
  if (!modal) return;
  const card = modal.querySelector('.xw-card');
  const count = wishes.length;
  const writeLabel = ended ? '✍️ 소원 (끝남)' : '✍️ 소원 달기';

  // 91: 내 소원이 신고로 숨겨졌을 때 (고쳐도 계속 숨김 — 잘못 숨겨졌으면 운영자가 되살림)
  const hiddenNote = my.hidden ? `
    <div class="xw-hidden-note"><span data-emoji>🙈</span> 내 소원 ${my.hidden}개가 신고가 많아 지금 다른 사람에게 안 보여요.
      잘못 숨겨졌다면 <a href="/contact.html" target="_blank" rel="noopener">운영자에게 문의</a>해 주세요.</div>` : '';
  const endedNote = ended ? `<div class="xw-hidden-note"><span data-emoji>🎄</span> 크리스마스가 끝나서 소원 달기·공감은 닫혔어요. 구경은 계속할 수 있어요.</div>` : '';
  let body = '';
  if (tab === 'browse') {
    const list = sortedWishes();
    const sortBar = `
      <div class="xw-bar">
        <span class="xw-hint">트리에 달린 오너먼트 하나하나가 모두의 소원이에요</span>
        <div class="xw-sort">
          <button type="button" data-view="map" title="밤하늘 은하수로 보기">🌌 은하수</button>
          <button type="button" data-sort="recent" class="${sortBy === 'recent' ? 'on' : ''}">최신순</button>
          <button type="button" data-sort="likes" class="${sortBy === 'likes' ? 'on' : ''}">공감순</button>
        </div>
      </div>`;
    if (list.length && view === 'map') {
      body = endedNote + hiddenNote + '<div class="xw-stage-slot"></div>';
    } else if (!list.length) {
      body = endedNote + hiddenNote + sortBar + `
        <div class="xw-empty">
          <div class="xw-empty-ico">🎄</div>
          <p>아직 트리에 달린 소원이 없어요.<br>첫 번째 오너먼트의 주인공이 되어 보세요!</p>
          ${ended ? '' : '<button type="button" class="xw-primary" data-go="write">✍️ 첫 소원 달기</button>'}
        </div>`;
    } else {
      body = endedNote + hiddenNote + sortBar + `<div class="xw-list">${list.map((w) => {
        const o = ORN_MAP[w.ornament] || ORNAMENTS[0];
        // 🚩 신고: 로그인 + 남의 소원만. 누르면 그 자리에서 한 번 더 묻기
        const canRep = account.loggedIn && !w.is_mine;
        const repBtn = !canRep ? '<span></span>'
          : w.reported ? '<span class="xw-rep done">🚩 신고함</span>'
          : `<button type="button" class="xw-rep" data-rep="${esc(w.id)}" title="나쁜 말이 있으면 알려 주세요">🚩 신고</button>`;
        const foot = askRep === w.id ? `
            <div class="xw-item-foot xw-rep-ask">
              <span class="xw-rep-q">이 소원을 신고할까요? <small>여러 명이 신고하면 숨겨져요 · 누가 신고했는지는 안 알려져요</small></span>
              <span class="xw-rep-acts">
                <button type="button" class="xw-rep-yes" data-repyes="${esc(w.id)}"${reporting ? ' disabled' : ''}>${reporting ? '보내는 중…' : '🚩 신고하기'}</button>
                <button type="button" class="xw-rep-no" data-repno>취소</button>
              </span>
            </div>` : `
            <div class="xw-item-foot">
              ${repBtn}
              <button type="button" class="xw-like${w.liked ? ' on' : ''}" data-like="${esc(w.id)}">
                <span data-emoji>${w.liked ? '❤️' : '🤍'}</span> <b>${w.likes || 0}</b>
              </button>
            </div>`;
        return `
          <div class="xw-item${w.is_mine ? ' mine' : ''}" data-orn="${esc(o.id)}">
            <div class="xw-item-top">
              <span class="xw-orn"><span data-emoji>${o.icon}</span> ${esc(o.label)}</span>
              <span class="xw-who">${esc(w.nick)}${w.is_mine ? ' <em>내 소원</em>' : ''}</span>
            </div>
            <div class="xw-text">${esc(w.text)}</div>${w.has_photo ? `<div class="xw-wph" data-ph="${esc(w.id)}"></div>` : ''}${foot}
          </div>`;
      }).join('')}</div>`;
    }
  } else {
    if (!account.loggedIn) {
      body = `
        <div class="xw-guest">
          <div class="xw-empty-ico">🔒</div>
          <p><b>로그인</b>하면 광장 트리에 내 소원을 달고<br>친구들 소원에 공감을 누를 수 있어요!</p>
          <button type="button" class="xw-sub" data-go="browse">✨ 소원 구경하러 가기</button>
        </div>`;
    } else if (ended) {
      body = `
        <div class="xw-guest">
          <div class="xw-empty-ico">🎄</div>
          <p>크리스마스가 끝나서 <b>소원 달기</b>는 닫혔어요.<br>트리에 달린 소원은 계속 구경할 수 있어요!</p>
          <button type="button" class="xw-sub" data-go="browse">✨ 소원 구경하러 가기</button>
        </div>`;
    } else {
      const len = formText.length;
      const full = my.today >= my.max;
      const wait = Math.max(0, Math.ceil((my.waitUntil - Date.now()) / 1000));
      if (wait) waitTick();
      body = hiddenNote + `
        <div class="xw-today">오늘 단 소원 <b>${Math.min(my.today, my.max)} / ${my.max}</b>${full ? ' · 내일 또 달 수 있어요' : ''}</div>
        <form class="xw-form" id="xw-form">
          <label class="xw-lbl">1. 트리에 걸 오너먼트 고르기</label>
          <div class="xw-orns">
            ${ORNAMENTS.map((o) => `
              <button type="button" class="xw-orn-btn${formOrn === o.id ? ' on' : ''}" data-pick="${o.id}">
                <i data-emoji>${o.icon}</i><span>${o.label}</span>
              </button>`).join('')}
          </div>
          <label class="xw-lbl" for="xw-input">2. 소원 적기 <small class="xw-cnt">${len} / 60</small></label>
          <textarea id="xw-input" class="xw-input" maxlength="60" rows="3" placeholder="연말 소원이나 친구들에게 전하고 싶은 따뜻한 한마디를 적어 보세요!">${esc(formText)}</textarea>
          <label class="xw-lbl">3. 사진 붙이기 <small>(안 붙여도 돼요 · 📸 사진 앨범에서 1장)</small></label>
          ${photoFormHtml()}
          <label class="xw-anon">
            <input type="checkbox" id="xw-anon"${formAnon ? ' checked' : ''}>
            <span>익명으로 달기 <small>(이름 대신 '익명의 산타'로 표시)</small></span>
          </label>
          <button type="submit" class="xw-primary xw-submit"${saving || full || wait ? ' disabled' : ''}>
            ${saving ? '다는 중…' : full ? `오늘은 ${my.max}개를 다 달았어요` : wait ? `${wait}초 뒤에 또 달 수 있어요` : '트리에 소원 달기'}
          </button>
          <div class="xw-note">✨ 하루 ${my.max}개까지 소원을 달 수 있어요. 단 소원은 고칠 수 없으니 천천히 적어 주세요.${my.count ? '' : `<br>🎁 첫 소원을 달면 <b>${giftName(XMAS_GIFTS.wish)}</b>(${giftKind(XMAS_GIFTS.wish)})을 선물로 드려요!`}</div>
        </form>`;
    }
  }

  card.innerHTML = `
    <div class="xw-head">
      <div class="xw-title"><span data-emoji>🎄</span> 광장 크리스마스 트리 <span class="xw-badge">소원 ${count}개</span></div>
      <button type="button" class="xw-close" aria-label="닫기" data-emoji>✕</button>
    </div>
    <div class="xw-tabs">
      <button type="button" data-tab="browse" class="${tab === 'browse' ? 'on' : ''}">✨ 소원 구경</button>
      <button type="button" data-tab="write" class="${tab === 'write' ? 'on' : ''}">${writeLabel}</button>
    </div>
    <div class="xw-body">${body}</div>${bigPhoto ? `<div class="xw-bigph" data-bigx><img src="${bigPhoto}" alt="소원 사진"><span>누르면 닫혀요</span></div>` : ''}`;
  fillPhotos(card);
  card.querySelector('[data-bigx]')?.addEventListener('click', () => { bigPhoto = null; render(); });
  card.querySelector('[data-ph-open]')?.addEventListener('click', () => { playUI('click'); photoPick = !photoPick; if (photoPick) loadAlbum(); render(); });
  card.querySelector('[data-ph-x]')?.addEventListener('click', () => { playUI('click'); formPhoto = null; render(); });
  card.querySelectorAll('[data-shot]').forEach((b) => b.addEventListener('click', () => {
    playUI('click');
    formPhoto = albumShots?.find((x) => String(x.id) === b.dataset.shot) || null;
    photoPick = false;
    render();
  }));

  // 🌌 은하수 붙이기 (12/13: 창 크기는 탭과 상관없이 늘 '소원 구경' 크기로 같게 — wide 고정, 은하수일 때만 꽉 채움)
  const slot = card.querySelector('.xw-stage-slot');
  card.classList.add('wide');
  card.classList.toggle('map', !!slot);
  if (slot) mountMap(slot); else wmap?.stop();

  // 이벤트 연결
  card.querySelector('.xw-close')?.addEventListener('click', () => { playUI('click'); closeModal(); });
  card.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    playUI('click');
    tab = b.dataset.tab;
    render();
  }));
  card.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
    playUI('click');
    tab = b.dataset.go;
    render();
  }));
  card.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { playUI('click'); setView(b.dataset.view); }));
  card.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => {
    playUI('click');
    sortBy = b.dataset.sort;
    render();
  }));
  card.querySelectorAll('[data-like]').forEach((b) => b.addEventListener('click', () => onLike(b.dataset.like)));
  card.querySelectorAll('[data-rep]').forEach((b) => b.addEventListener('click', () => {
    playUI('click');
    askRep = b.dataset.rep;
    render();
  }));
  card.querySelector('[data-repno]')?.addEventListener('click', () => {
    playUI('click');
    askRep = null;
    render();
  });
  card.querySelector('[data-repyes]')?.addEventListener('click', (e) => onReport(e.currentTarget.dataset.repyes));
  card.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    playUI('click');
    formOrn = b.dataset.pick;
    card.querySelectorAll('[data-pick]').forEach((x) => x.classList.toggle('on', x.dataset.pick === formOrn));
  }));

  const inp = card.querySelector('#xw-input');
  const cnt = card.querySelector('.xw-cnt');
  if (inp) {
    inp.addEventListener('input', () => {
      formText = inp.value;
      if (cnt) cnt.textContent = `${formText.length} / 60`;
    });
  }
  const chk = card.querySelector('#xw-anon');
  if (chk) chk.addEventListener('change', () => { formAnon = chk.checked; });

  const form = card.querySelector('#xw-form');
  if (form) form.addEventListener('submit', onSubmit);
}

function setView(v) {
  view = v === 'list' ? 'list' : 'map';
  try { localStorage.setItem('smash-wish-view', view); } catch { /* 무시 */ }
  askRep = null;
  render();
}

function buildStage() {
  stage = document.createElement('div');
  stage.className = 'xw-stage';
  stage.innerHTML = `
    <canvas class="xw-map"></canvas>
    <div class="xw-mbar">
      <span class="xw-mhint">끌어서 둘러보기 · ${IS_MOBILE ? '두 손가락으로' : '휠로'} 크게 · 점을 누르면 소원</span>
      <span class="xw-mtools">
        <button type="button" data-m="in" aria-label="크게">＋</button>
        <button type="button" data-m="out" aria-label="작게">－</button>
        <button type="button" data-m="home"><span data-emoji>🎄</span> 가운데</button>
        <button type="button" data-m="mine" class="xw-m-mine"><span data-emoji>⭐</span> 내 소원</button>
        <button type="button" data-m="list">☰ 목록으로 보기</button>
      </span>
    </div>
    <div class="xw-mlegend">점이 클수록 공감이 많아요 · <b>금빛 테두리</b> = 내 소원</div>
    <div class="xw-mpick"></div>`;
  stage.addEventListener('pointerdown', (e) => e.stopPropagation());
  stage.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  stage.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => {
    playUI('click');
    const m = b.dataset.m;
    if (m === 'in') wmap.zoom = wmap.zoom * 1.25;
    else if (m === 'out') wmap.zoom = wmap.zoom / 1.25;
    else if (m === 'home') wmap.fit();
    else if (m === 'list') setView('list');
    else if (m === 'mine') {
      const ids = wishes.filter((w) => w.is_mine).map((w) => w.id);
      if (!ids.length) { hud.toast('아직 트리에 단 내 소원이 없어요', 1800); return; }
      pickId = ids[mineIdx++ % ids.length];
      wmap.focus(pickId);
      renderPick();
    }
  }));
  wmap = createWishMap(stage.querySelector('canvas'), {
    style: 'a',
    onPick(w) { pickId = w ? w.id : null; askRep = null; if (w) playUI('click'); renderPick(); },
  });
  watchIcons(stage);
  if (new URLSearchParams(location.search).has('debug')) window.__wm = wmap;
}

function mountMap(slot) {
  if (!stage) buildStage();
  slot.replaceWith(stage);
  const first = !mapKey;
  const key = wishes.map((w) => `${w.id}:${w.likes || 0}`).join(',');
  wmap.start();
  if (key !== mapKey) {
    mapKey = key;
    wmap.setWishes(wishes, { fresh: freshId });
    if (first) { wmap.settle(220); wmap.fit(); }
  }
  if (freshId) { wmap.focus(freshId); freshId = null; }
  stage.querySelector('.xw-m-mine').style.display = wishes.some((w) => w.is_mine) ? '' : 'none';
  renderPick();
}

// 은하수에서 누른 소원 카드 (공감·신고는 목록과 같은 함수)
function renderPick() {
  const box = stage?.querySelector('.xw-mpick');
  if (!box) return;
  const w = pickId && wishes.find((x) => x.id === pickId);
  if (!w) { box.classList.remove('show'); box.innerHTML = ''; return; }
  const o = ORN_MAP[w.ornament] || ORNAMENTS[0];
  const canRep = account.loggedIn && !w.is_mine;
  const foot = askRep === w.id ? `
      <div class="xw-item-foot xw-rep-ask">
        <span class="xw-rep-q">이 소원을 신고할까요? <small>여러 명이 신고하면 숨겨져요 · 누가 신고했는지는 안 알려져요</small></span>
        <span class="xw-rep-acts">
          <button type="button" class="xw-rep-yes" data-repyes="${esc(w.id)}"${reporting ? ' disabled' : ''}>${reporting ? '보내는 중…' : '🚩 신고하기'}</button>
          <button type="button" class="xw-rep-no" data-repno>취소</button>
        </span>
      </div>` : `
      <div class="xw-item-foot">
        ${!canRep ? '<span></span>' : w.reported ? '<span class="xw-rep done">🚩 신고함</span>' : `<button type="button" class="xw-rep" data-rep="${esc(w.id)}">🚩 신고</button>`}
        <button type="button" class="xw-like${w.liked ? ' on' : ''}" data-like="${esc(w.id)}"><span data-emoji>${w.liked ? '❤️' : '🤍'}</span> <b>${w.likes || 0}</b></button>
      </div>`;
  box.innerHTML = `
    <button type="button" class="xw-mpick-x" aria-label="닫기">✕</button>
    <div class="xw-item-top">
      <span class="xw-orn"><span data-emoji>${o.icon}</span> ${esc(o.label)}</span>
      <span class="xw-who">${esc(w.nick)}${w.is_mine ? ' <em>내 소원</em>' : ''}</span>
    </div>
    <div class="xw-text">${esc(w.text)}</div>${w.has_photo ? `<div class="xw-wph" data-ph="${esc(w.id)}"></div>` : ''}${foot}`;
  box.classList.add('show');
  fillPhotos(box);
  box.querySelector('.xw-mpick-x').addEventListener('click', () => { playUI('click'); pickId = null; askRep = null; renderPick(); });
  box.querySelector('[data-like]')?.addEventListener('click', () => onLike(w.id));
  box.querySelector('[data-rep]')?.addEventListener('click', () => { playUI('click'); askRep = w.id; renderPick(); });
  box.querySelector('[data-repno]')?.addEventListener('click', () => { playUI('click'); askRep = null; renderPick(); });
  box.querySelector('[data-repyes]')?.addEventListener('click', () => onReport(w.id));
}

async function onLike(wishId) {
  if (!account.loggedIn) {
    hud.toast('🔒 로그인하면 소원에 공감을 누를 수 있어요!', 2200);
    return;
  }
  playUI('click');
  const r = await xmasWishLike(wishId);
  if (r.status === 'ok') {
    const w = wishes.find((x) => x.id === wishId);
    if (w) {
      w.liked = !!r.liked;
      w.likes = r.likes;
      if (mine && mine.id === wishId) mine.likes = r.likes;
    }
    if (isOpen) render();
    if (r.liked) import('../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});
  } else if (r.status === 'no_session') {
    hud.toast('🔒 다시 로그인해 주세요', 2200);
  } else if (r.status === 'ended') {
    ended = true;
    hud.toast(ENDED_MSG, 2800);
    if (isOpen) render();
  }
}

async function onReport(wishId) {
  if (reporting || !wishId) return;
  reporting = true;
  render();
  let r;
  try {
    r = await xmasWishReport(wishId);
  } finally {
    reporting = false;
  }
  askRep = null;
  const st = r?.status;
  if (st === 'ok' || st === 'already') {
    const i = wishes.findIndex((x) => x.id === wishId);
    if (r.hidden && i >= 0) {
      wishes.splice(i, 1); // 숨겨진 소원은 목록·트리에서 바로 빼기
      syncTree();
    } else if (i >= 0) wishes[i].reported = true;
  } else if (st === 'not_found') {
    wishes = wishes.filter((x) => x.id !== wishId);
    syncTree();
  }
  playUI(st === 'ok' ? 'coin' : 'click');
  hud.toast((st === 'ok' && r.hidden ? REP_MSG.hidden : REP_MSG[st]) || '신고를 보내지 못했어요. 잠시 뒤 다시 해 주세요', 2800);
  if (isOpen) render();
}

async function onSubmit(e) {
  e.preventDefault();
  if (saving) return;
  const cleaned = formText.replace(/[\r\n\t]+/g, ' ').trim();
  if (!cleaned) {
    hud.toast('✍️ 소원 내용을 한 글자 이상 적어 주세요!', 2000);
    return;
  }
  if (cleaned.length > 60) {
    hud.toast('소원은 60자까지 적을 수 있어요!', 2000);
    return;
  }
  saving = true;
  render();
  try {
    const r = await xmasWishSave(cleaned, formOrn, formAnon);
    if (r.status === 'ok' && r.wish) {
      import('../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});
      wishes = wishes.filter((x) => x.id !== r.wish.id);
      wishes.unshift(r.wish);
      my.today = r.today ?? my.today + 1;
      if (r.max) my.max = r.max;
      my.count += 1;
      my.waitUntil = Date.now() + WISH_GAP * 1000;
      mine = {
        hidden: false,
        id: r.wish.id,
        ornament: r.wish.ornament,
        text: r.wish.text,
        anonymous: r.wish.anonymous,
        likes: r.wish.likes,
        updated_at: r.wish.updated_at,
      };
      formText = ''; // 다음 소원은 빈 칸에서 (오너먼트·익명은 그대로)
      if (formPhoto) { uploadPhoto(r.wish, formPhoto.blob); formPhoto = null; }
      freshId = r.wish.id;
      pickId = r.wish.id;
      tab = 'browse';
      const doneToast = () => {
        hud.toast(`🎄 트리에 내 소원 오너먼트를 달았어요! (오늘 ${Math.min(my.today, my.max)}/${my.max})`, 2600);
        // 100: 첫 소원 선물 (이미 가졌으면 대신 코인)
        if (r.reward) {
          const nm = giftName(r.reward);
          setTimeout(() => hud.toast(r.reward_owned
            ? `🎁 ${nm}은 이미 가지고 있어서 대신 ${(r.reward_coins || 0).toLocaleString()}코인을 드렸어요!`
            : `🎁 소원 선물로 ${nm}을 받았어요! 꾸미기 → ${giftKind(r.reward)}에서 바꿀 수 있어요`, 4200), 2700);
          if (r.reward_owned) renderMe();
        }
      };
      // 🎬 소원 달기 컷씬 (4초, 누르면 건너뛰기 — wishCut.js): 창을 닫고 오너먼트가 트리로 날아가 붙음. 알림은 끝난 뒤
      const tree = world.plaza?.xmasTree;
      syncTree(r.wish.id, { hold: !!tree });
      if (isOpen && tree) {
        isOpen = false;
        modal?.classList.add('hidden');
        const ok = playWishCut({ tree, wish: r.wish, center: [TREE.x, TREE.z], dir: lastDir, onEnd: doneToast });
        if (!ok) { tree.releasePulse?.(); closeModal(); }
      } else {
        tree?.releasePulse?.();
        playUI('legend');
        doneToast();
      }
      if (r.is_new) {
        logNews(`🎄 ${r.wish.nick}님이 트리에 소원을 달았어요!`);
        plazaApi.send?.({ k: 'xwish', nick: r.wish.nick, orn: r.wish.ornament, id: r.wish.id, isNew: true });
      }
    } else if (r.status === 'limit') {
      if (r.max) my.max = r.max;
      my.today = Math.max(my.today, r.today ?? my.max);
      hud.toast(`🎄 소원은 하루 ${my.max}개까지 달 수 있어요. 내일 또 달아 주세요!`, 2600);
    } else if (r.status === 'wait') {
      my.waitUntil = Date.now() + (r.wait || WISH_GAP) * 1000;
      hud.toast(`⏳ 방금 소원을 달았어요. ${r.wait || WISH_GAP}초 뒤에 또 달 수 있어요`, 2400);
      waitTick();
    } else if (r.status === 'no_session' || r.status === 'guest') {
      hud.toast('🔒 로그인하면 소원을 달 수 있어요!', 2200);
    } else if (r.status === 'empty') {
      hud.toast('✍️ 소원 내용을 적어 주세요!', 2000);
    } else if (r.status === 'too_long') {
      hud.toast('소원은 60자까지 적을 수 있어요!', 2000);
    } else if (r.status === 'bad_text') {
      hud.toast('🙅 나쁜 말이 들어 있어서 달 수 없어요. 다른 말로 바꿔 주세요', 2800);
    } else if (r.status === 'ended') {
      ended = true;
      tab = 'browse';
      hud.toast(ENDED_MSG, 2800);
    } else {
      hud.toast('소원 저장에 실패했어요. 잠시 후 다시 시도해 주세요.', 2400);
    }
  } finally {
    saving = false;
    if (isOpen) render();
  }
}

// 103: 30초 기다리는 동안 버튼 글자 줄여 가기 (쓰기 탭이 열려 있을 때만 다시 그림)
let waitTimer = 0;
function waitTick() {
  if (waitTimer) return;
  waitTimer = setInterval(() => {
    const left = my.waitUntil - Date.now();
    if (isOpen && tab === 'write' && !saving) {
      const btn = modal?.querySelector('.xw-submit');
      if (btn && my.today < my.max) {
        btn.textContent = left > 0 ? `${Math.ceil(left / 1000)}초 뒤에 또 달 수 있어요` : '트리에 소원 달기';
        btn.disabled = left > 0;
      }
    }
    if (left <= 0) { clearInterval(waitTimer); waitTimer = 0; }
  }, 500);
}

/* ───────── 📷 소원 사진 (109) ───────── */
function photoFormHtml() {
  const sel = formPhoto ? `
    <div class="xw-ph-sel"><img src="${formPhoto.url}" alt="고른 사진">
      <button type="button" class="xw-sub" data-ph-open>🔄 다른 사진</button>
      <button type="button" class="xw-sub" data-ph-x>✕ 빼기</button></div>`
    : `<button type="button" class="xw-sub xw-ph-btn" data-ph-open>${photoPick ? '▲ 닫기' : '📷 앨범에서 고르기'}</button>`;
  let grid = '';
  if (photoPick) {
    if (!albumShots) grid = '<div class="xw-ph-note">앨범 불러오는 중…</div>';
    else if (!albumShots.length) grid = '<div class="xw-ph-note">앨범이 비어 있어요. 광장 아래 📸 <b>사진</b> 버튼으로 먼저 찍어 보세요!</div>';
    else grid = `<div class="xw-ph-grid">${albumShots.map((x) => `<button type="button" class="${formPhoto?.id === x.id ? 'on' : ''}" data-shot="${x.id}"><img src="${x.url}" alt="" loading="lazy"></button>`).join('')}</div>`;
  }
  return `<div class="xw-photo">${sel}${grid}</div>`;
}
async function loadAlbum() {
  const all = await listShots().catch(() => []);
  albumShots = all.map((x) => {
    if (!shotUrls.has(x.id)) shotUrls.set(x.id, URL.createObjectURL(x.blob));
    return { id: x.id, blob: x.blob, url: shotUrls.get(x.id) };
  });
  if (isOpen) render();
}
// 가로·세로 480px 안의 JPEG data URL (16만 자 아래 — 서버 109와 같은 상한)
export async function shrinkPhoto(blob) {
  const img = await createImageBitmap(blob);
  for (const [max, q] of [[480, 0.8], [400, 0.65], [320, 0.55]]) {
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', q);
    if (url.length < 155000) return url;
  }
  return null;
}
async function uploadPhoto(wish, blob) {
  let st = 'bad_photo';
  try {
    const url = await shrinkPhoto(blob);
    if (url) {
      st = (await xmasWishPhotoAdd(wish.id, url)).status;
      if (st === 'ok') {
        photoCache.set(wish.id, Promise.resolve(url));
        const w = wishes.find((x) => x.id === wish.id);
        if (w) w.has_photo = true;
        if (isOpen) render();
      }
    }
  } catch { st = 'error'; }
  if (st !== 'ok') hud.toast('📷 소원은 달았지만 사진은 붙이지 못했어요', 2600);
}
function getPhoto(id) {
  if (!photoCache.has(id)) photoCache.set(id, xmasWishPhoto(id).catch(() => null));
  return photoCache.get(id);
}
function fillPhotos(root) {
  root.querySelectorAll('[data-ph]').forEach((el) => {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    el.innerHTML = '<span class="xw-wph-load">📷 사진 불러오는 중…</span>';
    getPhoto(el.dataset.ph).then((url) => {
      if (!url) { el.remove(); return; }
      el.innerHTML = '';
      const img = new Image();
      img.src = url; img.alt = '소원 사진'; img.title = '누르면 크게 봐요';
      img.addEventListener('click', () => { playUI('click'); bigPhoto = url; render(); });
      el.appendChild(img);
    });
  });
}

export function onTreeClick() { // ❄️ 대단장 창 '트리로 가기'도 이것 (news.js)
  const p = plazaApi.pos();
  const dx = p[0] - TREE.x, dz = p[1] - TREE.z;
  const L = Math.hypot(dx, dz) || 1;
  const u = [dx / L, dz / L];
  const stand = [TREE.x + u[0] * TREE.stand, TREE.z + u[1] * TREE.stand];
  plazaApi.walkNear(stand, () => openModal(u));
}

if (SEASON_XMAS) {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) closeModal();
  });

  registerAddon({
    id: 'xmas_wishes',
    spots: { xmas_tree: onTreeClick },
    msgKind: 'xwish',
    camera: wishCutCam,
    onMsg(m, who) {
      const nick = String(m.nick || who?.nick || '익명의 산타').slice(0, 12);
      if (m.isNew) logNews(`🎄 ${nick}님이 트리에 소원을 달았어요!`);
      if (performance.now() - lastRefresh > 1200 && !wishCutPlaying()) loadWishes(m.id || null);
    },
    frame() {
      tickWishCut();
      if (!loaded && !loading && world.plaza?.xmasTree) loadWishes();
    },
    hidden() {
      stopWishCut();
      if (isOpen) closeModal();
    },
  });
}

export const xmasWishDebug = SEASON_XMAS ? {
  open: () => openModal([0, 1]),
  // 🎬 컷씬만 다시 보기 (내 소원이 있을 때): __smash.xmasWish.cut()
  cut: () => {
    const tree = world.plaza?.xmasTree;
    if (!mine || !tree) return false;
    const w = wishes.find((x) => x.id === mine.id) || mine;
    syncTree(mine.id, { hold: true });
    return playWishCut({ tree, wish: w, center: [TREE.x, TREE.z], dir: lastDir });
  },
  close: closeModal,
  reload: () => loadWishes(),
  get wishes() { return wishes; },
  // 🌌 은하수 시험: 가짜 소원 n개 (내 화면에서만, 서버 X)
  fake(n = 80) {
    const O = ['ball', 'star', 'cane', 'gift'];
    wishes = Array.from({ length: n }, (_, i) => ({ id: 'fake' + i, nick: '친구' + (i % 12), ornament: O[i % (i % 3 ? 2 : 4)], text: '가짜 소원 ' + i + ' — 메리 크리스마스!', likes: (i * 7) % 23 === 0 ? 20 : i % 5, is_mine: i % 31 === 3, liked: false, updated_at: new Date(Date.now() - i * 6e4).toISOString() }));
    syncTree();
    if (isOpen) render();
  },
} : null;
