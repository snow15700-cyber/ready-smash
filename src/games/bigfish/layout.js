// 🐋 다 같이 대어잡이 — 칸 화면 배치 (PC 가로 3분할 · 모바일 세로 2+1 분할)
//  세로로 길쭉한 화면(W/H < 0.85)에선 동료 2칸을 위쪽 좌우(높이 38%), 내 칸을 아래쪽 가로 꽉 차게(높이 62%) 배치해
//  캐릭터 잘림과 타이밍 원 클램프 왜곡을 없앰. 가로로 돌리면 자동으로 기존 3분할.
import { TUNE } from './tune.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const isPortrait = (W, H) => W / Math.max(1, H) < 0.85;

// 칸 0·1·2의 화면 직사각형 (2D HUD 기준: y = 위에서부터 · WebGL 기준: yGL = 아래에서부터)
export function laneRects(W, H, me = 1) {
  const port = isPortrait(W, H);
  const out = new Array(3);
  if (!port) {
    const w = W / 3;
    const u = clamp(Math.min(w * 1.5, H) / 720, 0.62, 1.25);
    const br = 34 * u;
    for (let i = 0; i < 3; i++) {
      const x = Math.round(i * w), ww = Math.round((i + 1) * w) - x;
      out[i] = {
        i, x, y: 0, w: ww, h: H, yGL: 0,
        cx: x + ww / 2, cy: H * TUNE.ringY,
        u, br, mine: i === me, portrait: false, top: false,
      };
    }
    return out;
  }
  const topH = Math.round(H * 0.38);
  const botH = H - topH;
  const halfW = Math.round(W / 2);
  const others = [0, 1, 2].filter((i) => i !== me);
  // 상단 동료 2칸 (좌·우)
  others.forEach((lane, idx) => {
    const x = idx === 0 ? 0 : halfW;
    const w = idx === 0 ? halfW : W - halfW;
    const u = clamp(Math.min(w * 1.35, topH * 1.15) / 720, 0.42, 0.78);
    const br = 30 * u;
    out[lane] = {
      i: lane, x, y: 0, w, h: topH, yGL: H - topH,
      cx: x + w / 2, cy: topH * TUNE.ringY,
      u, br, mine: false, portrait: true, top: true,
    };
  });
  // 하단 내 칸 (가로 전체)
  const uMe = clamp(Math.min(W * 1.12, botH) / 720, 0.68, 1.12);
  const brMe = 34 * uMe;
  out[me] = {
    i: me, x: 0, y: topH, w: W, h: botH, yGL: 0,
    cx: W / 2, cy: topH + botH * TUNE.ringY,
    u: uMe, br: brMe, mine: true, portrait: true, top: false,
  };
  return out;
}

// 칸 카메라 화각(수직 FOV): PC 기존값(43 / 36.5) 유지 · 모바일 세로 2+1에서도 캐릭터·찌가 안 잘리게 맞춤
export function laneFov(r) {
  const asp = r.w / Math.max(1, r.h);
  if (r.portrait) return asp < 0.62 ? 43 : 38;
  return asp < 0.5 ? 43 : 36.5;
}
