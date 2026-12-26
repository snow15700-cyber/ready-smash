// 접속 화면 그림 일꾼 (entrySplash.js가 부름): 캔버스 두 장을 통째로 넘겨받아 여기서 매 프레임 그린다.
// 본 화면은 그동안 광장·집을 짓느라 1~3초씩 멈출 수 있는데, 이쪽은 따로 돌아서 안 멈춘다. (optimization.md 16장)
// 받는 말: { cv, gl, size, old, o } 시작 · { size } 창 크기 · { prog } 갈 수 있는 곳 수 · { start } 곳이 바뀜 · { go } 들어가기
// 보내는 말: { t0 } 첫 장면을 그린 때(1970년부터 ms) · { msg } { ready } { v } (entryShow.js)
import { createShow } from './entryShow.js';
import { drawTitleBg } from './entryDraw.js';

let show = null, old = null, t0 = 0;
const wall = () => performance.timeOrigin + performance.now();
function frame() {
  if (!t0) { t0 = wall(); self.postMessage({ t0 }); }
  if (show) show.frame(performance.now() / 1000);
  else drawTitleBg(old.x, old.w, old.h, (wall() - t0) / 1000);
  requestAnimationFrame(frame);
}
function size([w, h, dpr]) {
  if (show) { show.size(w, h, dpr); return; }
  Object.assign(old, { w, h }); old.cv.width = Math.round(w * dpr); old.cv.height = Math.round(h * dpr); old.x.setTransform(dpr, 0, 0, dpr, 0, 0);
}
self.onmessage = ({ data }) => {
  if (data.cv) {
    if (data.old) old = { cv: data.cv, x: data.cv.getContext('2d'), w: 1, h: 1 }; // ?hud=old: 예전 파란 화면
    else show = createShow(data.gl, data.cv, data.o, (m) => self.postMessage(m));
    size(data.size); show?.start(); requestAnimationFrame(frame); return;
  }
  if (data.size) size(data.size);
  if (data.start) { show?.reset(); show?.start(data.start); }
  if (data.prog != null) show?.prog(data.prog);
  if (data.go) show?.go();
};
