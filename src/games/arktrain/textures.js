import * as THREE from 'three';

function makeCanvas(w, h, draw, { isData = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = isData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  return tex;
}

function noise(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function createTextures() {
  // 1. 풍부한 원목 판자 (따뜻한 바니시 캐빈 목재 + 깊은 베벨 이음새 + 나뭇결/옹이)
  const plankCount = 6;
  const plankSplits = [];
  for (let i = 0; i < plankCount; i++) {
    plankSplits.push(Math.floor(noise(i * 19 + 5) * 200) + 28);
  }

  const wood = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3d2718';
    ctx.fillRect(0, 0, w, h);
    const ph = h / plankCount;

    for (let i = 0; i < plankCount; i++) {
      const y = i * ph;
      const shade = 0.82 + noise(i + 1.3) * 0.36;
      const warmShift = noise(i * 7 + 2) * 14;
      const r = Math.min(255, Math.round(108 * shade + warmShift));
      const g = Math.min(255, Math.round(72 * shade + warmShift * 0.55));
      const b = Math.min(255, Math.round(44 * shade));

      // 판자 상하 미세 그라데이션 (바니시 입체감)
      const pGrad = ctx.createLinearGradient(0, y, 0, y + ph);
      pGrad.addColorStop(0, `rgb(${Math.min(255, r + 14)}, ${Math.min(255, g + 10)}, ${Math.min(255, b + 6)})`);
      pGrad.addColorStop(0.18, `rgb(${r}, ${g}, ${b})`);
      pGrad.addColorStop(0.84, `rgb(${Math.max(0, r - 12)}, ${Math.max(0, g - 9)}, ${Math.max(0, b - 6)})`);
      pGrad.addColorStop(1, `rgb(${Math.max(0, r - 28)}, ${Math.max(0, g - 20)}, ${Math.max(0, b - 14)})`);
      ctx.fillStyle = pGrad;
      ctx.fillRect(0, y + 2, w, ph - 3);

      // 유기적인 나뭇결 스트로크
      for (let gIdx = 0; gIdx < 24; gIdx++) {
        const gy = y + 3 + noise(i * 31 + gIdx * 1.7) * (ph - 6);
        const amp = 0.6 + noise(i * 13 + gIdx) * 1.8;
        ctx.strokeStyle =
          gIdx % 3 === 0
            ? 'rgba(28, 15, 7, 0.24)'
            : gIdx % 3 === 1
              ? 'rgba(182, 134, 84, 0.13)'
              : 'rgba(48, 28, 14, 0.16)';
        ctx.lineWidth = 0.8 + noise(gIdx * 7) * 1.4;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(w * 0.33, gy + amp, w * 0.66, gy - amp, w, gy);
        ctx.stroke();
      }

      // 옹이 (일부 판자)
      if (i % 2 === 0) {
        const kx = 40 + noise(i * 43 + 9) * (w - 80);
        const ky = y + ph * (0.35 + noise(i * 29) * 0.3);
        const kGrad = ctx.createRadialGradient(kx, ky, 1, kx, ky, 8);
        kGrad.addColorStop(0, 'rgba(32, 18, 9, 0.62)');
        kGrad.addColorStop(0.6, 'rgba(64, 38, 20, 0.32)');
        kGrad.addColorStop(1, 'rgba(64, 38, 20, 0)');
        ctx.fillStyle = kGrad;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 10, 4.5, 0.08, 0, Math.PI * 2);
        ctx.fill();
      }

      // 깊은 베벨 판자 이음새 (어두운 홈 + 상단 하이라이트 립)
      ctx.fillStyle = '#170e08';
      ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = 'rgba(215, 175, 130, 0.14)';
      ctx.fillRect(0, y + 3, w, 1.5);

      const splitX = plankSplits[i];
      ctx.fillStyle = '#170e08';
      ctx.fillRect(splitX, y, 2.5, ph);
      ctx.fillStyle = 'rgba(210, 170, 125, 0.12)';
      ctx.fillRect(splitX + 2.5, y + 3, 1, ph - 4);

      // 못 머리 디테일
      ctx.fillStyle = '#231b16';
      for (const nx of [splitX - 7, splitX + 9]) {
        const wx = ((nx % w) + w) % w;
        ctx.beginPath();
        ctx.arc(wx, y + ph * 0.28, 1.7, 0, Math.PI * 2);
        ctx.arc(wx, y + ph * 0.74, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 미세한 서리 먼지
    for (let s = 0; s < 110; s++) {
      ctx.fillStyle = 'rgba(195, 220, 242, 0.06)';
      ctx.fillRect(noise(s * 3) * w, noise(s * 7 + 1) * h, 4, 1.5);
    }
  });
  wood.repeat.set(2, 3);

  // 1-B. 원목 판자 범프맵 (베벨 홈 + 나뭇결 요철 + 못 자국)
  const woodBump = makeCanvas(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#9a9a9a';
      ctx.fillRect(0, 0, w, h);
      const ph = h / plankCount;

      for (let i = 0; i < plankCount; i++) {
        const y = i * ph;
        // 판자 표면 베벨
        const bGrad = ctx.createLinearGradient(0, y, 0, y + ph);
        bGrad.addColorStop(0, '#141414');
        bGrad.addColorStop(0.08, '#c6c6c6');
        bGrad.addColorStop(0.5, '#b2b2b2');
        bGrad.addColorStop(0.92, '#c0c0c0');
        bGrad.addColorStop(1, '#141414');
        ctx.fillStyle = bGrad;
        ctx.fillRect(0, y, w, ph);

        // 나뭇결 높낮이
        for (let gIdx = 0; gIdx < 24; gIdx++) {
          const gy = y + 3 + noise(i * 31 + gIdx * 1.7) * (ph - 6);
          const amp = 0.6 + noise(i * 13 + gIdx) * 1.8;
          ctx.strokeStyle = gIdx % 2 === 0 ? 'rgba(40,40,40,0.38)' : 'rgba(245,245,245,0.28)';
          ctx.lineWidth = 1.0 + noise(gIdx * 7) * 1.3;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.33, gy + amp, w * 0.66, gy - amp, w, gy);
          ctx.stroke();
        }

        // 깊은 가로/세로 이음새 홈
        ctx.fillStyle = '#080808';
        ctx.fillRect(0, y, w, 3);
        const splitX = plankSplits[i];
        ctx.fillRect(splitX, y, 3, ph);

        // 못 머리 홈
        ctx.fillStyle = '#303030';
        for (const nx of [splitX - 7, splitX + 9]) {
          const wx = ((nx % w) + w) % w;
          ctx.beginPath();
          ctx.arc(wx, y + ph * 0.28, 2.0, 0, Math.PI * 2);
          ctx.arc(wx, y + ph * 0.74, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    { isData: true }
  );
  woodBump.repeat.set(2, 3);

  // 2. 서리 낀 풍화 다크 아이언 리벳 철판 (기관차·전투 갑판·바리케이드·난간)
  const rustMetal = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2d3640';
    ctx.fillRect(0, 0, w, h);

    // 브러시드 메탈 결 & 미세 스크래치
    for (let y = 0; y < h; y += 2) {
      const a = 0.04 + noise(y * 3.1) * 0.06;
      ctx.fillStyle = y % 4 === 0 ? `rgba(180, 205, 225, ${a})` : `rgba(10, 14, 18, ${a * 1.4})`;
      ctx.fillRect(0, y, w, 1);
    }

    // 다층 녹 얼룩 & 부식 패티나
    for (let i = 0; i < 64; i++) {
      const x = noise(i * 11 + 3) * w;
      const y = noise(i * 23 + 7) * h;
      const r = 8 + noise(i * 5) * 34;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      if (i % 4 === 0) {
        g.addColorStop(0, 'rgba(148, 72, 34, 0.56)');
        g.addColorStop(0.55, 'rgba(92, 44, 24, 0.28)');
      } else if (i % 4 === 1) {
        g.addColorStop(0, 'rgba(78, 44, 26, 0.42)');
        g.addColorStop(0.6, 'rgba(46, 36, 30, 0.18)');
      } else {
        // 서리 낀 금속 변색
        g.addColorStop(0, 'rgba(150, 184, 212, 0.18)');
        g.addColorStop(0.6, 'rgba(110, 142, 172, 0.08)');
      }
      g.addColorStop(1, 'rgba(45, 54, 64, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // 2x2 리벳 강판 구획 이음새
    const drawPlateFrame = (px, py, pw, ph) => {
      ctx.strokeStyle = 'rgba(12, 16, 22, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(px + 1.5, py + 1.5, pw - 3, ph - 3);
      ctx.strokeStyle = 'rgba(160, 188, 212, 0.18)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px + 4, py + 4, pw - 8, ph - 8);

      // 모서리 및 변 리벳 (그림자 + 돔 + 하이라이트)
      const step = 28;
      for (let rx = px + 14; rx <= px + pw - 12; rx += step) {
        for (const ry of [py + 12, py + ph - 12]) {
          ctx.fillStyle = 'rgba(10, 14, 18, 0.72)';
          ctx.beginPath();
          ctx.arc(rx + 1.2, ry + 1.4, 3.4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#5c6b79';
          ctx.beginPath();
          ctx.arc(rx, ry, 3.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = 'rgba(215, 232, 248, 0.55)';
          ctx.beginPath();
          ctx.arc(rx - 0.9, ry - 0.9, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const half = w / 2;
    drawPlateFrame(0, 0, half, half);
    drawPlateFrame(half, 0, half, half);
    drawPlateFrame(0, half, half, half);
    drawPlateFrame(half, half, half, half);

    // 모서리 서리 결정
    for (let i = 0; i < 95; i++) {
      const fx = noise(i * 37 + 11) * w;
      const fy = noise(i * 53 + 17) * h;
      ctx.fillStyle = 'rgba(210, 232, 250, 0.14)';
      ctx.fillRect(fx, fy, 2 + noise(i) * 3, 1.5);
    }
  });

  // 2-B. 리벳 철판 범프맵 (강판 이음새 홈 + 볼록 리벳 + 부식 곰보)
  const rustBump = makeCanvas(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#848484';
      ctx.fillRect(0, 0, w, h);

      // 미세 금속 흠집 & 부식 요철
      for (let i = 0; i < 180; i++) {
        const x = noise(i * 17 + 5) * w;
        const y = noise(i * 29 + 3) * h;
        const r = 1.5 + noise(i * 7) * 5;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(35,35,35,0.28)' : 'rgba(205,205,205,0.2)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      const half = w / 2;
      const drawPlateBump = (px, py, pw, ph) => {
        ctx.strokeStyle = '#121212';
        ctx.lineWidth = 4;
        ctx.strokeRect(px + 1.5, py + 1.5, pw - 3, ph - 3);
        ctx.strokeStyle = '#b4b4b4';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 4.5, py + 4.5, pw - 9, ph - 9);

        const step = 28;
        for (let rx = px + 14; rx <= px + pw - 12; rx += step) {
          for (const ry of [py + 12, py + ph - 12]) {
            const rg = ctx.createRadialGradient(rx - 0.5, ry - 0.5, 0.5, rx, ry, 3.8);
            rg.addColorStop(0, '#ffffff');
            rg.addColorStop(0.65, '#d4d4d4');
            rg.addColorStop(1, '#585858');
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.arc(rx, ry, 3.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      };

      drawPlateBump(0, 0, half, half);
      drawPlateBump(half, 0, half, half);
      drawPlateBump(0, half, half, half);
      drawPlateBump(half, half, half, half);
    },
    { isData: true }
  );

  // 3. 설원 눈 표면 (바람결 사스트루기 + 서리 결정 반짝임)
  const snow = makeCanvas(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b6cde3';
    ctx.fillRect(0, 0, w, h);

    // 바람결 눈 능선 (타일링 자연스럽게)
    for (let i = 0; i < 82; i++) {
      const x = noise(i * 17) * w;
      const y = noise(i * 29) * h;
      const rw = 26 + noise(i * 7) * 64;
      const rh = 5 + noise(i * 13) * 14;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(235, 246, 255, 0.28)' : 'rgba(72, 104, 140, 0.15)';
      ctx.beginPath();
      ctx.ellipse(x, y, rw, rh, 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    // 얼음 결정 스파클
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.72)' : 'rgba(205, 232, 255, 0.42)';
      ctx.fillRect(noise(i * 41) * w, noise(i * 53) * h, 1.8, 1.8);
    }
  });
  snow.repeat.set(12, 12);

  // 3-B. 설원 바람결 범프맵 (달빛·난로 빛이 눈 물결에 반사되도록)
  const snowBump = makeCanvas(
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);

      // 부드러운 사스트루기 물결 파동
      for (let i = 0; i < 90; i++) {
        const x = noise(i * 17) * w;
        const y = noise(i * 29) * h;
        const rw = 24 + noise(i * 7) * 58;
        const rh = 6 + noise(i * 13) * 15;
        const g = ctx.createRadialGradient(x, y, 1, x, y, rw);
        if (i % 2 === 0) {
          g.addColorStop(0, 'rgba(235, 235, 235, 0.34)');
          g.addColorStop(1, 'rgba(128, 128, 128, 0)');
        } else {
          g.addColorStop(0, 'rgba(42, 42, 42, 0.28)');
          g.addColorStop(1, 'rgba(128, 128, 128, 0)');
        }
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(0.18);
        ctx.scale(1, rh / rw);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, rw, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 미세 설면 결정 요철
      for (let i = 0; i < 220; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(50,50,50,0.22)';
        ctx.fillRect(noise(i * 41 + 2) * w, noise(i * 53 + 3) * h, 2, 2);
      }
    },
    { isData: true }
  );
  snowBump.repeat.set(12, 12);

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

  return {
    wood,
    woodBump,
    rustMetal,
    rustBump,
    snow,
    snowBump,
    parka,
    knit,
    glow,
  };
}
