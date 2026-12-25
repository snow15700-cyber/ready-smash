// 🙋 승리 포즈 고르기 (docs/dev/emotes.md 4단계, 12/14 사용자 요청 — 대어잡이 📸 기념사진 포즈 고르기와 같게)
// 경기에서 이긴 사람 화면에만: 도열 동안 옷장에서 고른 감정표현 4칸 단추 + 남은 초. 누르면(키보드 1~4도) 그 포즈 → 모두에게 알림.
// 시간이 다 되면 victory.js가 랜덤으로 골라 줌. 매 프레임 game.update가 syncVictoryPick(game)을 부름 (게임이 끝나면 null)
import { PICK, myPick } from '../victory.js';
import { ITEM, swatch } from '../items.js';
import { playUI } from '../audio.js';

let el = null, shown = '', cur = null;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function make() {
  el = document.createElement('div');
  el.id = 'vpick';
  el.className = 'hidden';
  document.body.append(el);
  el.addEventListener('pointerdown', (e) => e.stopPropagation()); // 경기 화면 클릭(스윙)으로 안 가게
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]');
    if (b && cur) { playUI('click'); cur.pickMyPose(b.dataset.k); }
  });
  addEventListener('keydown', (e) => {
    if (!cur || el.classList.contains('hidden') || !/^Digit[1-4]$/.test(e.code)) return;
    const b = el.querySelectorAll('[data-k]')[+e.code.slice(5) - 1];
    if (b) { playUI('click'); cur.pickMyPose(b.dataset.k); }
  });
}

export function syncVictoryPick(game) {
  const p = game ? myPick(game.vic) : null;
  cur = p ? game : null;
  if (!p) { if (el && shown !== '') { el.classList.add('hidden'); shown = ''; } return; }
  if (!el) make();
  const key = p.keys.join(',');
  if (shown !== key) {
    shown = key;
    el.innerHTML = `<p>${document.documentElement.classList.contains('quiet-hud') ? '' : '🏆 '}승리 포즈를 골라요 <i></i></p><div>${p.keys.map((k, i) => {
      const it = ITEM['emote_' + k];
      return `<button type="button" class="g-${it.grade}" data-k="${k}">${swatch(it)}<span>${esc(it.name)}</span><kbd>${i + 1}</kbd></button>`;
    }).join('')}</div>`;
    el.classList.remove('hidden');
  }
  const left = Math.max(0, Math.ceil(PICK - (game.vic.t || 0)));
  const i = el.querySelector('p i');
  if (i && i.textContent !== String(left)) i.textContent = String(left);
}
