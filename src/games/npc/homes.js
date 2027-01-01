// 🏠 겨울 마을에 이사 온 단골 (docs/dev/npc.md 11장) — 누가 · 어느 땅 · 집 안 가구 · 집에서 하는 말. 화면 없음
//  · 다섯 번째 부탁까지 끝낸 사람의 화면에만 이웃이 됨(네트워크·서버 0건, 진행은 이미 서버에 있음). 사람을 더할 때 = HOMES에 한 묶음 + resident.js의 ROOM에 한 묶음
import { DECO_PLAN } from '../village/map.js';

// lot = 살고 싶은 땅 · plan = 집 안 모양(그 땅 장식 집과 같은 것으로) · layout = 가구 [{ f, x, z, r, t }] (x·z = 0.25m 단위, homeDeco.js)
// move = 마지막 부탁을 끝낸 뒤 하는 말 · say = 집에 놀러 갔을 때 차례로 하는 말(갈 때마다 다음 묶음)
export const HOMES = {
  late: {
    lot: '1-4', plan: '1-B', move: '저 이사 가요. 겨울 마을로. 회사에서 제일 먼 동네거든요.',
    layout: [
      { f: 'bed', x: 8, z: -6, r: 0 }, { f: 'drawers', x: 5, z: -9, r: 0 }, { f: 'deskB', x: -2, z: -9, r: 0 }, { f: 'clockBag', x: -1, z: -9, r: 0, t: 1 }, { f: 'chair', x: -2, z: -7, r: 2 }, { f: 'coatRack', x: -9, z: -9, r: 0 },
      { f: 'drawers', x: -9, z: -3, r: 1 }, { f: 'rug', x: 0, z: 2, r: 0 }, { f: 'lamp', x: 9, z: 1, r: 0 }, { f: 'plant', x: 9, z: 9, r: 0 },
      { f: 'wallClock', x: -6, z: -10, r: 0 }, { f: 'wallClock', x: -2, z: -10, r: 0 }, { f: 'wallClock', x: 2, z: -10, r: 0 },
    ],
    say: [
      ['어, 진짜 왔네요. 여긴 부장님도 못 찾아요.', '알람을 잔뜩 맞춰 뒀는데 하나도 못 들었어요.', '책상 위 시계 마음에 들면 가구점에 가 보세요. 똑같은 걸 맡겨 뒀어요.', '나가실 때 불은 그냥 두세요. 어차피 안 일어나요.'],
      ['지금 몇 시예요? 아니다, 말하지 마세요.', '이 동네는 좋아요. 지각할 데가 없거든요.'],
      ['꿈에서 출근했어요. 꿈에서도 늦었고요.', '그래도 당신이 대신 뛰어 준 날은 푹 잤어요.'],
    ],
  },
};

// 장식 집 땅과 사람이 사는 땅 사이에 이웃을 끼움 → laid에 { lot, house, nick, on, npc } 를 더한 새 목록 (원래 목록은 그대로)
//  순서 = 접속한 사람 > 단골 > 접속 안 한 사람 > 장식 집. 단골은 주인 없는 집부터, 없을 때만 접속 안 한 사람 땅(그 집 모양 그대로 — 벽이 남들과 달라지지 않게)
//  folk = [{ id, nick }] · last = Map(id → 저번에 놓인 땅): 되도록 그대로 · hold = 비워 둘 땅(내 집)
export function settle(laid, folk, last = new Map(), hold = null) {
  const by = new Map(laid.map((h) => [h.lot, h])), used = new Set(), all = Object.keys(DECO_PLAN);
  for (const { id, nick } of folk) {
    const H = HOMES[id]; if (!H) continue;
    const cost = (l) => (by.has(l) ? 1000 : 0) + (l === last.get(id) ? 0 : l === H.lot ? 1 : 10 + (DECO_PLAN[l] === H.plan ? 0 : 100) + Math.abs(l[2] - H.lot[2]));
    const lot = all.filter((l) => l[0] === H.lot[0] && l !== hold && !used.has(l) && !by.get(l)?.on).sort((a, b) => cost(a) - cost(b))[0];
    if (!lot) { last.delete(id); continue; } // 같은 크기 땅에 모두 접속한 사람 → 이번엔 못 놓음
    used.add(lot); last.set(id, lot); by.set(lot, { lot, house: by.get(lot)?.house || DECO_PLAN[lot], nick, on: true, npc: id });
  }
  return [...by.values()];
}
