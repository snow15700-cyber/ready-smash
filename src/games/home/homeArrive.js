// 🚗 ⑤ 도착 장면 (home.md 8단계 언덕 마을, 그림 V-7 · 12/20 사용자: '차 올라오는 장면 만들어줘')
// 내 차가 광장 쪽 길 → 돌다리 → 바닷가 길 → 지그재그 길 → 내 층 길을 달려 와 차고에 쏙 들어감. 카메라는 차 뒤 비스듬히 위(V-7)에서 따라가다
// 차가 서면 평소 집 카메라로 스르르. 누르기·키 = 건너뛰기. 진짜 불빛 0개 · 차 하나만 더 그림.
import * as THREE from 'three';
import { makeHomeCar } from './homeCars.js';

const BRAKE = 10; // 마지막 몇 m에서 천천히 서기
const BLEND = 1.6;
const BACK = 7.5; // 카메라가 차 뒤 몇 m (길 위) // 차가 선 뒤 평소 카메라로 넘어가는 시간(초)

// v = 마을(buildHillVillage 결과, v.arrive 있음) · garageCar = 차고 안 세운 차(자리·방향 기준) → null이면 장면 없음
export function makeArrive(v, garageCar, carId, scene) {
  const A = v.arrive;
  if (!A || !garageCar) return null;
  const R = v.root; R.updateMatrixWorld(true); garageCar.updateMatrixWorld(true);
  const end = R.worldToLocal(garageCar.getWorldPosition(new THREE.Vector3()));
  // 내 층 길 → 오른쪽으로(또는 왼쪽으로) 4분의 1 원을 그리며 차 길로 → 차고 안
  const d = A.dir, r = 3.5, pts = A.pts.map((p) => p.clone());
  const cx = end.x - d * r, cz = A.laneZ - r;
  pts.push(new THREE.Vector3(end.x - d * (r + 4), A.y, A.laneZ));
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); pts.push(new THREE.Vector3(cx + d * r * Math.sin(a), A.y, cz + r * Math.cos(a))); }
  const zIn = cz - 1.5;
  if (zIn > end.z + 3) pts.push(new THREE.Vector3(end.x, A.y, zIn), new THREE.Vector3(end.x, A.y, (zIn + end.z) / 2 + 1));
  pts.push(new THREE.Vector3(end.x, end.y, end.z));
  for (const p of pts) R.localToWorld(p);
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const L = curve.getLength();
  const sp = Math.min(26, Math.max(12, L / 10)); // 빠르기 m/s (긴 길이면 조금 빨리)
  const t1 = (L - BRAKE) / sp, tEnd = t1 + (2 * BRAKE) / sp;

  const car = makeHomeCar(carId, { parked: true });
  car.scale.copy(garageCar.getWorldScale(new THREE.Vector3()));
  scene.add(car);
  garageCar.visible = false;

  const P = new THREE.Vector3(), Tn = new THREE.Vector3();
  const chasePos = new THREE.Vector3(), chaseLook = new THREE.Vector3(), want = new THREE.Vector3(), wantL = new THREE.Vector3();
  let t = 0, init = false, skipped = false, done = false, parked = false;
  const at = (tt) => {
    if (tt <= t1) return sp * tt;
    const k = Math.min(tt - t1, (2 * BRAKE) / sp);
    return L - BRAKE + sp * k - ((sp * sp) / (4 * BRAKE)) * k * k;
  };
  function park() {
    if (parked) return; parked = true;
    garageCar.visible = true; car.removeFromParent();
  }
  return {
    get done() { return done; },
    len: L, curve, // (시험용)
    skip() { if (skipped || done) return; skipped = true; t = Math.max(t, tEnd); },
    // dt → { pos, look, b } (b = 평소 카메라로 넘어간 정도 0~1) · 끝나면 null
    tick(dt, normPos, normLook) {
      if (done) return null;
      t += dt;
      const u = Math.min(1, at(t) / L);
      curve.getPointAt(u, P); curve.getTangentAt(Math.min(0.999, u), Tn);
      if (!parked) { car.position.copy(P); car.lookAt(P.x + Tn.x, P.y + Tn.y * 0.6, P.z + Tn.z); }
      // 카메라: 같은 길 위 7.5m 뒤 · 3.2m 위에서 차 앞 3m를 봄 (길 위에 있으니 집·벽을 뚫지 않음)
      const sb = at(t) - BACK;
      if (sb >= 0) curve.getPointAt(sb / L, want); else want.copy(P).addScaledVector(Tn, -BACK);
      want.y += 3.2;
      wantL.copy(P).addScaledVector(Tn, 3); wantL.y = P.y + 0.5;
      const k = init ? 1 - Math.exp(-dt * 9) : 1; init = true;
      chasePos.lerp(want, k); chaseLook.lerp(wantL, k);
      if (t >= tEnd) park();
      const b0 = skipped ? tEnd : t1 - 0.4, b1 = skipped ? tEnd + 0.7 : tEnd + BLEND;
      const x = Math.min(1, Math.max(0, (t - b0) / (b1 - b0))), b = x * x * (3 - 2 * x);
      if (t >= b1) { done = true; park(); return null; }
      const pos = chasePos.clone().lerp(normPos, b); pos.y += Math.sin(Math.PI * b) * 3.5; // 넘어갈 때 지붕 위로 둥글게
      return { pos, look: chaseLook.clone().lerp(normLook, b), b };
    },
    dispose() { park(); done = true; },
  };
}
