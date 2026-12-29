// 🧪 탁구채를 몸 앞에 두는 자세 (docs/dev/gameplay-spin.md 5장, 김제빵 실험실에서 내 캐릭터만, 보기만)
// 평소엔 가슴 앞 가운데 → 내가 민 방향 그대로 쓸어 침. 서브·찬스볼·스매시는 원래 자세(옆에서 크게 휘두르기)로 자연스럽게 돌아간다.
import { PADDLE_OFFSET } from './scene.js';

const ARM = { x: 0.19, y: 0.98, z: 0 }; // scene.js makeCharacter의 어깨 자리
const F = { x: 0.1, y: 1.03, z: 0.08, roll: 0.75, lean: 0.12, off: 0.0 }; // 앞 자세: 어깨 자리 · 채 기울기 · 몸 숙이기 · 공과의 옆 거리
const RATE = 9; // 자세가 바뀌는 빠르기

const mix = (a, b, k) => a + (b - a) * k;

// 공에서 옆으로 얼마나 비켜 서나 (m)
export const stanceOff = (c) => mix(PADDLE_OFFSET.right, F.off, c.stance || 0);

// armPose를 감싼다: base(원래 자세)를 따로 이어 가고, 그 위에 앞 자세를 섞는다
export function stancePose(c, front, dt, remain, base) {
  const arm = c.arm, r = arm.rotation;
  const want = front && !c.smashSwing ? 1 : 0;
  if (!c.stance && !want) { base(); return; } // 원래 자세 그대로
  if (c.stanceBase) { r.y = c.stanceBase.y; r.x = c.stanceBase.x; }
  base();
  c.stanceBase = { y: r.y, x: r.x };
  let s = (c.stance || 0) + (want - (c.stance || 0)) * (1 - Math.exp(-dt * RATE));
  if (c.smashSwing || (!want && s < 0.01)) { resetStance(c); r.y = c.arm.rotation.y; return; } // 스매시는 정확한 자세가 필요해서 바로
  if (want && s > 0.99) s = 1;
  c.stance = s;

  // 민 방향으로 쓸기: 치는 순간 가운데 → 0.12초에 끝까지 → 0.33초에 제자리
  const sw = c.swipe, st = performance.now() / 1000 - c.swingT;
  let q = 0;
  if (c.swingT > 0 && st < 0.45) q = st < 0.12 ? 1 - (1 - st / 0.12) ** 2 : 1 - ((st - 0.12) / 0.33) ** 2 * (3 - (2 * (st - 0.12)) / 0.33);
  const up = !!sw?.up, pw = up ? 0.6 + 0.7 * sw.power : 0;
  const mx = up ? sw.mx : 0, my = up ? sw.my : 0;
  const side = up && sw.spin ? 1 : 0; // 9시·3시 = 옆으로 쓸기, 나머지 = 앞으로 밀기
  const pull = remain < 0.35 && remain > 0 && !q ? Math.min(1, (0.35 - remain) / 0.25) * 0.07 : 0; // 치기 직전 살짝 당김
  const x = F.x + mx * (side ? 0.13 : 0.08) * pw * q;
  const y = F.y + Math.max(0, my) * 0.16 * pw * q;
  const z = F.z + pull - (side ? 0.04 : 0.2) * (up ? pw : 0.35) * q;
  arm.position.set(mix(ARM.x, x, s), mix(ARM.y, y, s), mix(ARM.z, z, s));
  r.y = mix(r.y, -mx * (side ? 0.32 : 0.2) * pw * q, s);
  r.z = F.roll * s * (1 - q) + (side ? -mx * 0.7 : 0.25) * q * s;
  c.body.rotation.y = mix(c.body.rotation.y, -mx * 0.18 * q, s);
  c.body.rotation.x = -F.lean * s;
}

export function resetStance(c) {
  if (!c.stance && !c.stanceBase) return;
  if (c.stanceBase) { c.arm.rotation.y = c.stanceBase.y; c.arm.rotation.x = c.stanceBase.x; }
  c.stance = 0;
  c.stanceBase = null;
  c.arm.position.set(ARM.x, ARM.y, ARM.z);
  c.arm.rotation.z = 0;
  c.body.rotation.x = 0;
}
