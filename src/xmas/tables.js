// 🎄 크리스마스 한정 탁구대 4종 (docs/dev/ref/xmas/06_tables.png)
// 판 크기(TABLE_W×TABLE_L)·높이(TY)·네트 높이(NET_H)는 기본 탁구대와 동일 (보기만 다름).
import * as THREE from 'three';
import { TABLE_L, TABLE_W, HALF_L, HALF_W, TY, NET_H } from '../physics.js';
import { canvasTex, lam, flat, shiny, put, box, cyl } from '../table-kit.js';

function addLines(root, color = '#ffffff') {
  const m = new THREE.MeshBasicMaterial({ color });
  const l = (w, d, x, z) => box(root, w, 0.002, d, m, x, TY + 0.0012, z, { shadow: false });
  l(0.02, TABLE_L, -HALF_W + 0.01, 0);
  l(0.02, TABLE_L, HALF_W - 0.01, 0);
  l(TABLE_W, 0.02, 0, -HALF_L + 0.01);
  l(TABLE_W, 0.02, 0, HALF_L - 0.01);
  l(0.006, TABLE_L, 0, 0);
}

function addNet(root, { postMat, tapeColor = '#ffffff', meshColor = 'rgba(255,255,255,0.75)' }) {
  const nt = canvasTex('xmas-net-' + meshColor, 256, 32, (g, w, h) => {
    g.strokeStyle = meshColor; g.lineWidth = 1.2;
    for (let x = 0; x <= w; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y <= h; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  }, { alpha: true });
  put(root, new THREE.PlaneGeometry(1.83, NET_H), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, TY + NET_H / 2, 0, { shadow: false });
  box(root, 1.83, 0.016, 0.008, flat(tapeColor), 0, TY + NET_H, 0, { shadow: false });
  for (const x of [-0.915, 0.915]) cyl(root, 0.014, 0.014, NET_H + 0.025, postMat, x, TY + NET_H / 2, 0, {}, 8);
}

function candyStripeTex(key = 'xmas-candy-leg') {
  return canvasTex(key, 128, 128, (c, w) => {
    c.fillStyle = '#f8f8f5'; c.fillRect(0, 0, w, w);
    c.fillStyle = '#d92626';
    for (let i = -w; i < w * 2; i += 32) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 15, 0); c.lineTo(i + w + 15, w); c.lineTo(i + w, w); c.fill();
    }
  }, { repeat: true });
}

