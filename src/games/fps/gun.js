// 손에 든 무기 (임시 모양 — 무기 테마는 보류, fps.md 5장). 장난감 블래스터처럼 둥글게, 탁구 주황 줄.
// 반동(fps.md 11장 ②): 쏘면 뒤로 밀리고 앞이 들렸다 스프링처럼 돌아옴. 차지 중에는 총구 앞에 공이 자라나고 무기가 떨림
// 화면 오른쪽 아래에 따로 그린다(벽에 파묻히지 않게 깊이를 지우고 맨 위에)
import * as THREE from 'three';
import { TUNE } from './tune.js';

// 반동 스프링 (끝에서 출렁이지 않고 딱 멈춤 — 정확한 식이라 느린 PC에서도 똑같이). s = { x: 위치, v: 속도 }, w = 빠르기
export function springStep(s, w, dt) {
  const e = Math.exp(-w * dt), c = s.v + w * s.x;
  s.v = (s.v - w * c * dt) * e; s.x = (s.x + c * dt) * e;
}
export function makeGun() {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x2a2050, 1.8));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-1, 2, 1.5); scene.add(key);

  const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
  const holder = new THREE.Group(); scene.add(holder); // 반동·흔들림은 이 그룹을 움직임
  const g = new THREE.Group(); holder.add(g);
  const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  const shell = lam('#e9ecf5'), dark = lam('#3a3d56'), neon = new THREE.MeshBasicMaterial({ color: '#ff8a1f' });
  add(new THREE.CapsuleGeometry(0.045, 0.2, 6, 16), shell, 0, 0, -0.06, Math.PI / 2); // 몸통
  add(new THREE.CylinderGeometry(0.022, 0.026, 0.16, 16), dark, 0, 0.008, -0.24, Math.PI / 2); // 총구
  add(new THREE.TorusGeometry(0.026, 0.008, 8, 20), neon, 0, 0.008, -0.32); // 총구 고리 (빛)
  add(new THREE.BoxGeometry(0.012, 0.016, 0.22), neon, 0.046, 0.012, -0.06); // 옆 줄
  add(new THREE.BoxGeometry(0.012, 0.016, 0.22), neon, -0.046, 0.012, -0.06);
  const grip = add(new THREE.CapsuleGeometry(0.024, 0.07, 4, 10), dark, 0, -0.07, 0.03); grip.rotation.x = 0.35;
  add(new THREE.SphereGeometry(0.03, 16, 12), dark, 0, 0.052, 0.0); // 위 조준 혹
  const glowCore = add(new THREE.SphereGeometry(0.012, 10, 8), neon, 0, 0.068, 0.0);
  g.rotation.y = 0.06; g.scale.setScalar(0.6); // 화면 오른쪽 아래를 너무 가리지 않게

  // 차지 공: 총구 앞에서 차지할수록 커지고 색이 바뀜 (하늘 → 주황 → 분홍)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#bff8ff', transparent: true, opacity: 0.9, depthWrite: false }));
  ball.visible = false; holder.add(ball);

  const REST = new THREE.Vector3(0.15, -0.13, -0.34);
  holder.position.copy(REST);
  let swayX = 0, swayY = 0;
  const kz = { x: 0, v: 0 }, kr = { x: 0, v: 0 }; // 반동 스프링: 뒤로 밀림(z) · 앞 들림(회전)
  const muzzleLocal = new THREE.Vector3(0, 0.008, -0.34);

  return {
    scene, cam,
    // 반동 주기: back = 뒤로 밀리는 거리, tilt = 앞이 들리는 각도 (스프링에 '툭' 속도를 줌 → 최고점 ≈ 값)
    recoil(back, tilt) { const w = TUNE.recoil.spring * Math.E; kz.v += back * w; kr.v += tilt * w; },
    look(dx, dy) { swayX = THREE.MathUtils.clamp(swayX - dx * 0.00025, -0.03, 0.03); swayY = THREE.MathUtils.clamp(swayY + dy * 0.00025, -0.03, 0.03); },
    tick(t, dt, { bob = 0, speed = 0, air = 0, dashK = 0, charge = -1, color = null }) {
      // charge: -1 = 차지 안 함, 0~1 = 차지 정도
      ball.visible = charge >= 0;
      if (charge >= 0) { const r = TUNE.gunBall.min + charge * (TUNE.gunBall.max - TUNE.gunBall.min); ball.scale.setScalar(r * (1 + Math.sin(t * 20) * 0.04)); ball.position.set(0, 0.008 * 0.6, -0.34 * 0.6 - r); if (color) ball.material.color.copy(color); glowCore.scale.setScalar(1 + charge * 1.5); } else glowCore.scale.setScalar(1);
      swayX *= Math.exp(-dt * 8); swayY *= Math.exp(-dt * 8);
      springStep(kz, TUNE.recoil.spring, dt); springStep(kr, TUNE.recoil.spring, dt);
      const ck = charge >= 0 ? charge : 0, jit = TUNE.recoil.hold * ck * ck; // 차지할수록 떨림
      const jx = (Math.random() - 0.5) * jit, jy = (Math.random() - 0.5) * jit;
      const b = Math.sin(bob) * 0.012 * speed, b2 = Math.abs(Math.cos(bob)) * 0.008 * speed;
      holder.position.set(REST.x + b + swayX - (charge >= 0 ? 0.03 : 0) + jx, REST.y - b2 + swayY - air * 0.015 - dashK * 0.03 + jy, REST.z + dashK * 0.04 + kz.x + TUNE.recoil.pull * ck);
      holder.rotation.set(kr.x, swayX * 2, -dashK * 0.25 + b * 0.6);
    },
    // 총구의 화면 위치 → 세계 쪽 총알 줄 시작점을 잡을 때 씀
    muzzleNDC(out) { const v = muzzleLocal.clone(); g.localToWorld(v); v.project(cam); return out.set(v.x, v.y); },
  };
}
