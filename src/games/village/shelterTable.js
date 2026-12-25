// 🏓 쉼터 탁구대의 자리 칸 4개 + 상태 판 (docs/dev/village.md 31장) — 광장 탁구대와 같은 모양(plazaView.js)
import { makeSeatMark } from '../../plazaView.js';
import { drawSign, makeSign } from '../../plazaSigns.js';
import { PARK_SEATS, PARK_TABLE, walkY } from './map.js';

export function createShelterTable(scene) {
  const y = walkY(...PARK_TABLE);
  const marks = PARK_SEATS.map(([x, z], i) => { const m = makeSeatMark(i < 2 ? 0 : 1); m.g.position.set(x, y + 0.1, z); scene.add(m.g); return m; });
  const sign = makeSign(1.9);
  sign.sp.position.set(PARK_TABLE[0], y + 1.74, PARK_TABLE[1]);
  scene.add(sign.sp);
  return {
    // seats = ['empty'|'taken'|'ready'|'off'] × 4 · lines = [큰 줄, 작은 줄] · color = 테두리
    set({ seats, lines, color }) {
      seats.forEach((s, i) => {
        marks[i].fill.material.opacity = s === 'off' ? 0.06 : s === 'empty' ? 0.25 : s === 'ready' ? 0.9 : 0.6;
        marks[i].ring.material.opacity = s === 'off' ? 0.25 : 0.95;
      });
      drawSign(sign, lines, color);
    },
    tick(cam) { // 카메라 바로 앞이면 흐리게 · 멀면 숨김
      const d = cam.position.distanceTo(sign.sp.position), a = Math.min(1, Math.max(0, (d - 2.6) / 2)) * (d < 45 ? 1 : 0);
      sign.sp.material.opacity = a; sign.sp.visible = a > 0.02;
    },
  };
}
