// ⌨️ 광장 E 상호작용 (docs/dev/plaza/basics.md 1-2): 건물·탁구대·가게·물건 가까이 서면 내 캐릭터 옆에 'E ~하기'가 뜨고, E(또는 안내를 누르기)로 바로 함
//  · 하는 일은 그것을 마우스로 누른 것과 똑같음(plazaApi.onSpot · goShop · onTable · kim) — 여기는 '어디 서면 무엇'만 정함. 누르기도 그대로 됨
//  · 한 번에 하나만: 가까운 것부터, 의자·고양이는 건물에 양보. 역사관·숨은 단골은 자기 안내가 따로 있어서 그쪽이 떠 있으면 비킴(addon.nearE)
//  · 🎣 낚시 시작(바다 누르기)은 클릭 그대로 (12/27 사용자)
import * as THREE from 'three';
import { FOUNTAIN, PARKING } from '../campusLayout.js';
import { PLAZA } from '../arena-plaza.js';
import { DOCK_AT } from '../games/bigfish/plazaCrew.js';
import { petAt } from '../games/cats/plazaCats.js';
import { FURN_FRONT } from '../games/home/plazaFurn.js';
import { GARAGE_FRONT } from '../games/home/plazaHome.js';
import { REALTY_FRONT } from '../games/home/plazaRealty.js';
import { BAKERY_FRONT } from '../games/props/clockBakery.js';
import { seatAt, TRUCK_FRONT, VEND_FRONT } from '../games/props/plazaProps.js';
import { FOOD_FX, PLAZA_USE } from '../games/props/rules.js';
import { addons, plazaApi, registerAddon } from './plazaAddons.js';
import { IS_MOBILE, world } from './state.js';

const { hypot, max, min } = Math;
const SHOP_TXT = { shop: '뽑기방 들어가기', closet: '옷장 열기', rank: '명예의 전당 보기' };
// 물건 id → [서는 곳, 이만큼(m) 안, 글]
const SPOT = {
  bakery: [() => BAKERY_FRONT, 1.7, '김제빵에게 말 걸기'],
  truck: [() => TRUCK_FRONT, 1.5, '간식 고르기'],
  vending: [() => VEND_FRONT, 1.3, `음료 뽑기 · ${FOOD_FX.can.price}코인`],
  parking: [() => PARKING.gate, 2.4, '09시까지 출근하기'],
  market: [(sp) => sp.door, 1.9, '횟집 들어가기'],
  ...Object.fromEntries(Object.entries({ fishBoard: '낚시', tipTable: '탁구', tipBoat: '대어잡이', tipCommute: '09시', tipCarup: '자동차 강화', tipSnow: '눈싸움' }).map(([k, t]) => [k, [(sp) => sp.door, 1.5, `${t} 길잡이 보기`]])), // 📖
  starRing: [(sp) => sp.door, 1.6, '소원 별 보기'],
  gearStand: [(sp) => sp.door, 1.3, '낚싯대 보기'],
  bfboat: [() => DOCK_AT, 1.8, '대어잡이 배 타기'],
  furniture: [() => FURN_FRONT, 1.9, '가구점 들어가기'],
  realestate: [() => REALTY_FRONT, 1.9, '부동산 들어가기'],
  garage: [() => GARAGE_FRONT, 1.9, '자동차 고르기'],
  scope: [(sp) => [sp.x, sp.z - 0.8], 1.1, `망원경 보기 · ${PLAZA_USE.scope.price}코인`],
};
const out = (d) => max(0, d); // 물건 둘레에서 떨어진 m
let list = null;
// 자리 목록 [{ id, txt, r(안내가 뜨는 거리), d(내 자리) = 떨어진 m, go }] — 처음 한 번만 만듦
function build() {
  list = [];
  const at = (id, q, r, txt, go) => list.push({ id, r, txt, go, d: (p) => hypot(p[0] - q[0], p[1] - q[1]) });
  for (const s of PLAZA.shops) if (SHOP_TXT[s.id]) at(s.id, s.door, 1.8, SHOP_TXT[s.id], () => plazaApi.goShop(s.id));
  const seen = new Set();
  for (const sp of PLAZA.spots) {
    const go = () => plazaApi.onSpot(sp, [0, 0, 0]);
    if (sp.id === 'xmas_tree' || sp.id === 'fountain') list.push({ id: sp.id, r: 1.5, txt: sp.id === 'fountain' ? `동전 던지기 · ${PLAZA_USE.coin.price}코인` : '소원 달기', d: (p) => out(hypot(p[0] - FOUNTAIN[0], p[1] - FOUNTAIN[1]) - 4.1), go });
    else if (sp.id === 'clock') list.push({ id: 'clock', r: 1.5, txt: '쉬는 시간 보기', d: (p) => out(hypot(p[0] - sp.x, p[1] - sp.z) - 1.7), go });
    else if (SPOT[sp.id]) {
      const [f, r, txt] = SPOT[sp.id], q = f(sp), key = `${sp.id}:${q}`;
      if (!seen.has(key)) { seen.add(key); at(sp.id, q, r, txt, () => go()); } // 횟집과 시세 칠판처럼 같은 문 앞이면 하나만
    }
  }
  at('kim', PLAZA.kim.spot, 1.7, '김제빵과 탁구 치기', () => plazaApi.kim());
  if (!IS_MOBILE) PLAZA.tables.forEach((T, t) => { // 사람 대결은 PC만
    const R = T.rect;
    list.push({ id: `table${t}`, r: 1.8, txt: `${t + 1}번 탁구대에 서기`, ok: () => { const s = plazaApi.table(t); return !s.busy && !s.rsv && s.seats.some((x) => !x); }, d: (p) => hypot(max(R.x0 - p[0], 0, p[0] - R.x1), max(R.z0 - p[1], 0, p[1] - R.z1)), go: () => plazaApi.onTable(t) });
  });
}
// 지금 자리에서 할 수 있는 것 하나 (cur = 지금 떠 있는 것: 살짝 더 붙잡아 둠 → 경계에서 깜빡이지 않게)
function find(p, cur) {
  if (!list) build();
  let best = null, bs = 9;
  const see = (o, s) => { if (o.id === cur) s -= 0.15; if (s < bs) { bs = s; best = o; } };
  for (const o of list) { const d = o.d(p); if (d < o.r * (o.id === cur ? 1.1 : 1) && (!o.ok || o.ok())) see(o, d / o.r); }
  for (const a of addons()) for (const o of a.things?.() || []) { const d = o.d(p); if (d < o.r * (o.id === cur ? 1.1 : 1)) see(o, d / o.r); }
  if (best) return best;
  const c = petAt(p, 1.3), s = seatAt(p, 0.9);
  if (c) see({ id: 'cat', txt: '고양이 보기', go: c.go }, c.d / 1.3);
  if (s) see({ id: 'seat', txt: '앉기', go: s.go }, s.d / 0.9);
  return best;
}

