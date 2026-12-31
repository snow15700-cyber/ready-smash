// 무음 100% 대응 VHS 오버레이 + 방향성 위험 글리치 캔버스
// 소리가 꺼져 있어도 위협 거리, 방향(좌/우/뒤/정면), 은신 상태를 화면 노이즈와 색수차로 즉각 전달한다.

export function createVhsOverlay(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  let w = 480;
  let h = 270;
  let frame = 0;

  // 재사용 노이즈 타일
  const grain = document.createElement('canvas');
  grain.width = 128;
  grain.height = 128;
  const gctx = grain.getContext('2d');
  const gimg = gctx.createImageData(128, 128);

  function resize(vw, vh) {
    // 의도적으로 낮은 내부 해상도로 PS1/VHS 질감 강화 + 고성능 유지
    w = Math.max(320, Math.min(640, Math.round(vw * 0.42)));
    h = Math.max(180, Math.min(360, Math.round(vh * 0.42)));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function updateGrain(alphaScale) {
    const d = gimg.data;
    const a = Math.min(255, Math.floor(alphaScale * 255));
    for (let i = 0; i < d.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      d[i] = v;
      d[i + 1] = v;
      d[i + 2] = v;
      d[i + 3] = a;
    }
    gctx.putImageData(gimg, 0, 0);
  }

  /**
   * @param {object} state
   * @param {number} state.danger 0..1 전체 위험도
   * @param {{left:number, right:number, back:number, front:number}} state.dir 방향별 위협 강도 0..1
   * @param {number} state.flashWhite 0..1 섬광 / 부적 발동 플래시
   * @param {number} state.scare 0..1 잡힘 직후 강렬한 VHS 왜곡
   * @param {boolean} state.redAlert 적등의 이웃이 근처 센서등을 붉게 물들이는 중
   * @param {boolean} state.hidden 어둠 속 은신 중
   * @param {boolean} state.mirrorActive 손거울 활성 중
   */
  function render(state) {
    frame += 1;
    ctx.clearRect(0, 0, w, h);

    const danger = Math.max(0, Math.min(1, state.danger || 0));
    const scare = Math.max(0, Math.min(1, state.scare || 0));
    const totalStatic = Math.min(1, danger * 0.7 + scare);

    // 1. 필름 그레인 (2프레임마다 갱신)
    if (frame % 2 === 0) {
      updateGrain(0.055 + totalStatic * 0.24);
    }
    const pat = ctx.createPattern(grain, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
    }

    // 2. 미세한 VHS 스캔라인
    ctx.fillStyle = `rgba(0, 0, 0, ${0.14 + totalStatic * 0.12})`;
    for (let y = 0; y < h; y += 3) {
      ctx.fillRect(0, y, w, 1);
    }

    // 3. 비네트 (어둠 속 은신 중엔 가장자리가 깊어져 숨어있는 감각 전달)
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    const edgeAlpha = state.hidden ? 0.68 : (0.45 + danger * 0.28);
    vig.addColorStop(1, state.redAlert
      ? `rgba(48, 4, 8, ${Math.min(0.82, edgeAlpha + 0.12)})`
      : `rgba(5, 4, 10, ${edgeAlpha})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    // 4. 방향성 위험 글리치 (무음 플레이어가 위협 방향을 직관적으로 인지)
    const dir = state.dir || { left: 0, right: 0, back: 0, front: 0 };
    drawEdgeGlitch('left', dir.left);
    drawEdgeGlitch('right', dir.right);
    drawEdgeGlitch('bottom', dir.back);
    drawEdgeGlitch('top', dir.front * 0.65);

    // 5. 위험도가 높을 때 가로 VHS 트래킹 찢어짐 띠
    if (totalStatic > 0.18) {
      const bands = Math.floor(1 + totalStatic * 7);
      for (let i = 0; i < bands; i++) {
        if (Math.random() > 0.45 + totalStatic * 0.45) continue;
        const y = Math.random() * h;
        const bh = 1 + Math.random() * (3 + totalStatic * 10);
        ctx.fillStyle = i % 2 === 0
          ? `rgba(220, 45, 55, ${0.12 + totalStatic * 0.35})`
          : `rgba(195, 225, 255, ${0.1 + totalStatic * 0.25})`;
        ctx.fillRect(0, y, w, bh);
      }
    }

    // 6. 손거울 활성 시 화면 상단 중앙에 미세한 은빛 거울 테두리
    if (state.mirrorActive) {
      ctx.strokeStyle = 'rgba(220, 238, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.34, 8, w * 0.32, 18);
      ctx.fillStyle = 'rgba(180, 215, 255, 0.14)';
      ctx.fillRect(w * 0.34, 8, w * 0.32, 18);
    }

    // 7. 섬광 / 부적 발동 플래시
    if (state.flashWhite > 0.01) {
      ctx.fillStyle = `rgba(255, 246, 225, ${Math.min(0.88, state.flashWhite)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 8. 잡힘 순간 강렬한 VHS 근접 노이즈
    if (scare > 0.02) {
      for (let i = 0; i < 24; i++) {
        const y = Math.random() * h;
        const bh = 2 + Math.random() * 14;
        ctx.fillStyle = Math.random() > 0.4
          ? `rgba(235, 30, 40, ${scare * 0.65})`
          : `rgba(245, 245, 245, ${scare * 0.55})`;
        ctx.fillRect(0, y, w, bh);
      }
    }
  }

  function drawEdgeGlitch(side, intensity) {
    if (!intensity || intensity < 0.08) return;
    const clamped = Math.min(1, intensity);
    const thick = (side === 'left' || side === 'right' ? w : h) * (0.06 + clamped * 0.12);
    let grad;
    if (side === 'left') {
      grad = ctx.createLinearGradient(0, 0, thick, 0);
    } else if (side === 'right') {
      grad = ctx.createLinearGradient(w, 0, w - thick, 0);
    } else if (side === 'bottom') {
      grad = ctx.createLinearGradient(0, h, 0, h - thick);
    } else {
      grad = ctx.createLinearGradient(0, 0, 0, thick);
    }
    grad.addColorStop(0, `rgba(215, 38, 48, ${clamped * 0.58})`);
    grad.addColorStop(1, 'rgba(215, 38, 48, 0)');
    ctx.fillStyle = grad;
    if (side === 'left') ctx.fillRect(0, 0, thick, h);
    else if (side === 'right') ctx.fillRect(w - thick, 0, thick, h);
    else if (side === 'bottom') ctx.fillRect(0, h - thick, w, thick);
    else ctx.fillRect(0, 0, w, thick);

    // 해당 가장자리에 짧은 노이즈 틱
    const ticks = Math.ceil(clamped * 6);
    ctx.fillStyle = `rgba(255, 230, 230, ${clamped * 0.45})`;
    for (let i = 0; i < ticks; i++) {
      if (side === 'left' || side === 'right') {
        const y = Math.random() * h;
        const tw = 6 + Math.random() * thick * 0.9;
        const x = side === 'left' ? 0 : w - tw;
        ctx.fillRect(x, y, tw, 1.5);
      } else {
        const x = Math.random() * w;
        const th = 3 + Math.random() * thick * 0.4;
        const y = side === 'bottom' ? h - th : 0;
        ctx.fillRect(x, y, 18 + Math.random() * 44, 1.5);
      }
    }
  }

  return { resize, render };
}
