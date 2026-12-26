// 🏛️ 역사관 1번 방 '09시의 시작' (11/3~11/10) — 시안 (docs/dev/museum.md 5장). 방 12 × 9m, 앞(+z)과 천장은 열어 둠
import * as THREE from 'three';
import { std } from '../../arena-kit.js';
import { box, cyl, litM, MAT } from '../../campusShops.js';
import { canvasTex } from '../../util.js';
import { makeCar } from '../../arena-cars.js';

const UI = "'Pretendard Variable', Pretendard, sans-serif", TITLE = "'Gowun Batang', serif";
const picture = (g, w, h, x, y, z, draw, { ry = 0, frame = 0x6e4a2b, px = 1024 } = {}) => {
  const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.y = ry; g.add(f);
  if (frame !== null) box(f, w + 0.14, h + 0.14, 0.08, std(frame), 0, 0, 0, 0.03);
  const H = Math.round((px * h) / w), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ transparent: frame === null, map: canvasTex(px, H, (c) => draw(c, px, H)) }));
  m.position.z = 0.046; f.add(m); return m;
};
const lines = (c, list, x, y0, align = 'left') => { let y = y0; c.textAlign = align; c.textBaseline = 'alphabetic'; for (const [t, px, col = '#3a2c3f', font = UI, w = 600] of list) { y += px * 1.45; if (t) { c.font = `${w} ${px}px ${font}`; c.fillStyle = col; c.fillText(t, x, y); } } };
// 코스 그림 3장 (그때 단추 색 그대로: 파랑·주황·초록)
const COURSES = [
  ['출근길', '쉬움', ['#1d3f8f', '#5f86c9'], (c) => { c.fillStyle = '#16305f'; for (let i = 0; i < 11; i++) c.fillRect(i * 48 - 8, 150 + ((i * 53) % 90), 42, 400); c.strokeStyle = '#cfe2ff88'; c.lineWidth = 3; for (let i = 0; i < 60; i++) { const x = (i * 97) % 520, y = (i * 61) % 340; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 8, y + 26); c.stroke(); } }],
  ['퇴근길', '중간', ['#b4471c', '#ffc27a'], (c) => { c.fillStyle = '#fff0c4'; c.beginPath(); c.arc(330, 235, 58, 0, 7); c.fill(); c.fillStyle = '#6e2c1a'; for (let i = 0; i < 9; i++) c.fillRect(i * 60 - 14, 215 + ((i * 71) % 80), 50, 300); }],
  ['소풍길', '어려움', ['#57a7d8', '#d8f0dc'], (c) => { c.fillStyle = '#3f8a5a'; c.beginPath(); c.moveTo(0, 330); c.lineTo(130, 160); c.lineTo(250, 300); c.lineTo(380, 130); c.lineTo(512, 300); c.lineTo(512, 400); c.lineTo(0, 400); c.fill(); c.fillStyle = '#6fbf5f'; c.fillRect(0, 310, 512, 90); }],
];
export function buildRoom1() {
  const g = new THREE.Group(), wall = std(0x5b6f9c), trim = std(0xf3e6cf), wood = std(0xb98a5a), dk = std(0x6e4a2b), road = std(0x4a5063), tick = [];
  box(g, 12.4, 0.2, 9.2, wood, 0, -0.1, 0); for (let i = 1; i < 12; i++) box(g, 0.02, 0.004, 9.1, dk, -6 + i, 0.002, 0);
  box(g, 12.4, 3.8, 0.2, wall, 0, 1.9, -4.5); for (const s of [-1, 1]) box(g, 0.2, 3.8, 9.2, wall, s * 6.1, 1.9, 0);
  box(g, 12, 0.22, 0.06, trim, 0, 0.11, -4.37); box(g, 12, 0.12, 0.08, trim, 0, 3.7, -4.36);
  for (const s of [-1, 1]) { box(g, 0.06, 0.22, 9, trim, s * 5.97, 0.11, 0); box(g, 0.08, 0.12, 9, trim, s * 5.96, 3.7, 0); }
  // 다음 방으로 난 문 (오른쪽 벽 앞쪽)
  box(g, 0.1, 2.7, 1.9, trim, 5.96, 1.35, 3.0); box(g, 0.06, 2.45, 1.5, litM(0xffe2a8, 0.7), 5.91, 1.22, 3.0);
  // 바닥 길 = 날짜 연표: 왼쪽 입구 → 오른쪽 다음 방
  box(g, 12, 0.02, 1.9, road, 0, 0.012, 3.0); for (const s of [-1, 1]) box(g, 12, 0.02, 0.07, trim, 0, 0.016, 3.0 + s * 0.9);
  const days = [['11.03', '첫날'], ['11.05', '정식 출시'], ['11.07', '반려동물, 무한모드'], ['11.08', '카톡 도전장'], ['11.10', '은행나무 길']];
  days.forEach(([d, t], i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(512, 256, (c) => lines(c, [[d, 92, '#ffd48a', UI, 700], [t, 46, '#efe0c2']], 256, -10, 'center')) })); m.rotation.x = -Math.PI / 2; m.position.set(-4.8 + i * 2.4, 0.03, 3.0); g.add(m); });
  // 가운데: 첫 차 (첫 화면의 초록 고리 받침 그대로, 천천히 돎)
  const pod = new THREE.Group(); pod.position.set(0, 0, -0.7); g.add(pod);
  cyl(pod, 2.0, 2.1, 0.24, std(0x2f3f63), 0, 0.12, 0, 56); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color: 0x34d399 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.25; pod.add(ring);
  const spin = new THREE.Group(); spin.position.y = 0.25; pod.add(spin); const car = makeCar('roadster', 0xd97706); car.scale.setScalar(0.72); spin.add(car); tick.push((t) => { spin.rotation.y = 0.75 + t * 0.25; });
  // 뒷벽: 방 이름 + 코스 그림 3장
  picture(g, 5.4, 1.15, 0, 3.0, -4.36, (c, w, h) => lines(c, [['첫 번째 방', 50, '#ffd48a', UI, 600], ['09시의 시작', 116, '#fff3dc', TITLE, 700]], w / 2, -22, 'center'), { frame: null });
  COURSES.forEach(([n, lv, sky, draw], i) => picture(g, 1.75, 1.4, -2.15 + i * 2.15, 1.55, -4.33, (c, w, h) => {
    c.save(); c.scale(w / 512, w / 512); const gr = c.createLinearGradient(0, 0, 0, 330); gr.addColorStop(0, sky[0]); gr.addColorStop(1, sky[1]); c.fillStyle = gr; c.fillRect(0, 0, 512, 410); draw(c); c.fillStyle = '#3c4150'; c.beginPath(); c.moveTo(215, 315); c.lineTo(297, 315); c.lineTo(420, 410); c.lineTo(92, 410); c.fill();
    c.fillStyle = '#fff'; c.shadowColor = '#0009'; c.shadowBlur = 10; c.textAlign = 'left'; c.font = `700 52px ${UI}`; c.fillText(n, 26, 66); c.font = `500 30px ${UI}`; c.fillText(lv, 28, 106); c.restore();
  }));
  // 왼쪽 벽: 만든 사람들 + 베타 인사말
  picture(g, 3.6, 2.35, -5.94, 2.05, -1.6, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); lines(c, [['베타 테스트 날의 인사말', 34, '#a0652c'], ['', 10], ['부족한 게임인데도 쉬는 시간마다', 48, '#3a2c3f', TITLE, 700], ['즐겨 주셔서 감사합니다', 48, '#3a2c3f', TITLE, 700], ['', 12], ['교육받는 3개월 동안, 쉬는 시간이', 48, '#3a2c3f', TITLE, 700], ['좀 더 즐거워지도록 만들겠습니다', 48, '#3a2c3f', TITLE, 700], ['', 18], ['HINT 2조', 34, '#a0652c'], ['김창명 김홍기 박소희 신재현 정인채 홍의성', 36]], 76, 20); }, { ry: Math.PI / 2 });
  // 오른쪽 벽: 첫 버전 숫자 + 켜 볼 수 있는 컴퓨터
  picture(g, 1.7, 2.1, 5.94, 2.05, 0.75, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); lines(c, [['첫날의 크기', 60, '#a0652c'], ['파일 1개', 118, '#3a2c3f', UI, 700], ['모두 1,835줄', 64], ['', 26], ['8일 동안', 60, '#a0652c'], ['39번 올림', 118, '#3a2c3f', UI, 700]], 90, 30); }, { ry: -Math.PI / 2 });
  const desk = new THREE.Group(); desk.position.set(4.95, 0, -2.2); desk.rotation.y = -Math.PI / 2 + 0.35; g.add(desk);
  box(desk, 2.3, 0.1, 1.0, wood, 0, 0.86, 0, 0.03); for (const x of [-1, 1]) for (const z of [-0.38, 0.38]) box(desk, 0.1, 0.82, 0.1, dk, x, 0.41, z);
  box(desk, 1.86, 1.24, 0.12, MAT.dark, 0, 1.72, -0.15, 0.05); box(desk, 0.2, 0.3, 0.12, MAT.alu, 0, 1.03, -0.18); box(desk, 0.75, 0.04, 0.4, MAT.alu, 0, 0.93, -0.12); box(desk, 0.95, 0.05, 0.3, trim, -0.15, 0.94, 0.28, 0.02); box(desk, 0.14, 0.06, 0.22, trim, 0.65, 0.94, 0.28, 0.03);
  const tex = new THREE.TextureLoader().load('/museum/until09-v1/play.jpg'); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.075), new THREE.MeshBasicMaterial({ map: tex })); screen.position.set(0, 1.73, -0.085); desk.add(screen);
  for (const m of [screen, ...desk.children]) m.userData.play = true; // 누르면 첫 버전 켜기
  return { group: g, tick: (t) => tick.forEach((f) => f(t)), clicks: desk };
}
