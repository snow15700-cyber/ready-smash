// 광장 뽑기 기계 캡슐 연출 (plaza.md 19장 ⓒ, cleanup.md 10번에서 ui/plaza.js에서 떼어 냄)
// 꾸미기 뽑기 탭에서 뽑으면: 동전 → 손잡이가 드르륵 → 캡슐이 굴러 나오고 카메라가 다가가서 → 번쩍 → 탁구공 깨기 화면
// 광장 쪽(ui/plaza.js)은 gachaIntro(광장이 보일 때만 부름) · gachaFrame(매 프레임) · gachaFocus(창 카메라)만 씀
import * as THREE from 'three';
import { playUI } from '../audio.js';
import { PLAZA } from '../arena-plaza.js';
import { toWorld } from '../campusLayout.js';
import { dressTabNow } from './dress.js';
import { curScreen } from './screen.js';
import { world } from './state.js';

// 내 화면에서만 (네트워크 없음). 서버 뽑기 요청은 그동안 같이 간다 (dress.js doGacha)
const GA = { knob0: 0.3, knob1: 1.0, roll: 0.95, dive: 1.05, flash: 1.6, end: 1.8 }; // 시간표 (초)
const CAP_COLS = [0xff4d5a, 0xffd23f, 0x3fb6ff, 0x7ad35a, 0xa77bff];
let gm = null; // { t0, caps: [{ g, delay, x }], resolve, ticks }
let gmLeft = []; // 연출 화면이 덮은 뒤에 치울 캡슐 (치우는 장면이 보이지 않게)
const capGeoT = new THREE.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), capGeoB = new THREE.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
const capWhite = new THREE.MeshStandardMaterial({ color: 0xfdf7ee, roughness: 0.35 });
function makeCap(col) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(capGeoT, new THREE.MeshStandardMaterial({ color: col, roughness: 0.3, metalness: 0.05 })), new THREE.Mesh(capGeoB, capWhite));
  return g;
}
// 캡슐 나오는 곳: 뽑기방 문 앞 노란 작은 뽑기 기계 (가게 안쪽 좌표 — 가게가 돌아 서 있으니 계산은 안쪽 좌표로, 그릴 때 광장 좌표로)
const OUT = { x: PLAZA.gacha.out[0], z: PLAZA.gacha.out[1] }, G_SHOP = PLAZA.gacha.shop;
const toP = (p) => { const [x, z] = toWorld(G_SHOP, p[0], p[2]); return [x, p[1], z]; };
// 캡슐 하나의 자리 (안쪽 좌표): 받침에서 굴러 떨어져 앞으로 (u = 굴러 나온 뒤 초)
function capAtL(u, dx) {
  const run = Math.min(u, 1.2);
  const z = OUT.z + 0.05 + run * 1.5 - run * run * 0.35; // 점점 느려짐
  const y = z < OUT.z + 0.2 ? 0.52 : Math.max(0.17, 0.52 - (z - OUT.z - 0.2) * 1.6) + Math.abs(Math.sin(run * 9)) * Math.max(0, 0.12 - run * 0.1); // 받침 → 바닥에 통통
  return [OUT.x + dx, y, z];
}
const capAt = (u, dx) => toP(capAtL(u, dx));
// 연출 중이면 카메라 자리 {pos, look}, 아니면 null (창 카메라 windowFrame이 먼저 씀)
export function gachaFocus(now) {
  if (!gm) return null;
  const t = now - gm.t0;
  const c = gm.caps[0] ? capAtL(Math.max(0, t - GA.roll), 0) : [OUT.x, 0.4, OUT.z + 0.6];
  if (t < GA.dive) return { pos: toP([OUT.x + 0.7, 1.35, OUT.z + 2.4]), look: toP([OUT.x - 0.1, 0.8, OUT.z - 0.2]) }; // 손잡이·나오는 곳 가까이
  const k = Math.min(1, (t - GA.dive) / (GA.flash - GA.dive)), r = 1.3 - 0.75 * k * k; // 점점 가까이
  return { pos: toP([c[0] + 0.1 * r, 0.2 + 0.45 * r, c[2] + r]), look: toP([c[0], 0.17, c[2]]), rate: 12 }; // 굴러 나온 캡슐로 쏙
}
export function gachaFrame(now) {
  if (!gm) {
    if (gmLeft.length && !document.body.classList.contains('gacha-on')) { for (const g of gmLeft) g.removeFromParent(); gmLeft = []; }
    return;
  }
  const t = now - gm.t0;
  const knob = world.plaza?.knob;
  // 손잡이 한 바퀴 반 (빨라졌다 느려짐) + 드르륵
  const k = Math.min(1, Math.max(0, (t - GA.knob0) / (GA.knob1 - GA.knob0)));
  if (knob) knob.rotation.z += -k * k * (3 - 2 * k) * Math.PI * 3;
  while (gm.ticks < 4 && t > GA.knob0 + gm.ticks * 0.17) { gm.ticks++; playUI('tap'); }
  for (const c of gm.caps) {
    const u = t - GA.roll - c.delay;
    c.g.visible = u > 0;
    if (u <= 0) continue;
    if (!c.popped) { c.popped = true; playUI('pop'); }
    c.g.position.set(...capAt(u, c.x));
    c.g.rotation.set(u * 9, G_SHOP.yaw, 0, 'YXZ'); // 가게 앞쪽으로 굴러감
  }
  if (t > GA.flash && !gm.flashed) {
    gm.flashed = true;
    flash.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
    playUI('shine');
  }
  if (t > GA.end) endGachaIntro();
}
function endGachaIntro() {
  if (!gm) return;
  gmLeft.push(...gm.caps.map((c) => c.g));
  const r = gm.resolve;
  gm = null;
  r();
}
const flash = Object.assign(document.createElement('div'), { className: 'pz-flash' });
document.body.appendChild(flash);
export function gachaIntro(count) {
  if (gm || curScreen !== 'dress' || dressTabNow() !== 'gacha' || !world.plaza?.knob) return null;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const n = count >= 10 ? 3 : 1; // 10회는 캡슐 셋이 우르르
  const caps = Array.from({ length: n }, (_, i) => {
    const g = makeCap(CAP_COLS[(Math.random() * CAP_COLS.length) | 0]);
    g.visible = false;
    world.plaza.root.add(g);
    return { g, delay: i * 0.12, x: (i - (n - 1) / 2) * 0.3 };
  });
  document.body.classList.add('pz-gacha'); // 꾸미기 창을 잠깐 숨김 (뽑기 연출이 끝나 나가면 dress.js가 되돌림)
  playUI('coin');
  return new Promise((resolve) => {
    gm = { t0: performance.now() / 1000, caps, resolve, ticks: 0 };
    setTimeout(() => { if (gm?.resolve === resolve) endGachaIntro(); }, 4000); // 화면이 멈춰 있어도(다른 탭 등) 연출 화면은 열리게
  });
}
