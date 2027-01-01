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
  penguin: {
    lot: '1-5', plan: '1-A', move: '저 이사 가요! 호수 바로 옆집이에요. 노래가 창문으로 들려요.',
    layout: [
      { f: 'bed', x: 8, z: 5, r: 2 }, { f: 'rug', x: 1, z: 1, r: 0 }, { f: 'plant', x: -9, z: 8, r: 0 }, { f: 'drawers', x: 4, z: 8, r: 2 }, { f: 'frame', x: -10, z: -2, r: 1 }, { f: 'frame', x: -10, z: 1, r: 1 },
    ],
    say: [
      ['어서 와요. 집에서는 지퍼를 내려도 돼요.', '저 공 켜 봐요. 호수에서 몰래 보고 똑같은 걸 샀어요.', '춤은 둘이 춰야 덜 수상하거든요.'],
      ['대장 펭귄이 가끔 놀러 와요.', '문을 부리로 두드려서 금방 알아요.'],
      ['옷이 한 벌 더 걸려 있죠? 빨래하는 날 입을 거예요.', '여벌이 있어야 진짜 펭귄이래요. 제가 정했어요.'],
    ],
  },
  angler: {
    lot: '1-6', plan: '1-C', move: '나도 짐을 쌌네. 저 윗마을 말이야. 얼음 밑에도 고기는 있거든.',
    layout: [
      { f: 'fireplace', x: -2, z: 8, r: 2 }, { f: 'firewood', x: 3, z: 8, r: 2 }, { f: 'furRug', x: 0, z: 3, r: 0 }, { f: 'bed', x: 12, z: -5, r: 0 }, { f: 'plant', x: -9, z: -8, r: 0 },
    ],
    say: [
      ['왔는가. 불 앞에 앉게.', '대야에 고기가 있냐고? 없어도 드리우는 거야. 그게 낚시지.', '저 양동이는 들여다봐도 되네. 자네 기록 얘기를 해 줌세.'],
      ['바다는 아침마다 얼굴이 달라. 여긴 늘 하얗고.', '가끔은 안 움직이는 게 좋더구먼.'],
      ['평생 놓친 놈 얘기를 하자면 밤이 짧아.', '이제는 자네가 잡은 놈 얘기를 하지.'],
    ],
  },
  butler: {
    lot: '2-1', plan: '2-A', move: '저희도 이사합니다. 여섯 분께서 넓은 집을 원하십니다.',
    layout: [
      { f: 'sofa', x: -10, z: -8, r: 0 }, { f: 'bookshelf', x: 1, z: -9, r: 0 }, { f: 'rug', x: -7, z: 4, r: 0 }, { f: 'plant', x: 2, z: 2, r: 0 }, { f: 'frame', x: -3, z: -10, r: 0 },
      { f: 'bed', x: 16, z: -6, r: 0 }, { f: 'drawers', x: 7, z: -9, r: 0 }, { f: 'rug', x: 12, z: 4, r: 0 }, { f: 'lamp', x: 19, z: 8, r: 0 },
    ],
    say: [
      ['어서 오십시오. 신발은 괜찮습니다. 털이 이미 있어서요.', '소파는 저분 자리입니다. 저도 앉아 본 적이 없습니다.', '저는 서 있는 게 편합니다. 집사니까요.'],
      ['캣타워의 나비넥타이는 제가 맸습니다.', '손님맞이 예절이지요. 아무도 안 봐 주시지만.'],
      ['밥상을 여시면 모두 모이십니다.', '저를 부를 때도 그러시면 좋겠습니다.'],
    ],
  },
  snowkid: {
    lot: '1-7', plan: '1-B', move: '나 이사 가요! 숨을 데가 아주 많은 집이에요. 찾으러 와야 돼요!',
    layout: [
      { f: 'bed', x: 8, z: -6, r: 0 }, { f: 'coatRack', x: -9, z: -9, r: 0 }, { f: 'rug', x: 0, z: 1, r: 0 }, { f: 'bookshelf', x: 3, z: -9, r: 0 }, { f: 'plant', x: 9, z: 9, r: 0 },
    ],
    say: [
      ['어? 벌써 찾았어요? 문 앞에 발자국이 있었나…', '난로는 없어요. 얘네가 녹으면 안 되니까요.', '여기 눈사람이 몇인지 세어 봐요. 하나는 나예요.'],
      ['눈사람들 표정이 날마다 달라요.', '내가 안 볼 때 바꾸는 것 같아요.'],
      ['양동이는 만지지 마요. 누가 숨어 있거든요.', '사흘 버티면 챔피언 시켜 주기로 했어요.'],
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
