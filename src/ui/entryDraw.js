// 휴대폰 접속 화면의 배경 그림: 파란 바탕에 눈 (휴대폰 화면 모양은 나중에 한꺼번에 바꿈, design.md 0장) — PC는 entryShow.js
// 캔버스 2D만 쓰고 화면(document)은 안 씀 → 일꾼(entryWorker.js)이 그대로 불러 그림
// 겨울 눈송이 파티클 (한 번만 시드)
const FLAKES = Array.from({ length: 58 }, (_, i) => ({
  x: ((i * 73.1) % 100) / 100,
  y: ((i * 41.7) % 100) / 100,
  r: 1.4 + (i % 5) * 0.95,
  vy: 0.08 + (i % 7) * 0.025,
  vx: -0.02 + ((i * 19) % 11) * 0.004,
  phase: i * 1.7,
  alpha: 0.42 + (i % 4) * 0.14,
  sparkle: i % 6 === 0,
}));

function drawSnow(ctx, w, h, snowTime, alphaScale) {
  ctx.save();
  for (const f of FLAKES) {
    let fx = (f.x + f.vx * snowTime + Math.sin(snowTime * 1.4 + f.phase) * 0.015) % 1;
    let fy = (f.y + f.vy * snowTime) % 1;
    if (fx < 0) fx += 1;
    if (fy < 0) fy += 1;
    const x = fx * w, y = fy * h;
    ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha * alphaScale})`;
    ctx.beginPath();
    ctx.arc(x, y, f.r, 0, Math.PI * 2);
    ctx.fill();
    if (f.sparkle) {
      const sr = f.r * 2.1;
      ctx.strokeStyle = `rgba(210, 240, 255, ${f.alpha * 0.7 * alphaScale})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - sr, y); ctx.lineTo(x + sr, y);
      ctx.moveTo(x, y - sr); ctx.lineTo(x, y + sr);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawTitleBg(ctx, w, h, t) {
  const g = ctx.createRadialGradient(w * 0.5, h * 0.30, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
  g.addColorStop(0, '#3a84dc');
  g.addColorStop(0.52, '#1f4e9c');
  g.addColorStop(1, '#142f63');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.5, 0, 10, w * 0.5, 0, w * 0.58);
  glow.addColorStop(0, 'rgba(165, 232, 255, 0.22)');
  glow.addColorStop(1, 'rgba(165, 232, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h * 0.65);

  const pad = Math.max(16, Math.min(w, h) * 0.045);
  ctx.save();
  ctx.strokeStyle = 'rgba(220, 242, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  ctx.beginPath();
  ctx.moveTo(w * 0.5, pad); ctx.lineTo(w * 0.5, h - pad);
  ctx.stroke();
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(pad, h * 0.5); ctx.lineTo(w - pad, h * 0.5);
  ctx.stroke();
  ctx.restore();

  drawSnow(ctx, w, h, t * 0.85, 0.95);
}
