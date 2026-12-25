// 선 그림 일꾼 (lineKey.js가 부름): 집·마을·광장을 짓느라 본 화면이 멈춰도 그림은 안 끊기게 여기서 따로 그림. 안 보일 때는 쉼
import { createLineDoor } from './lineDoor.js';

let door = null, raf = 0;
const loop = () => { raf = 0; door.frame(performance.now() / 1000); if (door.on) raf = requestAnimationFrame(loop); };
self.onmessage = ({ data: m }) => {
  if (m.cv) door = createLineDoor(m.cv, (q) => self.postMessage(q));
  for (const k of ['size', 'start', 'step']) if (m[k] != null) door[k](m[k]);
  if (m.go) door.go(); if (m.off) door.off();
  if (door.on && !raf) raf = requestAnimationFrame(loop);
};
