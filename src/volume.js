// 소리 크기 3단계 (🔊 보통 · 🔉 작게 · 🔇 끄기) — 이 기기에 저장. 탁구 소리(audio.js)와 낚시 소리(games/fishing/sound.js) 둘 다 이 값을 곱한다.
// 화면 단추는 ui/soundBtn.js
export const VOL_LEVELS = [
  { k: 1, icon: '🔊', label: '소리 보통' },
  { k: 0.35, icon: '🔉', label: '소리 작게' },
  { k: 0, icon: '🔇', label: '소리 끔' },
];
const KEY = 'pp-volume';
let lv = 0;
try { const v = +localStorage.getItem(KEY); if (v >= 0 && v < VOL_LEVELS.length) lv = v | 0; } catch { /* 저장 안 됨 */ }

const subs = new Set();
export const volLevel = () => lv;
export const volume = () => VOL_LEVELS[lv].k;
export function onVolume(fn) { subs.add(fn); fn(volume()); }
export function setVolLevel(i) {
  lv = ((i % VOL_LEVELS.length) + VOL_LEVELS.length) % VOL_LEVELS.length;
  try { localStorage.setItem(KEY, String(lv)); } catch { /* 저장 안 됨 */ }
  for (const fn of subs) fn(volume());
}
