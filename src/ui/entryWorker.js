// 로딩 그림 일꾼 (entrySplash.js가 부름, 12/24): 로딩 화면 캔버스를 통째로 넘겨받아 여기서 매 프레임 그린다.
// 본 화면은 그동안 광장을 짓느라 1~3초씩 멈출 수 있는데, 이쪽은 따로 돌아서 안 멈춘다.
// 받는 말: { cv, w, h, dpr, mode, scene } 시작 · { size: [w, h, dpr] } 창 크기 바뀜
// 보내는 말: { t0 } 첫 장면을 그린 때(1970년부터 ms — 본 화면과 시계를 맞춤)
import { drawEntry } from './entryDraw.js';

let cv = null, ctx = null, w = 1, h = 1, mode = '', scene = '', t0 = 0;
const wall = () => performance.timeOrigin + performance.now();
const size = (nw, nh, dpr) => {
  w = nw; h = nh;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
};
function frame() {
  if (!t0) { t0 = wall(); self.postMessage({ t0 }); }
  drawEntry(ctx, w, h, (wall() - t0) / 1000, mode, scene);
  requestAnimationFrame(frame);
}
self.onmessage = ({ data }) => {
  if (data.cv) {
    ({ cv, mode, scene } = data);
    ctx = cv.getContext('2d');
    size(data.w, data.h, data.dpr);
    requestAnimationFrame(frame);
  } else if (data.size && ctx) size(...data.size);
};
