// 🏠 접속 화면 1안(집)에 쓰는 '내 집 사진' — 집에 들어갈 때·꾸미기를 저장할 때 막 뒤에서 한 장 찍어 이 브라우저에 둠 (서버로 보내지 않음, docs/dev/entry.md 3장)
//  사진 + 깨어나는 순서 그림 = Cache Storage 'smash-entry' · 카메라와 공 자리 = localStorage. 하나라도 없으면 2안(선 그림)
import { QUIET_M } from './state.js';

const KEY = 'smash-entry-home', CACHE = 'smash-entry', VER = 1;
const url = (k) => `/entry-home/${k}`;

export function homePic(nick) {
  try {
    const r = JSON.parse(localStorage.getItem(KEY));
    if (r?.ver !== VER || r.nick !== nick || !('caches' in window)) return null;
    return { msgs: r.msgs, scene: r.scene, pics: { pic: `cache:${url('pic')}`, map: `cache:${url('map')}` } };
  } catch { return null; }
}
const blob = (c, q, t = 'image/webp') => new Promise((r) => c.toBlob(r, t, q));
// shot = homeView.entryShot() → { pic, map (캔버스), scene, msgs }
export async function saveHomePic(nick, shot) {
  if (!shot || !('caches' in window)) return false;
  try {
    let [a, b] = await Promise.all([blob(shot.pic, 0.85), blob(shot.map, 1)]); // 1 = 무손실 (순서 그림이 뭉개지면 안 됨)
    if (a?.type !== 'image/webp' && QUIET_M) [a, b] = await Promise.all([blob(shot.pic, 0.85, 'image/jpeg'), blob(shot.map, 1, 'image/png')]); // 📱 아이폰: webp를 못 만들어서
    else if (a?.type !== 'image/webp') return false; // webp를 못 만드는 PC 브라우저(사파리)는 2안만
    if (!a || !b) return false;
    localStorage.removeItem(KEY); // 다 바꿀 때까지 옛것도 쓰지 않음
    const c = await caches.open(CACHE); await Promise.all([c.put(url('pic'), new Response(a)), c.put(url('map'), new Response(b))]);
    localStorage.setItem(KEY, JSON.stringify({ ver: VER, nick, scene: shot.scene, msgs: shot.msgs }));
    return true;
  } catch (e) { console.warn('[내 집 사진]', e); return false; }
}
