// 🏠 내 집 시안 묶음 ② — 기본 가구 8개(책상·액자는 A/B 두 안) 모아 보기 + 집에 놓은 모습 (home-mock.html)
import * as THREE from 'three';
import { HOUSE_PLANS } from './plans.js';
import { FURNITURE, makeFurniture } from './furniture.js';
import { COL, rbox, toon, wall } from './homeBuild.js';

const Y = 0.05; // 마루 윗면
function put(root, id, x, z, ry = 0, y = Y) {
  const f = makeFurniture(id); f.position.set(x, y, z); f.rotation.y = ry; root.add(f);
  return f;
}
function label(text) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(43,42,51,0.82)'; g.beginPath(); g.roundRect(4, 6, 312, 60, 30); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 30px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 160, 37);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(1.25, 0.28, 1); s.renderOrder = 6;
  return s;
}
const plan = (id) => HOUSE_PLANS.find((p) => p.id === id);

export const FURN_VIEWS = [
  {
    id: 'F-1', size: 'F', ref: '0-6', name: '가구 모아 보기', note: '책상·액자는 A/B 두 안 — 크기는 0.5m 칸 그대로',
    build(k) {
      const root = k.root;
      rbox(root, 9.4, 0.24, 5.4, toon(COL.slab), 0, -0.12, 0.2, 0.08);
      rbox(root, 9.2, 0.05, 5.2, toon(0xf8efdf), 0, 0.025, 0.2, 0.02);
      k.rooms.push({ name: '', x0: -4.6, z0: -2.4, x1: 4.6, z1: 2.8, area: 0 });
      const spots = [['bed', -3.5, -1.0], ['desk', -1.6, -1.2], ['deskB', 0.3, -1.2], ['chair', 1.95, -1.2], ['rug', 3.5, -1.0],
        ['lamp', -3.5, 1.6], ['plant', -1.9, 1.6], ['tank', -0.2, 1.6], ['frame', 1.75, 1.2], ['frameB', 3.5, 1.6]];
      for (const [id, x, z] of spots) {
        const it = FURNITURE.find((f) => f.id === id);
        if (it.wall) { wall(root, [x - 0.55, z], [x + 0.55, z], { h: 1.35, paint: COL.cream }); put(root, id, x, z + 0.08, 0, 0.82); }
        else put(root, id, x, z);
        const s = label(`${it.icon} ${it.name}`); s.position.set(x, 0.1, z + (id === 'bed' ? 1.35 : 0.75)); root.add(s);
      }
      return { spawn: [0, 0], noChar: true, cam: { target: [0, 0.35, 0.3], dir: [0.12, 0.85, 1], dist: 15.5 } };
    },
  },
  {
    id: 'F-2', size: 'F', ref: '0-1', name: '원룸 1-A에 놓기', note: '8개 + 책상 A · 액자 A(벽) · 액자 B(책상 위)',
    build(k) {
      plan('1-A').build(k);
      const r = k.root;
      put(r, 'bed', 1.5, -1.25); put(r, 'lamp', 2.25, -2.0); put(r, 'tank', -1.0, -1.95);
      put(r, 'desk', -2.17, 0.5, Math.PI / 2); put(r, 'chair', -1.6, 0.5, -Math.PI / 2); put(r, 'frameB', -2.25, 0.78, Math.PI / 2, Y + 0.67);
      put(r, 'rug', 0.25, 0.5); put(r, 'plant', -2.1, 1.85); put(r, 'frame', -2.42, -1.0, Math.PI / 2, 1.6);
      return { spawn: [0.7, 1.1] };
    },
  },
  {
    id: 'F-3', size: 'F', ref: '0-2', name: '투룸 2-A에 놓기', note: '거실 = 러그·수조·화분·액자 / 침실 = 침대·스탠드·책상 B·의자',
    build(k) {
      plan('2-A').build(k);
      const r = k.root;
      put(r, 'bed', 3.5, -1.5); put(r, 'lamp', 4.4, -2.2);
      put(r, 'deskB', 1.33, 1.5, Math.PI / 2); put(r, 'chair', 1.9, 1.5, -Math.PI / 2); put(r, 'frameB', 1.3, 1.25, Math.PI / 2, Y + 0.67);
      put(r, 'rug', -2.0, 0.25); put(r, 'tank', -2.0, -2.2); put(r, 'plant', -4.55, -2.05); put(r, 'plant', -0.4, -2.1);
      put(r, 'frame', -3.6, -2.42, 0, 1.6);
      return { spawn: [-1.6, 1.2] };
    },
  },
];
