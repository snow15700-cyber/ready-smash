// 🎄 광장 중앙 크리스마스 트리 — 소원 달기 · 보기 · 공감 (docs/dev/xmas.md 2단계)
// SEASON_XMAS=false면 아무것도 등록하지 않고 DOM·네트워크 부하 0.
import { SEASON_XMAS } from './flag.js';
import { isCarolOn, toggleCarol } from './carol.js';
import { account, xmasWishLike, xmasWishSave, xmasWishesList } from '../account.js';
import { playUI } from '../audio.js';
import { FOUNTAIN } from '../campusLayout.js';
import { watchIcons } from '../emojiIcons.js';
import { hud } from '../ui/hud.js';
import { registerAddon, plazaApi } from '../ui/plazaAddons.js';
import { logNews } from '../ui/plazaLog.js';
import { playWishCut, stopWishCut, tickWishCut, wishCutCam, wishCutPlaying } from './wishCut.js';
import { IS_MOBILE, esc, world } from '../ui/state.js';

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
let loaded = false;
let loading = false;
let lastRefresh = 0;
let modal = null;
let isOpen = false;
let tab = 'browse'; // 'browse' | 'write'
let sortBy = 'recent'; // 'recent' | 'likes'
let formOrn = 'ball';
let formText = '';
let formAnon = false;
let saving = false;
let lastDir = [0, 1]; // 트리 → 나 방향 (창을 열 때 자리)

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
      loaded = true;
      lastRefresh = performance.now();
      if (mine && !formText) {
        formOrn = ORN_MAP[mine.ornament] ? mine.ornament : 'ball';
        formText = mine.text || '';
        formAnon = !!mine.anonymous;
      }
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