export const XMAS_TABLES = {
  // 06-04 선물 상자 탁구대 (일반): 빨간 상판 + 초록 십자 리본 + 지팡이 사탕 다리 + 태그
  xmas_gift(root) {
    const red = flat('#d62828');
    const green = flat('#2b7d42');
    const gold = shiny('#f2c037', 100);
    const candyM = lam('#ffffff', { map: candyStripeTex() });

    const top = box(root, TABLE_W, 0.06, TABLE_L, red, 0, TY - 0.03, 0);
    top.userData.part = 'top';
    // 초록 십자 리본 띠 (상판 위 얇게 + 옆면 감싸기)
    box(root, 0.22, 0.064, TABLE_L + 0.01, green, 0, TY - 0.03, 0, { shadow: false });
    box(root, TABLE_W + 0.01, 0.064, 0.22, green, 0, TY - 0.03, 0, { shadow: false });
    addLines(root, '#fff7e6');

    // 네트 양쪽 포스트 옆에 작은 리본 포인트 + 모서리 금색 태그
    for (const sx of [-1, 1]) {
      for (const s of [-1, 1]) {
        put(root, new THREE.TorusGeometry(0.055, 0.018, 6, 12), green, sx * 0.915, TY + 0.04, s * 0.05, { ry: Math.PI / 2, rx: s * 0.35 });
      }
    }
    box(root, 0.16, 0.006, 0.1, gold, 0.45, TY + 0.004, 0.32, { ry: 0.25, shadow: false });

    // 지팡이 사탕 줄무늬 다리 + 가로대
    for (const x of [-0.62, 0.62]) {
      for (const z of [-1.12, 1.12]) {
        box(root, 0.075, TY - 0.06, 0.075, candyM, x, (TY - 0.06) / 2, z);
      }
      box(root, 0.05, 0.05, 2.2, candyM, x, 0.28, 0);
    }
    for (const z of [-1.12, 1.12]) box(root, 1.24, 0.05, 0.05, candyM, 0, 0.28, z);

    addNet(root, { postMat: candyM, tapeColor: '#2b7d42', meshColor: 'rgba(255,255,255,0.85)' });
    return {};
  },

  // 06-01 눈 덮인 탁구대 (고급): 겨울 파랑 상판 + 가장자리 눈더미·고드름 + 나무 다리 + 옆면 리스
  xmas_snow(root) {
    const topTex = canvasTex('xmas-snow-top', 512, 1024, (g, w, h) => {
      g.fillStyle = '#5a8ec2'; g.fillRect(0, 0, w, h);
      // 가장자리 서리/눈 얼룩
      const gr = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, h * 0.56);
      gr.addColorStop(0, 'rgba(255,255,255,0)');
      gr.addColorStop(0.75, 'rgba(235,246,255,0.28)');
      gr.addColorStop(1, 'rgba(245,250,255,0.72)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const topM = lam('#ffffff', { map: topTex });
    const edgeM = flat('#4a77a8');
    const snowM = flat('#f2f7ff');
    const iceM = shiny('#cbe9ff', 120, { transparent: true, opacity: 0.85 });
    const woodM = flat('#7c5132');

    const top = put(root, new THREE.BoxGeometry(TABLE_W, 0.05, TABLE_L), [edgeM, edgeM, topM, edgeM, edgeM, edgeM], 0, TY - 0.025, 0);
    top.userData.part = 'top';
    addLines(root, '#ffffff');

    // 가장자리 뭉게 눈더미 + 아래로 매달린 고드름
    for (const sx of [-1, 1]) {
      for (let i = -3; i <= 3; i++) {
        const z = i * 0.42;
        const puff = put(root, new THREE.IcosahedronGeometry(0.065, 1), snowM, sx * (HALF_W + 0.015), TY - 0.015, z, { shadow: false });
        puff.scale.set(0.65, 0.42, 1.7);
        if (i % 2 !== 0) {
          put(root, new THREE.ConeGeometry(0.018, 0.14 + (Math.abs(i) % 2) * 0.06, 5), iceM, sx * (HALF_W + 0.01), TY - 0.11, z, { rx: Math.PI, shadow: false });
        }
      }
    }
    for (const sz of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        const x = i * 0.34;
        const puff = put(root, new THREE.IcosahedronGeometry(0.065, 1), snowM, x, TY - 0.015, sz * (HALF_L + 0.015), { shadow: false });
        puff.scale.set(1.5, 0.42, 0.65);
        if (i % 2 === 0) put(root, new THREE.ConeGeometry(0.018, 0.15, 5), iceM, x, TY - 0.11, sz * (HALF_L + 0.01), { rx: Math.PI, shadow: false });
      }
    }

    // 나무 다리 + 눈 덮인 발 + 가로대
    for (const x of [-0.62, 0.62]) {
      for (const z of [-1.12, 1.12]) {
        box(root, 0.075, TY - 0.05, 0.075, woodM, x, (TY - 0.05) / 2, z);
        const foot = put(root, new THREE.IcosahedronGeometry(0.085, 1), snowM, x, 0.03, z, { shadow: false });
        foot.scale.set(1.15, 0.45, 1.15);
      }
      box(root, 0.055, 0.055, 2.2, woodM, x, 0.34, 0);
    }

    // 양 옆면 네트 아래 크리스마스 리스
    const wreathM = flat('#2e7d32');
    const berryM = shiny('#d92626', 80);
    for (const sx of [-1, 1]) {
      const wg = new THREE.Group();
      wg.position.set(sx * (HALF_W + 0.035), TY - 0.16, 0);
      wg.rotation.y = Math.PI / 2;
      root.add(wg);
      put(wg, new THREE.TorusGeometry(0.11, 0.034, 6, 12), wreathM, 0, 0, 0);
      box(wg, 0.09, 0.04, 0.03, berryM, 0, 0.11, 0.02);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        put(wg, new THREE.IcosahedronGeometry(0.016, 0), berryM, Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.03, { shadow: false });
      }
    }

    addNet(root, { postMat: flat('#8fa9c4'), tapeColor: '#eef6ff', meshColor: 'rgba(235,246,255,0.85)' });
    return {
      bounce(p, smash, fx) {
        if (!fx) return;
        fx.hit((emit) => emit({ tex: 'dot', n: smash ? 10 : 4, color: ['#ffffff', '#cbe9ff'], size: 0.018, life: 0.5, speed: 0.8, up: 0.7, g: 3 }), [p[0], TY + 0.02, p[2]], smash ? 2 : 1, 0);
      },
    };
  },

  // 06-02 과자집 탁구대 (전설): 생강쿠키 상판·집 몸체 + 흰 아이싱 라인 + 캔디케인 기둥 + 빛나는 창문 + 젤리 장식
  xmas_ginger(root) {
    const cookie = flat('#bd783c');
    const cookieDark = flat('#9e5f2b');
    const icing = flat('#faf8f5');
    const candyM = lam('#ffffff', { map: candyStripeTex('xmas-ginger-candy') });
    const winM = new THREE.MeshLambertMaterial({ color: '#ffe49e', emissive: '#ffaa2b', emissiveIntensity: 0.65 });

    const top = box(root, TABLE_W + 0.06, 0.06, TABLE_L + 0.06, cookie, 0, TY - 0.03, 0);
    top.userData.part = 'top';
    addLines(root, '#fffaf2');

    // 과자집 몸통 (테이블 아래)
    const bodyH = TY - 0.06;
    box(root, TABLE_W - 0.14, bodyH, TABLE_L - 0.14, cookieDark, 0, bodyH / 2, 0);

    // 4개 모서리 캔디케인 기둥
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        cyl(root, 0.055, 0.055, bodyH + 0.01, candyM, sx * (HALF_W - 0.06), bodyH / 2, sz * (HALF_L - 0.06), {}, 10);
      }
    }

    // 양 옆면: 중앙 아치 문 + 양쪽 따뜻한 불빛 창문 2개 + 하단 알록달록 젤리
    const jellyCols = ['#e03131', '#2ea043', '#3898e8', '#ffd43b', '#ff7eb6'];
    const jGeo = new THREE.IcosahedronGeometry(0.038, 1);
    for (const sx of [-1, 1]) {
      const wx = sx * (HALF_W - 0.065);
      // 아치 문
      box(root, 0.03, 0.34, 0.24, flat('#7a431d'), wx, 0.17, 0);
      box(root, 0.04, 0.03, 0.28, icing, wx, 0.34, 0, { shadow: false });
      // 창문 2개
      for (const wz of [-0.62, 0.62]) {
        box(root, 0.025, 0.22, 0.22, winM, wx, 0.38, wz, { shadow: false });
        box(root, 0.035, 0.24, 0.025, icing, wx, 0.38, wz, { shadow: false });
        box(root, 0.035, 0.025, 0.24, icing, wx, 0.38, wz, { shadow: false });
      }
      // 아래쪽 젤리 줄
      for (let i = -5; i <= 5; i++) {
        if (Math.abs(i) <= 1) continue;
        put(root, jGeo, shiny(jellyCols[(i + 10) % jellyCols.length], 90), sx * (HALF_W - 0.04), 0.04, i * 0.21, { shadow: false });
      }
    }
    // 앞·뒤 면 작은 문 + 아이싱 물결
    for (const sz of [-1, 1]) {
      box(root, 0.24, 0.32, 0.03, flat('#7a431d'), 0, 0.16, sz * (HALF_L - 0.065));
      box(root, TABLE_W - 0.1, 0.03, 0.04, icing, 0, TY - 0.075, sz * (HALF_L - 0.05), { shadow: false });
    }

    addNet(root, { postMat: candyM, tapeColor: '#fff8f0', meshColor: 'rgba(255,248,240,0.9)' });
    let glow = 0;
    return {
      tick(t, dt) {
        if (glow > 0) glow = Math.max(0, glow - dt * 1.6);
        winM.emissiveIntensity = 0.55 + Math.sin(t * 2.5) * 0.15 + glow * 0.9;
      },
      bounce(p, smash, fx) {
        glow = smash ? 1 : 0.45;
        if (!fx) return;
        fx.hit((emit) => emit({ tex: 'star5', n: smash ? 10 : 4, color: jellyCols, size: 0.04, life: 0.6, speed: smash ? 1.3 : 0.7, up: 0.9, g: 3, spin: 6 }), [p[0], TY + 0.03, p[2]], smash ? 2 : 1, 0);
      },
    };
  },

  // 06-03 썰매 탁구대 (전설): 빨간 곡선 썰매 몸체 + 금색 난간·러너 + 호랑가시나무 리본 장식
  xmas_sled(root) {
    const red = flat('#c8232c');
    const redDark = flat('#9e1920');
    const gold = shiny('#eab836', 120, { emissive: '#5a3e00', emissiveIntensity: 0.22 });
    const green = flat('#2b7d42');

    const top = box(root, TABLE_W, 0.055, TABLE_L, red, 0, TY - 0.0275, 0);
    top.userData.part = 'top';
    addLines(root, '#ffe8a8');

    // 썰매 하단 측면 패널 + 아치형 절개 느낌
    for (const sx of [-1, 1]) {
      const px = sx * (HALF_W - 0.03);
      box(root, 0.06, 0.28, TABLE_L - 0.08, redDark, px, TY - 0.17, 0);
      // 위쪽 금색 난간 (경기 방해 안 되게 상판 바깥쪽 낮게)
      box(root, 0.03, 0.03, TABLE_L + 0.06, gold, sx * (HALF_W + 0.02), TY + 0.015, 0);
      // 앞·뒤 말린 금색 장식 기둥
      for (const sz of [-1, 1]) {
        put(root, new THREE.TorusGeometry(0.085, 0.022, 6, 12), gold, sx * (HALF_W + 0.01), TY - 0.02, sz * (HALF_L + 0.02), { ry: Math.PI / 2 });
        // 썰매 다리 기둥
        box(root, 0.05, TY - 0.14, 0.07, gold, sx * (HALF_W - 0.12), (TY - 0.14) / 2 + 0.05, sz * 0.92);
      }
      // 바닥 금색 썰매 러너(날) + 앞뒤 말림
      box(root, 0.055, 0.055, TABLE_L + 0.34, gold, sx * (HALF_W - 0.12), 0.035, 0);
      for (const sz of [-1, 1]) {
        put(root, new THREE.TorusGeometry(0.11, 0.028, 6, 12, Math.PI), gold, sx * (HALF_W - 0.12), 0.14, sz * (HALF_L + 0.16), { ry: Math.PI / 2, rx: sz > 0 ? 0 : Math.PI });
      }
      // 옆면 초록 리본 띠 + 빨간 리본 포인트
      box(root, 0.072, 0.045, TABLE_L - 0.1, green, px, TY - 0.21, 0, { shadow: false });
      box(root, 0.085, 0.09, 0.14, red, px, TY - 0.21, 0, { shadow: false });
    }

    addNet(root, { postMat: gold, tapeColor: '#f5cc58', meshColor: 'rgba(255,244,210,0.85)' });
    let glint = 0;
    return {
      tick(t, dt) {
        if (glint > 0) glint = Math.max(0, glint - dt * 1.8);
        gold.emissiveIntensity = 0.2 + Math.sin(t * 2.4) * 0.08 + glint * 0.7;
      },
      bounce(p, smash, fx) {
        glint = smash ? 1 : 0.4;
        if (!fx) return;
        fx.hit((emit) => emit({ tex: 'star4', n: smash ? 10 : 4, color: ['#ffd859', '#ffffff', '#ff6b6b'], size: 0.045, life: 0.55, speed: smash ? 1.4 : 0.8, up: 0.95, g: 2.2, add: true, spin: 5 }), [p[0], TY + 0.03, p[2]], smash ? 2 : 1, 0);
      },
    };
  },
};
