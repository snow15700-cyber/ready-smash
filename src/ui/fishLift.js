// 🎣 다른 사람이 잡은 물고기를 들어 올리는 모습 (docs/dev/fishing/pier.md 3장): 찌 자리에서 물보라와 함께 튀어 올라 → 두 손으로 머리 위에 → 3초쯤 뒤 치움
// 보기만 다름. '잡았다' 메시지(item·cm)만으로 각 PC가 그림 — 크기는 낚시 화면과 같은 규칙(modelScale)
import * as THREE from 'three';
import { makeModel } from '../games/fishing/models.js';
import { seaHeight } from '../games/fishing/world.js';
import { makeWaterSplash } from '../games/fishing/splash.js';
import { CATCH, modelScale, scoreOfCm } from '../games/fishing/rules.js';
import { ITEM, makePaddle } from '../items.js';

const { clamp } = THREE.MathUtils;
const RISE = 0.75, HOLD = 3.2, AWAY = 0.35; // 초: 튀어 오르기 · 들고 있기 · 치우기
const HAND_Y = 1.5; // 손 높이 (머리 바로 위)
const pool = new Map(); // 물고기 id → 쉬는 모형들 (다시 씀)
let fx = null, fxT = 0;

function take(item) {
  const got = pool.get(item)?.pop();
  if (got) return got;
  let m;
  if (CATCH[item]) m = makeModel(item);
  else { m = new THREE.Group(); const p = makePaddle(ITEM[item]); p.position.y = -0.1; m.add(p); } // 전설 탁구채
  m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.keepOp = true; } }); // 낚시 화면에서 사람이 반투명해져도 물고기는 그대로
  m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.visible = true;
  const b = new THREE.Box3().setFromObject(m);
  return { item, m, low: Math.max(b.min.y, -0.36), high: b.max.y, half: Math.min(b.max.x, -b.min.x) }; // low를 막음: 긴 수염·장식 때문에 손에서 붕 뜨지 않게
}

// c = 캐릭터 (낚싯대는 부르는 쪽이 이미 내려놓음), root = 광장 묶음, from = [x, z] 찌 자리
export function startLift(c, root, item, cm, from, now) {
  const o = take(item), fish = CATCH[item]?.kind === 'fish';
  const sc = fish ? clamp(modelScale(scoreOfCm(item, cm || 0)), 0.6, 5) : CATCH[item] ? 1.2 : 2.4;
  const g = new THREE.Group();
  g.position.set(0, HAND_Y, -0.08);
  g.add(o.m);
  c.group.add(g);
  o.m.scale.setScalar(sc);
  const dx = clamp(o.half * sc * 0.55, 0.13, 0.34); // 두 손 사이 (큰 놈은 넓게)
  c.hands.holdIn(g, -dx, 0, 0); c.hands.gripPaddleIn(g, dx, 0, 0);
  if (!fx) fx = makeWaterSplash(root);
  const y = seaHeight(from[0], from[1], now);
  fx.burst(from[0], y, from[1], Math.round(18 + sc * 14), 0.9 + sc * 0.35);
  fxT = 3;
  return { c, g, o, sc, t0: now, from: new THREE.Vector3(from[0], y, from[1]), up: 0.05 - o.low * sc, landed: false,
    tags: c.group.children.filter((s) => s.isSprite).map((s) => [s, s.position.y]) }; // 이름표·말풍선: 물고기를 안 가리게 그 위로 올림
}
const v = new THREE.Vector3();
// 매 프레임. 다 끝났으면 true (부르는 쪽이 endLift)
export function tickLift(L, now) {
  const a = now - L.t0, rise = RISE + L.sc * 0.08, k = clamp(a / rise, 0, 1), e = 1 - (1 - k) ** 3, m = L.o.m;
  const out = clamp((a - rise - HOLD) / AWAY, 0, 1);
  L.c.group.updateMatrixWorld(true);
  L.g.worldToLocal(L.g.parent.parent.localToWorld(v.copy(L.from)));
  m.position.set(v.x * (1 - e), v.y * (1 - e) + L.up * e + Math.sin(k * Math.PI) * (0.8 + L.sc * 0.3), v.z * (1 - e));
  if (k >= 1) m.position.y += Math.abs(Math.sin(a * 7)) * 0.03 * Math.min(2, L.sc) * (1 - out); // 들고 있어도 퍼덕
  // 옆모습이 앞을 보게 (앞을 보는 모형은 캐릭터 앞 −z 쪽으로)
  m.rotation.set(0, m.userData.faceZ ? Math.PI : 0, Math.sin(a * 16) * (0.5 * (1 - k) + 0.05 * (1 - out)));
  m.userData.anim?.(now);
  m.scale.setScalar(L.sc * (1 - out) + 0.001);
  for (const [s, y] of L.tags) s.position.y = y + (HAND_Y - 1.45 + L.up + L.o.high * L.sc) * e * (1 - out);
  if (k >= 1 && !L.landed) { L.landed = true; L.c.cheerT = (L.c.cheerT || 0) + 1; } // 팔 있는 옷(곰·병아리…)은 손 대신 몸으로 '짠!'
  return out >= 1;
}
export function endLift(L) {
  const h = L.c.hands;
  if (h.holding === L.g) h.release();
  if (h.paddleHeld === L.g) h.releasePaddle();
  for (const [s, y] of L.tags) s.position.y = y;
  L.g.remove(L.o.m); L.g.removeFromParent();
  const l = pool.get(L.o.item) || pool.set(L.o.item, []).get(L.o.item);
  if (l.length < 2) l.push(L.o);
}
export function liftFx(dt) { if (fxT > 0) { fxT -= dt; fx.update(dt); } } // 물보라 (튈 때만 일함)
