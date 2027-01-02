// ❄️ 큰 소식 창 틀 (docs/dev/xmas.md 9장) — 사진 카드로 넘겨 보는 창. 1탄 = xmas/news.js · 새해 = ui/news3.js
// - PC 한 쪽에 카드 3장 / 폰(좁은 화면) 1장 · 좌우 ◀ ▶ · 아래 점 · 키보드 ←→ · 밀어 넘기기
// cards = [{ ico, t, d, go(바로 가기 글), id, pic, vid?, picW?, vidW?(PC의 큰 첫 쪽에서만 쓰는 가로 사진·영상), over?, big?(주황 큰 단추) }]
// pic이 비면 아이콘 자리 그림만 · pageNames = PC 쪽 이름들(아래 '3 / 8 · 새 놀거리', 폰은 카드 번호로)
// onSee(보이는 카드 번호들) = 쪽이 보일 때마다
// hero = true면 PC 첫 쪽은 1·2번 카드를 나란히 크게 + 3번
import { watchIcons } from '../emojiIcons.js';
import { playUI } from '../audio.js';
import { openLightbox } from './lightbox.js';
import { registerAddon } from './plazaAddons.js';

const atHome = () => document.body.classList.contains('home-on'); // 🏠 내 집·겨울 마을 화면

export function createNewsWin({ id, label, head, cards, hero = false, pageNames = null, onGo, onSee = null }) {
  let el = null, page = 0, per = 3;
  const badge = cards.some((c) => c.pic && !c.vid); // 전부 영상이면 '▶ 움직이는 장면' 표시는 뺌
  const pages = () => Math.ceil(cards.length / per);
  const card = (c, i) => `
        <article class="xn-card">
          <div class="xn-pic"><span class="xn-ph">${c.ico}</span><img alt="" />${c.vid || c.vidW ? '<video muted loop playsinline preload="none"></video>' + (badge ? '<b class="xn-play">▶ 움직이는 장면</b>' : '') : ''}${c.over || ''}<i class="xn-num">${i + 1}</i></div>
          <div class="xn-txt"><b>${c.t}</b><p>${c.d}</p>${c.go ? `<button class="xn-go${c.big ? ' xn-cta' : ''}" type="button" data-go="${c.id}">${c.go} →</button>` : ''}</div>
        </article>`;

  function build() {
    el = document.createElement('div');
    el.id = id;
    el.className = `howto-pop gx xn-pop${hero ? ' xn-hero' : ''} hidden`;
    const list = cards.map(card);
    el.innerHTML = `
  <div class="xn-win" role="dialog" aria-label="${label}">
    <button class="xn-x" type="button" aria-label="닫기">✕</button>
    <header class="xn-head">${head}</header>
    <div class="xn-stage">
      <button class="xn-arr prev" type="button" aria-label="이전">◀</button>
      <div class="xn-view"><div class="xn-track">${hero ? `<div class="xn-first">${list.slice(0, 3).join('')}</div>${list.slice(3).join('')}` : list.join('')}</div></div>
      <button class="xn-arr next" type="button" aria-label="다음">▶</button>
    </div>
    <footer class="xn-foot">
      ${pageNames ? '<span class="xn-sec" aria-live="polite"></span>' : ''}<div class="xn-dots"></div>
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
      if (b) { playUI('click'); close(); try { onGo[b.dataset.go]?.()?.catch?.((err) => console.warn('[news]', err)); } catch (err) { console.warn('[news]', err); } }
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
    view.addEventListener('click', (e) => { // 사진·영상을 누르면 크게
      if (moved) return;
      const pic = e.target.closest('.xn-pic');
      if (!pic) return;
      const i = [...el.querySelectorAll('.xn-pic')].indexOf(pic), m = media(i), src = m.vid || m.pic;
      if (!src) return;
      playUI('click');
      openLightbox({ src, type: m.vid ? 'video' : 'image', alt: cards[i].t, caption: cards[i].t });
    });
    window.addEventListener('keydown', (e) => {
      if (el.classList.contains('hidden')) return;
      if (e.key === 'ArrowRight') go(page + 1);
      else if (e.key === 'ArrowLeft') go(page - 1);
      else if (e.key === 'Escape') close();
      else { if (atHome() && !document.querySelector('#lightbox.open')) e.stopPropagation(); return; } // 🏠 집·마을에서 떴을 때 글쇠가 뒤 화면으로 안 새게
      e.preventDefault(); e.stopPropagation();
    }, true); // 광장 키(←→ 걷기)보다 먼저
    window.addEventListener('resize', () => { if (!el.classList.contains('hidden')) layout(); });
    watchIcons(el);
  }

  // 지금 화면 폭에서 쓸 사진·영상 (큰 첫 쪽은 가로 사진이 있으면 그것)
  function media(i) {
    const c = cards[i], w = hero && per === 3 && i < 3;
    return { pic: (w && c.picW) || c.pic, vid: (w && c.picW ? c.vidW : c.vid) || '' };
  }

  function layout() {
    const n = innerWidth < 760 || (innerHeight < 560 && document.documentElement.classList.contains('quiet-m')) ? 1 : 3; // 📱 눕힌 휴대폰도 한 장씩
    if (n !== per) { page = Math.floor((page * per) / n); per = n; }
    el.style.setProperty('--xn-per', per);
    el.classList.toggle('xn-one', per === 1);
    el.classList.toggle('xn-many', pages() > 12); // 점이 너무 많으면 '7 / 24' 글자만
    el.querySelector('.xn-dots').innerHTML = Array.from({ length: pages() }, (_, i) => `<i data-p="${i}"></i>`).join('');
    go(page, true);
  }

  function go(p, quiet = false) {
    p = Math.max(0, Math.min(pages() - 1, p));
    if (p !== page && !quiet) playUI('click');
    page = p;
    el.querySelector('.xn-track').style.transform = `translateX(${-100 * page}%)`;
    el.querySelectorAll('.xn-dots i').forEach((d, i) => d.classList.toggle('on', i === page));
    if (pageNames) el.querySelector('.xn-sec').textContent = `${page + 1} / ${pages()} · ${pageNames[Math.floor((page * per) / 3)]}`;
    el.querySelector('.prev').disabled = page === 0;
    el.querySelector('.next').disabled = page === pages() - 1;
    el.querySelector('.xn-done').classList.toggle('last', page === pages() - 1);
    onSee?.(cards.map((_, i) => i).filter((i) => i >= page * per && i < (page + 1) * per));
    // 보이는 쪽(+다음 쪽) 사진만 그때 불러오기 · 영상은 보이는 쪽에서만 재생 (노트북 저사양 규칙)
    el.querySelectorAll('.xn-card').forEach((c, i) => {
      const vis = i >= page * per && i < (page + 1) * per, m = media(i), img = c.querySelector('img'), v = c.querySelector('video');
      if (i < (page + 2) * per && m.pic && img.getAttribute('src') !== m.pic) { img.classList.remove('on'); img.src = m.pic; }
      if (!v) return;
      if (badge) c.querySelector('.xn-play').hidden = !m.vid;
      if (!m.vid) { v.pause(); v.classList.remove('on'); return; }
      if (!vis) { v.pause(); return; }
      if (v.getAttribute('src') !== m.vid) { v.classList.remove('on'); v.src = m.vid; }
      v.play().catch(() => {});
    });
  }

  const isOpen = () => !!el && !el.classList.contains('hidden');
  function open(startCard = 0) { // 그 카드가 있는 쪽부터
    if (!el) build();
    page = Math.floor((+startCard || 0) / per);
    el.querySelector('.xn-done').textContent = atHome() ? '닫기' : '광장으로 가기';
    el.style.zIndex = atHome() ? 62 : ''; // 집·마을 화면(15) 위
    el.classList.remove('hidden');
    document.body.classList.add('news-cover'); // 창이 떠 있는 동안 광장 3D 쉬기 (main.js 루프, 12/14 약한 노트북)
    layout();
  }
  function close() {
    document.body.classList.remove('news-cover');
    el?.classList.add('hidden');
    el?.querySelectorAll('video').forEach((v) => v.pause());
  }
  registerAddon({ id: `news:${id}`, yieldTo: () => { if (isOpen()) close(); } }); // ⚡ 읽는 중에 매칭되면 닫힘 (떠 있으면 3D가 쉬어 경기가 시작되지 않음)
  return { open, close, isOpen };
}

// 시험용 주소 꼬리표(?xmasnews=1 · ?news3=1): 광장(로비)이 보이고 다른 창이 없을 때 한 번
export function openByUrl(key, open) {
  if (new URLSearchParams(location.search).get(key) !== '1') return;
  const t = setInterval(() => {
    const lobby = document.getElementById('lobby');
    if (!lobby || lobby.classList.contains('hidden') || document.querySelector('.howto-pop:not(.hidden)')) return;
    clearInterval(t);
    setTimeout(() => open(), 600);
  }, 300);
}
