// 🪑 쓰는 가구 0단계 시안 (home-mock.html ?v=U-…, docs/dev/furniture-use.md): 앉은 모습 · 눕기 · 불 끈 방 3안
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { hidePaddle } from '../fishing/world.js';
import { sitPose } from '../props/models.js';
import { HOUSE_PLANS } from './plans.js';
import { makeFurniture } from './furniture.js';
import { COL, rbox, toon } from './homeBuild.js';
import { LIE, SEATS_OF, liePose, makeCover } from './furnUse.js';

const Y = 0.05;
const Q = new URLSearchParams(location.search), OWN = Object.fromEntries(['body', 'head', 'face', 'acc'].filter((k) => Q.get(k)).map((k) => [k, Q.get(k)])); // &body=…&head=… = 그 옷으로 눕혀 보기
const LOOKS = [{ face: 'face_happy' }, { body: 'body_apron', face: 'face_happy' }];
function put(root, id, x, z, ry = 0, y = Y) { const f = makeFurniture(id); f.position.set(x, y, z); f.rotation.y = ry; root.add(f); return f; }
function person(look) { const c = makeCharacter('#e0333c'); applyLook(c, look); c.setTag?.(null); hidePaddle(c); return c; }
// 가구 f의 i번 자리에 사람 앉히기·눕히기 (가구의 자식으로 → 돌려 놓아도 맞음)
function use(f, id, i = 0, look = LOOKS[0], lie = 'A') {
  const s = SEATS_OF[id][i], c = person(look), rock = id === 'rockingChair' ? f.children[0] : f; // 흔들의자 = 흔들리는 부분에 붙임
  c.group.position.set(s.x, 0, s.z); rock.add(c.group);
  if (s.kind === 'sit') { const p = sitPose(c, 'A', s.y); c.group.rotation.y = s.yaw + Math.PI; c.group.userData.tick = (t) => p.tick(t); p.tick(0); return c; }
  const p = liePose(c, lie); c.group.position.set(s.x, s.y + p.up, s.z); c.group.userData.tick = p.tick; p.tick(0);
  if (p.cover) f.add(makeCover());
  return c;
}
function floor(k, w, d) {
  rbox(k.root, w + 0.4, 0.24, d + 0.4, toon(COL.slab), 0, -0.12, 0, 0.08); rbox(k.root, w, 0.05, d, toon(0xf8efdf), 0, 0.025, 0, 0.02);
  k.rooms.push({ name: '', x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2, area: 0 });
}
// 🌙 방 불 끈 빛 3안 (까맣게 X, 짙은 남보라) — hemi·sun 세기와 색, lamp = 켜 둔 등·벽난로 밝기 배수
export const DARK = {
  A: { name: '어스름', sky: '#8f8fd0', ground: '#4d4468', hemi: 1.15, sun: '#8ea2e6', sunI: 0.5, bg: '#4a4870', lamp: 2.4 },
  B: { name: '밤', sky: '#7676c0', ground: '#3a3358', hemi: 0.75, sun: '#7f95e0', sunI: 0.35, bg: '#2f2d50', lamp: 3 },
  C: { name: '깊은 밤', sky: '#6262ac', ground: '#2c2748', hemi: 0.42, sun: '#7088d8', sunI: 0.22, bg: '#211f3b', lamp: 3.6 },
};
function room(k, dark) {
  HOUSE_PLANS.find((p) => p.id === '1-B').build(k);
  const r = k.root, D = DARK[dark];
  const bed = put(r, 'bed', 1.85, -1.4); put(r, 'lamp', 1.0, -2.1); put(r, 'fireplace', -0.6, -2.2); put(r, 'furRug', -0.6, -1.0);
  const rc = put(r, 'rockingChair', -1.75, -0.95, Math.PI / 2 - 0.5); put(r, 'plant', -2.1, -2.1); put(r, 'sofa', -0.2, 1.7, Math.PI); put(r, 'drawers', 2.2, 0.4, -Math.PI / 2);
  use(bed, 'bed', 0, LOOKS[0], 'B'); use(rc, 'rockingChair', 0, LOOKS[1]);
  if (D) r.traverse((o) => { if (o.isPointLight) { const f = o.intensity; o.userData.k = D.lamp; o.intensity = f * D.lamp; o.distance *= 1.5; } });
  return { noChar: true, light: D || null, lampK: D?.lamp || 1, cam: { target: [0, 0.6, -0.4], dir: [0.45, 0.85, 1], dist: 11.5 } };
}
const lieView = (st, note) => ({
  id: `U-2${st}`, size: 'U', name: `눕기 ${st} · ${LIE[st].name}`, note,
  build(k) { floor(k, 3.4, 3.2); const b = put(k.root, 'bed', 0, 0); use(b, 'bed', 0, Object.keys(OWN).length ? OWN : LOOKS[1], st); return { noChar: true, cam: { target: [0, 0.6, 0], dir: [0.75, 0.8, 0.9], dist: 6 } }; },
});
export const USE_VIEWS = [
  { id: 'U-1', size: 'U', name: '앉은 모습 5가지', note: '의자 · 탁구채 의자 · 흔들의자(같이 흔들림) · 소파 2명 · 식탁 3명',
    build(k) {
      floor(k, 8.2, 5.4);
      const a = [['chair', -2.9, -1.2], ['paddleChair', -0.1, -1.2], ['rockingChair', 2.8, -1.2], ['sofa', -1.9, 1.3], ['dining', 1.9, 1.2]];
      for (const [id, x, z] of a) { const f = put(k.root, id, x, z); SEATS_OF[id].forEach((_, i) => use(f, id, i, LOOKS[i % 2])); }
      return { noChar: true, cam: { target: [0, 0.5, 0.1], dir: [0.35, 0.7, 1], dist: 10.5 } };
    } },
  lieView('B', '✅ 고른 안: 이불이 몸만큼 볼록, 머리만 나옴'), lieView('A', '몸 전체가 캐릭터인 옷(병아리·펭귄 등)만 이렇게'),
  { id: 'U-3', size: 'U', name: '방 불 켬(지금)', note: '비교용: 지금 집의 빛', build: (k) => room(k, null) },
  ...['A', 'B', 'C'].map((d) => ({ id: `U-3${d}`, size: 'U', name: `불 끔 ${d}${d === 'B' ? ' ✅' : ''} · ${DARK[d].name}`, note: '방 불은 끄고 스탠드와 벽난로만 켬', build: (k) => room(k, d) })),
];
