import * as THREE from 'three';

function makeCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function noise(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function createTextures() {
  // 1. 낡은 나무 갑판 (기차 바닥·실내 벽)
  const wood = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#533c2a';
    ctx.fillRect(0, 0, w, h);
    const planks = 6;
    const ph = h / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const shade = 0.85 + noise(i + 1) * 0.3;
      ctx.fillStyle = `rgb(${Math.round(86 * shade)}, ${Math.round(62 * shade)}, ${Math.round(44 * shade)})`;
      ctx.fillRect(0, y + 1, w, ph - 2);
      // 나뭇결
      for (let g = 0; g < 18; g++) {
        ctx.fillStyle = g % 2 === 0 ? 'rgba(26,16,9,0.16)' : 'rgba(155,120,85,0.08)';
        const gy = y + 2 + noise(i * 31 + g) * (ph - 4);
        ctx.fillRect(0, gy, w, 1 + noise(g * 7) * 2);
      }
      // 판자 이음새
      ctx.fillStyle = '#1e140d';
      ctx.fillRect(0, y, w, 2);
      const splitX = Math.floor(noise(i * 19 + 5) * w);
      ctx.fillRect(splitX, y, 2, ph);
    }
    // 약간의 서리 먼지
    for (let s = 0; s < 140; s++) {
      ctx.fillStyle = 'rgba(185, 212, 235, 0.08)';
      ctx.fillRect(noise(s * 3) * w, noise(s * 7 + 1) * h, 4, 2);
    }
  });
  wood.repeat.set(2, 3);

  // 2. 녹슨 리벳 철판 (기관차·바리케이드·난간)
  const rustMetal = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#363f48';
    ctx.fillRect(0, 0, w, h);
    // 녹 얼룩
    for (let i = 0; i < 48; i++) {
      const x = noise(i * 11) * w;
      const y = noise(i * 23) * h;
      const r = 10 + noise(i * 5) * 32;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, i % 3 === 0 ? 'rgba(128, 66, 36, 0.55)' : 'rgba(84, 52, 34, 0.35)');
      g.addColorStop(1, 'rgba(54, 63, 72, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // 철판 테두리와 리벳
    ctx.strokeStyle = 'rgba(18, 22, 28, 0.7)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = '#62707d';
    for (let rx = 16; rx < w; rx += 36) {
      for (const ry of [14, h - 14]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });

  // 3. 설원 눈 표면 (미세한 바람결 + 반짝임)
  const snow = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#a8c2da';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 65; i++) {
      const x = noise(i * 17) * w;
      const y = noise(i * 29) * h;
      const rw = 24 + noise(i * 7) * 60;
      const rh = 6 + noise(i * 13) * 14;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(225, 240, 255, 0.25)' : 'rgba(78, 110, 145, 0.16)';
      ctx.beginPath();
      ctx.ellipse(x, y, rw, rh, 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    // 눈 반짝이
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 90; i++) {
      ctx.fillRect(noise(i * 41) * w, noise(i * 53) * h, 2, 2);
    }
  });
  snow.repeat.set(14, 14);

  // 4. 두꺼운 방한 파카 천 질감
  const parka = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#3b584d';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(20, 34, 28, 0.2)' : 'rgba(130, 168, 150, 0.08)';
      ctx.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 3) {
      ctx.fillStyle = 'rgba(18, 28, 24, 0.12)';
      ctx.fillRect(x, 0, 1, h);
    }
  });

  // 5. 뜨개질 털모자 질감
  const knit = makeCanvas(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#8b7b66';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      for (let x = 0; x < w; x += 8) {
        ctx.fillStyle = (x + y) % 16 === 0 ? 'rgba(225, 212, 190, 0.25)' : 'rgba(45, 36, 28, 0.28)';
        ctx.fillRect(x, y, 6, 4);
      }
    }
  });

  // 6. 부드러운 빛 번짐 스프라이트 (실시간 조명 대신 쓰는 가성비 광원)
  const glow = makeCanvas(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,240,210,0.62)');
    g.addColorStop(0.65, 'rgba(255,200,130,0.16)');
    g.addColorStop(1, 'rgba(255,180,100,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  glow.wrapS = THREE.ClampToEdgeWrapping;
  glow.wrapT = THREE.ClampToEdgeWrapping;

  return { wood, rustMetal, snow, parka, knit, glow };
}
