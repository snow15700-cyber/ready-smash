// 📱 휴대폰 꾸미기·랭킹: 판에 안 가린 자리(무대) 한가운데에 캐릭터·건물이 오게 카메라를 맞춘다 (docs/dev/quiet-mobile.md 6장)
//  세로 = 판 위쪽, 눕힘 = 판 왼쪽. PC와 ?hud=old는 null을 돌려줘 예전 카메라 그대로.
import { Vector3 } from 'three';
import { $, QUIET_M, world } from './state.js';
import { curScreen } from './screen.js';

let at = -1, box = null, of = '';
// 무대의 가운데(-1~1)와 크기(화면에 대한 비율). 창 자리는 가끔만 다시 잰다
function stage() {
  const now = performance.now();
  if (now - at < 200 && of === curScreen) return box;
  at = now; of = curScreen;
  const el = $(curScreen)?.querySelector('.panel');
  if (!el || !el.offsetHeight) return (box = null);
  const W = innerWidth, H = innerHeight, side = el.offsetLeft > W * 0.2 && el.offsetHeight > H * 0.9;
  const top = curScreen === 'dress' ? $('btn-dress-back').offsetHeight + 12 : 0; // 위 줄(제목·코인)과 이름표 아래부터
  const foot = side && !$('spot').classList.contains('hidden') ? $('spot').offsetHeight * 0.75 : 0;
  const x1 = side ? el.offsetLeft : W, y1 = side ? H - foot : el.offsetTop;
  return (box = { x: x1 / W - 1, y: 1 - (top + y1) / H, w: x1 / W, h: Math.max(0.12, (y1 - top) / H) });
}
const f = new Vector3(), r = new Vector3(), u = new Vector3(), p = new Vector3(), q = new Vector3();
// PC용 카메라(대상 to를 from에서 봄) → 무대에 맞춘 { pos, look }. max = 뒤로 물러나는 최대 배율
export function toStage(from, to, max = 2.6) {
  if (!QUIET_M) return null;
  const s = stage();
  if (!s) return null;
  const cam = world.camera, half = Math.tan((cam.fov * Math.PI) / 360), asp = innerWidth / innerHeight;
  q.set(...to); p.set(...from);
  f.copy(q).sub(p);
  const k = Math.min(max, Math.max(1, 0.63 / s.h, (0.8 / (s.w * asp)))); // 무대가 낮거나 좁을수록 멀리
  const d = f.length() * k;
  f.normalize(); p.copy(q).addScaledVector(f, -d);
  r.set(-f.z, 0, f.x).normalize(); u.crossVectors(r, f);
  q.addScaledVector(r, -s.x * half * asp * d).addScaledVector(u, -s.y * half * d);
  return { pos: p.toArray(), look: q.toArray() };
}
