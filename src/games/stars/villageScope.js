// 🔭 겨울 마을 전망대 망원경 → 소원 하늘 (docs/dev/stars.md 3장). 모형은 village/spots.js '전망대'에 있던 그대로(돌리지 않기), 여기는 누르는 칸·서는 곳만
import { walkY } from '../village/map.js';

const X = 3.6, Z = -117.6;
export const SCOPE = { x: X, z: Z, front: [X - 0.05, Z - 1.5] }; // 눈을 대는 쪽(뒤)에 섬
export const scopeNear = (x, z) => Math.hypot(SCOPE.front[0] - x, SCOPE.front[1] - z) < 1.1;
export const scopePin = () => [X, walkY(...SCOPE.front) + 1.5, Z];
export const scopeBox = { x: X, z: Z, rot: 0, x0: -0.5, x1: 0.5, z0: -0.7, z1: 0.8, h: 1.9, scope: true };
