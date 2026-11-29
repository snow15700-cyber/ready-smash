// ⭐ FPS 시안의 조정할 수 있는 숫자는 모두 여기 (다른 파일에 숫자를 직접 쓰지 않기).
// 숫자 하나만 바꾸고 저장하면 그대로 반영됨. 단위: 미터(m)·초. 바꾸면 docs/dev/fps.md 10장 표도 같이.
export const TUNE = {
  // ── 움직임 '중간' (사용자 확정 11/28) ──
  run: 7.0, // 달리기 최고 속도 (m/s) — 참고: 발로란트 6.75, 오버워치 5.5
  accel: 70, // 땅에서 빨라지고 멈추는 정도 (m/s²) — 70이면 0.1초에 최고 속도
  airAccel: 18, // 공중에서 방향 바꾸는 힘
  gravity: 20, // 중력 (m/s²) — 나와 허수아비 둘 다
  jump: 6.6, // 점프 처음 속도 (m/s) → 높이 약 1.1m (상자 0.9m를 넘음)
  dashSpeed: 22, // 대시 속도 (m/s)
  dashTime: 0.17, // 대시 시간 (초) → 거리 = 속도 × 시간 ≈ 3.7m
  dashCool: 3.0, // 대시 쿨타임 (초)
  padUp: 13.5, // 점프대 위로 튀는 속도 (m/s) → 높이 약 4.5m
  padFwd: 6, // 점프대가 앞으로 밀어 주는 속도 (m/s)
  eye: 1.62, // 눈 높이 (m)
  radius: 0.35, // 내 몸 반지름 (벽에 부딪히는 크기)
  height: 1.8, // 내 키
  fov: 72, // 세로 시야각 (16:9 화면에서 가로 약 103°)
  fovKick: 8, // 대시·점프대 때 시야가 잠깐 넓어지는 정도 (도) — 0이면 끔
  mouse: 0.0022, // 마우스 1칸에 도는 각도 (감도 1일 때). ⚙️ 감도는 여기에 곱해짐

  // ── 쏘기 (사용자 확정 11/29: 머리·몸 같은 데미지, 기본 샷 + 차지 샷, 둘 다 날아가는 공) ──
  hp: 100, // 체력
  shotGap: 0.25, // 좌클릭 기본 샷 최소 간격 (초) → 최대 1초 4발
  shot: { dmg: 10, speed: 60, size: 0.15 }, // 기본 샷 (= 차지 0초): 데미지 · 공 속도(m/s) · 공 지름(m)
  charge: { time: 10, dmg: 100, speed: 8, size: 1.5 }, // 차지 꽉 참: 걸리는 시간(초) · 데미지 · 속도 · 지름
  chargeCurve: 1, // 차지가 차는 모양: 1 = 고르게, 0.5 = 처음에 빨리 참, 2 = 끝에 몰아서 참
  chargeWalk: 1.5, // 우클릭 누르는 동안 걷기 (m/s)
  chargeJump: false, // 차지 중 점프 허용? (true / false)
  chargeDash: false, // 차지 중 대시 허용? (true / false)
  shotRange: 120, // 공이 날아가는 최대 거리 (m)
  ballGap: 0.4, // 공이 나오는 자리: 공 가장자리가 눈앞 몇 m
  ballGlow: 4.5, // 공 둘레 빛 크기 (공 반지름의 몇 배)
  ballColors: ['#bff8ff', '#ff8a1f', '#ff4fe0'], // 차지 색: 0% → 50% → 100%
  ballStep: 0.1, // 공이 벽을 뚫지 않게 확인하는 간격 (m) — 작을수록 정확하지만 무거움
  gunBall: { min: 0.012, max: 0.062 }, // 차지 중 총구 앞 공 크기 (화면 속 크기)
  chargeRing: 30, // 조준점 둘레 차지 원 반지름 (화면 px)

  // ── 허수아비 ──
  respawn: 3.0, // 쓰러지고 다시 나오기까지 (초)
  shield: 1.5, // 나온 직후 무적 (초)
  strafe: { range: 2.6, speed: 1.3 }, // 좌우로 움직이는 허수아비: 폭(m) · 빠르기 (최고 속도 ≈ 폭 × 빠르기)
  dummyDash: { every: 3.2, walk: 3.2 }, // 가끔 대시하는 허수아비: 몇 초마다 · 평소 걷기(m/s). 대시 속도·시간은 위 dashSpeed·dashTime
};
export const CHAR_SCALE = 1.32; // 캐릭터 크기 배수 (광장 캐릭터 키 1.33m → 약 1.75m)
// 맞는 범위 = 세운 캡슐 하나 (머리·몸 구별 없음): 반지름 r, 선분 높이 y0 ~ y1 (발 기준 m)
export const HITBOX = { r: 0.3, y0: 0.3, y1: 1.17 * CHAR_SCALE };

// ── 아래는 계산 (숫자는 위에서만 바꾸기) ──
// 차지 정도 k(0~1, 시간 비율) → 공의 데미지·속도·지름
export const shotOf = (k) => {
  const c = Math.pow(Math.min(1, Math.max(0, k)), TUNE.chargeCurve);
  const { shot: a, charge: b } = TUNE;
  return { dmg: Math.round(a.dmg + (b.dmg - a.dmg) * c), speed: a.speed + (b.speed - a.speed) * c, size: a.size + (b.size - a.size) * c };
};
