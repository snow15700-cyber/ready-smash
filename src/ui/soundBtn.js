// 🔊 소리 단추 (class "snd-btn"): 누를 때마다 보통 → 작게 → 끄기. 광장 왼쪽 위 알약 · 경기 화면 '나가기' 옆 · 낚시 위 버튼 줄. 키보드 M도 같음.
// 단추가 나중에 생겨도(낚시 화면) 되게 문서 전체에서 받는다.
import { VOL_LEVELS, onVolume, setVolLevel, volLevel } from '../volume.js';
import { initAudio, playUI } from '../audio.js';
import { emoIc } from '../emojiIcons.js';

function paint() { // 단추 안 = 선 아이콘 (design.md 1장 '아이콘')
  const L = VOL_LEVELS[volLevel()];
  for (const b of document.querySelectorAll('.snd-btn')) {
    b.innerHTML = emoIc(L.icon) || L.icon; b.title = `${L.label} (눌러서 바꾸기 · M)`; b.setAttribute('aria-label', L.label); b.classList.toggle('off', L.k === 0);
  }
}
function next() {
  initAudio();
  setVolLevel(volLevel() + 1);
  playUI('click'); // 바뀐 크기로 '톡' (끄기면 안 들림)
}
const isBtn = (e) => e.target.closest?.('.snd-btn');
addEventListener('pointerdown', (e) => { if (isBtn(e)) e.stopPropagation(); }, true); // 광장 걷기·스윙으로 안 넘어가게
addEventListener('click', (e) => { const b = isBtn(e); if (!b) return; e.stopPropagation(); next(); b.blur(); }, true);
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !['m', 'M', 'ㅡ'].includes(e.key)) return;
  if (e.target.closest?.('input, textarea, [contenteditable]')) return;
  next();
});
onVolume(paint);
export const paintSoundBtns = paint; // 단추를 새로 만든 화면이 부름