function openModal(dir = [0, 1]) {
  ensureModal();
  isOpen = true;
  tab = 'browse';
  lastDir = dir;
  if (mine) {
    formOrn = ORN_MAP[mine.ornament] ? mine.ornament : 'ball';
    formText = mine.text || '';
    formAnon = !!mine.anonymous;
  } else {
    formOrn = 'ball';
    formText = '';
    formAnon = false;
  }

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
  const writeLabel = mine ? '✍️ 내 소원 수정' : '✍️ 내 소원 달기';

  let body = '';
  if (tab === 'browse') {
    const list = sortedWishes();
    const sortBar = `
      <div class="xw-bar">
        <span class="xw-hint">트리에 달린 오너먼트 하나하나가 모두의 소원이에요</span>
        <div class="xw-sort">
          <button type="button" data-sort="recent" class="${sortBy === 'recent' ? 'on' : ''}">최신순</button>
          <button type="button" data-sort="likes" class="${sortBy === 'likes' ? 'on' : ''}">공감순</button>
        </div>
      </div>`;
    if (!list.length) {
      body = sortBar + `
        <div class="xw-empty">
          <div class="xw-empty-ico">🎄</div>
          <p>아직 트리에 달린 소원이 없어요.<br>첫 번째 오너먼트의 주인공이 되어 보세요!</p>
          <button type="button" class="xw-primary" data-go="write">✍️ 첫 소원 달기</button>
        </div>`;
    } else {
      body = sortBar + `<div class="xw-list">${list.map((w) => {
        const o = ORN_MAP[w.ornament] || ORNAMENTS[0];
        return `
          <div class="xw-item${w.is_mine ? ' mine' : ''}" data-orn="${esc(o.id)}">
            <div class="xw-item-top">
              <span class="xw-orn"><span data-emoji>${o.icon}</span> ${esc(o.label)}</span>
              <span class="xw-who">${esc(w.nick)}${w.is_mine ? ' <em>내 소원</em>' : ''}</span>
            </div>
            <div class="xw-text">${esc(w.text)}</div>
            <div class="xw-item-foot">
              <button type="button" class="xw-like${w.liked ? ' on' : ''}" data-like="${esc(w.id)}">
                <span data-emoji>${w.liked ? '❤️' : '🤍'}</span> <b>${w.likes || 0}</b>
              </button>
            </div>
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
    } else {
      const len = formText.length;
      body = `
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
          <label class="xw-anon">
            <input type="checkbox" id="xw-anon"${formAnon ? ' checked' : ''}>
            <span>익명으로 달기 <small>(이름 대신 '익명의 산타'로 표시)</small></span>
          </label>
          <button type="submit" class="xw-primary xw-submit"${saving ? ' disabled' : ''}>
            ${saving ? '다는 중…' : (mine ? '소원 수정하기' : '트리에 소원 달기')}
          </button>
          <div class="xw-note">✨ 1인 1개의 소원을 달 수 있고, 언제든 다시 수정할 수 있어요.</div>
        </form>`;
    }
  }

  const carolOn = isCarolOn();
  card.innerHTML = `
    <div class="xw-head">
      <div class="xw-title"><span data-emoji>🎄</span> 광장 크리스마스 트리 <span class="xw-badge">소원 ${count}개</span></div>
      <div class="xw-head-acts">
        <button type="button" class="xw-carol${carolOn ? ' on' : ''}" title="트리 주변 캐럴 오르골 켜기/끄기"><span data-emoji>${carolOn ? '🎵' : '🔇'}</span> 오르골 ${carolOn ? 'ON' : 'OFF'}</button>
        <button type="button" class="xw-close" aria-label="닫기" data-emoji>✕</button>
      </div>
    </div>
    <div class="xw-tabs">
      <button type="button" data-tab="browse" class="${tab === 'browse' ? 'on' : ''}">✨ 소원 구경하기</button>
      <button type="button" data-tab="write" class="${tab === 'write' ? 'on' : ''}">${writeLabel}</button>
    </div>
    <div class="xw-body">${body}</div>`;

  // 이벤트 연결
  card.querySelector('.xw-carol')?.addEventListener('click', () => { playUI('click'); toggleCarol(); render(); });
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
  card.querySelectorAll('[data-sort]').forEach((b) => b.addEventListener('click', () => {
    playUI('click');
    sortBy = b.dataset.sort;
    render();
  }));
  card.querySelectorAll('[data-like]').forEach((b) => b.addEventListener('click', () => onLike(b.dataset.like)));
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
  } else if (r.status === 'no_session') {
    hud.toast('🔒 다시 로그인해 주세요', 2200);
  }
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
      const idx = wishes.findIndex((x) => x.id === r.wish.id || x.is_mine);
      if (idx >= 0) wishes[idx] = r.wish;
      else wishes.unshift(r.wish);
      mine = {
        id: r.wish.id,
        ornament: r.wish.ornament,
        text: r.wish.text,
        anonymous: r.wish.anonymous,
        likes: r.wish.likes,
        updated_at: r.wish.updated_at,
      };
      formText = r.wish.text;
      formOrn = r.wish.ornament;
      formAnon = r.wish.anonymous;
      tab = 'browse';
      // 🎬 소원 달기 컷씬 (4초, 누르면 건너뛰기 — wishCut.js): 창을 닫고 오너먼트가 트리로 날아가 붙음
      const tree = world.plaza?.xmasTree;
      const isNew = !!r.is_new;
      syncTree(r.wish.id, { hold: !!tree });
      if (isOpen && tree) {
        isOpen = false;
        modal?.classList.add('hidden');
        const ok = playWishCut({
          tree, wish: r.wish, center: [TREE.x, TREE.z], dir: lastDir,
          onEnd: () => hud.toast(isNew ? '🎄 트리에 내 소원 오너먼트를 달았어요!' : '🎄 내 소원을 수정했어요!', 2600),
        });
        if (!ok) { tree.releasePulse?.(); closeModal(); }
      } else {
        tree?.releasePulse?.();
        playUI(isNew ? 'legend' : 'click');
        hud.toast(isNew ? '🎄 트리에 내 소원 오너먼트를 달았어요!' : '🎄 내 소원을 수정했어요!', 2600);
      }
      if (r.is_new) {
        logNews(`🎄 ${r.wish.nick}님이 트리에 소원을 달았어요!`);
        plazaApi.send?.({ k: 'xwish', nick: r.wish.nick, orn: r.wish.ornament, id: r.wish.id, isNew: true });
      }
    } else if (r.status === 'no_session' || r.status === 'guest') {
      hud.toast('🔒 로그인하면 소원을 달 수 있어요!', 2200);
    } else if (r.status === 'empty') {
      hud.toast('✍️ 소원 내용을 적어 주세요!', 2000);
    } else if (r.status === 'too_long') {
      hud.toast('소원은 60자까지 적을 수 있어요!', 2000);
    } else {
      hud.toast('소원 저장에 실패했어요. 잠시 후 다시 시도해 주세요.', 2400);
    }
  } finally {
    saving = false;
    if (isOpen) render();
  }
}

function onTreeClick() {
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
} : null;
