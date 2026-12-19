// 🚗 집 앞 차고 (home.md 6-4) — 09시에서 가진 차 중 한 대를 세워 둠. 차 id·색은 09시(public/until09/js/01-data.js CAR_DB)와 같게.
import { makeCar } from '../../arena-cars.js';
import { makeSleigh } from '../../arena-sleigh.js';

export const HOME_CARS = [
  { id: 'roadster', name: '기본 로드스터', model: 'roadster', color: 0xd97706 },
  { id: 'suv', name: '튼튼한 SUV', model: 'santafe', color: 0x1d4ed8 },
  { id: 'light', name: '경량 해치백', model: 'pony', color: 0x10b981 },
  { id: 'drift', name: '드리프트 머신', model: 'sonata', color: 0x8b5cf6 },
  { id: 'time', name: '타임 컨트롤러', model: 'grandeur', color: 0x333333 },
  { id: 'sleigh', name: '루돌프 눈썰매', model: 'sleigh', color: 0xc81e1e },
];
export const HOME_CAR = Object.fromEntries(HOME_CARS.map((c) => [c.id, c]));

// 09시 크기 그대로 (길이 3.9~5.4m) — 차고에 넣을 땐 차고 쪽에서 줄임 · parked = 세워 둔 차: 전조등 빛 번짐(스프라이트)·바닥 네온 빛 끔
export function makeHomeCar(id, { parked = false } = {}) {
  const c = HOME_CAR[id] || HOME_CAR.roadster;
  const m = c.model === 'sleigh' ? makeSleigh(c.color) : makeCar(c.model, c.color);
  if (parked) {
    const off = [];
    m.traverse((o) => { if (o.isSprite || (o.isMesh && o.material?.transparent && o.geometry?.type === 'PlaneGeometry')) off.push(o); });
    for (const o of off) o.removeFromParent();
  }
  return m;
}
