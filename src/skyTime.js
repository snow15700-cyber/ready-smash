// 🌅 한국 시각·해 뜨고 지는 시각·시간대 이름 (광장 하늘 plazaSky.js와 접속 그림 ui/entrySplash.js가 같이 씀). 하늘 3D 없이 쓰려고 떼어 냄
export const PLACE = { name: '대구', lat: 35.8714, lon: 128.6014 };
const KST = 9 * 60; // 한국 시간 = UTC + 9시간 (분)
const Q = new URLSearchParams(location.search);

// ───── 해 뜨고 지는 시각 (NOAA 간단식, 분 단위 한국 시간) ─────
export function sunTimes(date, lat = PLACE.lat, lon = PLACE.lon) {
  const rad = Math.PI / 180;
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const doy = Math.floor((date.getTime() + KST * 60e3 - start) / 864e5);
  const g = ((2 * Math.PI) / 365) * (doy - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl)) / rad;
  const noon = 720 - 4 * lon - eqt + KST;
  return { rise: noon - 4 * ha, set: noon + 4 * ha, noon };
}
// 지금 한국 시각 (자정부터 분). ?clock=HH:MM 이면 그 시각
export function kstMinutes(now = new Date()) {
  const c = Q.get('clock');
  if (c && /^\d{1,2}:\d{2}$/.test(c)) { const [h, m] = c.split(':').map(Number); return h * 60 + m; }
  return ((now.getUTCHours() * 60 + now.getUTCMinutes() + now.getUTCSeconds() / 60 + KST) % 1440 + 1440) % 1440;
}
// 시간대 이름 (화면 표시용)
export function phaseAt(m) {
  const { rise, set, noon } = sunTimes(new Date());
  if (m < rise - 30 || m >= set + 75) return 'night';
  if (m < rise + 150) return 'morning';
  if (m < noon + 90) return 'noon';
  if (m < set - 60) return 'afternoon';
  if (m < set + 20) return 'sunset';
  return 'evening';
}
