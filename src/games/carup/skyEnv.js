// 🌤️ 차에 비치는 바깥 풍경 (docs/dev/carup.md 3-2): 실내 스튜디오(RoomEnvironment) 대신 하늘·지평선·눈밭. 시간대마다 한 번 만들어 씀
import * as THREE from 'three';

const SKY = { day: ['#2f6bb0', '#6fa3d2', '#dfe9f1', '#3f4650', '#aeb9c6', '#6f7a88', 14], dusk: ['#3c4a82', '#a182a4', '#ffcf9e', '#4a4358', '#c9c3d6', '#8b86a0', 7], night: ['#070d26', '#182652', '#40568f', '#0d1226', '#5b6b98', '#2c3860', 1.2] };
export function skyEnv(renderer, time = 'day') {
  const [top, mid, low, far, near, foot, sun] = SKY[time] || SKY.day, c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  for (const [k, q] of [[0, top], [0.3, mid], [0.47, low], [0.5, low], [0.535, near], [1, foot]]) gr.addColorStop(k, q); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  g.fillStyle = far; for (let x = 0, i = 0; x < 512; i++) { const w = 14 + ((i * 37) % 34), h = 5 + ((i * 53) % 17); if (i % 3) g.fillRect(x, 130 - h, w, h + 4); x += w; } // 건물·나무 그림자
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping;
  const s = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide })), lamp = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(sun, sun * 0.93, sun * 0.8) }));
  lamp.position.set(-9, 13, 10); s.add(ball, lamp); const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, 0.01); p.dispose(); t.dispose(); for (const o of [ball, lamp]) { o.geometry.dispose(); o.material.dispose(); } return rt.texture;
}
