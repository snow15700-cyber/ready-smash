// 🎵 얼음 클럽 노래 켬/끔 (화면 단추가 바꿈, 이 기기에 저장) — 소리 크기 자체는 volume.js(🔊 단추·M키)
const KEY = 'pp-club-music';
let on = true; try { on = localStorage.getItem(KEY) !== '0'; } catch { /* 저장 안 됨 */ }
export const clubSong = () => on;
export function toggleClubSong() { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장 안 됨 */ } return on; }