// 다른 창·화면이 열려 있나: 화면을 덮은 것(어떤 창이든 뒤판이 화면을 채움) + 작은 말풍선 창
let coverT = 0, coverIs = false;
function covered(now, fresh = false) {
  if (!fresh && now - coverT < 150) return coverIs;
  coverT = now; coverIs = !!document.querySelector('.howto-pop:not(.hidden), #prop-pop, #cat-pop, .qh-menu-on, .qc-open');
  for (let el = coverIs ? null : document.elementFromPoint(innerWidth / 2, innerHeight * 0.45); el && el !== document.body && el.id !== 'c' && el.id !== 'lobby'; el = el.parentElement) {
    const r = el.getBoundingClientRect(); if (r.width > innerWidth * 0.9 && r.height > innerHeight * 0.9) { coverIs = true; break; }
  }
  return coverIs;
}
const free = (fresh) => plazaApi.canWalk() && !plazaApi.seat() && !plazaApi.pending() && !plazaApi.inBubble() && !addons().some((a) => a.nearE?.() || a.seated?.())
  && !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro') && !covered(performance.now(), fresh);
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);

let pin = null, near = null, shown = '';
const v = new THREE.Vector3();
function off() { near = null; pin?.classList.remove('on'); }
function use() { const o = near; if (!o || !free(true)) return; off(); o.go(); }
function frame(_, p) {
  const V = plazaApi.view; if (!V) return;
  if (!pin) { pin = Object.assign(document.createElement('button'), { type: 'button', id: 'near-e', className: 'npc-pin', innerHTML: `${IS_MOBILE ? '' : '<kbd>E</kbd>'}<span></span>` }); pin.onclick = () => { use(); pin.blur(); }; document.body.append(pin); }
  near = free() ? find(p, near?.id) : null;
  pin.classList.toggle('on', !!near); if (!near) return;
  if (shown !== near.txt) pin.lastChild.textContent = shown = near.txt;
  // 자리: 내 캐릭터 오른쪽 가슴 높이 (1인칭·화면 밖이면 가운데 아래)
  const s = max(0.62, min(1.4, innerWidth / 1600, innerHeight / 900)), q = V.figs.get(plazaApi.myId())?.disp || p;
  pin.style.setProperty('--s', s.toFixed(3));
  v.set(q[0], PLAZA.heightAt(q[0], q[1]) + 1.15, q[1]); V.root.localToWorld(v).project(world.camera);
  const ok = v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95, w = pin.offsetWidth;
  const x = ok ? (v.x * 0.5 + 0.5) * innerWidth + 46 * s : (innerWidth - w) / 2, y = ok ? (0.5 - v.y * 0.5) * innerHeight : innerHeight * 0.62;
  pin.style.transform = `translate(${max(16, min(innerWidth - w - 16, x)).toFixed(1)}px, ${max(120 * s, min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
}
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyE' || !near || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
  e.preventDefault(); use();
});
registerAddon({ id: 'nearE', order: 90, frame, hidden: off });
export const nearEDebug = { find, free, get list() { if (!list) build(); return list; }, get near() { return near; }, use };
