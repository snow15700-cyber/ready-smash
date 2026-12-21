// 🔍 공용 라이트박스 (앨범 사진 · 겨울 소식 사진/영상 확대 보기)
// Esc(캡처 단계)로 아래 창을 닫지 않고 라이트박스만 먼저 닫음.
let el = null;

const css = `
#lightbox { position: fixed; inset: 0; z-index: 9500; display: flex; align-items: center; justify-content: center;
  padding: max(20px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) max(20px, env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left));
  background: rgba(8,12,26,.88); opacity: 0; visibility: hidden; pointer-events: none;
  transition: opacity .2s var(--ease-out, ease-out), visibility .2s; }
#lightbox.open { opacity: 1; visibility: visible; pointer-events: auto; }
#lightbox .lb-stage { position: relative; max-width: min(94vw, 1280px); max-height: 90vh; max-height: 90dvh; display: flex; flex-direction: column; align-items: center; gap: 10px;
  transform: scale(.94); transition: transform .24s var(--ease-out, ease-out); }
#lightbox.open .lb-stage { transform: none; }
#lightbox img, #lightbox video { display: block; max-width: 100%; max-height: 82vh; max-height: 82dvh; border-radius: 14px; background: #000;
  box-shadow: var(--shadow-pop, 0 18px 44px rgba(0,0,0,.45)); object-fit: contain; }
#lightbox .lb-cap { margin: 0; font: 600 13px var(--font-ui, system-ui); color: rgba(255,255,255,.85); text-align: center; }
#lightbox .lb-cap:empty { display: none; }
#lightbox .lb-x { position: fixed; top: max(16px, env(safe-area-inset-top)); right: max(16px, env(safe-area-inset-right));
  width: 42px; height: 42px; padding: 0; border-radius: 50%; border: 1px solid rgba(255,255,255,.32);
  background: rgba(28,38,66,.86); color: #fff; font: 700 18px/1 var(--font-ui, system-ui); cursor: pointer; box-shadow: none; }
#lightbox .lb-x:hover { background: rgba(255,255,255,.22); transform: none; }
@media (prefers-reduced-motion: reduce) { #lightbox, #lightbox .lb-stage { transition: none !important; transform: none !important; } }
`;

function ensure() {
  if (el) return el;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  el = document.createElement('div');
  el.id = 'lightbox';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', '확대 보기');
  el.innerHTML = '<button type="button" class="lb-x" aria-label="닫기">✕</button><div class="lb-stage"><div class="lb-media"></div><p class="lb-cap"></p></div>';
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('.lb-x')) closeLightbox();
  });
  addEventListener('keydown', (e) => {
    if (!el.classList.contains('open')) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      closeLightbox();
    }
  }, true);
  return el;
}

export function openLightbox({ src, type = 'image', alt = '', caption = '' } = {}) {
  if (!src) return;
  const box = ensure();
  const media = box.querySelector('.lb-media');
  media.innerHTML = '';
  if (type === 'video') {
    const v = document.createElement('video');
    v.src = src;
    v.controls = true;
    v.autoplay = true;
    v.loop = true;
    v.playsInline = true;
    media.appendChild(v);
  } else {
    const img = document.createElement('img');
    img.src = src;
    img.alt = alt;
    media.appendChild(img);
  }
  box.querySelector('.lb-cap').textContent = caption;
  box.classList.add('open');
}

export function closeLightbox() {
  if (!el || !el.classList.contains('open')) return;
  el.classList.remove('open');
  el.querySelectorAll('video').forEach((v) => v.pause());
  setTimeout(() => { if (!el.classList.contains('open')) el.querySelector('.lb-media').innerHTML = ''; }, 220);
}

export const lightboxOpen = () => !!el?.classList.contains('open');
