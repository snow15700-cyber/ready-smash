// 교실(일반): 책상을 양옆으로 밀어 놓고 가운데에 탁구대를 펼친 학교 교실.
// A팀 쪽 벽(-z) = 칠판·교탁·급훈·시계·책장, B팀 쪽 벽(+z) = 게시판·사물함, 오른쪽(+x) = 큰 창문(햇빛), 왼쪽(-x) = 복도 쪽 창·미닫이문
// 방 모양·그늘 = src/look/rooms/classroom/ (docs/dev/graphics.md 5-4장). 여기는 글씨가 있는 판과 도는 선풍기, 빛·색감
import * as THREE from 'three';
import { canvasTex, std, addBox, textTex, clockTex } from './arena-kit.js';
import { roomLook } from './look/build.js';
import { room } from './look/rooms/classroom/parts.js';
import lightUrl from './look/rooms/classroom/light.webp';

const { W, D, H } = room;

export function buildClassroom({ renderer } = {}) {
  const { root } = roomLook(renderer, room, lightUrl);
  // 글씨 판: 빛 계산 없이 그 자리 밝기(tone)로
  const plate = (w, h, map, tone, x, y, z, ry = 0, o = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: tone, ...o }));
    m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
  };
  plate(5.2, 1.35, canvasTex(1024, 266, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.035)'; for (let i = 0; i < 26; i++) { g.save(); g.translate((i * 173) % w, (i * 53) % h); g.rotate(-0.25 + (i % 5) * 0.1); g.beginPath(); g.ellipse(0, 0, 90, 13, 0, 0, 7); g.fill(); g.restore(); } // 지운 자국
    g.fillStyle = '#f4f1e6'; g.textBaseline = 'middle';
    g.font = 'bold 30px sans-serif'; g.textAlign = 'left'; g.fillText('11월 18일 (수)', 28, 34);
    g.textAlign = 'right'; g.fillText('주번: 탁구왕', w - 28, 34);
    g.textAlign = 'center'; g.font = 'bold 76px sans-serif'; g.fillText('오늘은 탁구 수업 🏓', w / 2, 128);
    g.font = 'bold 34px sans-serif'; g.fillStyle = '#ffe58a'; g.fillText('※ 공 주우러 갈 때 뛰지 말 것!', w / 2, 210);
  }), '#d6d2c8', 0, 1.78, -D / 2 + 0.156, 0, { transparent: true, depthWrite: false });
  plate(1.6, 0.36, textTex(['급훈: 준비하시고, 스매시!'], { w: 512, h: 116, bg: '#fffaf0', color: '#2b3a4a', font: 'bold 42px sans-serif' }), '#d8d0c2', 0, 2.84, -D / 2 + 0.146);
  plate(0.6, 0.4, canvasTex(150, 100, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 150, 100);
    g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(75, 50, 22, Math.PI, 0); g.fill();
    g.fillStyle = '#0047a0'; g.beginPath(); g.arc(75, 50, 22, 0, Math.PI); g.fill();
    g.fillStyle = '#111'; for (const [x, y] of [[22, 20], [128, 20], [22, 80], [128, 80]]) for (let k = 0; k < 3; k++) g.fillRect(x - 10, y - 8 + k * 6, 20, 3);
  }), '#d8d0c2', -1.75, 2.84, -D / 2 + 0.146);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.255, 32), new THREE.MeshBasicMaterial({ map: clockTex(10, 50), color: '#d8d0c2' }));
  clock.position.set(1.75, 2.84, -D / 2 + 0.146); root.add(clock);
  plate(6, 1.2, canvasTex(1024, 205, (g, w, h) => {
    g.fillStyle = '#c69a62'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(90,60,30,0.25)'; for (let i = 0; i < 600; i++) g.fillRect((i * 71) % w, (i * 37) % h, 2, 2);
    const cols = ['#fff3a8', '#ffd1dc', '#c8e9ff', '#d7f5c8', '#ffffff', '#ffe0b8'];
    ['우리 반 규칙', '시간표', '🏓 탁구 대회', '급식 메뉴', '청소 당번', '생일 축하해!', '독서 기록'].forEach((s, i) => {
      const x = 40 + i * 140, y = 24 + (i % 2) * 22, pw = 120, ph = 150 - (i % 3) * 14;
      g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate(((i * 37) % 9 - 4) * 0.012);
      g.fillStyle = 'rgba(60,35,10,0.28)'; g.fillRect(-pw / 2 + 3, -ph / 2 + 4, pw, ph);
      g.fillStyle = cols[i % cols.length]; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.fillStyle = '#2b3a4a'; g.font = 'bold 19px sans-serif'; g.textAlign = 'center'; g.fillText(s, 0, -ph / 2 + 26);
      g.fillStyle = 'rgba(40,50,60,0.35)'; for (let k = 0; k < 5; k++) g.fillRect(-pw / 2 + 12, -ph / 2 + 46 + k * 16, pw - 24 - (k % 2) * 20, 5);
      g.fillStyle = '#e0333c'; g.beginPath(); g.arc(0, -ph / 2 + 6, 5, 0, 7); g.fill();
      g.restore();
    });
  }), '#cdc5b6', 0, 2.15, D / 2 - 0.156, Math.PI);
  plate(0.7, 0.22, textTex('3학년 2반', { w: 320, h: 100, bg: '#ffffff', color: '#2b3a4a', border: '#2b3a4a', font: 'bold 46px sans-serif' }), '#d0c8ba', -W / 2 + 0.115, 2.5, -6.2, Math.PI / 2);

  // 천장 선풍기 (천천히 돎)
  const fans = [], white = std(0xefece4);
  for (const z of [-4, 4]) {
    const f = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), white); rod.position.y = -0.15; f.add(rod);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.07, 16), white); cap.position.y = -0.035; f.add(cap);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 10), white); hub.scale.y = 0.55; hub.position.y = -0.34; f.add(hub);
    const blades = new THREE.Group(); blades.position.y = -0.35; f.add(blades);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, b = addBox(blades, 0.55, 0.012, 0.13, white, Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4); b.rotation.set(0.12, -a, 0, 'YXZ'); }
    f.position.set(0, H, z); root.add(f); fans.push(blades);
  }

  return {
    root, look: true, sky: '#efe6d6', fog: [30, 80], far: 100,
    walls: { x0: -4.5, x1: 4.3, z0: -6.6, z1: 7.2 }, // 걸을 수 있는 범위 (한 덩어리라 재지 않고 적어 둠): 책상·교단 앞까지
    light: { hemi: ['#fffaf0', '#c39a68', 1.95], sun: ['#fff0d2', 1.8, [3.4, 8, -1.4]], radius: 4 }, // 선수·공에 닿는 빛: 창 쪽에서 따뜻하게
    grade: { amt: 0.7, exposure: 1.13, vig: 0.2, shade: '#eef1fa', high: '#fffaf0' },
    tick(t, dt) { fans.forEach((b, i) => { b.rotation.y += dt * (1.2 + i * 0.3); }); },
  };
}
