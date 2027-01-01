// 🏓 충전 서브 표시: 손에 든 공 둘레에 차오르는 얇은 원 (docs/dev/serve.md 2장). 보기만
import * as THREE from 'three';
const SEG = 64;
export function createChargeRing(scene) {
  const mk = (r0, r1, color, opacity) => new THREE.Mesh(new THREE.RingGeometry(r0, r1, SEG, 1, Math.PI / 2, Math.PI * 2),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, side: THREE.DoubleSide }));
  const g = new THREE.Group(), back = mk(0.054, 0.066, '#1e182d', 0.5), fill = mk(0.056, 0.064, '#efe0c2', 1);
  back.renderOrder = 10; fill.renderOrder = 11;
  fill.scale.x = -1; // 12시에서 시계 방향으로
  g.add(back, fill); g.visible = false; scene.add(g);
  return {
    // k: 충전 0~1, null = 숨김
    set(k, pos, camera) {
      g.visible = k !== null;
      if (!g.visible) return;
      g.position.set(pos[0], pos[1], pos[2]);
      g.quaternion.copy(camera.quaternion);
      g.scale.setScalar(Math.max(1, camera.position.distanceTo(g.position) / 2.4)); // 멀리 있는 상대 것도 보이게
      fill.geometry.setDrawRange(0, Math.round(SEG * k) * 6);
      fill.material.color.set(k >= 1 ? '#ffd48a' : '#efe0c2');
    },
  };
}
